import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../../../theme/nexus_theme.dart';
import '../data/conversation_repository.dart';
import 'conversation_screen.dart';

class ChatListScreen extends StatefulWidget {
  const ChatListScreen({super.key});
  @override
  State<ChatListScreen> createState() => _ChatListScreenState();
}

class _ChatListScreenState extends State<ChatListScreen> {
  late final _repository = ConversationRepository(Supabase.instance.client);
  late Future<List<Map<String, dynamic>>> _future = _repository.myConversations();

  void _refresh() => setState(() => _future = _repository.myConversations());

  @override
  Widget build(BuildContext context) => FutureBuilder<List<Map<String, dynamic>>>(
    future: _future,
    builder: (context, snapshot) {
      if (snapshot.connectionState == ConnectionState.waiting) {
        return const Center(child: CircularProgressIndicator());
      }
      if (snapshot.hasError) {
        return Center(child: Column(mainAxisSize: MainAxisSize.min, children: [
          const Icon(Icons.cloud_off_rounded, size: 40, color: NexusColors.muted),
          const SizedBox(height: 12),
          const Text('Percakapan belum dapat dimuat.'),
          TextButton(onPressed: _refresh, child: const Text('Coba lagi')),
        ]));
      }
      final conversations = snapshot.data ?? [];
      if (conversations.isEmpty) {
        return Center(child: Column(mainAxisSize: MainAxisSize.min, children: [
          const Icon(Icons.forum_outlined, size: 48, color: NexusColors.violet),
          const SizedBox(height: 12),
          const Text('Belum ada percakapan', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700)),
          const SizedBox(height: 6),
          const Text('Percakapan akan muncul setelah kamu terhubung dengan teman.',
            textAlign: TextAlign.center, style: TextStyle(color: NexusColors.muted)),
          TextButton(onPressed: _refresh, child: const Text('Muat ulang')),
        ]));
      }
      return RefreshIndicator(
        onRefresh: () async => _refresh(),
        child: ListView.separated(
          itemCount: conversations.length,
          separatorBuilder: (_, __) => const Divider(color: NexusColors.border, height: 1),
          itemBuilder: (context, index) {
            final row = conversations[index];
            final conversation = Map<String, dynamic>.from(row['nexus_conversations'] as Map);
            final title = (conversation['title'] as String?)?.trim();
            final name = title == null || title.isEmpty ? 'Percakapan' : title;
            return ListTile(
              leading: CircleAvatar(
                backgroundColor: NexusColors.violet.withValues(alpha: .18),
                child: Icon(conversation['kind'] == 'group' ? Icons.groups_rounded : Icons.person_rounded,
                  color: NexusColors.cyan),
              ),
              title: Text(name, maxLines: 1, overflow: TextOverflow.ellipsis),
              subtitle: Text(conversation['description'] as String? ?? 'Buka percakapan',
                maxLines: 1, overflow: TextOverflow.ellipsis),
              trailing: const Icon(Icons.chevron_right_rounded),
              onTap: () => Navigator.of(context).push(MaterialPageRoute(
                builder: (_) => ConversationScreen(
                  conversationId: conversation['id'] as String,
                  title: name,
                ),
              )).then((_) => _refresh()),
            );
          },
        ),
      );
    },
  );
}
