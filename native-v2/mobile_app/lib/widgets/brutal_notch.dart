import 'package:material_ui/material_ui.dart';
import '../theme/nexus_theme.dart';

class BrutalNotch extends StatelessWidget {
  const BrutalNotch({super.key});

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.fromLTRB(16, 8, 16, 12),
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 13),
      decoration: BoxDecoration(
        color: NexusColors.surface,
        border: Border.all(color: NexusColors.black, width: 3),
        borderRadius: BorderRadius.circular(18),
        boxShadow: const [
          BoxShadow(
            color: NexusColors.purple,
            offset: Offset(4, 4),
            blurRadius: 0,
          ),
        ],
      ),
      child: Row(
        children: [
          Container(
            width: 34,
            height: 34,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: NexusColors.yellow,
              border: Border.all(color: NexusColors.black, width: 2),
              borderRadius: BorderRadius.circular(10),
            ),
            child: const Icon(
              Icons.bolt_rounded,
              color: NexusColors.black,
              size: 23,
            ),
          ),
          const SizedBox(width: 10),
          const Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  'NEXUS CHAT',
                  style: TextStyle(
                    fontSize: 15,
                    fontWeight: FontWeight.w900,
                    letterSpacing: 1.1,
                    color: NexusColors.white,
                  ),
                ),
                Text(
                  'YOUR SPACE. YOUR PEOPLE.',
                  style: TextStyle(
                    fontSize: 8,
                    fontWeight: FontWeight.w800,
                    letterSpacing: 1.15,
                    color: NexusColors.muted,
                  ),
                ),
              ],
            ),
          ),
          Container(
            width: 10,
            height: 10,
            decoration: const BoxDecoration(
              color: NexusColors.lime,
              shape: BoxShape.circle,
            ),
          ),
          const SizedBox(width: 6),
          const Text(
            'V2',
            style: TextStyle(
              fontSize: 11,
              fontWeight: FontWeight.w900,
              color: NexusColors.lime,
            ),
          ),
        ],
      ),
    );
  }
}