import 'package:material_ui/material_ui.dart';
import '../theme/nexus_theme.dart';
import '../widgets/nexus_module_page.dart';

class ArcadePage extends StatelessWidget {
  const ArcadePage({super.key});
  @override
  Widget build(BuildContext context) => const NexusModulePage(title: 'Arcade', eyebrow: 'Play together', description: 'Mini-games and friendly challenges for your circle.', icon: Icons.sports_esports_rounded, accent: NexusColors.yellow, items: ['UNO', 'Chess', 'Ludo', 'Snakes and ladders']);
}