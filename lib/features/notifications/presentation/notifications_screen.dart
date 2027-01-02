import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../../../theme/nexus_theme.dart';
import '../../../widgets/nexus_glass.dart';
import '../../chat/presentation/conversation_screen.dart';

class NotificationsScreen extends StatefulWidget {
  const NotificationsScreen({super.key});

  @override
  State<NotificationsScreen> createState() => _NotificationsScreenState();
}

class _NotificationsScreenState extends State<NotificationsScreen> {
  final _client = Supabase.instance.client;
  late Future<List<Map<String, dynamic>>> _future = _load();
  bool _working = false;
  String get _uid => _client.auth.currentUser!.id;

  Future<List<Map<String, dynamic>>> _load() async {
    final rows = await _client
        .from('nexus_notifications')
        .select('id,title,body,data,read_at,created_at')
        .eq('user_id', _uid)
        .order('created_at', ascending: false)
        .limit(100);
    return List<Map<String, dynamic>>.from(rows);
  }

  void _refresh() {
    setState(() => _future = _load());
  }

  void _message(String text) {
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(text)));
    }
  }

  Future<void> _markRead(Map<String, dynamic> notification) async {
    final id = notification['id'] as String;
    if (notification['read_at'] != null || _working) {
      _openTarget(notification);
      return;
    }
    setState(() => _working = true);
    try {
      await _client.from('nexus_notifications').update({
        'read_at': DateTime.now().toUtc().toIso8601String(),
      }).eq('id', id).eq('user_id', _uid);
      if (!mounted) {
        return;
      }
      _refresh();
      _openTarget(notification);
    } catch (_) {
      _message('Notifikasi belum dapat diperbarui.');
    } finally {
      if (mounted) {
        setState(() => _working = false);
      }
    }
  }

  void _openTarget(Map<String, dynamic> notification) {
    final raw = notification['data'];
    if (raw is! Map) {
      return;
    }
    final data = Map<String, dynamic>.from(raw);
    final conversationId = data['conversation_id'];
    if (conversationId is String && conversationId.isNotEmpty) {
      final title = notification['title'] as String? ?? 'Percakapan';
      Navigator.of(context).push(MaterialPageRoute(
        builder: (_) => ConversationScreen(
          conversationId: conversationId,
          title: title,
        ),
      ));
    }
  }

  String _dateLabel(dynamic raw) {
    if (raw is! String) {
      return '';
    }
    final value = DateTime.tryParse(raw);
    if (value == null) {
      return '';
    }
    final local = value.toLocal();
    final day = local.day.toString().padLeft(2, '0');
    final month = local.month.toString().padLeft(2, '0');
    final hour = local.hour.toString().padLeft(2, '0');
    final minute = local.minute.toString().padLeft(2, '0');
    final year = local.year.toString();
    return '$day/$month/$year • $hour:$minute';
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.transparent,
      appBar: AppBar(
        title: const Text('Notifications'),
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
          child: FutureBuilder<List<Map<String, dynamic>>>(
            future: _future,
            builder: (context, snapshot) {
              if (snapshot.connectionState == ConnectionState.waiting) {
                return const Center(child: CircularProgressIndicator());
              }
              if (snapshot.hasError) {
                return Center(
                  child: GlassSurface(
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const Icon(Icons.cloud_off_rounded,
                            color: NexusColors.muted, size: 34),
                        const SizedBox(height: 10),
                        const Text('Notifikasi belum dapat dimuat.'),
                        TextButton(
                          onPressed: _refresh,
                          child: const Text('COBA LAGI'),
                        ),
                      ],
                    ),
                  ),
                );
              }
              final notifications = snapshot.data ?? [];
              final unread = notifications
                  .where((notification) => notification['read_at'] == null)
                  .length;
              return ListView(
                padding: const EdgeInsets.fromLTRB(18, 10, 18, 28),
                children: [
                  NexusSectionTitle(
                    title: 'Your Activity',
                    subtitle: unread == 0
                        ? 'Semua notifikasi sudah dibaca.'
                        : '$unread notifikasi belum dibaca.',
                  ),
                  const SizedBox(height: 18),
                  if (notifications.isEmpty)
                    const GlassSurface(
                      padding: EdgeInsets.all(28),
                      child: Column(
                        children: [
                          Icon(Icons.notifications_none_rounded,
                              color: NexusColors.violet, size: 40),
                          SizedBox(height: 12),
                          Text('Belum ada notifikasi',
                              style: TextStyle(fontWeight: FontWeight.w900)),
                          SizedBox(height: 5),
                          Text(
                            'Aktivitas baru dari akun dan percakapanmu akan muncul di sini.',
                            textAlign: TextAlign.center,
                            style: TextStyle(
                              color: NexusColors.muted,
                              fontSize: 11,
                              height: 1.45,
                            ),
                          ),
                        ],
                      ),
                    )
                  else
                    ...notifications.map((notification) {
                      final isUnread = notification['read_at'] == null;
                      return Padding(
                        padding: const EdgeInsets.only(bottom: 9),
                        child: InkWell(
                          borderRadius: BorderRadius.circular(19),
                          onTap: _working ? null : () => _markRead(notification),
                          child: GlassSurface(
                            padding: const EdgeInsets.all(15),
                            radius: 19,
                            tint: isUnread
                                ? const Color(0x442F316B)
                                : Colors.white.withValues(alpha: .045),
                            borderColor: isUnread
                                ? NexusColors.violet.withValues(alpha: .42)
                                : NexusColors.border,
                            child: Row(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Container(
                                  width: 42,
                                  height: 42,
                                  decoration: BoxDecoration(
                                    shape: BoxShape.circle,
                                    color: NexusColors.violet.withValues(alpha: .18),
                                  ),
                                  child: Icon(
                                    isUnread
                                        ? Icons.notifications_active_rounded
                                        : Icons.notifications_rounded,
                                    color: isUnread
                                        ? NexusColors.cyan
                                        : NexusColors.muted,
                                    size: 20,
                                  ),
                                ),
                                const SizedBox(width: 12),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        notification['title'] as String? ?? 'NEXUS',
                                        style: const TextStyle(
                                          fontWeight: FontWeight.w900,
                                          fontSize: 13,
                                        ),
                                      ),
                                      const SizedBox(height: 5),
                                      Text(
                                        notification['body'] as String? ?? '',
                                        style: const TextStyle(
                                          color: NexusColors.muted,
                                          fontSize: 11,
                                          height: 1.4,
                                        ),
                                      ),
                                      const SizedBox(height: 7),
                                      Text(
                                        _dateLabel(notification['created_at']),
                                        style: const TextStyle(
                                          color: NexusColors.muted,
                                          fontSize: 9,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                                if (isUnread)
                                  Container(
                                    width: 7,
                                    height: 7,
                                    margin: const EdgeInsets.only(top: 5, left: 8),
                                    decoration: const BoxDecoration(
                                      color: NexusColors.cyan,
                                      shape: BoxShape.circle,
                                    ),
                                  ),
                              ],
                            ),
                          ),
                        ),
                      );
                    }),
                ],
              );
            },
          ),
        ),
      ),
    );
  }
}
