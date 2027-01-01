import 'package:material_ui/material_ui.dart';
import '../../theme/nexus_theme.dart';

class StreakPage extends StatelessWidget {
  const StreakPage({super.key});

  @override
  Widget build(BuildContext context) => Scaffold(
    backgroundColor: NexusColors.canvas,
    appBar: AppBar(
      backgroundColor: NexusColors.canvas,
      foregroundColor: NexusColors.white,
      elevation: 0,
      title: const Text('STREAK', style: TextStyle(fontWeight: FontWeight.w900, letterSpacing: 1.2)),
    ),
    body: ListView(padding: const EdgeInsets.fromLTRB(18, 8, 18, 26), children: [
      Container(
        padding: const EdgeInsets.all(19),
        decoration: BoxDecoration(
          gradient: const LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: [Color(0xFFFF5CA8), Color(0xFFB72D76), Color(0xFF4A1740)]),
          border: Border.all(color: NexusColors.black, width: 3),
          borderRadius: BorderRadius.circular(23),
          boxShadow: const [BoxShadow(color: NexusColors.black, offset: Offset(6, 6), blurRadius: 0)],
        ),
        child: Stack(children: [
          Positioned(right: -10, top: -12, child: Transform.rotate(angle: -0.2, child: const Icon(Icons.local_fire_department_rounded, size: 110, color: Color(0x33FFFFFF)))),
          Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Container(padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 5), decoration: BoxDecoration(color: NexusColors.yellow, border: Border.all(color: NexusColors.black, width: 1.5), borderRadius: BorderRadius.circular(7)),
              child: const Text('NEXUS DAILY', style: TextStyle(color: NexusColors.black, fontSize: 9, fontWeight: FontWeight.w900, letterSpacing: 1))),
            const SizedBox(height: 20),
            const Icon(Icons.local_fire_department_rounded, color: NexusColors.white, size: 39),
            const SizedBox(height: 10),
            const Text('KEEP THE\nCONNECTION ALIVE.', style: TextStyle(color: NexusColors.white, fontSize: 25, height: 1, fontWeight: FontWeight.w900, letterSpacing: -0.8)),
            const SizedBox(height: 10),
            const Text('Setiap obrolan punya cerita. Jaga ritmenya bersama circle kamu.', style: TextStyle(color: Color(0xFFFFE2F0), fontSize: 12, height: 1.45, fontWeight: FontWeight.w700)),
          ]),
        ]),
      ),
      const SizedBox(height: 20),
      const Text('YOUR ACTIVITY', style: TextStyle(color: NexusColors.white, fontSize: 13, fontWeight: FontWeight.w900, letterSpacing: 1.3)),
      const SizedBox(height: 10),
      Container(
        padding: const EdgeInsets.all(15),
        decoration: BoxDecoration(color: const Color(0xFF20202B), border: Border.all(color: const Color(0xFF4B4659), width: 1.3), borderRadius: BorderRadius.circular(16)),
        child: const Row(children: [
          Icon(Icons.cloud_off_rounded, color: NexusColors.yellow, size: 23),
          SizedBox(width: 11),
          Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text('SYNC IS NOT READY', style: TextStyle(color: NexusColors.white, fontSize: 11, fontWeight: FontWeight.w900, letterSpacing: 0.6)),
            SizedBox(height: 4),
            Text('Data streak belum tersedia karena endpoint dan database streak belum aktif. Angka tidak dibuat-buat.', style: TextStyle(color: NexusColors.muted, fontSize: 11, height: 1.4)),
          ])),
        ]),
      ),
    ]),
  );
}