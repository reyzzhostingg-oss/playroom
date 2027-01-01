import 'package:material_ui/material_ui.dart';
import '../../theme/nexus_theme.dart';
import '../../widgets/nexus_module_page.dart';
class AdminPage extends StatelessWidget { const AdminPage({super.key}); @override Widget build(BuildContext context) => const NexusModulePage(title: 'Admin center', eyebrow: 'Owner tools', description: 'Administrative controls are available only after secure owner authentication is connected.', icon: Icons.admin_panel_settings_rounded, accent: NexusColors.pink, items: ['Service status', 'Moderation', 'Verification management']); }