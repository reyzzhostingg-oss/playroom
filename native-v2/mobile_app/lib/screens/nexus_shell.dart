import 'package:material_ui/material_ui.dart';
import '../theme/nexus_theme.dart';
import '../widgets/brutal_notch.dart';
import '../widgets/brutal_tab_bar.dart';
import '../features/streak/streak_page.dart';
import 'arcade_page.dart';
import 'chat_page.dart';
import 'communities_page.dart';
import 'home_dashboard.dart';
import 'profile_page.dart';

class NexusShell extends StatefulWidget {
  const NexusShell({super.key});

  @override
  State<NexusShell> createState() => _NexusShellState();
}

class _NexusShellState extends State<NexusShell> {
  int _selectedIndex = 0;

  static const List<Widget> _pages = [
    HomeDashboard(),
    ChatPage(),
    CommunitiesPage(),
    ArcadePage(),
    ProfilePage(),
  ];

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: NexusColors.canvas,
      body: SafeArea(
        child: Column(
          children: [
            const BrutalNotch(),
            Expanded(
              child: IndexedStack(
                index: _selectedIndex,
                children: _pages,
              ),
            ),
            BrutalTabBar(
              selectedIndex: _selectedIndex,
              onChanged: (index) => setState(() => _selectedIndex = index),
            ),
          ],
        ),
      ),
    );
  }
}
