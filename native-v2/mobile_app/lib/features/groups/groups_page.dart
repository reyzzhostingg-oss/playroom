import 'package:material_ui/material_ui.dart';
import '../../theme/nexus_theme.dart';
import '../../widgets/nexus_module_page.dart';
class GroupsPage extends StatelessWidget { const GroupsPage({super.key}); @override Widget build(BuildContext context) => const NexusModulePage(title: 'Groups', eyebrow: 'Communities', description: 'Group spaces for conversations and shared activities.', icon: Icons.groups_rounded, accent: NexusColors.blue, items: ['Your groups', 'Create a group', 'Invitations']); }