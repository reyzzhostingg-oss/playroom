import 'package:material_ui/material_ui.dart';

abstract final class NexusColors {
  static const black = Color(0xFF171717);
  static const purple = Color(0xFF9747FF);
  static const blue = Color(0xFF397BFF);
  static const yellow = Color(0xFFFFE14A);
  static const pink = Color(0xFFFF5CA8);
  static const lime = Color(0xFFB8F34A);
  static const white = Color(0xFFFFFFFF);
  static const canvas = Color(0xFF101018);
  static const surface = Color(0xFF1B1B27);
  static const muted = Color(0xFFAAA8B8);
}

abstract final class NexusTheme {
  static ThemeData get dark => ThemeData(
        brightness: Brightness.dark,
        scaffoldBackgroundColor: NexusColors.canvas,
        colorScheme: const ColorScheme.dark(
          primary: NexusColors.purple,
          secondary: NexusColors.yellow,
          surface: NexusColors.surface,
          onPrimary: NexusColors.white,
          onSecondary: NexusColors.black,
          onSurface: NexusColors.white,
        ),
        useMaterial3: true,
        fontFamily: 'Roboto',
        textTheme: const TextTheme(
          headlineLarge: TextStyle(
            fontSize: 30,
            fontWeight: FontWeight.w900,
            letterSpacing: -1.1,
            color: NexusColors.white,
          ),
          titleLarge: TextStyle(
            fontSize: 20,
            fontWeight: FontWeight.w900,
            color: NexusColors.white,
          ),
          bodyMedium: TextStyle(
            fontSize: 14,
            height: 1.45,
            color: NexusColors.muted,
          ),
        ),
      );
}