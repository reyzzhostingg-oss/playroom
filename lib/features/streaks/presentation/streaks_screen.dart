import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../../../theme/nexus_theme.dart';
import '../../../widgets/nexus_glass.dart';

class StreaksScreen extends StatefulWidget {
  const StreaksScreen({super.key});

  @override
  State<StreaksScreen> createState() => _StreaksScreenState();
}

class _StreaksScreenState extends State<StreaksScreen> {
  final _client = Supabase.instance.client;
  late Future<List<_StreakData>> _future = _load();

  Future<List<_StreakData>> _load() async {
    final raw = await _client.from('nexus_streaks')
        .select('id,conversation_id,current_count,best_count,last_activity_date')
        .order('current_count', ascending: false)
        .limit(100);
    final rows = List<Map<String, dynamic>>.from(raw);
    if (rows.isEmpty) return [];

    final conversationIds = rows.map((row) => row['conversation_id'] as String)
        .toSet().toList();
    final conversationRows = await _client.from('nexus_conversations')
        .select('id,kind,title')
        .inFilter('id', conversationIds);
    final conversations = {
      for (final row in conversationRows)
        row['id'] as String: Map<String, dynamic>.from(row),
    };

    final streakIds = rows.map((row) => row['id'] as String).toList();
    final historyRows = await _client.from('nexus_streak_history')
        .select('streak_id,activity_date')
        .inFilter('streak_id', streakIds)
        .order('activity_date', ascending: false)
        .limit(500);
    final history = <String, List<DateTime>>{};
    for (final row in historyRows) {
      final id = row['streak_id'] as String;
      final date = DateTime.tryParse(row['activity_date'] as String);
      if (date != null) {
        history.putIfAbsent(id, () => []).add(date);
      }
    }

    return rows.map((row) {
      final id = row['id'] as String;
      final conversationId = row['conversation_id'] as String;
      final conversation = conversations[conversationId] ?? <String, dynamic>{};
      final title = (conversation['title'] as String?)?.trim();
      final kind = conversation['kind'] as String? ?? 'direct';
      return _StreakData(
        title: title == null || title.isEmpty
            ? (kind == 'group' ? 'Grup NEXUS' : 'Chat pribadi')
            : title,
        kind: kind,
        current: row['current_count'] as int? ?? 0,
        best: row['best_count'] as int? ?? 0,
        lastActivity: DateTime.tryParse(
          row['last_activity_date'] as String? ?? '',
        ),
        history: history[id] ?? <DateTime>[],
      );
    }).toList();
  }

  void _refresh() {
    setState(() => _future = _load());
  }

  String _date(DateTime? value) {
    if (value == null) return 'Belum ada aktivitas';
    final day = value.day.toString().padLeft(2, '0');
    final month = value.month.toString().padLeft(2, '0');
    final year = value.year;
    return '$day/$month/$year';
  }

  Widget _card(_StreakData item) {
    final latest = item.history.take(7).toList();
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: GlassSurface(
        padding: const EdgeInsets.all(17),
        radius: 21,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(children: [
              Container(
                width: 43,
                height: 43,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: const Color(0xFFFF9A55).withValues(alpha: .15),
                  border: Border.all(
                    color: const Color(0xFFFF9A55).withValues(alpha: .3),
                  ),
                ),
                child: const Icon(
                  Icons.local_fire_department_rounded,
                  color: Color(0xFFFFAB68),
                  size: 24,
                ),
              ),
              const SizedBox(width: 11),
              Expanded(child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(item.title, maxLines: 1, overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 13)),
                  const SizedBox(height: 3),
                  Text(item.kind == 'group' ? 'GRUP' : 'CHAT PRIBADI',
                    style: const TextStyle(color: NexusColors.muted, fontSize: 8,
                      letterSpacing: 1.5, fontWeight: FontWeight.w900)),
                ],
              )),
              const Icon(Icons.auto_awesome_rounded,
                color: NexusColors.cyan, size: 17),
            ]),
            const SizedBox(height: 17),
            Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
              Expanded(child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(item.current.toString(), style: const TextStyle(
                    fontSize: 34, height: 1, fontWeight: FontWeight.w900)),
                  const SizedBox(height: 5),
                  const Text('STREAK SEKARANG', style: TextStyle(
                    color: NexusColors.cyan, fontSize: 8, letterSpacing: 1.4,
                    fontWeight: FontWeight.w900)),
                ],
              )),
              Column(crossAxisAlignment: CrossAxisAlignment.end, children: [
                Text(item.best.toString(), style: const TextStyle(
                  fontSize: 21, fontWeight: FontWeight.w900)),
                const Text('REKOR TERBAIK', style: TextStyle(
                  color: NexusColors.muted, fontSize: 8, letterSpacing: 1.1,
                  fontWeight: FontWeight.w800)),
              ]),
            ]),
            const SizedBox(height: 15),
            Row(children: [
              const Icon(Icons.calendar_month_rounded,
                size: 14, color: NexusColors.muted),
              const SizedBox(width: 6),
              final activityDate = _date(item.lastActivity);
              Text('Aktivitas terakhir: $activityDate',
                style: const TextStyle(color: NexusColors.muted, fontSize: 10)),
            ]),
            if (latest.isNotEmpty) ...[
              const SizedBox(height: 14),
              const Text('RIWAYAT TERBARU', style: TextStyle(
                color: NexusColors.muted, fontSize: 8, letterSpacing: 1.4,
                fontWeight: FontWeight.w900)),
              const SizedBox(height: 8),
              Wrap(
                spacing: 6,
                runSpacing: 6,
                children: latest.map((date) {
                  final day = date.day.toString().padLeft(2, '0');
                  final month = date.month.toString().padLeft(2, '0');
                  return Container(
                    padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 6),
                    decoration: BoxDecoration(
                      color: NexusColors.violet.withValues(alpha: .13),
                      borderRadius: BorderRadius.circular(10),
                      border: Border.all(
                        color: NexusColors.violet.withValues(alpha: .22)),
                    ),
                    child: Text('$day/$month', style: const TextStyle(
                      color: NexusColors.text, fontSize: 9,
                      fontWeight: FontWeight.w800)),
                  );
                }).toList(),
              ),
            ],
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.transparent,
      appBar: AppBar(
        title: const Text('Streaks'),
        actions: [
          IconButton(
            tooltip: 'Muat ulang',
            onPressed: _refresh,
            icon: const Icon(Icons.refresh_rounded),
          ),
        ],
      ),
      body: NexusBackdrop(
        child: SafeArea(
          top: false,
          child: FutureBuilder<List<_StreakData>>(
            future: _future,
            builder: (context, snapshot) {
              if (snapshot.connectionState == ConnectionState.waiting) {
                return const Center(child: CircularProgressIndicator());
              }
              if (snapshot.hasError) {
                return Center(child: GlassSurface(
                  child: Column(mainAxisSize: MainAxisSize.min, children: [
                    const Icon(Icons.cloud_off_rounded,
                      color: NexusColors.muted, size: 34),
                    const SizedBox(height: 10),
                    const Text('Data streak belum dapat dimuat.'),
                    TextButton(onPressed: _refresh, child: const Text('COBA LAGI')),
                  ]),
                ));
              }
              final items = snapshot.data ?? [];
              return ListView(
                padding: const EdgeInsets.fromLTRB(18, 10, 18, 28),
                children: [
                  const NexusSectionTitle(
                    title: 'Keep the connection',
                    subtitle: 'Streak bertambah ketika anggota percakapan saling aktif pada hari yang sama.',
                  ),
                  const SizedBox(height: 17),
                  const GlassSurface(
                    tint: Color(0x553F367E),
                    child: Row(children: [
                      Icon(Icons.local_fire_department_rounded,
                        color: Color(0xFFFFAB68), size: 28),
                      SizedBox(width: 12),
                      Expanded(child: Text(
                        'Streak dihitung otomatis oleh server. Halaman ini menampilkan riwayat yang tersimpan.',
                        style: TextStyle(color: NexusColors.muted,
                          fontSize: 11, height: 1.45),
                      )),
                    ]),
                  ),
                  const SizedBox(height: 17),
                  if (items.isEmpty)
                    const GlassSurface(
                      padding: EdgeInsets.all(27),
                      child: Column(children: [
                        Icon(Icons.local_fire_department_rounded,
                          color: NexusColors.violet, size: 40),
                        SizedBox(height: 12),
                        Text('Belum ada streak',
                          style: TextStyle(fontWeight: FontWeight.w900)),
                        SizedBox(height: 6),
                        Text(
                          'Streak muncul ketika anggota chat saling aktif pada hari yang sama.',
                          textAlign: TextAlign.center,
                          style: TextStyle(color: NexusColors.muted,
                            fontSize: 11, height: 1.45),
                        ),
                      ]),
                    )
                  else
                    ...items.map(_card),
                ],
              );
            },
          ),
        ),
      ),
    );
  }
}

class _StreakData {
  const _StreakData({
    required this.title,
    required this.kind,
    required this.current,
    required this.best,
    required this.lastActivity,
    required this.history,
  });

  final String title;
  final String kind;
  final int current;
  final int best;
  final DateTime? lastActivity;
  final List<DateTime> history;
}
