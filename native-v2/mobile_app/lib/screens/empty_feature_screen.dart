import 'package:material_ui/material_ui.dart';
import '../theme/nexus_theme.dart';

class EmptyFeatureScreen extends StatelessWidget {
  const EmptyFeatureScreen({required this.title, required this.description, super.key});
  final String title;
  final String description;

  @override
  Widget build(BuildContext context) => Center(
    child: SingleChildScrollView(
      padding: const EdgeInsets.all(22),
      child: Container(
        width: double.infinity,
        padding: const EdgeInsets.all(20),
        decoration: BoxDecoration(
          gradient: const LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: [Color(0xFF29233A), Color(0xFF171721)]),
          border: Border.all(color: const Color(0xFF514B62), width: 1.5),
          borderRadius: BorderRadius.circular(22),
          boxShadow: const [BoxShadow(color: Color(0xFF050508), offset: Offset(5, 5), blurRadius: 0)],
        ),
        child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
          Container(width: 54, height: 54, alignment: Alignment.center,
            decoration: BoxDecoration(color: NexusColors.purple, border: Border.all(color: NexusColors.black, width: 2), borderRadius: BorderRadius.circular(15)),
            child: const Icon(Icons.bolt_rounded, color: NexusColors.white, size: 29)),
          const SizedBox(height: 18),
          Text(title.toUpperCase(), style: const TextStyle(color: NexusColors.white, fontSize: 25, fontWeight: FontWeight.w900, letterSpacing: -0.6)),
          const SizedBox(height: 8),
          Text(description, style: const TextStyle(color: NexusColors.muted, height: 1.5, fontSize: 12)),
          const SizedBox(height: 17),
          Container(height: 4, width: 74, decoration: BoxDecoration(color: NexusColors.lime, borderRadius: BorderRadius.circular(4))),
          const SizedBox(height: 12),
          const Text('NEXUS / MODULE', style: TextStyle(color: NexusColors.lime, fontSize: 9, fontWeight: FontWeight.w900, letterSpacing: 1.5)),
        ]),
      ),
    ),
  );
}