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
    final scheme = ColorScheme.fromSeed(
      seedColor: NexusColors.violet,
      brightness: Brightness.dark,
      surface: NexusColors.surface,
    );
    const shape = RoundedRectangleBorder(
      borderRadius: BorderRadius.all(Radius.circular(16)),
    );
    return ThemeData(
      useMaterial3: true,
      brightness: Brightness.dark,
      colorScheme: scheme,
      scaffoldBackgroundColor: NexusColors.background,
      splashFactory: InkSparkle.splashFactory,
      appBarTheme: const AppBarTheme(
        backgroundColor: Colors.transparent,
        foregroundColor: NexusColors.text,
        elevation: 0,
        centerTitle: false,
        titleTextStyle: TextStyle(
          color: NexusColors.text,
          fontSize: 17,
          fontWeight: FontWeight.w800,
        ),
      ),
      textTheme: const TextTheme(
        bodyLarge: TextStyle(color: NexusColors.text),
        bodyMedium: TextStyle(color: NexusColors.text),
        titleLarge: TextStyle(color: NexusColors.text, fontWeight: FontWeight.w900),
        titleMedium: TextStyle(color: NexusColors.text, fontWeight: FontWeight.w800),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: Colors.white.withValues(alpha: .055),
        hintStyle: const TextStyle(color: NexusColors.muted),
        labelStyle: const TextStyle(color: NexusColors.muted),
        contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 17),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(17),
          borderSide: const BorderSide(color: NexusColors.border),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(17),
          borderSide: const BorderSide(color: NexusColors.border),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(17),
          borderSide: const BorderSide(color: NexusColors.cyan, width: 1.4),
        ),
        errorBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(17),
          borderSide: const BorderSide(color: Color(0xFFFF718B)),
        ),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          shape: shape,
          textStyle: const TextStyle(fontWeight: FontWeight.w800, letterSpacing: .4),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          shape: shape,
          side: const BorderSide(color: NexusColors.border),
          textStyle: const TextStyle(fontWeight: FontWeight.w800, letterSpacing: .4),
        ),
      ),
      snackBarTheme: SnackBarThemeData(
        behavior: SnackBarBehavior.floating,
        backgroundColor: const Color(0xFF202A40),
        contentTextStyle: const TextStyle(color: NexusColors.text),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
      ),
      dividerTheme: const DividerThemeData(color: NexusColors.border, thickness: .7),
    );
  }
}
