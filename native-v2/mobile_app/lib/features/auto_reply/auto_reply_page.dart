import 'package:material_ui/material_ui.dart';
import '../../theme/nexus_theme.dart';
import '../../widgets/nexus_module_page.dart';
class AutoReplyPage extends StatelessWidget { const AutoReplyPage({super.key}); @override Widget build(BuildContext context) => const NexusModulePage(title: 'Auto reply', eyebrow: 'Smart responses', description: 'Configure automatic replies when you are unavailable.', icon: Icons.reply_all_rounded, accent: NexusColors.blue, items: ['Enable auto reply', 'Reply message', 'Active schedule']); }