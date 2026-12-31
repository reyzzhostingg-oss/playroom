import 'package:material_ui/material_ui.dart';
import 'screens/nexus_shell.dart';
import 'theme/nexus_theme.dart';

class NexusApp extends StatelessWidget {
  const NexusApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'NEXUS CHAT',
      debugShowCheckedModeBanner: false,
      theme: NexusTheme.dark,
      home: const NexusShell(),
    );
  }
}