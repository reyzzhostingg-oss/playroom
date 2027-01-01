import 'package:material_ui/material_ui.dart';
import '../../theme/nexus_theme.dart';
import '../../widgets/nexus_module_page.dart';
class ChannelsPage extends StatelessWidget { const ChannelsPage({super.key}); @override Widget build(BuildContext context) => const NexusModulePage(title: 'Channels', eyebrow: 'Broadcast', description: 'Follow updates and announcements from channels.', icon: Icons.campaign_rounded, accent: NexusColors.purple, items: ['Following', 'Discover channels', 'Create channel']); }