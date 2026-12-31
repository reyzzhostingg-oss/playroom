import 'package:material_ui/material_ui.dart';
import '../theme/nexus_theme.dart';

class BrutalTabBar extends StatelessWidget {
  const BrutalTabBar({
    required this.selectedIndex,
    required this.onChanged,
    super.key,
  });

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
  Widget build(BuildContext context) {
    return SafeArea(
      top: false,
      child: Container(
        margin: const EdgeInsets.fromLTRB(14, 4, 14, 10),
        padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 7),
        decoration: BoxDecoration(
          color: NexusColors.white,
          border: Border.all(color: NexusColors.black, width: 3),
          borderRadius: BorderRadius.circular(19),
          boxShadow: const [
            BoxShadow(
              color: NexusColors.black,
              offset: Offset(0, 5),
              blurRadius: 0,
            ),
          ],
        ),
        child: Row(
          children: List.generate(_tabs.length, (index) {
            final tab = _tabs[index];
            final active = index == selectedIndex;
            final accent = index.isEven ? NexusColors.purple : NexusColors.yellow;
            return Expanded(
              child: Semantics(
                button: true,
                selected: active,
                label: tab.label,
                child: InkWell(
                  borderRadius: BorderRadius.circular(13),
                  onTap: () => onChanged(index),
                  child: AnimatedContainer(
                    duration: const Duration(milliseconds: 170),
                    curve: Curves.easeOutBack,
                    margin: EdgeInsets.only(top: active ? 0 : 4),
                    padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 2),
                    decoration: BoxDecoration(
                      color: active ? accent : Colors.transparent,
                      border: active
                          ? Border.all(color: NexusColors.black, width: 2)
                          : null,
                      borderRadius: BorderRadius.circular(13),
                      boxShadow: active
                          ? const [
                              BoxShadow(
                                color: NexusColors.black,
                                offset: Offset(2, 2),
                                blurRadius: 0,
                              ),
                            ]
                          : null,
                    ),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(tab.icon, size: 21, color: NexusColors.black),
                        const SizedBox(height: 3),
                        Text(
                          tab.label,
                          maxLines: 1,
                          style: const TextStyle(
                            fontSize: 9,
                            fontWeight: FontWeight.w900,
                            color: NexusColors.black,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            );
          }),
        ),
      ),
    );
  }
}