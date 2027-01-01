import 'package:material_ui/material_ui.dart';
import '../theme/nexus_theme.dart';

class BrutalTabBar extends StatelessWidget {
  const BrutalTabBar({required this.selectedIndex, required this.onChanged, super.key});
  final int selectedIndex;
  final ValueChanged<int> onChanged;

  static const _tabs = <({IconData icon, String label})>[
    (icon: Icons.home_rounded, label: 'Home'),
    (icon: Icons.chat_bubble_rounded, label: 'Chats'),
    (icon: Icons.groups_rounded, label: 'Social'),
    (icon: Icons.sports_esports_rounded, label: 'Arcade'),
    (icon: Icons.person_rounded, label: 'Profile'),
  ];

  @override
  Widget build(BuildContext context) => SafeArea(
    top: false,
    child: Container(
      margin: const EdgeInsets.fromLTRB(14, 5, 14, 11),
      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 7),
      decoration: BoxDecoration(
        color: const Color(0xFF20202B),
        border: Border.all(color: const Color(0xFF565365), width: 1.5),
        borderRadius: BorderRadius.circular(20),
        boxShadow: const [BoxShadow(color: Color(0xFF050508), offset: Offset(0, 6), blurRadius: 0)],
      ),
      child: Row(children: List.generate(_tabs.length, (index) {
        final tab = _tabs[index];
        final active = index == selectedIndex;
        const accents = [NexusColors.lime, NexusColors.purple, NexusColors.blue, NexusColors.yellow, NexusColors.pink];
        final accent = accents[index];
        return Expanded(child: Semantics(
          button: true, selected: active, label: tab.label,
          child: InkWell(
            borderRadius: BorderRadius.circular(14),
            onTap: () => onChanged(index),
            child: AnimatedContainer(
              duration: const Duration(milliseconds: 190),
              curve: Curves.easeOutCubic,
              padding: EdgeInsets.symmetric(vertical: active ? 9 : 8, horizontal: 2),
              decoration: BoxDecoration(
                color: active ? accent : Colors.transparent,
                border: active ? Border.all(color: NexusColors.black, width: 2) : null,
                borderRadius: BorderRadius.circular(13),
                boxShadow: active ? const [BoxShadow(color: NexusColors.black, offset: Offset(2, 3), blurRadius: 0)] : null,
              ),
              child: Column(mainAxisSize: MainAxisSize.min, children: [
                Icon(tab.icon, size: 21, color: active ? NexusColors.black : const Color(0xFFB7B5C4)),
                const SizedBox(height: 3),
                Text(tab.label, maxLines: 1, style: TextStyle(fontSize: 9, fontWeight: FontWeight.w900, color: active ? NexusColors.black : const Color(0xFFB7B5C4))),
              ]),
            ),
          ),
        ));
      })),
    ),
  );
}
