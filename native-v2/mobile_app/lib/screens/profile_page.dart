import 'package:material_ui/material_ui.dart';
import '../theme/nexus_theme.dart';
import '../widgets/nexus_module_page.dart';

class ProfilePage extends StatelessWidget {
  const ProfilePage({super.key});
  @override
  Widget build(BuildContext context) => const NexusModulePage(title: 'Your profile', eyebrow: 'Identity & account', description: 'Manage your username, profile details, privacy, and account preferences.', icon: Icons.person_rounded, accent: NexusColors.pink, items: ['Edit profile', 'Privacy and security', 'Notifications', 'Settings']);
}