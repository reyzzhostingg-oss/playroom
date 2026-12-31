import 'package:material_ui/material_ui.dart';
import '../theme/nexus_theme.dart';

class HomeDashboard extends StatelessWidget {
  const HomeDashboard({super.key});

  @override
  Widget build(BuildContext context) {
    return SingleChildScrollView(
      padding: const EdgeInsets.fromLTRB(18, 4, 18, 22),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'YOUR SPACE.\nYOUR PEOPLE.',
            style: TextStyle(
              color: NexusColors.white,
              fontSize: 31,
              height: 1.02,
              fontWeight: FontWeight.w900,
              letterSpacing: -1.1,
            ),
          ),
          const SizedBox(height: 12),
          const Text(
            'Chat, connect, and play in one place.',
            style: TextStyle(color: NexusColors.muted, fontSize: 14),
          ),
          const SizedBox(height: 22),
          const _BuildStatusCard(),
          const SizedBox(height: 18),
          const Text(
            'NEXUS UNIVERSE',
            style: TextStyle(
              color: NexusColors.white,
              fontSize: 13,
              fontWeight: FontWeight.w900,
              letterSpacing: 1.3,
            ),
          ),
          const SizedBox(height: 10),
          const Row(
            children: [
              Expanded(
                child: _FeatureTile(
                  title: 'MESSAGES',
                  detail: 'Private & group chat',
                  icon: Icons.forum_rounded,
                  color: NexusColors.purple,
                ),
              ),
              SizedBox(width: 10),
              Expanded(
                child: _FeatureTile(
                  title: 'COMMUNITY',
                  detail: 'Groups & channels',
                  icon: Icons.hub_rounded,
                  color: NexusColors.blue,
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          const Row(
            children: [
              Expanded(
                child: _FeatureTile(
                  title: 'ARCADE',
                  detail: 'Four multiplayer games',
                  icon: Icons.sports_esports_rounded,
                  color: NexusColors.yellow,
                  darkText: true,
                ),
              ),
              SizedBox(width: 10),
              Expanded(
                child: _FeatureTile(
                  title: 'STREAK',
                  detail: 'Per chat & group',
                  icon: Icons.local_fire_department_rounded,
                  color: NexusColors.pink,
                ),
              ),
            ],
          ),
          const SizedBox(height: 18),
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(15),
            decoration: BoxDecoration(
              color: const Color(0xFF20202D),
              border: Border.all(color: NexusColors.black, width: 2),
              borderRadius: BorderRadius.circular(16),
            ),
            child: const Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Icon(Icons.info_outline_rounded, color: NexusColors.lime),
                SizedBox(width: 10),
                Expanded(
                  child: Text(
                    'Ini adalah fondasi UI V2. Data akun, pesan, streak, dan aktivitas belum ditampilkan sebagai data palsu; semuanya akan muncul setelah modul backend terkait tersedia.',
                    style: TextStyle(
                      color: NexusColors.muted,
                      fontSize: 12,
                      height: 1.4,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _BuildStatusCard extends StatelessWidget {
  const _BuildStatusCard();

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(17),
      decoration: BoxDecoration(
        color: NexusColors.purple,
        border: Border.all(color: NexusColors.black, width: 3),
        borderRadius: BorderRadius.circular(18),
        boxShadow: const [
          BoxShadow(
            color: NexusColors.black,
            offset: Offset(5, 5),
            blurRadius: 0,
          ),
        ],
      ),
      child: const Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(Icons.bolt_rounded, color: NexusColors.white, size: 26),
              SizedBox(width: 7),
              Text(
                'NEXUS CHAT V2',
                style: TextStyle(
                  color: NexusColors.white,
                  fontWeight: FontWeight.w900,
                  letterSpacing: 1,
                ),
              ),
              Spacer(),
              _StatusTag(),
            ],
          ),
          SizedBox(height: 14),
          Text(
            'BUILT DIFFERENT.',
            style: TextStyle(
              color: NexusColors.white,
              fontSize: 23,
              fontWeight: FontWeight.w900,
              letterSpacing: -0.5,
            ),
          ),
          SizedBox(height: 4),
          Text(
            'Native Flutter • Custom Node.js API',
            style: TextStyle(
              color: NexusColors.white,
              fontSize: 12,
              fontWeight: FontWeight.w700,
            ),
          ),
        ],
      ),
    );
  }
}

class _StatusTag extends StatelessWidget {
  const _StatusTag();

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 5),
      decoration: BoxDecoration(
        color: NexusColors.yellow,
        border: Border.all(color: NexusColors.black, width: 2),
        borderRadius: BorderRadius.circular(8),
      ),
      child: const Text(
        'V2 FOUNDATION',
        style: TextStyle(
          color: NexusColors.black,
          fontSize: 8,
          fontWeight: FontWeight.w900,
        ),
      ),
    );
  }
}

class _FeatureTile extends StatelessWidget {
  const _FeatureTile({
    required this.title,
    required this.detail,
    required this.icon,
    required this.color,
    this.darkText = false,
  });

  final String title;
  final String detail;
  final IconData icon;
  final Color color;
  final bool darkText;

  @override
  Widget build(BuildContext context) {
    final foreground = darkText ? NexusColors.black : NexusColors.white;
    return Container(
      height: 120,
      padding: const EdgeInsets.all(13),
      decoration: BoxDecoration(
        color: color,
        border: Border.all(color: NexusColors.black, width: 3),
        borderRadius: BorderRadius.circular(16),
        boxShadow: const [
          BoxShadow(
            color: NexusColors.black,
            offset: Offset(3, 3),
            blurRadius: 0,
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, color: foreground, size: 25),
          const Spacer(),
          Text(
            title,
            style: TextStyle(
              color: foreground,
              fontWeight: FontWeight.w900,
              fontSize: 12,
            ),
          ),
          const SizedBox(height: 3),
          Text(
            detail,
            style: TextStyle(
              color: foreground.withValues(alpha: 0.82),
              fontWeight: FontWeight.w600,
              fontSize: 10,
            ),
          ),
        ],
      ),
    );
  }
}