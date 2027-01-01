import 'package:material_ui/material_ui.dart';
import '../theme/nexus_theme.dart';
import '../widgets/nexus_module_page.dart';

class CommunitiesPage extends StatelessWidget {
  const CommunitiesPage({super.key});
  @override
  Widget build(BuildContext context) => const NexusModulePage(title: 'Communities', eyebrow: 'Find your people', description: 'A home for your groups, channels, and shared interests.', icon: Icons.hub_rounded, accent: NexusColors.blue, items: ['My groups', 'Discover communities', 'Channels', 'Invitations']);
}