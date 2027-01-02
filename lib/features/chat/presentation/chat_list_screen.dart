import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../../../theme/nexus_theme.dart';
import '../../../widgets/nexus_glass.dart';
import '../data/conversation_repository.dart';
import 'conversation_screen.dart';

class ChatListScreen extends StatefulWidget {
  const ChatListScreen({super.key});

  @override
  State<ChatListScreen> createState() => _ChatListScreenState();
}

class _ChatListScreenState extends State<ChatListScreen> {
  late final _repository = ConversationRepository(Supabase.instance.client);
  late Future<List<Map<String, dynamic>>> _future =
      _repository.myConversations();

  Future<void> _refresh() async {
    final next = _repository.myConversations();
    setState(() => _future = next);
    await next;
  }

  void _openConversation(Map<String, dynamic> conversation) {
    final title = (conversation['title'] as String?)?.trim();
    final name = title == null || title.isEmpty ? 'Percakapan' : title;
    Navigator.of(context)
        .push(MaterialPageRoute(
          builder: (_) => ConversationScreen(
            conversationId: conversation['id'] as String,
            title: name,
          ),
        ))
        .then((_) {
          if (mounted) _refresh();
        });
  }

  @override
  Widget build(BuildContext context) {
    return FutureBuilder<List<Map<String, dynamic>>>(
      future: _future,
      builder: (context, snapshot) {
        if (snapshot.connectionState == ConnectionState.waiting &&
            !snapshot.hasData) {
          return const Center(child: CircularProgressIndicator());
        }
        if (snapshot.hasError) {
          return ListView(
            padding: const EdgeInsets.all(18),
            children: [
              const NexusSectionTitle(
                title: 'Messages',
                subtitle: 'Semua percakapanmu, dalam satu tempat.',
              ),
              const SizedBox(height: 18),
              GlassSurface(
                child: Column(
                  children: [
                    const Icon(Icons.cloud_off_rounded,
                        size: 38, color: NexusColors.muted),
                    const SizedBox(height: 12),
                    const Text('Percakapan belum dapat dimuat.',
                        style: TextStyle(fontWeight: FontWeight.w800)),
                    const SizedBox(height: 6),
                    const Text(
                      'Periksa koneksi dan coba lagi.',
                      style: TextStyle(color: NexusColors.muted, fontSize: 12),
                    ),
                    TextButton(
                      onPressed: _refresh,
                      child: const Text('COBA LAGI'),
                    ),
                  ],
                ),
              ),
            ],
          );
        }

        final conversations = snapshot.data ?? [];
        return RefreshIndicator(
          onRefresh: _refresh,
          child: ListView(
            padding: const EdgeInsets.fromLTRB(18, 10, 18, 28),
            children: [
              const NexusSectionTitle(
                title: 'Messages',
                subtitle: 'Semua percakapanmu, dalam satu tempat.',
              ),
              const SizedBox(height: 18),
              if (conversations.isEmpty)
                const GlassSurface(
                  padding: EdgeInsets.symmetric(horizontal: 24, vertical: 30),
                  child: Column(
                    children: [
                      Icon(Icons.forum_outlined,
                          size: 44, color: NexusColors.violet),
                      SizedBox(height: 13),
                      Text(
                        'Belum ada percakapan',
                        style: TextStyle(
                            fontSize: 16, fontWeight: FontWeight.w900),
                      ),
                      SizedBox(height: 6),
                      Text(
                        'Temukan teman lewat username untuk memulai chat pertamamu.',
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          color: NexusColors.muted,
                          fontSize: 12,
                          height: 1.45,
                        ),
                      ),
                    ],
                  ),
                )
              else
                ...conversations.map((row) {
                  final conversation = Map<String, dynamic>.from(
                      row['nexus_conversations'] as Map);
                  final title = (conversation['title'] as String?)?.trim();
                  final name = title == null || title.isEmpty
                      ? 'Percakapan'
                      : title;
                  final isGroup = conversation['kind'] == 'group';
                  return Padding(
                    padding: const EdgeInsets.only(bottom: 9),
                    child: GlassSurface(
                      padding: EdgeInsets.zero,
                      radius: 19,
                      child: ListTile(
                        contentPadding: const EdgeInsets.symmetric(
                            horizontal: 14, vertical: 5),
                        leading: Container(
                          width: 45,
                          height: 45,
                          decoration: BoxDecoration(
                            borderRadius: BorderRadius.circular(15),
                            color: NexusColors.violet.withValues(alpha: .18),
                            border: Border.all(
                              color: NexusColors.violet.withValues(alpha: .25),
                            ),
                          ),
                          child: Icon(
                            isGroup
                                ? Icons.groups_rounded
                                : Icons.person_rounded,
                            color: NexusColors.cyan,
                          ),
                        ),
                        title: Text(
                          name,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                              fontWeight: FontWeight.w800, fontSize: 13),
                        ),
                        subtitle: Text(
                          conversation['description'] as String? ??
                              (isGroup ? 'Grup NEXUS' : 'Pesan pribadi'),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                              color: NexusColors.muted, fontSize: 11),
                        ),
                        trailing: const Icon(
                          Icons.chevron_right_rounded,
                          color: NexusColors.muted,
                        ),
                        onTap: () => _openConversation(conversation),
                      ),
                    ),
                  );
                }),
            ],
          ),
        );
      },
    );
  }
}
