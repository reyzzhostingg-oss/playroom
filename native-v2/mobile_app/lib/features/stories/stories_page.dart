import 'package:material_ui/material_ui.dart';
import '../../theme/nexus_theme.dart';
import '../../widgets/nexus_module_page.dart';
class StoriesPage extends StatelessWidget { const StoriesPage({super.key}); @override Widget build(BuildContext context) => const NexusModulePage(title: 'Stories', eyebrow: 'Moments', description: 'Share short-lived updates with your selected audience.', icon: Icons.auto_awesome_rounded, accent: NexusColors.pink, items: ['Recent stories', 'Your story', 'Story privacy']); }