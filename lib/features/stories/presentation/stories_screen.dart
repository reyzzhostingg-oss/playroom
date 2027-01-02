import 'dart:async';

import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'package:video_player/video_player.dart';

import '../../../theme/nexus_theme.dart';
import '../../../widgets/nexus_glass.dart';

class StoriesScreen extends StatefulWidget {
  const StoriesScreen({super.key});

  @override
  State<StoriesScreen> createState() => _StoriesScreenState();
}

class _StoriesScreenState extends State<StoriesScreen> {
  final _client = Supabase.instance.client;
  final _picker = ImagePicker();
  late Future<List<Map<String, dynamic>>> _future = _loadStories();
  bool _posting = false;
  String get _uid => _client.auth.currentUser!.id;

  Future<List<Map<String, dynamic>>> _loadStories() async {
    final now = DateTime.now().toUtc().toIso8601String();
    final rows = await _client
        .from('nexus_stories')
        .select('id,user_id,media_url,caption,created_at,expires_at')
        .gt('expires_at', now)
        .order('created_at', ascending: false)
        .limit(100);
    final stories = List<Map<String, dynamic>>.from(rows);
    if (stories.isEmpty) {
      return [];
    }

    final ids = stories.map((row) => row['user_id'] as String).toSet().toList();
    final profiles = await _client
        .from('nexus_profiles')
        .select('id,username,display_name,avatar_url')
        .inFilter('id', ids);
    final byId = {
      for (final profile in profiles)
        profile['id'] as String: Map<String, dynamic>.from(profile),
    };

    final result = <Map<String, dynamic>>[];
    for (final story in stories) {
      final path = story['media_url'] as String? ?? '';
      var signedUrl = '';
      if (path.isNotEmpty && path != 'text://') {
        if (path.startsWith('https://') || path.startsWith('http://')) {
          signedUrl = path;
        } else {
          try {
            signedUrl = await _client.storage
                .from('stories')
                .createSignedUrl(path, 3600);
          } catch (_) {
            signedUrl = '';
          }
        }
      }
      result.add({
        ...story,
        'signed_url': signedUrl,
        'profile': byId[story['user_id']] ?? <String, dynamic>{},
      });
    }
    return result;
  }

  void _refresh() {
    setState(() => _future = _loadStories());
  }

  Future<String?> _askCaption({String title = 'Caption story'}) async {
    final controller = TextEditingController();
    final value = await showDialog<String>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(title),
        content: TextField(
          controller: controller,
          autofocus: true,
          maxLength: 280,
          minLines: 2,
          maxLines: 4,
          decoration: const InputDecoration(
            hintText: 'Tambahkan caption (opsional)…',
            alignLabelWithHint: true,
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text('BATAL'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, controller.text.trim()),
            child: const Text('LANJUTKAN'),
          ),
        ],
      ),
    );
    controller.dispose();
    return value;
  }

  Future<void> _createTextStory() async {
    final text = await _askCaption(title: 'Story teks baru');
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

  String? _contentType(String extension) {
    return switch (extension) {
      'jpg' || 'jpeg' => 'image/jpeg',
      'png' => 'image/png',
      'webp' => 'image/webp',
      'avif' => 'image/avif',
      'mp4' => 'video/mp4',
      'webm' => 'video/webm',
      _ => null,
    };
  }

  Future<void> _createMediaStory() async {
    final picked = await _picker.pickMedia();
    if (picked == null || !mounted) {
      return;
    }

    final filename = picked.name;
    final pieces = filename.toLowerCase().split('.');
    final extension = pieces.length > 1 ? pieces.last : '';
    final contentType = _contentType(extension);
    if (contentType == null) {
      _message('Format tidak didukung. Pilih JPEG, PNG, WebP, AVIF, MP4, atau WebM.');
      return;
    }

    final caption = await _askCaption(title: 'Caption foto/video');
    if (caption == null || !mounted) {
      return;
    }

    setState(() => _posting = true);
    String? uploadedPath;
    try {
      final bytes = await picked.readAsBytes();
      if (bytes.isEmpty || bytes.length > 50 * 1024 * 1024) {
        _message('Ukuran file harus lebih dari 0 dan tidak boleh melebihi 50 MB.');
        return;
      }

      final timestamp = DateTime.now().microsecondsSinceEpoch;
      uploadedPath = _uid + '/' + timestamp.toString() + '.' + extension;
      await _client.storage.from('stories').uploadBinary(
        uploadedPath,
        bytes,
        fileOptions: FileOptions(
          contentType: contentType,
          upsert: false,
        ),
      );

      final expiry = DateTime.now().toUtc().add(const Duration(hours: 24));
      try {
        await _client.from('nexus_stories').insert({
          'user_id': _uid,
          'media_url': uploadedPath,
          'caption': caption,
          'expires_at': expiry.toIso8601String(),
        });
      } catch (_) {
        await _client.storage.from('stories').remove([uploadedPath]);
        rethrow;
      }

      _message('Story foto/video berhasil dibagikan selama 24 jam.');
      _refresh();
    } on StorageException catch (error) {
      _message('Unggahan gagal. Periksa ukuran file dan izin Storage. ' + error.message);
    } on PostgrestException catch (error) {
      _message('Story belum tersimpan. ' + error.message);
    } catch (_) {
      _message('Story belum dapat diunggah. Periksa koneksi lalu coba lagi.');
    } finally {
      if (mounted) {
        setState(() => _posting = false);
      }
    }
  }

  Future<void> _deleteStory(Map<String, dynamic> story) async {
    final id = story['id'] as String;
    final path = story['media_url'] as String? ?? '';
    try {
      await _client
          .from('nexus_stories')
          .delete()
          .eq('id', id)
          .eq('user_id', _uid);
      if (path.isNotEmpty && path != 'text://' &&
          !path.startsWith('https://') && !path.startsWith('http://')) {
        await _client.storage.from('stories').remove([path]);
      }
      _message('Story dihapus.');
      _refresh();
    } catch (_) {
      _message('Story tidak dapat dihapus.');
    }
  }

  Future<void> _openVideo(String url) async {
    await Navigator.of(context).push(MaterialPageRoute(
      builder: (_) => _StoryVideoScreen(url: url),
    ));
  }

  void _message(String value) {
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(value)),
      );
    }
  }

  bool _isVideo(String path) {
    final clean = path.toLowerCase().split('?').first;
    return clean.endsWith('.mp4') || clean.endsWith('.webm');
  }

  Widget _storyMedia(Map<String, dynamic> story) {
    final signedUrl = story['signed_url'] as String? ?? '';
    final mediaPath = story['media_url'] as String? ?? '';
    if (signedUrl.isEmpty) {
      return const Padding(
        padding: EdgeInsets.all(20),
        child: Text(
          'Media tidak tersedia atau story sudah kedaluwarsa.',
          style: TextStyle(color: NexusColors.muted, fontSize: 11),
        ),
      );
    }
    if (_isVideo(mediaPath)) {
      return Padding(
        padding: const EdgeInsets.fromLTRB(12, 0, 12, 12),
        child: InkWell(
          borderRadius: BorderRadius.circular(16),
          onTap: () => _openVideo(signedUrl),
          child: Container(
            height: 170,
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(16),
              gradient: const LinearGradient(
                colors: [Color(0xFF252D4A), Color(0xFF171D31)],
              ),
              border: Border.all(color: NexusColors.border),
            ),
            child: const Center(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(Icons.play_circle_fill_rounded,
                      color: NexusColors.cyan, size: 48),
                  SizedBox(height: 7),
                  Text('PUTAR VIDEO STORY',
                      style: TextStyle(
                        fontWeight: FontWeight.w900,
                        fontSize: 10,
                        letterSpacing: 1.2,
                      )),
                ],
              ),
            ),
          ),
        ),
      );
    }
    return Padding(
      padding: const EdgeInsets.fromLTRB(12, 0, 12, 12),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(16),
        child: Image.network(
          signedUrl,
          height: 230,
          width: double.infinity,
          fit: BoxFit.cover,
          errorBuilder: (context, error, stackTrace) => Container(
            height: 120,
            color: Colors.white.withValues(alpha: .04),
            alignment: Alignment.center,
            child: const Text(
              'Foto story tidak dapat dimuat',
              style: TextStyle(color: NexusColors.muted),
            ),
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.fromLTRB(18, 10, 18, 30),
      children: [
        NexusSectionTitle(
          title: 'Stories',
          subtitle: 'Momen foto, video, atau teks yang hilang setelah 24 jam.',
          trailing: IconButton(
            tooltip: 'Muat ulang',
            onPressed: _refresh,
            icon: const Icon(Icons.refresh_rounded, color: NexusColors.cyan),
          ),
        ),
        const SizedBox(height: 18),
        GlassSurface(
          padding: const EdgeInsets.all(16),
          child: Row(
            children: [
              Container(
                width: 48,
                height: 48,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: NexusColors.violet.withValues(alpha: .20),
                  border: Border.all(color: NexusColors.violet.withValues(alpha: .65)),
                ),
                child: const Icon(Icons.add_rounded,
                    color: NexusColors.cyan, size: 28),
              ),
              const SizedBox(width: 12),
              const Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Bagikan story',
                        style: TextStyle(fontWeight: FontWeight.w800)),
                    SizedBox(height: 3),
                    Text(
                      'Bagikan foto, video, atau tulisan singkat.',
                      style: TextStyle(color: NexusColors.muted, fontSize: 11),
                    ),
                  ],
                ),
              ),
              PopupMenuButton<String>(
                enabled: !_posting,
                tooltip: 'Buat story',
                onSelected: (value) {
                  if (value == 'text') {
                    _createTextStory();
                  } else {
                    _createMediaStory();
                  }
                },
                itemBuilder: (context) => const [
                  PopupMenuItem(
                    value: 'media',
                    child: ListTile(
                      leading: Icon(Icons.photo_library_outlined),
                      title: Text('Foto / video'),
                      contentPadding: EdgeInsets.zero,
                    ),
                  ),
                  PopupMenuItem(
                    value: 'text',
                    child: ListTile(
                      leading: Icon(Icons.edit_note_rounded),
                      title: Text('Story teks'),
                      contentPadding: EdgeInsets.zero,
                    ),
                  ),
                ],
                child: Container(
                  width: 42,
                  height: 42,
                  decoration: BoxDecoration(
                    color: NexusColors.violet.withValues(alpha: .24),
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(color: NexusColors.violet.withValues(alpha: .5)),
                  ),
                  child: _posting
                      ? const Padding(
                          padding: EdgeInsets.all(11),
                          child: CircularProgressIndicator(strokeWidth: 2),
                        )
                      : const Icon(Icons.add_rounded, color: NexusColors.cyan),
                ),
              ),
            ],
          ),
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
              return GlassSurface(
                child: Column(
                  children: [
                    const Icon(Icons.cloud_off_rounded,
                        color: NexusColors.muted, size: 32),
                    const SizedBox(height: 10),
                    const Text('Story belum dapat dimuat.'),
                    TextButton(
                      onPressed: _refresh,
                      child: const Text('MUAT ULANG'),
                    ),
                  ],
                ),
              );
            }
            final rows = snapshot.data ?? [];
            if (rows.isEmpty) {
              return const GlassSurface(
                padding: EdgeInsets.all(28),
                child: Column(
                  children: [
                    Icon(Icons.auto_awesome_rounded,
                        color: NexusColors.violet, size: 36),
                    SizedBox(height: 12),
                    Text('Belum ada story',
                        style: TextStyle(fontWeight: FontWeight.w900)),
                    SizedBox(height: 5),
                    Text(
                      'Story terbaru dari kamu dan teman akan muncul di sini.',
                      textAlign: TextAlign.center,
                      style: TextStyle(
                        color: NexusColors.muted,
                        fontSize: 12,
                        height: 1.4,
                      ),
                    ),
                  ],
                ),
              );
            }
            return Column(
              children: rows.map((story) {
                final profile = Map<String, dynamic>.from(story['profile'] as Map);
                final displayName = profile['display_name'] as String? ?? 'Nexus User';
                final username = profile['username'] as String? ?? 'nexus';
                final caption = story['caption'] as String? ?? '';
                final isMine = story['user_id'] == _uid;
                final textOnly = story['media_url'] == 'text://';
                return Padding(
                  padding: const EdgeInsets.only(bottom: 12),
                  child: GlassSurface(
                    padding: EdgeInsets.zero,
                    radius: 22,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Padding(
                          padding: const EdgeInsets.fromLTRB(15, 13, 8, 10),
                          child: Row(
                            children: [
                              CircleAvatar(
                                radius: 18,
                                backgroundColor: NexusColors.violet.withValues(alpha: .24),
                                child: Text(
                                  displayName.isEmpty ? 'N' : displayName[0].toUpperCase(),
                                  style: const TextStyle(fontWeight: FontWeight.w900),
                                ),
                              ),
                              const SizedBox(width: 10),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(displayName, style: const TextStyle(
                                      fontWeight: FontWeight.w800, fontSize: 12)),
                                    Text('@$username', style: const TextStyle(
                                      color: NexusColors.muted, fontSize: 10)),
                                  ],
                                ),
                              ),
                              if (isMine)
                                IconButton(
                                  tooltip: 'Hapus story',
                                  onPressed: () => _deleteStory(story),
                                  icon: const Icon(Icons.delete_outline_rounded,
                                      color: NexusColors.muted),
                                ),
                            ],
                          ),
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
                                colors: [
                                  Color(0xFF42306F),
                                  Color(0xFF173A63),
                                  Color(0xFF102B3B),
                                ],
                              ),
                            ),
                            alignment: Alignment.center,
                            child: Text(caption, textAlign: TextAlign.center,
                              style: const TextStyle(fontSize: 18, height: 1.35,
                                fontWeight: FontWeight.w800)),
                          )
                        else ...[
                          _storyMedia(story),
                          if (caption.isNotEmpty)
                            Padding(
                              padding: const EdgeInsets.fromLTRB(16, 0, 16, 15),
                              child: Text(caption,
                                  style: const TextStyle(height: 1.4)),
                            ),
                        ],
                      ],
                    ),
                  ),
                );
              }).toList(),
            );
          },
        ),
      ],
    );
  }
}

class _StoryVideoScreen extends StatefulWidget {
  const _StoryVideoScreen({required this.url});
  final String url;

  @override
  State<_StoryVideoScreen> createState() => _StoryVideoScreenState();
}

class _StoryVideoScreenState extends State<_StoryVideoScreen> {
  late final VideoPlayerController _controller;
  bool _failed = false;

  @override
  void initState() {
    super.initState();
    _controller = VideoPlayerController.networkUrl(Uri.parse(widget.url));
    unawaited(_initialize());
  }

  Future<void> _initialize() async {
    try {
      await _controller.initialize();
      await _controller.setLooping(true);
      await _controller.play();
      if (mounted) {
        setState(() {});
      }
    } catch (_) {
      if (mounted) {
        setState(() => _failed = true);
      }
    }
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: NexusColors.background,
      appBar: AppBar(title: const Text('Story video')),
      body: NexusBackdrop(
        child: SafeArea(
          top: false,
          child: Center(
            child: _failed
                ? const Text(
                    'Video tidak dapat diputar.',
                    style: TextStyle(color: NexusColors.muted),
                  )
                : !_controller.value.isInitialized
                    ? const CircularProgressIndicator()
                    : Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          AspectRatio(
                            aspectRatio: _controller.value.aspectRatio,
                            child: VideoPlayer(_controller),
                          ),
                          const SizedBox(height: 18),
                          IconButton.filled(
                            onPressed: () {
                              if (_controller.value.isPlaying) {
                                _controller.pause();
                              } else {
                                _controller.play();
                              }
                              setState(() {});
                            },
                            style: IconButton.styleFrom(
                              backgroundColor: NexusColors.violet,
                            ),
                            icon: Icon(
                              _controller.value.isPlaying
                                  ? Icons.pause_rounded
                                  : Icons.play_arrow_rounded,
                            ),
                          ),
                        ],
                      ),
          ),
        ),
      ),
    );
  }
}
