import 'package:material_ui/material_ui.dart';
import '../theme/nexus_theme.dart';
import '../widgets/nexus_module_page.dart';

class ChatPage extends StatelessWidget {
  const ChatPage({super.key});
  @override
  Widget build(BuildContext context) => const NexusModulePage(title: 'Messages', eyebrow: 'Your conversations', description: 'Private chats, group conversations, media, voice notes, and shared moments in one place.', icon: Icons.forum_rounded, accent: NexusColors.purple, items: ['Direct messages', 'Group conversations', 'Message requests', 'Shared photos and files']);
}