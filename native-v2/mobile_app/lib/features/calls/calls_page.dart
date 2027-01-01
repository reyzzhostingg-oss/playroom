import 'package:material_ui/material_ui.dart';
import '../../theme/nexus_theme.dart';
import '../../widgets/nexus_module_page.dart';
class CallsPage extends StatelessWidget { const CallsPage({super.key}); @override Widget build(BuildContext context) => const NexusModulePage(title: 'Calls', eyebrow: 'Stay connected', description: 'Voice and video call history and calling controls.', icon: Icons.video_call_rounded, accent: NexusColors.lime, items: ['Recent calls', 'Voice calls', 'Video calls']); }