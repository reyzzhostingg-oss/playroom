import 'package:material_ui/material_ui.dart';
import '../../theme/nexus_theme.dart';
import '../../widgets/nexus_module_page.dart';
class SettingsPage extends StatelessWidget { const SettingsPage({super.key}); @override Widget build(BuildContext context) => const NexusModulePage(title: 'Settings', eyebrow: 'Control center', description: 'Customize your NEXUS CHAT experience and account preferences.', icon: Icons.settings_rounded, accent: NexusColors.lime, items: ['Account', 'Privacy and security', 'Notifications', 'Appearance']); }