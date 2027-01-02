import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../../../theme/nexus_theme.dart';
import '../../../widgets/nexus_glass.dart';
import '../data/conversation_repository.dart';

class ConversationScreen extends StatefulWidget {
  const ConversationScreen({
    super.key,
    required this.conversationId,
    required this.title,
  });

  final String conversationId;
  final String title;

  @override
  State<ConversationScreen> createState() => _ConversationScreenState();
}

class _ConversationScreenState extends State<ConversationScreen> {
  late final _repository =
      ConversationRepository(Supabase.instance.client);
  final _controller = TextEditingController();
  final _scrollController = ScrollController();
  bool _sending = false;

  @override
  void dispose() {
    _controller.dispose();
    _scrollController.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    final text = _controller.text.trim();
    if (_sending || text.isEmpty) {
      return;
    }
    setState(() => _sending = true);
    try {
      await _repository.sendMessage(widget.conversationId, text);
      _controller.clear();
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Pesan belum terkirim. Periksa koneksi lalu coba lagi.'),
          ),
        );
      }
    } finally {
      if (mounted) {
        setState(() => _sending = false);
      }
    }
  }

  String _timeLabel(dynamic raw) {
    if (raw is! String) {
      return '';
    }
    final parsed = DateTime.tryParse(raw);
    if (parsed == null) {
      return '';
    }
    final local = parsed.toLocal();
    final hour = local.hour.toString().padLeft(2, '0');
    final minute = local.minute.toString().padLeft(2, '0');
    return '$hour:$minute';
  }

  @override
  Widget build(BuildContext context) {
    final userId = Supabase.instance.client.auth.currentUser?.id;
    return Scaffold(
      backgroundColor: Colors.transparent,
      appBar: AppBar(
        titleSpacing: 0,
        title: Row(
          children: [
            Container(
              width: 35,
              height: 35,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: NexusColors.violet.withValues(alpha: .2),
                border: Border.all(color: NexusColors.border),
              ),
              child: const Icon(Icons.person_rounded,
                  color: NexusColors.cyan, size: 18),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Text(
                widget.title,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
              ),
            ),
          ],
        ),
        actions: [
          IconButton(
            tooltip: 'Info percakapan',
            onPressed: () {
              ScaffoldMessenger.of(context).showSnackBar(
                const SnackBar(
                  content: Text('Info anggota dan pengaturan chat sedang disiapkan.'),
                ),
              );
            },
            icon: const Icon(Icons.more_horiz_rounded),
          ),
        ],
      ),
      body: NexusBackdrop(
        child: SafeArea(
          top: false,
          child: Column(
            children: [
              Expanded(
                child: StreamBuilder<List<Map<String, dynamic>>>(
                  stream: _repository.watchMessages(widget.conversationId),
                  builder: (context, snapshot) {
                    if (snapshot.hasError) {
                      return Center(
                        child: GlassSurface(
                          child: Column(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              const Icon(Icons.cloud_off_rounded,
                                  color: NexusColors.muted, size: 34),
                              const SizedBox(height: 10),
                              const Text('Gagal memuat pesan.'),
                              TextButton(
                                onPressed: () => setState(() {}),
                                child: const Text('Coba lagi'),
                              ),
                            ],
                          ),
                        ),
                      );
                    }
                    if (!snapshot.hasData) {
                      return const Center(child: CircularProgressIndicator());
                    }
                    final messages = snapshot.data!;
                    if (messages.isEmpty) {
                      return const Center(
                        child: GlassSurface(
                          child: Column(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Icon(Icons.forum_rounded,
                                  size: 34, color: NexusColors.violet),
                              SizedBox(height: 10),
                              Text('Mulai percakapan di sini',
                                  style: TextStyle(fontWeight: FontWeight.w800)),
                              SizedBox(height: 5),
                              Text('Kirim pesan pertamamu.',
                                  style: TextStyle(
                                    color: NexusColors.muted,
                                    fontSize: 11,
                                  )),
                            ],
                          ),
                        ),
                      );
                    }
                    return ListView.builder(
                      controller: _scrollController,
                      reverse: true,
                      padding: const EdgeInsets.fromLTRB(14, 16, 14, 22),
                      itemCount: messages.length,
                      itemBuilder: (context, index) {
                        final message = messages[messages.length - 1 - index];
                        final mine = message['sender_id'] == userId;
                        final body = message['body'] as String? ?? '';
                        final time = _timeLabel(message['created_at']);
                        final automated = message['is_automated'] == true;
                        return Align(
                          alignment: mine
                              ? Alignment.centerRight
                              : Alignment.centerLeft,
                          child: ConstrainedBox(
                            constraints: BoxConstraints(
                              maxWidth: MediaQuery.sizeOf(context).width * .78,
                            ),
                            child: Padding(
                              padding: const EdgeInsets.only(bottom: 9),
                              child: GlassSurface(
                                padding: const EdgeInsets.fromLTRB(14, 10, 14, 8),
                                radius: 19,
                                tint: mine
                                    ? const Color(0xB33D3479)
                                    : const Color(0xA91B2638),
                                borderColor: mine
                                    ? NexusColors.violet.withValues(alpha: .5)
                                    : Colors.white.withValues(alpha: .1),
                                blur: 13,
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.end,
                                  children: [
                                    if (automated)
                                      const Align(
                                        alignment: Alignment.centerLeft,
                                        child: Text(
                                          'NEXUS AUTO-REPLY',
                                          style: TextStyle(
                                            color: NexusColors.cyan,
                                            fontSize: 8,
                                            letterSpacing: 1.4,
                                            fontWeight: FontWeight.w900,
                                          ),
                                        ),
                                      ),
                                    Align(
                                      alignment: Alignment.centerLeft,
                                      child: Text(
                                        body,
                                        style: const TextStyle(
                                          fontSize: 13,
                                          height: 1.38,
                                        ),
                                      ),
                                    ),
                                    if (time.isNotEmpty) ...[
                                      const SizedBox(height: 5),
                                      Text(
                                        time,
                                        style: const TextStyle(
                                          color: NexusColors.muted,
                                          fontSize: 9,
                                        ),
                                      ),
                                    ],
                                  ],
                                ),
                              ),
                            ),
                          ),
                        );
                      },
                    );
                  },
                ),
              ),
              SafeArea(
                top: false,
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(12, 8, 12, 12),
                  child: GlassSurface(
                    padding: const EdgeInsets.symmetric(
                        horizontal: 8, vertical: 6),
                    radius: 22,
                    tint: const Color(0xD7131B2B),
                    blur: 22,
                    child: Row(
                      children: [
                        Expanded(
                          child: TextField(
                            controller: _controller,
                            minLines: 1,
                            maxLines: 4,
                            textInputAction: TextInputAction.send,
                            onSubmitted: (_) => _send(),
                            decoration: const InputDecoration(
                              hintText: 'Tulis pesan…',
                              border: InputBorder.none,
                              enabledBorder: InputBorder.none,
                              focusedBorder: InputBorder.none,
                              filled: false,
                              contentPadding: EdgeInsets.symmetric(
                                  horizontal: 12, vertical: 11),
                            ),
                          ),
                        ),
                        const SizedBox(width: 6),
                        Container(
                          decoration: const BoxDecoration(
                            shape: BoxShape.circle,
                            gradient: LinearGradient(
                              colors: [NexusColors.violet, NexusColors.blue],
                            ),
                          ),
                          child: IconButton(
                            tooltip: 'Kirim pesan',
                            onPressed: _sending ? null : _send,
                            icon: _sending
                                ? const SizedBox(
                                    width: 18,
                                    height: 18,
                                    child: CircularProgressIndicator(
                                        strokeWidth: 2),
                                  )
                                : const Icon(Icons.arrow_upward_rounded),
                            color: Colors.white,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
