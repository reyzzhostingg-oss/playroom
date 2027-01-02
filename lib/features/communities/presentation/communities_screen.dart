import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../../../theme/nexus_theme.dart';
import '../../../widgets/nexus_glass.dart';

class CommunitiesScreen extends StatefulWidget {
  const CommunitiesScreen({super.key});

  @override
  State<CommunitiesScreen> createState() => _CommunitiesScreenState();
}

class _CommunitiesScreenState extends State<CommunitiesScreen> {
  final _client = Supabase.instance.client;
  late Future<List<Map<String, dynamic>>> _future = _load();
  bool _working = false;

  Future<List<Map<String, dynamic>>> _load() async {
    final rows = await _client
        .from('nexus_communities')
        .select('id,name,slug,description,avatar_url,is_public,created_by,created_at')
        .eq('is_public', true)
        .order('created_at', ascending: false)
        .limit(100);
    final communities = List<Map<String, dynamic>>.from(rows);
    if (communities.isEmpty) {
      return [];
    }
    final ids = communities.map((row) => row['id'] as String).toList();
    final memberships = await _client
        .from('nexus_community_members')
        .select('community_id,role')
        .eq('user_id', _client.auth.currentUser!.id)
        .inFilter('community_id', ids);
    final roles = {
      for (final row in memberships)
        row['community_id'] as String: row['role'] as String,
    };
    return communities.map((row) => {
      ...row,
      'my_role': roles[row['id']],
    }).toList();
  }

  void _refresh() {
    setState(() => _future = _load());
  }

  Future<void> _createCommunity() async {
    final nameController = TextEditingController();
    final descriptionController = TextEditingController();
    final values = await showDialog<List<String>>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Buat komunitas'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(
              controller: nameController,
              maxLength: 60,
              decoration: const InputDecoration(labelText: 'Nama komunitas'),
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
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text('BATAL'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, [
              nameController.text.trim(),
              descriptionController.text.trim(),
            ]),
            child: const Text('BUAT'),
          ),
        ],
      ),
    );
    nameController.dispose();
    descriptionController.dispose();
    if (values == null || !mounted) {
      return;
    }
    final name = values[0];
    final description = values[1];
    if (name.length < 3 || name.length > 60 || description.length > 280) {
      _message('Nama 3–60 karakter dan deskripsi maksimal 280 karakter.');
      return;
    }
    var slug = name.toLowerCase().replaceAll(RegExp(r'[^a-z0-9]+'), '-');
    slug = slug.replaceAll(RegExp(r'^-+|-+$'), '');
    if (slug.isEmpty || slug.length > 70) {
      _message('Nama komunitas menghasilkan slug yang tidak valid.');
      return;
    }
    setState(() => _working = true);
    try {
      await _client.rpc('nexus_create_community', params: {
        'p_name': name,
        'p_slug': slug,
        'p_description': description,
      });
      _message('Komunitas berhasil dibuat.');
      _refresh();
    } on PostgrestException catch (error) {
      _message(error.code == '23505'
          ? 'Nama/slug komunitas sudah digunakan.'
          : 'Komunitas belum dapat dibuat.');
    } catch (_) {
      _message('Komunitas belum dapat dibuat. Coba lagi.');
    } finally {
      if (mounted) {
        setState(() => _working = false);
      }
    }
  }

  Future<void> _join(String id) async {
    setState(() => _working = true);
    try {
      await _client.rpc('nexus_join_community', params: {
        'p_community_id': id,
      });
      _message('Berhasil bergabung dengan komunitas.');
      _refresh();
    } catch (_) {
      _message('Tidak dapat bergabung. Coba lagi.');
    } finally {
      if (mounted) {
        setState(() => _working = false);
      }
    }
  }

  Future<void> _leave(String id) async {
    setState(() => _working = true);
    try {
      final response = await _client.rpc('nexus_leave_community', params: {
        'p_community_id': id,
      });
      final result = Map<String, dynamic>.from(response as Map);
      if (result['success'] == true) {
        _message('Kamu sudah keluar dari komunitas.');
      } else {
        _message('Pemilik komunitas tidak dapat keluar sebelum kepemilikan dialihkan.');
      }
      _refresh();
    } catch (_) {
      _message('Tidak dapat keluar dari komunitas.');
    } finally {
      if (mounted) {
        setState(() => _working = false);
      }
    }
  }

  void _message(String value) {
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(value)),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.fromLTRB(18, 10, 18, 30),
      children: [
        NexusSectionTitle(
          title: 'Communities',
          subtitle: 'Temukan ruang publik dan bangun komunitasmu sendiri.',
          trailing: IconButton.filled(
            tooltip: 'Buat komunitas',
            onPressed: _working ? null : _createCommunity,
            style: IconButton.styleFrom(
              backgroundColor: NexusColors.violet,
            ),
            icon: const Icon(Icons.add_rounded),
          ),
        ),
        const SizedBox(height: 18),
        const GlassSurface(
          tint: Color(0x553D3678),
          child: Row(
            children: [
              Icon(Icons.public_rounded, color: NexusColors.cyan, size: 26),
              SizedBox(width: 12),
              Expanded(
                child: Text(
                  'Komunitas publik NEXUS',
                  style: TextStyle(fontWeight: FontWeight.w900),
                ),
              ),
              Text(
                'DISCOVER',
                style: TextStyle(
                  color: NexusColors.cyan,
                  letterSpacing: 1.5,
                  fontSize: 9,
                  fontWeight: FontWeight.w900,
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),
        FutureBuilder<List<Map<String, dynamic>>>(
          future: _future,
          builder: (context, snapshot) {
            if (snapshot.connectionState == ConnectionState.waiting) {
              return const Padding(
                padding: EdgeInsets.all(28),
                child: Center(child: CircularProgressIndicator()),
              );
            }
            if (snapshot.hasError) {
              return GlassSurface(
                child: Column(
                  children: [
                    const Icon(Icons.cloud_off_rounded,
                        color: NexusColors.muted, size: 34),
                    const SizedBox(height: 9),
                    const Text('Komunitas belum dapat dimuat.'),
                    TextButton(
                      onPressed: _refresh,
                      child: const Text('MUAT ULANG'),
                    ),
                  ],
                ),
              );
            }
            final communities = snapshot.data ?? [];
            if (communities.isEmpty) {
              return const GlassSurface(
                padding: EdgeInsets.all(25),
                child: Column(
                  children: [
                    Icon(Icons.groups_rounded,
                        size: 38, color: NexusColors.violet),
                    SizedBox(height: 11),
                    Text('Belum ada komunitas publik',
                        style: TextStyle(fontWeight: FontWeight.w900)),
                    SizedBox(height: 5),
                    Text(
                      'Buat komunitas pertama atau coba lagi nanti.',
                      textAlign: TextAlign.center,
                      style: TextStyle(
                        color: NexusColors.muted,
                        fontSize: 11,
                      ),
                    ),
                  ],
                ),
              );
            }
            return Column(
              children: communities.map((community) {
                final role = community['my_role'] as String?;
                final id = community['id'] as String;
                final slug = community['slug'] as String;
                final description = community['description'] as String?;
                return Padding(
                  padding: const EdgeInsets.only(bottom: 10),
                  child: GlassSurface(
                    padding: const EdgeInsets.all(15),
                    radius: 20,
                    child: Row(
                      children: [
                        Container(
                          width: 46,
                          height: 46,
                          decoration: BoxDecoration(
                            borderRadius: BorderRadius.circular(15),
                            gradient: const LinearGradient(
                              colors: [NexusColors.violet, NexusColors.blue],
                            ),
                          ),
                          child: const Icon(Icons.hub_rounded,
                              color: Colors.white),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                community['name'] as String,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  fontWeight: FontWeight.w900,
                                ),
                              ),
                              const SizedBox(height: 4),
                              Text(
                                description == null || description.isEmpty
                                    ? '@$slug'
                                    : description,
                                maxLines: 2,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  color: NexusColors.muted,
                                  fontSize: 10,
                                  height: 1.3,
                                ),
                              ),
                              if (role != null) ...[
                                const SizedBox(height: 5),
                                Text(
                                  role.toUpperCase(),
                                  style: const TextStyle(
                                    color: NexusColors.cyan,
                                    fontSize: 9,
                                    letterSpacing: 1.3,
                                    fontWeight: FontWeight.w900,
                                  ),
                                ),
                              ],
                            ],
                          ),
                        ),
                        const SizedBox(width: 5),
                        if (role == null)
                          IconButton(
                            tooltip: 'Gabung',
                            onPressed: _working ? null : () => _join(id),
                            icon: const Icon(
                              Icons.person_add_alt_1_rounded,
                              color: NexusColors.cyan,
                            ),
                          )
                        else if (role == 'member')
                          IconButton(
                            tooltip: 'Keluar komunitas',
                            onPressed: _working ? null : () => _leave(id),
                            icon: const Icon(
                              Icons.logout_rounded,
                              color: NexusColors.muted,
                            ),
                          )
                        else
                          const Icon(Icons.verified_rounded,
                              color: NexusColors.cyan, size: 20),
                        IconButton(
                          tooltip: 'Buka komunitas',
                          onPressed: () {
                            Navigator.of(context).push(MaterialPageRoute(
                              builder: (_) =>
                                  CommunityDetailScreen(communityId: id),
                            ));
                          },
                          icon: const Icon(Icons.chevron_right_rounded),
                        ),
                      ],
                    ),
                  ),
                );
              }).toList(),
            );
          },
        ),
        Align(
          alignment: Alignment.centerRight,
          child: TextButton.icon(
            onPressed: _refresh,
            icon: const Icon(Icons.refresh_rounded),
            label: const Text('MUAT ULANG'),
          ),
        ),
      ],
    );
  }
}

class CommunityDetailScreen extends StatefulWidget {
  const CommunityDetailScreen({super.key, required this.communityId});

  final String communityId;

  @override
  State<CommunityDetailScreen> createState() => _CommunityDetailScreenState();
}

class _CommunityDetailScreenState extends State<CommunityDetailScreen> {
  final _client = Supabase.instance.client;
  final _postController = TextEditingController();
  late Future<Map<String, dynamic>> _future = _load();
  bool _posting = false;

  Future<Map<String, dynamic>> _load() async {
    final community = await _client
        .from('nexus_communities')
        .select('id,name,slug,description,created_by,is_public')
        .eq('id', widget.communityId)
        .single();
    final posts = await _client
        .from('nexus_community_posts')
        .select('id,author_id,body,created_at')
        .eq('community_id', widget.communityId)
        .order('created_at', ascending: false)
        .limit(50);
    final postRows = List<Map<String, dynamic>>.from(posts);
    final ids = postRows.map((post) => post['author_id'] as String).toSet().toList();
    final profiles = ids.isEmpty
        ? <Map<String, dynamic>>[]
        : List<Map<String, dynamic>>.from(await _client
            .from('nexus_profiles')
            .select('id,username,display_name')
            .inFilter('id', ids));
    final byId = {
      for (final profile in profiles)
        profile['id'] as String: profile,
    };
    final membership = await _client
        .from('nexus_community_members')
        .select('role')
        .eq('community_id', widget.communityId)
        .eq('user_id', _client.auth.currentUser!.id)
        .maybeSingle();
    return {
      'community': Map<String, dynamic>.from(community),
      'posts': postRows.map((post) => {
        ...post,
        'author': byId[post['author_id']] ?? <String, dynamic>{},
      }).toList(),
      'role': membership?['role'] as String?,
    };
  }

  void _refresh() {
    setState(() => _future = _load());
  }

  Future<void> _publish() async {
    final body = _postController.text.trim();
    if (body.isEmpty || body.length > 2000) {
      _message('Posting harus berisi 1–2000 karakter.');
      return;
    }
    setState(() => _posting = true);
    try {
      await _client.from('nexus_community_posts').insert({
        'community_id': widget.communityId,
        'author_id': _client.auth.currentUser!.id,
        'body': body,
      });
      _postController.clear();
      _message('Posting berhasil diterbitkan.');
      _refresh();
    } catch (_) {
      _message('Posting hanya tersedia untuk anggota komunitas.');
    } finally {
      if (mounted) {
        setState(() => _posting = false);
      }
    }
  }

  void _message(String text) {
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(text)),
      );
    }
  }

  @override
  void dispose() {
    _postController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.transparent,
      appBar: AppBar(title: const Text('Community')),
      body: NexusBackdrop(
        child: SafeArea(
          top: false,
          child: FutureBuilder<Map<String, dynamic>>(
            future: _future,
            builder: (context, snapshot) {
              if (snapshot.connectionState == ConnectionState.waiting) {
                return const Center(child: CircularProgressIndicator());
              }
              if (snapshot.hasError || !snapshot.hasData) {
                return Center(
                  child: TextButton(
                    onPressed: _refresh,
                    child: const Text('Komunitas gagal dimuat • Coba lagi'),
                  ),
                );
              }
              final communityData =
                  snapshot.data!['community'] as Map<String, dynamic>;
              final posts = snapshot.data!['posts'] as List<Map<String, dynamic>>;
              final role = snapshot.data!['role'] as String?;
              final canPost = role != null;
              final communitySlug = communityData['slug'] as String;
              final roleLabel = role?.toUpperCase() ?? '';
              return Column(
                children: [
                  Expanded(
                    child: ListView(
                      padding: const EdgeInsets.fromLTRB(18, 12, 18, 22),
                      children: [
                        GlassSurface(
                          tint: const Color(0x553F367E),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const Text(
                                'NEXUS COMMUNITY',
                                style: TextStyle(
                                  color: NexusColors.cyan,
                                  letterSpacing: 1.8,
                                  fontWeight: FontWeight.w900,
                                  fontSize: 9,
                                ),
                              ),
                              const SizedBox(height: 10),
                              Text(
                                communityData['name'] as String,
                                style: const TextStyle(
                                  fontSize: 23,
                                  fontWeight: FontWeight.w900,
                                ),
                              ),
                              const SizedBox(height: 7),
                              Text(
                                communityData['description'] as String? ?? '',
                                style: const TextStyle(
                                  color: NexusColors.muted,
                                  fontSize: 12,
                                  height: 1.4,
                                ),
                              ),
                              const SizedBox(height: 10),
                              Text(
                                '@$communitySlug',
                                style: const TextStyle(
                                  color: NexusColors.cyan,
                                  fontSize: 11,
                                  fontWeight: FontWeight.w800,
                                ),
                              ),
                              if (role == null) ...[
                                const SizedBox(height: 12),
                                FilledButton.icon(
                                  onPressed: _posting ? null : () async {
                                    try {
                                      await _client.rpc(
                                        'nexus_join_community',
                                        params: {
                                          'p_community_id': widget.communityId,
                                        },
                                      );
                                      _message('Berhasil bergabung.');
                                      _refresh();
                                    } catch (_) {
                                      _message('Tidak dapat bergabung.');
                                    }
                                  },
                                  icon: const Icon(Icons.group_add_rounded),
                                  label: const Text('GABUNG KOMUNITAS'),
                                ),
                              ] else ...[
                                const SizedBox(height: 8),
                                Text(
                                  'ANGGOTA • $roleLabel',
                                  style: const TextStyle(
                                    color: NexusColors.cyan,
                                    fontSize: 9,
                                    letterSpacing: 1.3,
                                    fontWeight: FontWeight.w900,
                                  ),
                                ),
                              ],
                            ],
                          ),
                        ),
                        const SizedBox(height: 17),
                        const Text(
                          'POSTING TERBARU',
                          style: TextStyle(
                            color: NexusColors.cyan,
                            fontSize: 10,
                            letterSpacing: 1.7,
                            fontWeight: FontWeight.w900,
                          ),
                        ),
                        const SizedBox(height: 10),
                        if (posts.isEmpty)
                          const GlassSurface(
                            child: Text(
                              'Belum ada posting. Jadilah yang pertama membagikan sesuatu.',
                              style: TextStyle(
                                color: NexusColors.muted,
                                fontSize: 12,
                              ),
                            ),
                          )
                        else
                          ...posts.map((post) {
                            final author =
                                post['author'] as Map<String, dynamic>;
                            final name = author['display_name'] as String? ??
                                author['username'] as String? ??
                                'Nexus User';
                            final username =
                                author['username'] as String? ?? 'nexus';
                            return Padding(
                              padding: const EdgeInsets.only(bottom: 10),
                              child: GlassSurface(
                                child: Column(
                                  crossAxisAlignment:
                                      CrossAxisAlignment.start,
                                  children: [
                                    Text(name,
                                        style: const TextStyle(
                                            fontWeight: FontWeight.w900)),
                                    const SizedBox(height: 2),
                                    Text('@$username',
                                        style: const TextStyle(
                                          color: NexusColors.muted,
                                          fontSize: 10,
                                        )),
                                    const SizedBox(height: 12),
                                    Text(
                                      post['body'] as String,
                                      style: const TextStyle(height: 1.4),
                                    ),
                                  ],
                                ),
                              ),
                            );
                          }),
                      ],
                    ),
                  ),
                  if (canPost)
                    SafeArea(
                      top: false,
                      child: Padding(
                        padding: const EdgeInsets.fromLTRB(12, 7, 12, 12),
                        child: GlassSurface(
                          radius: 20,
                          padding: const EdgeInsets.symmetric(
                              horizontal: 8, vertical: 6),
                          child: Row(
                            children: [
                              Expanded(
                                child: TextField(
                                  controller: _postController,
                                  maxLength: 2000,
                                  minLines: 1,
                                  maxLines: 3,
                                  decoration: const InputDecoration(
                                    hintText: 'Tulis posting komunitas…',
                                    border: InputBorder.none,
                                    enabledBorder: InputBorder.none,
                                    focusedBorder: InputBorder.none,
                                    filled: false,
                                    contentPadding: EdgeInsets.symmetric(
                                        horizontal: 12, vertical: 8),
                                  ),
                                ),
                              ),
                              IconButton.filled(
                                onPressed: _posting ? null : _publish,
                                style: IconButton.styleFrom(
                                  backgroundColor: NexusColors.violet,
                                ),
                                icon: _posting
                                    ? const SizedBox(
                                        width: 16,
                                        height: 16,
                                        child: CircularProgressIndicator(
                                            strokeWidth: 2),
                                      )
                                    : const Icon(Icons.send_rounded),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                ],
              );
            },
          ),
        ),
      ),
    );
  }
}
