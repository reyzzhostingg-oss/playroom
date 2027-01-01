import 'package:material_ui/material_ui.dart';
import '../theme/nexus_theme.dart';
import '../features/streak/streak_page.dart';
import 'package:flutter_svg/flutter_svg.dart';

class HomeDashboard extends StatelessWidget {
  const HomeDashboard({super.key});

  @override
  Widget build(BuildContext context) {
    return SingleChildScrollView(
      padding: const EdgeInsets.fromLTRB(18, 8, 18, 26),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          Container(
            padding: const EdgeInsets.all(3),
            decoration: BoxDecoration(
              color: NexusColors.lime,
              border: Border.all(color: NexusColors.black, width: 2.5),
              borderRadius: BorderRadius.circular(17),
              boxShadow: const [BoxShadow(color: NexusColors.purple, offset: Offset(4, 4), blurRadius: 0)],
            ),
            child: ClipRRect(
              borderRadius: BorderRadius.circular(12),
              child: SvgPicture.asset('assets/images/nexus_chat_icon.svg', width: 48, height: 48, fit: BoxFit.cover),
            ),
          ),
          const SizedBox(width: 13),
          const Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text('NEXUS CHAT', style: TextStyle(color: NexusColors.white, fontSize: 23, fontWeight: FontWeight.w900, letterSpacing: -0.8)),
            SizedBox(height: 3),
            Text('THE NEXT LEVEL OF CONNECTION', style: TextStyle(color: NexusColors.lime, fontSize: 9, fontWeight: FontWeight.w900, letterSpacing: 1.1)),
          ])),
          Container(
            width: 42, height: 42,
            decoration: BoxDecoration(color: const Color(0xFF242432), border: Border.all(color: const Color(0xFF454554), width: 1.5), borderRadius: BorderRadius.circular(14)),
            child: const Icon(Icons.notifications_none_rounded, color: NexusColors.white, size: 22),
          ),
        ]),
        const SizedBox(height: 22),
        const _HeroCard(),
        const SizedBox(height: 24),
        Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: const [
          Text('YOUR UNIVERSE', style: TextStyle(color: NexusColors.white, fontSize: 14, fontWeight: FontWeight.w900, letterSpacing: 1.4)),
          Text('EXPLORE ALL  ↗', style: TextStyle(color: NexusColors.lime, fontSize: 9, fontWeight: FontWeight.w900, letterSpacing: 1)),
        ]),
        const SizedBox(height: 12),
        const Row(children: [
          Expanded(child: _FeatureTile(title: 'MESSAGES', detail: 'Private & group chat', icon: Icons.forum_rounded, color: NexusColors.purple, tag: 'CONNECT')),
          SizedBox(width: 11),
          Expanded(child: _FeatureTile(title: 'COMMUNITY', detail: 'Groups & channels', icon: Icons.hub_rounded, color: NexusColors.blue, tag: 'TOGETHER')),
        ]),
        const SizedBox(height: 12),
        Row(children: [
          const Expanded(child: _FeatureTile(title: 'ARCADE', detail: 'Play with your crew', icon: Icons.sports_esports_rounded, color: NexusColors.yellow, darkText: true, tag: 'PLAY')),
          const SizedBox(width: 11),
          Expanded(child: _FeatureTile(title: 'STREAK', detail: 'Keep it alive', icon: Icons.local_fire_department_rounded, color: NexusColors.pink, tag: 'DAILY',
            onTap: () => Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => const StreakPage())))),
        ]),
        const SizedBox(height: 22),
        const Text('BUILT FOR YOUR CIRCLE', style: TextStyle(color: NexusColors.white, fontSize: 13, fontWeight: FontWeight.w900, letterSpacing: 1.2)),
        const SizedBox(height: 10),
        const _QuickStrip(),
        const SizedBox(height: 16),
        Container(
          width: double.infinity, padding: const EdgeInsets.all(13),
          decoration: BoxDecoration(color: const Color(0xFF191923), border: Border.all(color: const Color(0xFF393947), width: 1.2), borderRadius: BorderRadius.circular(15)),
          child: const Row(children: [
            Icon(Icons.shield_moon_rounded, color: NexusColors.lime, size: 21),
            SizedBox(width: 10),
            Expanded(child: Text('Your space. Your people. Your rules.', style: TextStyle(color: NexusColors.muted, fontSize: 11, fontWeight: FontWeight.w700))),
            Icon(Icons.arrow_forward_rounded, color: NexusColors.muted, size: 17),
          ]),
        ),
      ]),
    );
  }
}

class _HeroCard extends StatelessWidget {
  const _HeroCard();

  @override
  Widget build(BuildContext context) => Container(
    width: double.infinity, padding: const EdgeInsets.all(19),
    decoration: BoxDecoration(
      gradient: const LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: [Color(0xFF9B4DFF), Color(0xFF5922B8), Color(0xFF25134F)]),
      border: Border.all(color: NexusColors.black, width: 3),
      borderRadius: BorderRadius.circular(23),
      boxShadow: const [BoxShadow(color: NexusColors.black, offset: Offset(6, 6), blurRadius: 0)],
    ),
    child: Stack(children: [
      Positioned(right: -12, top: -17, child: Transform.rotate(angle: 0.25, child: const Icon(Icons.bolt_rounded, size: 115, color: Color(0x339FFFFFF)))),
      Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          Container(padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 5), decoration: BoxDecoration(color: NexusColors.lime, borderRadius: BorderRadius.circular(7), border: Border.all(color: NexusColors.black, width: 1.5)),
            child: const Text('NEXUS / 02', style: TextStyle(color: NexusColors.black, fontSize: 9, fontWeight: FontWeight.w900, letterSpacing: 1))),
          const Spacer(),
          const Icon(Icons.bolt_rounded, color: NexusColors.yellow, size: 22),
        ]),
        const SizedBox(height: 18),
        const Text('MAKE YOUR\nOWN UNIVERSE.', style: TextStyle(color: NexusColors.white, fontSize: 27, height: 0.98, fontWeight: FontWeight.w900, letterSpacing: -1.2)),
        const SizedBox(height: 10),
        const Text('Chat. Play. Create your circle.', style: TextStyle(color: Color(0xFFE6D9FF), fontSize: 12, fontWeight: FontWeight.w700)),
        const SizedBox(height: 18),
        Row(children: [
          Container(padding: const EdgeInsets.symmetric(horizontal: 13, vertical: 9), decoration: BoxDecoration(color: NexusColors.yellow, borderRadius: BorderRadius.circular(10), border: Border.all(color: NexusColors.black, width: 2), boxShadow: const [BoxShadow(color: NexusColors.black, offset: Offset(3, 3), blurRadius: 0)]),
            child: const Text('ENTER NEXUS  ↗', style: TextStyle(color: NexusColors.black, fontSize: 10, fontWeight: FontWeight.w900, letterSpacing: 0.4))),
          const Spacer(),
          const Text('BUILT DIFFERENT', style: TextStyle(color: Color(0xFFDDC9FF), fontSize: 8, fontWeight: FontWeight.w900, letterSpacing: 1)),
        ]),
      ]),
    ]),
  );
}

class _FeatureTile extends StatelessWidget {
  const _FeatureTile({required this.title, required this.detail, required this.icon, required this.color, required this.tag, this.darkText = false, this.onTap});
  final String title, detail, tag;
  final IconData icon;
  final Color color;
  final bool darkText;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final fg = darkText ? NexusColors.black : NexusColors.white;
    return Material(color: Colors.transparent, child: InkWell(
      borderRadius: BorderRadius.circular(18), onTap: onTap,
      child: Ink(
        height: 139, padding: const EdgeInsets.all(13),
        decoration: BoxDecoration(color: color, border: Border.all(color: NexusColors.black, width: 2.5), borderRadius: BorderRadius.circular(18),
          boxShadow: const [BoxShadow(color: NexusColors.black, offset: Offset(4, 4), blurRadius: 0)]),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [Icon(icon, color: fg, size: 27), const Spacer(), Icon(Icons.north_east_rounded, color: fg, size: 17)]),
          const Spacer(),
          Text(tag, style: TextStyle(color: fg.withValues(alpha: 0.72), fontSize: 8, fontWeight: FontWeight.w900, letterSpacing: 1.4)),
          const SizedBox(height: 3),
          Text(title, style: TextStyle(color: fg, fontWeight: FontWeight.w900, fontSize: 13, letterSpacing: 0.3)),
          const SizedBox(height: 3),
          Text(detail, maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(color: fg.withValues(alpha: 0.82), fontWeight: FontWeight.w700, fontSize: 9)),
        ]),
      ),
    ));
  }
}

class _QuickStrip extends StatelessWidget {
  const _QuickStrip();
  @override
  Widget build(BuildContext context) => Row(children: const [
    Expanded(child: _QuickItem(icon: Icons.bolt_rounded, title: 'FAST', subtitle: 'Real-time')),
    SizedBox(width: 8),
    Expanded(child: _QuickItem(icon: Icons.lock_rounded, title: 'PRIVATE', subtitle: 'Your circle')),
    SizedBox(width: 8),
    Expanded(child: _QuickItem(icon: Icons.palette_rounded, title: 'CUSTOM', subtitle: 'Your style')),
  ]);
}

class _QuickItem extends StatelessWidget {
  const _QuickItem({required this.icon, required this.title, required this.subtitle});
  final IconData icon; final String title, subtitle;
  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 12),
    decoration: BoxDecoration(color: const Color(0xFF20202D), border: Border.all(color: const Color(0xFF3B3B4B), width: 1.2), borderRadius: BorderRadius.circular(13)),
    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Icon(icon, color: NexusColors.lime, size: 18), const SizedBox(height: 8),
      Text(title, style: const TextStyle(color: NexusColors.white, fontSize: 9, fontWeight: FontWeight.w900, letterSpacing: 0.5)),
      const SizedBox(height: 2),
      Text(subtitle, style: const TextStyle(color: NexusColors.muted, fontSize: 8, fontWeight: FontWeight.w600)),
    ]),
  );
}
