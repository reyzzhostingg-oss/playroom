import 'package:material_ui/material_ui.dart';
import '../theme/nexus_theme.dart';

class BrutalNotch extends StatelessWidget {
  const BrutalNotch({super.key});

  @override
  Widget build(BuildContext context) => Container(
    margin: const EdgeInsets.fromLTRB(16, 8, 16, 12),
    padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 11),
    decoration: BoxDecoration(
      color: const Color(0xFF20202B),
      border: Border.all(color: const Color(0xFF514B62), width: 1.5),
      borderRadius: BorderRadius.circular(17),
      boxShadow: const [BoxShadow(color: Color(0xFF050508), offset: Offset(0, 5), blurRadius: 0)],
    ),
    child: Row(children: [
      Container(
        width: 38, height: 38, alignment: Alignment.center,
        decoration: BoxDecoration(color: NexusColors.lime, border: Border.all(color: NexusColors.black, width: 2), borderRadius: BorderRadius.circular(12),
          boxShadow: const [BoxShadow(color: NexusColors.purple, offset: Offset(3, 3), blurRadius: 0)]),
        child: const Icon(Icons.bolt_rounded, color: NexusColors.black, size: 24),
      ),
      const SizedBox(width: 12),
      const Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisSize: MainAxisSize.min, children: [
        Text('NEXUS CHAT', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w900, letterSpacing: 1.1, color: NexusColors.white)),
        SizedBox(height: 2),
        Text('THE NEXT LEVEL OF CONNECTION', style: TextStyle(fontSize: 8, fontWeight: FontWeight.w900, letterSpacing: 0.8, color: NexusColors.lime)),
      ])),
      Container(padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 6), decoration: BoxDecoration(color: const Color(0xFF30303D), border: Border.all(color: const Color(0xFF575466)), borderRadius: BorderRadius.circular(9)),
        child: const Row(children: [Icon(Icons.circle, color: NexusColors.lime, size: 7), SizedBox(width: 5), Text('V2', style: TextStyle(color: NexusColors.white, fontSize: 9, fontWeight: FontWeight.w900, letterSpacing: 1))])),
    ]),
  );
}