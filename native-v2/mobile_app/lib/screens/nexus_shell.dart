import 'package:material_ui/material_ui.dart';
import '../theme/nexus_theme.dart';
import '../widgets/brutal_notch.dart';
import '../widgets/brutal_tab_bar.dart';
import 'empty_feature_screen.dart';
import 'home_dashboard.dart';

class NexusShell extends StatefulWidget {
  const NexusShell({super.key});

  @override
  State<NexusShell> createState() => _NexusShellState();
}

class _NexusShellState extends State<NexusShell> {
  int _selectedIndex = 0;

  static const _titles = ['Home', 'Chats', 'Communities', 'Arcade', 'Profile'];

  @override
  Widget build(BuildContext context) {
    final Widget page = _selectedIndex == 0
        ? const HomeDashboard()
        : EmptyFeatureScreen(
            title: _titles[_selectedIndex],
            description:
                'Modul ini belum diaktifkan. Halaman akan terhubung ke API NEXUS CHAT setelah implementasi dan pengujian modulnya selesai.',
          );

    return Scaffold(
      backgroundColor: NexusColors.canvas,
      body: SafeArea(
        child: Column(
          children: [
            const BrutalNotch(),
            Expanded(
              child: AnimatedSwitcher(
                duration: const Duration(milliseconds: 180),
                child: KeyedSubtree(
                  key: ValueKey(_selectedIndex),
                  child: page,
                ),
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