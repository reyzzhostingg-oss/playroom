import 'package:material_ui/material_ui.dart';
import '../theme/nexus_theme.dart';

class NexusModulePage extends StatelessWidget {
  const NexusModulePage({super.key, required this.title, required this.eyebrow, required this.description, required this.icon, required this.accent, this.items = const []});
  final String title, eyebrow, description;
  final IconData icon;
  final Color accent;
  final List<String> items;

  @override
  Widget build(BuildContext context) => ListView(
    padding: const EdgeInsets.fromLTRB(18, 12, 18, 28),
    children: [
      Row(children: [
        Container(width: 46, height: 46, decoration: BoxDecoration(color: accent, border: Border.all(color: NexusColors.black, width: 2.5), borderRadius: BorderRadius.circular(14), boxShadow: const [BoxShadow(color: NexusColors.black, offset: Offset(3, 3), blurRadius: 0)]), child: Icon(icon, color: accent == NexusColors.yellow || accent == NexusColors.lime ? NexusColors.black : NexusColors.white, size: 24)),
        const SizedBox(width: 13),
        Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(eyebrow.toUpperCase(), style: const TextStyle(color: NexusColors.lime, fontSize: 9, fontWeight: FontWeight.w900, letterSpacing: 1.4)),
          Text(title.toUpperCase(), style: const TextStyle(color: NexusColors.white, fontSize: 23, fontWeight: FontWeight.w900, letterSpacing: -0.5)),
        ])),
      ]),
      const SizedBox(height: 20),
      Container(padding: const EdgeInsets.all(18), decoration: BoxDecoration(gradient: LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: [accent.withValues(alpha: .28), const Color(0xFF1B1B27)]), border: Border.all(color: accent, width: 1.5), borderRadius: BorderRadius.circular(20), boxShadow: const [BoxShadow(color: NexusColors.black, offset: Offset(5, 5), blurRadius: 0)]), child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Icon(icon, color: accent, size: 34),
        const SizedBox(height: 13),
        Text(title.toUpperCase(), style: const TextStyle(color: NexusColors.white, fontSize: 25, fontWeight: FontWeight.w900)),
        const SizedBox(height: 7),
        Text(description, style: const TextStyle(color: NexusColors.muted, fontSize: 12, height: 1.5)),
      ])),
      if (items.isNotEmpty) ...[
        const SizedBox(height: 23),
        const Text('EXPLORE', style: TextStyle(color: NexusColors.white, fontWeight: FontWeight.w900, letterSpacing: 1.3, fontSize: 12)),
        const SizedBox(height: 10),
        ...items.map((item) => Container(margin: const EdgeInsets.only(bottom: 9), padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14), decoration: BoxDecoration(color: NexusColors.surface, border: Border.all(color: const Color(0xFF3A3948), width: 1.2), borderRadius: BorderRadius.circular(13)), child: Row(children: [
          Icon(Icons.arrow_outward_rounded, color: accent, size: 18),
          const SizedBox(width: 11),
          Expanded(child: Text(item, style: const TextStyle(color: NexusColors.white, fontSize: 12, fontWeight: FontWeight.w800))),
          const Icon(Icons.chevron_right_rounded, color: NexusColors.muted),
        ]))),
      ],
    ],
  );
}