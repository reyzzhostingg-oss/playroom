import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../../../theme/nexus_theme.dart';
import '../../../widgets/nexus_glass.dart';
import '../../chat/presentation/conversation_screen.dart';

class GroupsChannelsScreen extends StatefulWidget {
  const GroupsChannelsScreen({super.key});

  @override
  State<GroupsChannelsScreen> createState() => _GroupsChannelsScreenState();
}

class _GroupsChannelsScreenState extends State<GroupsChannelsScreen> {
  final _client = Supabase.instance.client;
  late Future<Map<String, List<Map<String, dynamic>>>> _future = _load();
  int _tab = 0;
  bool _working = false;
  String get _uid => _client.auth.currentUser!.id;

  Future<Map<String, List<Map<String, dynamic>>>> _load() async {
    final memberships = await _client
        .from('nexus_members')
        .select('conversation_id,role,nexus_conversations!inner(id,kind,title,description,created_by,created_at)')
        .eq('user_id', _uid)
        .order('created_at', referencedTable: 'nexus_conversations', ascending: false)
        .limit(150);
    final memberRows = List<Map<String, dynamic>>.from(memberships);
    final groups = <Map<String, dynamic>>[];
    final joinedChannels = <Map<String, dynamic>>[];
    final joinedIds = <String>{};
    for (final row in memberRows) {
      final item = Map<String, dynamic>.from(row['nexus_conversations'] as Map);
      item['my_role'] = row['role'];
      joinedIds.add(item['id'] as String);
      if (item['kind'] == 'group') {
        groups.add(item);
      } else if (item['kind'] == 'channel') {
        joinedChannels.add(item);
      }
    }
    final channelRows = await _client
        .from('nexus_conversations')
        .select('id,kind,title,description,created_by,created_at')
        .eq('kind', 'channel')
        .order('created_at', ascending: false)
        .limit(100);
    final channels = List<Map<String, dynamic>>.from(channelRows).map((row) {
      return {
        ...row,
        'joined': joinedIds.contains(row['id']),
      };
    }).toList();
    for (final joined in joinedChannels) {
      final index = channels.indexWhere((row) => row['id'] == joined['id']);
      if (index >= 0) {
        channels[index] = {...channels[index], 'my_role': joined['my_role'], 'joined': true};
      }
    }
    return {'groups': groups, 'channels': channels};
  }

  void _refresh() {
    setState(() => _future = _load());
  }

  void _message(String value) {
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(value)));
    }
  }

  Future<void> _createGroup() async {
    final controller = TextEditingController();
    final name = await showDialog<String>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Buat grup'),
        content: TextField(
          controller: controller,
          maxLength: 60,
          autofocus: true,
          decoration: const InputDecoration(
            labelText: 'Nama grup',
            prefixIcon: Icon(Icons.groups_rounded),
          ),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context), child: const Text('BATAL')),
          FilledButton(
            onPressed: () => Navigator.pop(context, controller.text.trim()),
            child: const Text('BUAT GRUP'),
          ),
        ],
      ),
    );
    controller.dispose();
    if (name == null || !mounted) {
      return;
    }
    if (name.length < 2 || name.length > 60) {
      _message('Nama grup harus 2–60 karakter.');
      return;
    }
    setState(() => _working = true);
    try {
      final id = await _client.rpc('nexus_create_group', params: {
        'group_name': name,
      });
      _message('Grup berhasil dibuat.');
      _refresh();
      await _openConversation(id.toString(), name);
    } catch (_) {
      _message('Grup belum dapat dibuat. Coba lagi.');
    } finally {
      if (mounted) {
        setState(() => _working = false);
      }
    }
  }

  Future<void> _createChannel() async {
    final titleController = TextEditingController();
    final descriptionController = TextEditingController();
    final values = await showDialog<List<String>>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Buat channel publik'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(
              controller: titleController,
              maxLength: 80,
              decoration: const InputDecoration(labelText: 'Nama channel'),
            ),
            const SizedBox(height: 8),
            TextField(
              controller: descriptionController,
              maxLength: 280,
              maxLines: 3,
              decoration: const InputDecoration(
                labelText: 'Deskripsi',
                alignLabelWithHint: true,
              ),
            ),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context), child: const Text('BATAL')),
          FilledButton(
            onPressed: () => Navigator.pop(context, [
              titleController.text.trim(),
              descriptionController.text.trim(),
            ]),
            child: const Text('BUAT CHANNEL'),
          ),
        ],
      ),
    );
    titleController.dispose();
    descriptionController.dispose();
    if (values == null || !mounted) {
      return;
    }
    final title = values[0];
    final description = values[1];
    if (title.length < 3 || title.length > 80 || description.length > 280) {
      _message('Nama channel 3–80 karakter, deskripsi maksimal 280 karakter.');
      return;
    }
    setState(() => _working = true);
    try {
      final id = await _client.rpc('nexus_create_public_channel', params: {
        'p_title': title,
        'p_description': description,
      });
      _message('Channel publik berhasil dibuat.');
      _refresh();
      await _openConversation(id.toString(), title);
    } catch (_) {
      _message('Channel belum dapat dibuat. Coba lagi.');
    } finally {
      if (mounted) {
        setState(() => _working = false);
      }
    }
  }

  Future<void> _joinChannel(String id) async {
    setState(() => _working = true);
    try {
      await _client.from('nexus_members').insert({
        'conversation_id': id,
        'user_id': _uid,
        'role': 'member',
      });
      _message('Berhasil bergabung dengan channel.');
      _refresh();
    } on PostgrestException catch (error) {
      _message(error.code == '23505'
          ? 'Kamu sudah menjadi anggota channel.'
          : 'Tidak dapat bergabung ke channel.');
    } catch (_) {
      _message('Tidak dapat bergabung ke channel. Coba lagi.');
    } finally {
      if (mounted) {
        setState(() => _working = false);
      }
    }
  }

  Future<void> _inviteFriend(String conversationId) async {
    final controller = TextEditingController();
    final username = await showDialog<String>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Undang teman'),
        content: TextField(
          controller: controller,
          autocorrect: false,
          textCapitalization: TextCapitalization.none,
          decoration: const InputDecoration(
            prefixText: '@',
            labelText: 'Username teman',
          ),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context), child: const Text('BATAL')),
          FilledButton(
            onPressed: () => Navigator.pop(context, controller.text.trim().toLowerCase()),
            child: const Text('CARI & UNDANG'),
          ),
        ],
      ),
    );
    controller.dispose();
    if (username == null || !mounted) {
      return;
    }
    if (!RegExp(r'^[a-z0-9_.]{3,24}$').hasMatch(username)) {
      _message('Username tidak valid.');
      return;
    }
    setState(() => _working = true);
    try {
      final profile = await _client
          .from('nexus_profiles')
          .select('id,username')
          .eq('username', username)
          .maybeSingle();
      if (!mounted) {
        return;
      }
      if (profile == null) {
        _message('Username tidak ditemukan.');
        return;
      }
      await _client.rpc('nexus_add_group_member', params: {
        'p_conversation_id': conversationId,
        'p_target_user_id': profile['id'],
      });
      _message('@$username berhasil diundang.');
      _refresh();
    } on PostgrestException catch (error) {
      final message = error.message.toLowerCase();
      _message(message.contains('friendship')
          ? 'Kalian harus sudah saling menerima permintaan teman.'
          : message.contains('only_group_owner')
              ? 'Hanya pemilik grup yang bisa mengundang anggota.'
              : 'Undangan belum berhasil dikirim.');
    } catch (_) {
      _message('Undangan belum berhasil dikirim. Coba lagi.');
    } finally {
      if (mounted) {
        setState(() => _working = false);
      }
    }
  }

  Future<void> _openConversation(String id, String title) async {
    await Navigator.of(context).push(MaterialPageRoute(
      builder: (_) => ConversationScreen(conversationId: id, title: title),
    ));
    if (mounted) {
      _refresh();
    }
  }

  Widget _tabs() {
    const labels = ['Grup saya', 'Channel publik'];
    return Row(
      children: List.generate(labels.length, (index) {
        final selected = _tab == index;
        return Expanded(
          child: Padding(
            padding: EdgeInsets.only(right: index == 0 ? 8 : 0),
            child: InkWell(
              borderRadius: BorderRadius.circular(14),
              onTap: () => setState(() => _tab = index),
              child: AnimatedContainer(
                duration: const Duration(milliseconds: 180),
                padding: const EdgeInsets.symmetric(vertical: 12),
                decoration: BoxDecoration(
                  color: selected
                      ? NexusColors.violet.withValues(alpha: .25)
                      : Colors.white.withValues(alpha: .035),
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(
                    color: selected ? NexusColors.violet : NexusColors.border,
                  ),
                ),
                child: Center(
                  child: Text(labels[index], style: TextStyle(
                    color: selected ? Colors.white : NexusColors.muted,
                    fontSize: 11,
                    fontWeight: FontWeight.w800,
                  )),
                ),
              ),
            ),
          ),
        );
      }),
    );
  }

  Widget _listItem(Map<String, dynamic> item, {required bool isGroup}) {
    final id = item['id'] as String;
    final title = item['title'] as String? ?? 'NEXUS';
    final description = item['description'] as String? ?? '';
    final joined = isGroup || item['joined'] == true;
    final role = item['my_role'] as String?;
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: GlassSurface(
        padding: const EdgeInsets.all(14),
        radius: 19,
        child: Row(
          children: [
            Container(
              width: 46,
              height: 46,
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(15),
                color: NexusColors.violet.withValues(alpha: .18),
                border: Border.all(color: NexusColors.violet.withValues(alpha: .3)),
              ),
              child: Icon(
                isGroup ? Icons.groups_rounded : Icons.campaign_rounded,
                color: NexusColors.cyan,
              ),
            ),
            const SizedBox(width: 11),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(title, maxLines: 1, overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 13)),
                  if (description.isNotEmpty) ...[
                    const SizedBox(height: 4),
                    Text(description, maxLines: 2, overflow: TextOverflow.ellipsis,
                      style: const TextStyle(color: NexusColors.muted, fontSize: 10, height: 1.3)),
                  ],
                  if (role != null) ...[
                    const SizedBox(height: 5),
                    Text(role.toUpperCase(), style: const TextStyle(
                      color: NexusColors.cyan, fontSize: 8, letterSpacing: 1.3,
                      fontWeight: FontWeight.w900,
                    )),
                  ],
                ],
              ),
            ),
            const SizedBox(width: 4),
            if (!joined)
              IconButton(
                tooltip: 'Gabung channel',
                onPressed: _working ? null : () => _joinChannel(id),
                icon: const Icon(Icons.add_circle_outline_rounded, color: NexusColors.cyan),
              )
            else if (isGroup && role == 'owner')
              IconButton(
                tooltip: 'Undang teman',
                onPressed: _working ? null : () => _inviteFriend(id),
                icon: const Icon(Icons.person_add_alt_1_rounded, color: NexusColors.cyan),
              ),
            IconButton(
              tooltip: joined ? 'Buka percakapan' : 'Lihat channel',
              onPressed: joined
                  ? () => _openConversation(id, title)
                  : () => _joinChannel(id),
              icon: const Icon(Icons.chevron_right_rounded),
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.fromLTRB(18, 10, 18, 28),
      children: [
        NexusSectionTitle(
          title: 'Groups & Channels',
          subtitle: 'Bangun grup pribadi dan temukan channel publik NEXUS.',
          trailing: PopupMenuButton<String>(
            tooltip: 'Buat',
            onSelected: (value) {
              if (value == 'group') {
                _createGroup();
              } else {
                _createChannel();
              }
            },
            itemBuilder: (context) => const [
              PopupMenuItem(value: 'group', child: Text('Buat grup')),
              PopupMenuItem(value: 'channel', child: Text('Buat channel')),
            ],
            child: Container(
              width: 42,
              height: 42,
              decoration: BoxDecoration(
                color: NexusColors.violet.withValues(alpha: .22),
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: NexusColors.violet.withValues(alpha: .5)),
              ),
              child: const Icon(Icons.add_rounded, color: NexusColors.cyan),
            ),
          ),
        ),
        const SizedBox(height: 19),
        GlassSurface(
          tint: const Color(0x553C3578),
          child: const Row(
            children: [
              Icon(Icons.hub_rounded, color: NexusColors.cyan, size: 26),
              SizedBox(width: 12),
              Expanded(
                child: Text('Tempat diskusi bersama teman dan komunitas',
                  style: TextStyle(fontWeight: FontWeight.w800, fontSize: 12)),
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        _tabs(),
        const SizedBox(height: 14),
        Row(
          children: [
            const Expanded(child: Text('DAFTAR RUANG',
              style: TextStyle(color: NexusColors.cyan, letterSpacing: 1.6,
                fontSize: 9, fontWeight: FontWeight.w900))),
            IconButton(
              tooltip: 'Muat ulang',
              onPressed: _refresh,
              icon: const Icon(Icons.refresh_rounded, color: NexusColors.muted),
            ),
          ],
        ),
        FutureBuilder<Map<String, List<Map<String, dynamic>>>>(
          future: _future,
          builder: (context, snapshot) {
            if (snapshot.connectionState == ConnectionState.waiting) {
              return const Padding(
                padding: EdgeInsets.all(25),
                child: Center(child: CircularProgressIndicator()),
              );
            }
            if (snapshot.hasError) {
              return GlassSurface(
                child: Column(
                  children: [
                    const Text('Ruang belum dapat dimuat.',
                      style: TextStyle(fontWeight: FontWeight.w800)),
                    TextButton(onPressed: _refresh, child: const Text('COBA LAGI')),
                  ],
                ),
              );
            }
            final data = snapshot.data!;
            final items = _tab == 0 ? data['groups']! : data['channels']!;
            if (items.isEmpty) {
              return GlassSurface(
                padding: const EdgeInsets.all(24),
                child: Column(
                  children: [
                    Icon(_tab == 0 ? Icons.groups_rounded : Icons.campaign_rounded,
                      color: NexusColors.violet, size: 35),
                    const SizedBox(height: 10),
                    Text(_tab == 0 ? 'Belum punya grup' : 'Belum ada channel',
                      style: const TextStyle(fontWeight: FontWeight.w900)),
                    const SizedBox(height: 5),
                    Text(
                      _tab == 0
                          ? 'Buat grup baru dan undang temanmu.'
                          : 'Channel publik akan tampil di sini.',
                      textAlign: TextAlign.center,
                      style: const TextStyle(color: NexusColors.muted, fontSize: 11),
                    ),
                  ],
                ),
              );
            }
            return Column(
              children: items.map((item) => _listItem(item, isGroup: _tab == 0)).toList(),
            );
          },
        ),
      ],
    );
  }
}
