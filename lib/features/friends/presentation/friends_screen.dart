import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../../../theme/nexus_theme.dart';
import '../../../widgets/nexus_glass.dart';
import '../../chat/presentation/conversation_screen.dart';

class FriendsScreen extends StatefulWidget {
  const FriendsScreen({super.key});
  @override
  State<FriendsScreen> createState() => _FriendsScreenState();
}

class _FriendsScreenState extends State<FriendsScreen> {
  final _client = Supabase.instance.client;
  final _search = TextEditingController();
  int _tab = 0;
  String _query = '';
  bool _busy = false;
  late Future<List<Map<String, dynamic>>> _results = Future.value([]);
  late Future<List<Map<String, dynamic>>> _friends = _loadFriends();
  late Future<List<Map<String, dynamic>>> _incoming = _loadIncoming();
  String get _uid => _client.auth.currentUser!.id;

  @override
  void dispose() {
    _search.dispose();
    super.dispose();
  }

  Future<List<Map<String, dynamic>>> _loadFriends() async {
    final links = await _client.from('nexus_friend_requests')
      .select('sender_id,receiver_id')
      .eq('status', 'accepted')
      .or('sender_id.eq.$_uid,receiver_id.eq.$_uid')
      .limit(300);
    final ids = List<Map<String, dynamic>>.from(links).map((row) =>
      row['sender_id'] == _uid ? row['receiver_id'] as String : row['sender_id'] as String
    ).toSet().toList();
    if (ids.isEmpty) {
      return [];
    }
    final rows = await _client.from('nexus_profiles')
      .select('id,username,display_name,avatar_url,bio')
      .inFilter('id', ids)
      .order('username');
    return List<Map<String, dynamic>>.from(rows);
  }

  Future<List<Map<String, dynamic>>> _loadIncoming() async {
    final rows = await _client.from('nexus_friend_requests')
      .select('id,sender_id,created_at')
      .eq('receiver_id', _uid)
      .eq('status', 'pending')
      .order('created_at', ascending: false);
    final requests = List<Map<String, dynamic>>.from(rows);
    if (requests.isEmpty) {
      return [];
    }
    final ids = requests.map((row) => row['sender_id'] as String).toList();
    final profiles = await _client.from('nexus_profiles')
      .select('id,username,display_name,avatar_url,bio')
      .inFilter('id', ids);
    final byId = {for (final profile in profiles)
      profile['id'] as String: Map<String, dynamic>.from(profile)};
    return requests.map((row) => {
      ...row,
      'profile': byId[row['sender_id']] ?? <String, dynamic>{},
    }).toList();
  }

  Future<List<Map<String, dynamic>>> _findUsers() async {
    final found = await _client.from('nexus_profiles')
      .select('id,username,display_name,avatar_url,bio')
      .ilike('username', '%$_query%')
      .neq('id', _uid)
      .order('username')
      .limit(25);
    final profiles = List<Map<String, dynamic>>.from(found);
    if (profiles.isEmpty) {
      return [];
    }
    final rows = await _client.from('nexus_friend_requests')
      .select('id,sender_id,receiver_id,status')
      .or('sender_id.eq.$_uid,receiver_id.eq.$_uid')
      .limit(300);
    final links = List<Map<String, dynamic>>.from(rows);
    return profiles.map((profile) {
      final id = profile['id'] as String;
      final matching = links.where((row) =>
        (row['sender_id'] == _uid && row['receiver_id'] == id) ||
        (row['sender_id'] == id && row['receiver_id'] == _uid));
      return {
        ...profile,
        'relationship': matching.isEmpty ? null : matching.first,
      };
    }).toList();
  }

  Future<void> _runSearch() async {
    final value = _search.text.trim().toLowerCase();
    if (!RegExp(r'^[a-z0-9_.]{3,24}$').hasMatch(value)) {
      _message('Username harus 3–24 karakter dan hanya berisi huruf, angka, titik, atau garis bawah.');
      return;
    }
    setState(() {
      _query = value;
      _busy = true;
      _results = _findUsers();
    });
    try {
      await _results;
    } catch (_) {
      if (mounted) {
        _message('Pencarian gagal. Periksa koneksi lalu coba lagi.');
      }
    } finally {
      if (mounted) {
        setState(() => _busy = false);
      }
    }
  }

  void _refresh() {
    setState(() {
      _friends = _loadFriends();
      _incoming = _loadIncoming();
      _results = _query.isEmpty ? Future.value([]) : _findUsers();
    });
  }

  Future<void> _sendRequest(String id) async {
    try {
      await _client.from('nexus_friend_requests').insert({
        'sender_id': _uid,
        'receiver_id': id,
        'status': 'pending',
      });
      _message('Permintaan pertemanan dikirim.');
      _refresh();
    } on PostgrestException catch (error) {
      _message(error.code == '23505'
        ? 'Permintaan untuk akun ini sudah pernah dibuat.'
        : 'Permintaan belum terkirim.');
    } catch (_) {
      _message('Permintaan belum terkirim. Coba lagi.');
    }
  }

  Future<void> _respond(String id, bool accept) async {
    try {
      if (accept) {
        await _client.from('nexus_friend_requests')
          .update({'status': 'accepted'})
          .eq('id', id)
          .eq('receiver_id', _uid)
          .eq('status', 'pending');
      } else {
        await _client.from('nexus_friend_requests')
          .delete()
          .eq('id', id)
          .eq('receiver_id', _uid)
          .eq('status', 'pending');
      }
      _message(accept ? 'Teman berhasil ditambahkan.' : 'Permintaan ditolak.');
      _refresh();
    } catch (_) {
      _message('Permintaan tidak dapat diperbarui.');
    }
  }

  Future<void> _openChat(String id) async {
    try {
      final result = await _client.rpc(
        'nexus_create_direct_conversation',
        params: {'other_user': id},
      );
      if (!mounted) {
        return;
      }
      await Navigator.of(context).push(MaterialPageRoute(
        builder: (_) => ConversationScreen(
          conversationId: result.toString(),
          title: 'Percakapan',
        ),
      ));
    } catch (_) {
      _message('Chat hanya tersedia setelah permintaan pertemanan diterima.');
    }
  }

  void _message(String text) {
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(text)));
    }
  }

  Widget _avatar(Map<String, dynamic> profile) {
    final name = (profile['display_name'] as String?)?.trim();
    final username = profile['username'] as String? ?? 'nexus';
    final initial = (name == null || name.isEmpty ? username : name)[0].toUpperCase();
    final url = profile['avatar_url'] as String?;
    return CircleAvatar(
      radius: 22,
      backgroundColor: NexusColors.violet.withValues(alpha: .22),
      backgroundImage: url == null || url.isEmpty ? null : NetworkImage(url),
      child: url == null || url.isEmpty
        ? Text(initial, style: const TextStyle(fontWeight: FontWeight.w900))
        : null,
    );
  }

  Widget _person(Map<String, dynamic> profile, Widget action, {String? caption}) {
    final title = (profile['display_name'] as String?)?.trim();
    final username = profile['username'] as String? ?? 'unknown';
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 7),
      child: Row(children: [
        _avatar(profile),
        const SizedBox(width: 12),
        Expanded(child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(title == null || title.isEmpty ? username : title,
              maxLines: 1, overflow: TextOverflow.ellipsis,
              style: const TextStyle(fontWeight: FontWeight.w800)),
            const SizedBox(height: 3),
            Text(caption == null ? '@$username' : '@$username  •  $caption',
              maxLines: 1, overflow: TextOverflow.ellipsis,
              style: const TextStyle(color: NexusColors.muted, fontSize: 11)),
          ],
        )),
        const SizedBox(width: 8),
        action,
      ]),
    );
  }

  Widget _empty(IconData icon, String title, String detail) => Padding(
    padding: const EdgeInsets.symmetric(vertical: 28, horizontal: 8),
    child: Column(children: [
      Icon(icon, size: 34, color: NexusColors.violet),
      const SizedBox(height: 12),
      Text(title, textAlign: TextAlign.center,
        style: const TextStyle(fontWeight: FontWeight.w800)),
      const SizedBox(height: 5),
      Text(detail, textAlign: TextAlign.center,
        style: const TextStyle(color: NexusColors.muted, fontSize: 12, height: 1.4)),
    ]),
  );

  Widget _searchTab() => Column(children: [
    Row(children: [
      Expanded(child: TextField(
        controller: _search,
        textInputAction: TextInputAction.search,
        onSubmitted: (_) => _runSearch(),
        decoration: const InputDecoration(
          hintText: 'Cari username…',
          prefixIcon: Icon(Icons.search_rounded),
          isDense: true,
        ),
      )),
      const SizedBox(width: 8),
      SizedBox(
        height: 48,
        width: 52,
        child: FilledButton(
          onPressed: _busy ? null : _runSearch,
          style: FilledButton.styleFrom(
            backgroundColor: NexusColors.violet,
            padding: EdgeInsets.zero,
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(15)),
          ),
          child: _busy
            ? const SizedBox(width: 18, height: 18,
                child: CircularProgressIndicator(strokeWidth: 2))
            : const Icon(Icons.arrow_forward_rounded),
        ),
      ),
    ]),
    const SizedBox(height: 12),
    if (_query.isEmpty)
      _empty(Icons.alternate_email_rounded, 'Cari teman lewat username',
        'Masukkan minimal 3 karakter untuk menemukan akun NEXUS.')
    else
      FutureBuilder<List<Map<String, dynamic>>>(
        future: _results,
        builder: (context, snapshot) {
          if (snapshot.connectionState == ConnectionState.waiting) {
            return const Padding(padding: EdgeInsets.all(22),
              child: Center(child: CircularProgressIndicator()));
          }
          if (snapshot.hasError) {
            return _empty(Icons.cloud_off_rounded, 'Pencarian gagal',
              'Coba periksa koneksi lalu ulangi pencarian.');
          }
          final rows = snapshot.data ?? [];
          if (rows.isEmpty) {
            return _empty(Icons.person_search_rounded, 'Akun tidak ditemukan',
              'Coba username lain.');
          }
          return Column(children: rows.map((profile) {
            final relation = profile['relationship'] as Map<String, dynamic>?;
            final status = relation?['status'] as String?;
            final isSender = relation?['sender_id'] == _uid;
            Widget action;
            if (status == 'accepted') {
              action = IconButton(
                tooltip: 'Buka chat',
                onPressed: () => _openChat(profile['id'] as String),
                icon: const Icon(Icons.chat_bubble_rounded, color: NexusColors.cyan));
            } else if (status == 'pending') {
              action = Text(isSender ? 'Terkirim' : 'Menunggu',
                style: TextStyle(color: isSender ? NexusColors.muted : NexusColors.cyan,
                  fontSize: 11, fontWeight: FontWeight.w700));
            } else {
              action = IconButton(
                tooltip: 'Tambah teman',
                onPressed: () => _sendRequest(profile['id'] as String),
                icon: const Icon(Icons.person_add_alt_1_rounded, color: NexusColors.cyan));
            }
            return _person(profile, action);
          }).toList());
        },
      ),
  ]);

  Widget _friendsTab() => FutureBuilder<List<Map<String, dynamic>>>(
    future: _friends,
    builder: (context, snapshot) {
      if (snapshot.connectionState == ConnectionState.waiting) {
        return const Center(child: CircularProgressIndicator());
      }
      if (snapshot.hasError) {
        return _empty(Icons.cloud_off_rounded, 'Teman belum dapat dimuat',
          'Periksa koneksi lalu muat ulang.');
      }
      final rows = snapshot.data ?? [];
      if (rows.isEmpty) {
        return _empty(Icons.people_outline_rounded, 'Belum ada teman',
          'Cari akun lewat username untuk mulai terhubung.');
      }
      return Column(children: rows.map((profile) => _person(
        profile,
        IconButton(
          tooltip: 'Buka chat',
          onPressed: () => _openChat(profile['id'] as String),
          icon: const Icon(Icons.chat_bubble_rounded, color: NexusColors.cyan)),
        caption: 'Teman',
      )).toList());
    },
  );

  Widget _incomingTab() => FutureBuilder<List<Map<String, dynamic>>>(
    future: _incoming,
    builder: (context, snapshot) {
      if (snapshot.connectionState == ConnectionState.waiting) {
        return const Center(child: CircularProgressIndicator());
      }
      if (snapshot.hasError) {
        return _empty(Icons.cloud_off_rounded, 'Permintaan belum dapat dimuat',
          'Coba muat ulang halaman.');
      }
      final rows = snapshot.data ?? [];
      if (rows.isEmpty) {
        return _empty(Icons.mark_email_read_outlined, 'Tidak ada permintaan masuk',
          'Permintaan pertemanan baru akan muncul di sini.');
      }
      return Column(children: rows.map((row) {
        final profile = Map<String, dynamic>.from(row['profile'] as Map);
        return _person(profile, Row(mainAxisSize: MainAxisSize.min, children: [
          IconButton(
            tooltip: 'Terima',
            onPressed: () => _respond(row['id'] as String, true),
            icon: const Icon(Icons.check_circle_rounded, color: NexusColors.cyan)),
          IconButton(
            tooltip: 'Tolak',
            onPressed: () => _respond(row['id'] as String, false),
            icon: const Icon(Icons.close_rounded, color: NexusColors.muted)),
        ]), caption: 'Ingin berteman');
      }).toList());
    },
  );

  @override
  Widget build(BuildContext context) {
    const tabs = ['Cari', 'Teman', 'Masuk'];
    return ListView(
      padding: const EdgeInsets.fromLTRB(18, 10, 18, 28),
      children: [
        const NexusSectionTitle(
          title: 'Friends',
          subtitle: 'Temukan orang, terima permintaan, dan lanjutkan percakapan.',
        ),
        const SizedBox(height: 20),
        Row(children: List.generate(3, (index) {
          final selected = _tab == index;
          return Expanded(
            child: Padding(
              padding: EdgeInsets.only(right: index == 2 ? 0 : 8),
              child: InkWell(
                borderRadius: BorderRadius.circular(14),
                onTap: () => setState(() => _tab = index),
                child: AnimatedContainer(
                  duration: const Duration(milliseconds: 180),
                  padding: const EdgeInsets.symmetric(vertical: 12),
                  decoration: BoxDecoration(
                    color: selected ? NexusColors.violet.withValues(alpha: .26)
                      : Colors.white.withValues(alpha: .035),
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(color: selected ? NexusColors.violet : NexusColors.border),
                  ),
                  child: Center(child: Text(tabs[index], style: TextStyle(
                    fontSize: 12, fontWeight: FontWeight.w800,
                    color: selected ? Colors.white : NexusColors.muted))),
                ),
              ),
            ),
          );
        })),
        const SizedBox(height: 16),
        GlassSurface(
          padding: const EdgeInsets.all(16),
          child: _tab == 0 ? _searchTab() : _tab == 1 ? _friendsTab() : _incomingTab(),
        ),
        Align(
          alignment: Alignment.centerRight,
          child: TextButton.icon(
            onPressed: _refresh,
            icon: const Icon(Icons.refresh_rounded, size: 17),
            label: const Text('Muat ulang'),
          ),
        ),
      ],
    );
  }
}
