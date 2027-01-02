import 'dart:ui';
import 'package:flutter/material.dart';
import '../theme/nexus_theme.dart';

class NexusBackdrop extends StatelessWidget {
  const NexusBackdrop({super.key, required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context) => Stack(
    fit: StackFit.expand,
    children: [
      const DecoratedBox(
        decoration: BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [Color(0xFF111A32), NexusColors.background, Color(0xFF101B2B)],
            stops: [0, .55, 1],
          ),
        ),
      ),
      Positioned(top: -150, left: -110,
        child: _GlowOrb(color: NexusColors.violet.withValues(alpha: .24), size: 330)),
      Positioned(top: 210, right: -170,
        child: _GlowOrb(color: NexusColors.blue.withValues(alpha: .18), size: 360)),
      Positioned(bottom: -190, left: 20,
        child: _GlowOrb(color: NexusColors.cyan.withValues(alpha: .12), size: 340)),
      child,
    ],
  );
}

class _GlowOrb extends StatelessWidget {
  const _GlowOrb({required this.color, required this.size});
  final Color color;
  final double size;

  @override
  Widget build(BuildContext context) => IgnorePointer(
    child: Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        gradient: RadialGradient(colors: [color, color.withValues(alpha: 0)]),
      ),
    ),
  );
}

class GlassSurface extends StatelessWidget {
  const GlassSurface({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(18),
    this.radius = 24,
    this.tint,
    this.blur = 18,
    this.borderColor,
  });
  final Widget child;
  final EdgeInsetsGeometry padding;
  final double radius;
  final Color? tint;
  final double blur;
  final Color? borderColor;

  @override
  Widget build(BuildContext context) => ClipRRect(
    borderRadius: BorderRadius.circular(radius),
    child: BackdropFilter(
      filter: ImageFilter.blur(sigmaX: blur, sigmaY: blur),
      child: Container(
        padding: padding,
        decoration: BoxDecoration(
          color: tint ?? Colors.white.withValues(alpha: .065),
          borderRadius: BorderRadius.circular(radius),
          border: Border.all(color: borderColor ?? Colors.white.withValues(alpha: .13)),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withValues(alpha: .18),
              blurRadius: 28,
              offset: const Offset(0, 12),
            ),
          ],
        ),
        child: child,
      ),
    ),
  );
}

class NexusSectionTitle extends StatelessWidget {
  const NexusSectionTitle({
    super.key,
    required this.title,
    required this.subtitle,
    this.trailing,
  });
  final String title;
  final String subtitle;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) => Row(
    crossAxisAlignment: CrossAxisAlignment.end,
    children: [
      Expanded(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(title, style: const TextStyle(
              fontSize: 25, height: 1.05, fontWeight: FontWeight.w900, letterSpacing: -.7,
            )),
            const SizedBox(height: 7),
            Text(subtitle, style: const TextStyle(
              color: NexusColors.muted, height: 1.35, fontSize: 12,
            )),
          ],
        ),
      ),
      if (trailing != null) trailing!,
    ],
  );
}
