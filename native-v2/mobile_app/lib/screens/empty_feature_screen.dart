import 'package:material_ui/material_ui.dart';
import '../theme/nexus_theme.dart';

class EmptyFeatureScreen extends StatelessWidget {
  const EmptyFeatureScreen({
    required this.title,
    required this.description,
    super.key,
  });

  final String title;
  final String description;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(28),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(
              Icons.construction_rounded,
              color: NexusColors.yellow,
              size: 42,
            ),
            const SizedBox(height: 14),
            Text(
              title.toUpperCase(),
              style: const TextStyle(
                color: NexusColors.white,
                fontSize: 23,
                fontWeight: FontWeight.w900,
              ),
            ),
            const SizedBox(height: 8),
            Text(
              description,
              textAlign: TextAlign.center,
              style: const TextStyle(
                color: NexusColors.muted,
                height: 1.5,
              ),
            ),
          ],
        ),
      ),
    );
  }
}