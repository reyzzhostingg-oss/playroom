import 'package:flutter/material.dart';

abstract final class NexusColors {
  static const background = Color(0xFF070A13);
  static const surface = Color(0xFF11182A);
  static const violet = Color(0xFF9B7BFF);
  static const blue = Color(0xFF4D8DFF);
  static const cyan = Color(0xFF54D8F2);
  static const lime = Color(0xFFB8F36A);
  static const text = Color(0xFFF4F6FF);
  static const muted = Color(0xFF929BB2);
  static const border = Color(0x44FFFFFF);
}

abstract final class NexusTheme {
  static ThemeData get dark {
    final scheme = ColorScheme.fromSeed(seedColor: NexusColors.violet,
      brightness: Brightness.dark, surface: NexusColors.surface);
    return ThemeData(
      useMaterial3: true, brightness: Brightness.dark, colorScheme: scheme,
      scaffoldBackgroundColor: NexusColors.background,
      inputDecorationTheme: InputDecorationTheme(
        filled: true, fillColor: Colors.white.withValues(alpha: .055),
        hintStyle: const TextStyle(color: NexusColors.muted),
        border: OutlineInputBorder(borderRadius: BorderRadius.circular(18),
          borderSide: const BorderSide(color: NexusColors.border)),
        enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(18),
          borderSide: const BorderSide(color: NexusColors.border)),
        focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(18),
          borderSide: const BorderSide(color: NexusColors.cyan, width: 1.4)),
      ),
    );
  }
}
