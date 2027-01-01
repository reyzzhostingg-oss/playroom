import 'package:material_ui/material_ui.dart';
import '../../theme/nexus_theme.dart';

class StreakPage extends StatelessWidget {
  const StreakPage({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: NexusColors.canvas,
      appBar: AppBar(
        backgroundColor: NexusColors.canvas,
        foregroundColor: NexusColors.white,
        title: const Text('STREAK', style: TextStyle(
          fontWeight: FontWeight.w900, letterSpacing: 1)),
      ),
      body: ListView(
        padding: const EdgeInsets.all(18),
        children: [
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              color: NexusColors.pink,
              border: Border.all(color: NexusColors.black, width: 3),
              borderRadius: BorderRadius.circular(20),
              boxShadow: const [BoxShadow(color: NexusColors.black,
                offset: Offset(5, 5), blurRadius: 0)],
            ),
            child: const Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Icon(Icons.local_fire_department_rounded,
                  color: NexusColors.white, size: 38),
                SizedBox(height: 12),
                Text('KEEP THE CONNECTION ALIVE',
                  style: TextStyle(color: NexusColors.white,
                    fontSize: 20, fontWeight: FontWeight.w900)),
                SizedBox(height: 8),
                Text('Streak dihitung dari aktivitas yang memenuhi aturan '
                  'di percakapan. Data streak akan dimuat dari backend.',
                  style: TextStyle(color: NexusColors.white, height: 1.4)),
              ],
            ),
          ),
          const SizedBox(height: 18),
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(color: NexusColors.surface,
              border: Border.all(color: NexusColors.black, width: 2),
              borderRadius: BorderRadius.circular(16)),
            child: const Row(children: [
              Icon(Icons.cloud_off_rounded, color: NexusColors.yellow),
              SizedBox(width: 10),
              Expanded(child: Text(
                'Data streak belum tersedia karena endpoint dan database streak '
                'belum aktif. Tidak menampilkan angka palsu.',
                style: TextStyle(color: NexusColors.muted, height: 1.4))),
            ]),
          ),
        ],
      ),
    );
  }
}