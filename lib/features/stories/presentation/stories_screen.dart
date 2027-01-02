import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../../../theme/nexus_theme.dart';
import '../../../widgets/nexus_glass.dart';

class StoriesScreen extends StatefulWidget {
  const StoriesScreen({super.key});
  @override
  State<StoriesScreen> createState() => _StoriesScreenState();
}

class _StoriesScreenState extends State<StoriesScreen> {
  final _client = Supabase.instance.client;
  late Future<List<Map<String, dynamic>>> _future = _loadStories();
  bool _posting = false;
  String get _uid => _client.auth.currentUser!.id;

  Future<List<Map<String, dynamic>>> _loadStories() async {
    final now = DateTime.now().toUtc().toIso8601String();
    final rows = await _client.from('nexus_stories')
      .select('id,user_id,media_url,caption,created_at,expires_at')
      .gt('expires_at', now)
      .order('created_at', ascending: false)
      .limit(100);
    final stories = List<Map<String, dynamic>>.from(rows);
    if (stories.isEmpty) {
      return [];
    }
    final ids = stories.map((row) => row['user_id'] as String).toSet().toList();
    final profiles = await _client.from('nexus_profiles')
      .select('id,username,display_name,avatar_url')
      .inFilter('id', ids);
    final byId = {for (final profile in profiles)
      profile['id'] as String: Map<String, dynamic>.from(profile)};
    return stories.map((story) => {
      ...story,
      'profile': byId[story['user_id']] ?? <String, dynamic>{},
    }).toList();
  }

  void _refresh() => setState(() => _future = _loadStories());

  Future<void> _createTextStory() async {
    final controller = TextEditingController();
    final text = await showDialog<String>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Story teks baru'),
        content: TextField(
          controller: controller,
          autofocus: true,
          maxLength: 280,
          minLines: 3,
          maxLines: 5,
          decoration: const InputDecoration(
            hintText: 'Tulis sesuatu untuk dibagikan…',
            alignLabelWithHint: true,
          ),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context), child: const Text('Batal')),
          FilledButton(
            onPressed: () => Navigator.pop(context, controller.text.trim()),
            child: const Text('Bagikan'),
          ),
        ],
      ),
    );
    controller.dispose();
    if (text == null || text.isEmpty || !mounted) {
      return;
    }
    setState(() => _posting = true);
    try {
      final expiry = DateTime.now().toUtc().add(const Duration(hours: 24));
      await _client.from('nexus_stories').insert({
        'user_id': _uid,
        'media_url': 'text://',
        'caption': text,
        'expires_at': expiry.toIso8601String(),
      });
      _message('Story berhasil dibagikan selama 24 jam.');
      _refresh();
    } catch (_) {
      _message('Story belum dapat dibagikan. Coba lagi.');
    } finally {
      if (mounted) {
        setState(() => _posting = false);
      }
    }
  }

  Future<void> _deleteStory(String id) async {
    try {
      await _client.from('nexus_stories').delete()
        .eq('id', id).eq('user_id', _uid);
      _message('Story dihapus.');
      _refresh();
    } catch (_) {
      _message('Story tidak dapat dihapus.');
    }
  }

  void _message(String value) {
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(value)));
    }
  }

  @override
  Widget build(BuildContext context) => ListView(
    padding: const EdgeInsets.fromLTRB(18, 10, 18, 30),
    children: [
      NexusSectionTitle(
        title: 'Stories',
        subtitle: 'Momen singkat yang otomatis hilang setelah 24 jam.',
        trailing: IconButton(
          tooltip: 'Muat ulang',
          onPressed: _refresh,
          icon: const Icon(Icons.refresh_rounded, color: NexusColors.cyan),
        ),
      ),
      const SizedBox(height: 18),
      GlassSurface(
        padding: const EdgeInsets.all(17),
        child: Row(children: [
          Container(
            width: 48,
            height: 48,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: NexusColors.violet.withValues(alpha: .20),
              border: Border.all(color: NexusColors.violet.withValues(alpha: .65)),
            ),
            child: const Icon(Icons.add_rounded, color: NexusColors.cyan, size: 28),
          ),
          const SizedBox(width: 12),
          const Expanded(child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('Bagikan story teks', style: TextStyle(fontWeight: FontWeight.w800)),
              SizedBox(height: 3),
              Text('Tulis momen singkat untuk temanmu.',
                style: TextStyle(color: NexusColors.muted, fontSize: 11)),
            ],
          )),
          IconButton.filled(
            onPressed: _posting ? null : _createTextStory,
            style: IconButton.styleFrom(backgroundColor: NexusColors.violet),
            icon: _posting
              ? const SizedBox(width: 16, height: 16,
                  child: CircularProgressIndicator(strokeWidth: 2))
              : const Icon(Icons.edit_rounded),
          ),
        ]),
      ),
      const SizedBox(height: 18),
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
            return const GlassSurface(child: Text(
              'Story belum dapat dimuat. Periksa koneksi lalu tekan muat ulang.',
              style: TextStyle(color: NexusColors.muted),
            ));
          }
          final rows = snapshot.data ?? [];
          if (rows.isEmpty) {
            return const GlassSurface(
              padding: EdgeInsets.all(28),
              child: Column(children: [
                Icon(Icons.auto_awesome_rounded, color: NexusColors.violet, size: 36),
                SizedBox(height: 12),
                Text('Belum ada story', style: TextStyle(fontWeight: FontWeight.w900)),
                SizedBox(height: 5),
                Text('Story terbaru dari kamu dan teman akan muncul di sini.',
                  textAlign: TextAlign.center,
                  style: TextStyle(color: NexusColors.muted, fontSize: 12, height: 1.4)),
              ]),
            );
          }
          return Column(children: rows.map((story) {
            final profile = Map<String, dynamic>.from(story['profile'] as Map);
            final displayName = profile['display_name'] as String? ?? 'Nexus User';
            final username = profile['username'] as String? ?? 'nexus';
            final caption = story['caption'] as String? ?? '';
            final isMine = story['user_id'] == _uid;
            final textOnly = (story['media_url'] as String?) == 'text://';
            return Padding(
              padding: const EdgeInsets.only(bottom: 12),
              child: GlassSurface(
                padding: EdgeInsets.zero,
                radius: 22,
                child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                  Padding(
                    padding: const EdgeInsets.fromLTRB(15, 13, 8, 10),
                    child: Row(children: [
                      CircleAvatar(
                        radius: 18,
                        backgroundColor: NexusColors.violet.withValues(alpha: .24),
                        child: Text(displayName.isEmpty ? 'N' : displayName[0].toUpperCase(),
                          style: const TextStyle(fontWeight: FontWeight.w900)),
                      ),
                      const SizedBox(width: 10),
                      Expanded(child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(displayName, style: const TextStyle(
                            fontWeight: FontWeight.w800, fontSize: 12)),
                          Text('@$username', style: const TextStyle(
                            color: NexusColors.muted, fontSize: 10)),
                        ],
                      )),
                      if (isMine) IconButton(
                        tooltip: 'Hapus story',
                        onPressed: () => _deleteStory(story['id'] as String),
                        icon: const Icon(Icons.delete_outline_rounded, color: NexusColors.muted),
                      ),
                    ]),
                  ),
                  if (textOnly)
                    Container(
                      margin: const EdgeInsets.fromLTRB(12, 0, 12, 12),
                      padding: const EdgeInsets.all(24),
                      constraints: const BoxConstraints(minHeight: 140),
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(16),
                        gradient: const LinearGradient(
                          begin: Alignment.topLeft,
                          end: Alignment.bottomRight,
                          colors: [Color(0xFF42306F), Color(0xFF173A63), Color(0xFF102B3B)],
                        ),
                      ),
                      alignment: Alignment.center,
                      child: Text(caption, textAlign: TextAlign.center,
                        style: const TextStyle(fontSize: 18, height: 1.35,
                          fontWeight: FontWeight.w800)),
                    )
                  else ...[
                    if ((story['media_url'] as String?)?.isNotEmpty == true)
                      Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 12),
                        child: ClipRRect(
                          borderRadius: BorderRadius.circular(16),
                          child: Image.network(
                            story['media_url'] as String,
                            height: 210,
                            width: double.infinity,
                            fit: BoxFit.cover,
                            errorBuilder: (_, __, ___) => Container(
                              height: 120,
                              color: Colors.white.withValues(alpha: .04),
                              alignment: Alignment.center,
                              child: const Text('Media story tidak dapat dimuat',
                                style: TextStyle(color: NexusColors.muted)),
                            ),
                          ),
                        ),
                      ),
                    if (caption.isNotEmpty)
                      Padding(
                        padding: const EdgeInsets.fromLTRB(16, 11, 16, 15),
                        child: Text(caption, style: const TextStyle(height: 1.4)),
                      ),
                  ],
                ]),
              ),
            );
          }).toList());
        },
      ),
    ],
  );
}
