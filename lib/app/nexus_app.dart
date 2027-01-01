import 'package:flutter/material.dart';
import '../features/auth/presentation/auth_gate.dart';
import '../theme/nexus_theme.dart';

class NexusApp extends StatelessWidget {
  const NexusApp({super.key, required this.backendConfigured});
  final bool backendConfigured;

  @override
  Widget build(BuildContext context) => MaterialApp(
    title: 'NEXUS CHAT',
    debugShowCheckedModeBanner: false,
    theme: NexusTheme.dark,
    home: AuthGate(backendConfigured: backendConfigured),
  );
}
