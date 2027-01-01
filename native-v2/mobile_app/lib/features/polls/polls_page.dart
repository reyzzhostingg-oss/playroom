import 'package:material_ui/material_ui.dart';
import '../../theme/nexus_theme.dart';
import '../../widgets/nexus_module_page.dart';
class PollsPage extends StatelessWidget { const PollsPage({super.key}); @override Widget build(BuildContext context) => const NexusModulePage(title: 'Polls', eyebrow: 'Decide together', description: 'Create polls and collect votes inside conversations.', icon: Icons.poll_rounded, accent: NexusColors.yellow, items: ['Active polls', 'Create a poll', 'Poll history']); }