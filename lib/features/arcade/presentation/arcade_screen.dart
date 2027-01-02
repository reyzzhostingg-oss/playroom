import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../../../theme/nexus_theme.dart';
import '../../../widgets/nexus_glass.dart';

class ArcadeScreen extends StatefulWidget {
  const ArcadeScreen({super.key});
  @override
  State<ArcadeScreen> createState() => _ArcadeScreenState();
}

class _ArcadeScreenState extends State<ArcadeScreen> {
  final _client = Supabase.instance.client;
  late Future<List<Map<String, dynamic>>> _rooms = _loadRooms();
  bool _creating = false;

  Future<List<Map<String, dynamic>>> _loadRooms() async {
    final rows = await _client.from('nexus_game_rooms')
      .select('id,game_key,status,join_code,max_players,created_at')
      .eq('is_public', true)
      .eq('status', 'waiting')
      .order('created_at', ascending: false)
      .limit(25);
    return List<Map<String, dynamic>>.from(rows);
  }

  void _refresh() => setState(() => _rooms = _loadRooms());

  Future<void> _createRoom(_GameInfo game) async {
    setState(() => _creating = true);
    try {
      final result = await _client.rpc('nexus_create_game_room', params: {
        'p_game_key': game.key,
        'p_is_public': true,
        'p_max_players': game.maxPlayers,
      });
      final payload = Map<String, dynamic>.from(result as Map);
      final room = Map<String, dynamic>.from(payload['room'] as Map);
      if (!mounted) {
        return;
      }
      await _openRoom(room['id'] as String);
    } catch (_) {
      _message('Ruang belum dapat dibuat. Coba lagi.');
    } finally {
      if (mounted) {
        setState(() => _creating = false);
      }
    }
  }

  Future<void> _joinRoom(String code) async {
    if (code.trim().isEmpty) {
      return;
    }
    setState(() => _creating = true);
    try {
      final result = await _client.rpc('nexus_join_game_room', params: {
        'p_join_code': code.trim().toUpperCase(),
      });
      final payload = Map<String, dynamic>.from(result as Map);
      if (!mounted) {
        return;
      }
      await _openRoom(payload['room_id'] as String);
    } catch (_) {
      _message('Kode ruang tidak ditemukan, sudah penuh, atau sudah ditutup.');
    } finally {
      if (mounted) {
        setState(() => _creating = false);
      }
    }
  }

  Future<void> _askJoinCode() async {
    final controller = TextEditingController();
    final code = await showDialog<String>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Gabung ruang'),
        content: TextField(
          controller: controller,
          textCapitalization: TextCapitalization.characters,
          maxLength: 12,
          decoration: const InputDecoration(
            labelText: 'Kode ruang',
            prefixIcon: Icon(Icons.key_rounded),
          ),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context), child: const Text('Batal')),
          FilledButton(
            onPressed: () => Navigator.pop(context, controller.text.trim()),
            child: const Text('Gabung'),
          ),
        ],
      ),
    );
    controller.dispose();
    if (code != null && mounted) {
      await _joinRoom(code);
    }
  }

  Future<void> _openRoom(String id) async {
    await Navigator.of(context).push(MaterialPageRoute(
      builder: (_) => ArcadeRoomScreen(roomId: id),
    ));
    if (mounted) {
      _refresh();
    }
  }

  void _message(String text) {
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(text)));
    }
  }

  @override
  Widget build(BuildContext context) {
    const games = [
      _GameInfo('UNO', 'uno', 'Kartu, strategi, dan momen seru.', Icons.style_rounded, Color(0xFFFF668A), 4),
      _GameInfo('Chess', 'chess', 'Pertarungan strategi satu lawan satu.', Icons.grid_4x4_rounded, Color(0xFF70A4FF), 2),
      _GameInfo('Ludo', 'ludo', 'Ajak teman berlomba menuju garis akhir.', Icons.casino_rounded, Color(0xFFB99AFF), 4),
      _GameInfo('Snakes & Ladders', 'snakes_ladders', 'Naik tangga, hindari ular, capai puncak.', Icons.stairs_rounded, Color(0xFF9EDC85), 4),
    ];
    return ListView(
      padding: const EdgeInsets.fromLTRB(18, 10, 18, 30),
      children: [
        const NexusSectionTitle(
          title: 'Nexus Arcade',
          subtitle: 'Buat ruang dan mainkan board game bersama teman.',
        ),
        const SizedBox(height: 18),
        GlassSurface(
          padding: const EdgeInsets.all(18),
          tint: const Color(0x553E3B77),
          child: Row(children: [
            const Expanded(child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('PLAY TOGETHER', style: TextStyle(
                  color: NexusColors.cyan, letterSpacing: 2, fontSize: 10,
                  fontWeight: FontWeight.w900)),
                SizedBox(height: 8),
                Text('Satu ruang. Banyak permainan.',
                  style: TextStyle(fontSize: 17, fontWeight: FontWeight.w900)),
                SizedBox(height: 5),
                Text('Undang teman dengan kode ruang.',
                  style: TextStyle(color: NexusColors.muted, fontSize: 11)),
              ],
            )),
            const SizedBox(width: 10),
            Container(
              width: 58, height: 58,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                gradient: const LinearGradient(
                  colors: [NexusColors.violet, NexusColors.blue]),
                boxShadow: [
                  BoxShadow(color: NexusColors.violet.withValues(alpha: .25), blurRadius: 20),
                ],
              ),
              child: const Icon(Icons.sports_esports_rounded, size: 29),
            ),
          ]),
        ),
        const SizedBox(height: 16),
        OutlinedButton.icon(
          onPressed: _creating ? null : _askJoinCode,
          icon: const Icon(Icons.login_rounded),
          label: const Text('GABUNG DENGAN KODE'),
          style: OutlinedButton.styleFrom(
            minimumSize: const Size.fromHeight(48),
            side: const BorderSide(color: NexusColors.border),
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
          ),
        ),
        const SizedBox(height: 22),
        const Text('PILIH PERMAINAN', style: TextStyle(
          color: NexusColors.cyan, letterSpacing: 2, fontSize: 10,
          fontWeight: FontWeight.w900)),
        const SizedBox(height: 12),
        ...games.map((game) => Padding(
          padding: const EdgeInsets.only(bottom: 11),
          child: GlassSurface(
            padding: const EdgeInsets.all(15),
            radius: 20,
            child: Row(children: [
              Container(
                width: 48, height: 48,
                decoration: BoxDecoration(
                  color: game.accent.withValues(alpha: .14),
                  borderRadius: BorderRadius.circular(15),
                  border: Border.all(color: game.accent.withValues(alpha: .28)),
                ),
                child: Icon(game.icon, color: game.accent, size: 25),
              ),
              const SizedBox(width: 12),
              Expanded(child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(game.title, style: const TextStyle(fontWeight: FontWeight.w900)),
                  const SizedBox(height: 4),
                  Text(game.subtitle, style: const TextStyle(
                    color: NexusColors.muted, fontSize: 10, height: 1.3)),
                  const SizedBox(height: 5),
                  Text(game.maxPlayers.toString() + ' PEMAIN MAKS.',
                    style: TextStyle(color: game.accent, fontSize: 9,
                      letterSpacing: 1, fontWeight: FontWeight.w900)),
                ],
              )),
              const SizedBox(width: 8),
              IconButton.filled(
                tooltip: 'Buat ruang ${game.title}',
                onPressed: _creating ? null : () => _createRoom(game),
                style: IconButton.styleFrom(backgroundColor: NexusColors.violet),
                icon: _creating
                  ? const SizedBox(width: 16, height: 16,
                      child: CircularProgressIndicator(strokeWidth: 2))
                  : const Icon(Icons.add_rounded),
              ),
            ]),
          ),
        )),
        const SizedBox(height: 12),
        Row(children: [
          const Expanded(child: Text('RUANG PUBLIK',
            style: TextStyle(color: NexusColors.cyan, letterSpacing: 2,
              fontSize: 10, fontWeight: FontWeight.w900))),
          IconButton(
            tooltip: 'Muat ulang',
            onPressed: _refresh,
            icon: const Icon(Icons.refresh_rounded, color: NexusColors.muted),
          ),
        ]),
        FutureBuilder<List<Map<String, dynamic>>>(
          future: _rooms,
          builder: (context, snapshot) {
            if (snapshot.connectionState == ConnectionState.waiting) {
              return const Padding(padding: EdgeInsets.all(18),
                child: Center(child: CircularProgressIndicator()));
            }
            if (snapshot.hasError) {
              return const Text('Ruang publik belum dapat dimuat.',
                style: TextStyle(color: NexusColors.muted));
            }
            final rooms = snapshot.data ?? [];
            if (rooms.isEmpty) {
              return const GlassSurface(
                child: Text('Belum ada ruang terbuka. Buat ruang pertama untuk memulai.',
                  style: TextStyle(color: NexusColors.muted, fontSize: 12)),
              );
            }
            return Column(children: rooms.map((room) {
              final matchingGames = games.where((item) => item.key == room['game_key']);
              final _GameInfo? game = matchingGames.isEmpty ? null : matchingGames.first;
              final title = game?.title ?? 'Board game';
              return Padding(
                padding: const EdgeInsets.only(bottom: 8),
                child: GlassSurface(
                  padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 11),
                  radius: 17,
                  child: Row(children: [
                    Icon(game?.icon ?? Icons.sports_esports_rounded,
                      color: game?.accent ?? NexusColors.cyan),
                    const SizedBox(width: 11),
                    Expanded(child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(title, style: const TextStyle(fontWeight: FontWeight.w800)),
                        Text('Menunggu pemain • Maks. ${room['max_players']}',
                          style: const TextStyle(color: NexusColors.muted, fontSize: 10)),
                      ],
                    )),
                    TextButton(
                      onPressed: _creating ? null : () => _joinRoom(room['join_code'] as String),
                      child: const Text('GABUNG'),
                    ),
                  ]),
                ),
              );
            }).toList());
          },
        ),
        const SizedBox(height: 10),
        const Text(
          'Ruang dan daftar pemain tersimpan di server. Papan permainan interaktif belum diaktifkan di tahap ini.',
          style: TextStyle(color: NexusColors.muted, fontSize: 10, height: 1.4),
        ),
      ],
    );
  }
}

class ArcadeRoomScreen extends StatefulWidget {
  const ArcadeRoomScreen({super.key, required this.roomId});
  final String roomId;
  @override
  State<ArcadeRoomScreen> createState() => _ArcadeRoomScreenState();
}

class _ArcadeRoomScreenState extends State<ArcadeRoomScreen> {
  final _client = Supabase.instance.client;
  late Future<Map<String, dynamic>> _future = _load();

  Future<Map<String, dynamic>> _load() async {
    final room = await _client.from('nexus_game_rooms')
      .select('id,game_key,status,join_code,max_players,created_at')
      .eq('id', widget.roomId)
      .single();
    final players = await _client.from('nexus_game_players')
      .select('room_id,user_id,seat')
      .eq('room_id', widget.roomId)
      .order('seat');
    final playerRows = List<Map<String, dynamic>>.from(players);
    final ids = playerRows.map((row) => row['user_id'] as String).toList();
    final profiles = ids.isEmpty ? [] : await _client.from('nexus_profiles')
      .select('id,username,display_name')
      .inFilter('id', ids);
    final names = {for (final profile in profiles)
      profile['id'] as String: profile['display_name'] as String? ?? profile['username'] as String? ?? 'Pemain'};
    return {
      'room': Map<String, dynamic>.from(room),
      'players': playerRows,
      'names': names,
    };
  }

  void _refresh() => setState(() => _future = _load());

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Game lobby')),
    body: NexusBackdrop(
      child: SafeArea(
        child: FutureBuilder<Map<String, dynamic>>(
          future: _future,
          builder: (context, snapshot) {
            if (snapshot.connectionState == ConnectionState.waiting) {
              return const Center(child: CircularProgressIndicator());
            }
            if (snapshot.hasError || !snapshot.hasData) {
              return Center(child: Column(mainAxisSize: MainAxisSize.min, children: [
                const Text('Ruang tidak dapat dimuat.'),
                TextButton(onPressed: _refresh, child: const Text('Coba lagi')),
              ]));
            }
            final room = snapshot.data!['room'] as Map<String, dynamic>;
            final players = snapshot.data!['players'] as List<Map<String, dynamic>>;
            final names = snapshot.data!['names'] as Map<String, dynamic>;
            final key = room['game_key'] as String;
            final code = room['join_code'] as String? ?? '—';
            final title = switch (key) {
              'uno' => 'UNO',
              'chess' => 'Chess',
              'ludo' => 'Ludo',
              'snakes_ladders' => 'Snakes & Ladders',
              _ => 'Board game',
            };
            return ListView(padding: const EdgeInsets.all(18), children: [
              GlassSurface(
                padding: const EdgeInsets.all(22),
                tint: const Color(0x553C387A),
                child: Column(children: [
                  const Icon(Icons.sports_esports_rounded, size: 42, color: NexusColors.cyan),
                  const SizedBox(height: 12),
                  Text(title, style: const TextStyle(
                    fontSize: 24, fontWeight: FontWeight.w900)),
                  const SizedBox(height: 7),
                  Text((room['status'] as String).toUpperCase(),
                    style: const TextStyle(color: NexusColors.cyan,
                      fontSize: 10, letterSpacing: 2, fontWeight: FontWeight.w900)),
                  const SizedBox(height: 18),
                  const Text('KODE UNDANGAN',
                    style: TextStyle(color: NexusColors.muted, fontSize: 10,
                      letterSpacing: 2, fontWeight: FontWeight.w800)),
                  const SizedBox(height: 6),
                  SelectableText(code, style: const TextStyle(
                    fontSize: 27, letterSpacing: 5, fontWeight: FontWeight.w900)),
                  const SizedBox(height: 10),
                  OutlinedButton.icon(
                    onPressed: () => Clipboard.setData(ClipboardData(text: code)),
                    icon: const Icon(Icons.copy_rounded, size: 16),
                    label: const Text('SALIN KODE'),
                  ),
                ]),
              ),
              const SizedBox(height: 17),
              Row(children: [
                const Expanded(child: Text('PEMAIN DI RUANG',
                  style: TextStyle(color: NexusColors.cyan, letterSpacing: 2,
                    fontSize: 10, fontWeight: FontWeight.w900))),
                Text('${players.length}/${room['max_players']}',
                  style: const TextStyle(fontWeight: FontWeight.w900)),
              ]),
              const SizedBox(height: 10),
              GlassSurface(
                child: Column(children: List.generate(players.length, (index) {
                  final player = players[index];
                  final id = player['user_id'] as String;
                  return ListTile(
                    contentPadding: EdgeInsets.zero,
                    leading: CircleAvatar(
                      backgroundColor: NexusColors.violet.withValues(alpha: .25),
                      child: Text((index + 1).toString(),
                        style: const TextStyle(fontWeight: FontWeight.w900)),
                    ),
                    title: Text(names[id] as String? ?? 'Nexus Player'),
                    subtitle: Text('Seat ' + player['seat'].toString(),
                      style: const TextStyle(color: NexusColors.muted, fontSize: 11)),
                    trailing: id == _client.auth.currentUser?.id
                      ? const Text('KAMU', style: TextStyle(
                          color: NexusColors.cyan, fontSize: 9,
                          letterSpacing: 1, fontWeight: FontWeight.w900))
                      : null,
                  );
                })),
              ),
              const SizedBox(height: 14),
              OutlinedButton.icon(
                onPressed: _refresh,
                icon: const Icon(Icons.refresh_rounded),
                label: const Text('PERBARUI LOBBY'),
              ),
              const SizedBox(height: 10),
              const Text(
                'Lobby multiplayer sudah terhubung ke database. Mesin dan papan interaktif game akan ditambahkan setelah protokol tiap game diuji.',
                textAlign: TextAlign.center,
                style: TextStyle(color: NexusColors.muted, fontSize: 10, height: 1.45),
              ),
            ]);
          },
        ),
      ),
    ),
  );
}

class _GameInfo {
  const _GameInfo(this.title, this.key, this.subtitle, this.icon, this.accent, this.maxPlayers);
  final String title;
  final String key;
  final String subtitle;
  final IconData icon;
  final Color accent;
  final int maxPlayers;
}
