import 'package:material_ui/material_ui.dart';
import '../theme/nexus_theme.dart';
import '../features/streak/streak_page.dart';
import 'package:flutter_svg/flutter_svg.dart';

class HomeDashboard extends StatelessWidget {
  const HomeDashboard({super.key});

  @override
  Widget build(BuildContext context) {
    return SingleChildScrollView(
      padding: const EdgeInsets.fromLTRB(18, 4, 18, 22),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(children: [
            ClipRRect(
              borderRadius: BorderRadius.circular(15),
              child: SvgPicture.asset('assets/images/nexus_chat_icon.svg',
                width: 64, height: 64, fit: BoxFit.cover),
            ),
            const SizedBox(width: 13),
            const Expanded(child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('NEXUS CHAT', style: TextStyle(color: NexusColors.white,
                  fontSize: 23, fontWeight: FontWeight.w900, letterSpacing: -0.5)),
                SizedBox(height: 4),
                Text('YOUR SPACE. YOUR PEOPLE.',
                  style: TextStyle(color: NexusColors.muted, fontSize: 10,
                    fontWeight: FontWeight.w800, letterSpacing: 1.1)),
              ],
            )),
          ]),
          const SizedBox(height: 14),
          const Text('Chat, connect, and play in one place.',
            style: TextStyle(color: NexusColors.muted, fontSize: 14)),
          const SizedBox(height: 22),
          const _BuildStatusCard(),
          const SizedBox(height: 18),
          const Text('NEXUS UNIVERSE',
            style: TextStyle(color: NexusColors.white, fontSize: 13,
              fontWeight: FontWeight.w900, letterSpacing: 1.3)),
          const SizedBox(height: 10),
          const Row(children: [
            Expanded(child: _FeatureTile(title: 'MESSAGES',
              detail: 'Private & group chat', icon: Icons.forum_rounded,
              color: NexusColors.purple)),
            SizedBox(width: 10),
            Expanded(child: _FeatureTile(title: 'COMMUNITY',
              detail: 'Groups & channels', icon: Icons.hub_rounded,
              color: NexusColors.blue)),
          ]),
          const SizedBox(height: 10),
          Row(children: [
            const Expanded(child: _FeatureTile(title: 'ARCADE',
              detail: 'Four multiplayer games', icon: Icons.sports_esports_rounded,
              color: NexusColors.yellow, darkText: true)),
            const SizedBox(width: 10),
            Expanded(child: _FeatureTile(title: 'STREAK',
              detail: 'Per chat & group', icon: Icons.local_fire_department_rounded,
              color: NexusColors.pink,
              onTap: () => Navigator.of(context).push(
                MaterialPageRoute<void>(builder: (_) => const StreakPage()),
              ))),
          ]),
          const SizedBox(height: 18),
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(15),
            decoration: BoxDecoration(color: const Color(0xFF20202D),
              border: Border.all(color: NexusColors.black, width: 2),
              borderRadius: BorderRadius.circular(16)),
            child: const Row(crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Icon(Icons.info_outline_rounded, color: NexusColors.lime),
                SizedBox(width: 10),
                Expanded(child: Text(
                  'Akun, pesan, streak, dan aktivitas akan menggunakan data backend. '
                  'Tidak ada statistik contoh yang ditampilkan sebagai data asli.',
                  style: TextStyle(color: NexusColors.muted, fontSize: 12, height: 1.4))),
              ]),
          ),
        ],
      ),
    );
  }
}

class _BuildStatusCard extends StatelessWidget {
  const _BuildStatusCard();

  @override
  Widget build(BuildContext context) => Container(
    width: double.infinity,
    padding: const EdgeInsets.all(17),
    decoration: BoxDecoration(color: NexusColors.purple,
      border: Border.all(color: NexusColors.black, width: 3),
      borderRadius: BorderRadius.circular(18),
      boxShadow: const [BoxShadow(color: NexusColors.black,
        offset: Offset(5, 5), blurRadius: 0)]),
    child: const Column(crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(children: [
          Icon(Icons.bolt_rounded, color: NexusColors.white, size: 26),
          SizedBox(width: 7),
          Text('NEXUS CHAT V2', style: TextStyle(color: NexusColors.white,
            fontWeight: FontWeight.w900, letterSpacing: 1)),
          Spacer(),
          _StatusTag(),
        ]),
        SizedBox(height: 14),
        Text('BUILT DIFFERENT.', style: TextStyle(color: NexusColors.white,
          fontSize: 23, fontWeight: FontWeight.w900, letterSpacing: -0.5)),
        SizedBox(height: 4),
        Text('Native Flutter • Custom Node.js API',
          style: TextStyle(color: NexusColors.white, fontSize: 12,
            fontWeight: FontWeight.w700)),
      ]),
  );
}

class _StatusTag extends StatelessWidget {
  const _StatusTag();
  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 5),
    decoration: BoxDecoration(color: NexusColors.yellow,
      border: Border.all(color: NexusColors.black, width: 2),
      borderRadius: BorderRadius.circular(8)),
    child: const Text('V2 FOUNDATION', style: TextStyle(
      color: NexusColors.black, fontSize: 8, fontWeight: FontWeight.w900)),
  );
}

class _FeatureTile extends StatelessWidget {
  const _FeatureTile({required this.title, required this.detail,
    required this.icon, required this.color, this.darkText = false, this.onTap});

  final String title;
  final String detail;
  final IconData icon;
  final Color color;
  final bool darkText;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final foreground = darkText ? NexusColors.black : NexusColors.white;
    return Material(
      color: Colors.transparent,
      child: InkWell(
        borderRadius: BorderRadius.circular(16),
        onTap: onTap,
        child: Ink(
          height: 120,
          padding: const EdgeInsets.all(13),
          decoration: BoxDecoration(color: color,
            border: Border.all(color: NexusColors.black, width: 3),
            borderRadius: BorderRadius.circular(16),
            boxShadow: const [BoxShadow(color: NexusColors.black,
              offset: Offset(3, 3), blurRadius: 0)]),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Icon(icon, color: foreground, size: 25),
              const Spacer(),
              Text(title, style: TextStyle(color: foreground,
                fontWeight: FontWeight.w900, fontSize: 12)),
              const SizedBox(height: 3),
              Text(detail, style: TextStyle(
                color: foreground.withValues(alpha: 0.82),
                fontWeight: FontWeight.w600, fontSize: 10)),
            ]),
        ),
      ),
    );
  }
}