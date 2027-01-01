import 'dart:ui';
import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../../../theme/nexus_theme.dart';
import '../../chat/presentation/chat_list_screen.dart';

class HomeShell extends StatefulWidget {
  const HomeShell({super.key});
  @override
  State<HomeShell> createState() => _HomeShellState();
}

class _HomeShellState extends State<HomeShell> {
  int _index = 0;
  static const _sections = [
    _SectionData('Chats', Icons.chat_bubble_rounded, 'Percakapan terbaru akan tampil di sini.'),
    _SectionData('Friends', Icons.people_alt_rounded, 'Temukan teman menggunakan username.'),
    _SectionData('Arcade', Icons.sports_esports_rounded, 'UNO • Chess • Ludo • Snakes & Ladders'),
    _SectionData('Stories', Icons.auto_awesome_rounded, 'Cerita dari teman akan tampil di sini.'),
    _SectionData('Profile', Icons.person_rounded, 'Kelola profil dan pengaturan akun.'),
  ];

  Future<void> _signOut() async => Supabase.instance.client.auth.signOut();

  @override
  Widget build(BuildContext context) {
    final section = _sections[_index];
    return Scaffold(body: Stack(children: [
      const Positioned.fill(child: DecoratedBox(decoration: BoxDecoration(
        gradient: LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight,
          colors: [Color(0xFF111A32), NexusColors.background, Color(0xFF111C2A)])))),
      SafeArea(child: Column(children: [
        Padding(padding: const EdgeInsets.fromLTRB(20, 18, 20, 16),
          child: Row(children: [
            const Icon(Icons.hub_rounded, color: NexusColors.cyan, size: 28),
            const SizedBox(width: 10),
            const Expanded(child: Text('NEXUS', style: TextStyle(fontWeight: FontWeight.w900, letterSpacing: 2, fontSize: 20))),
            IconButton(tooltip: 'Keluar', onPressed: _signOut, icon: const Icon(Icons.logout_rounded)),
          ])),
        Expanded(child: Padding(padding: const EdgeInsets.all(18),
          child: _index == 0 ? const ChatListScreen() : ClipRRect(borderRadius: BorderRadius.circular(28),
            child: BackdropFilter(filter: ImageFilter.blur(sigmaX: 18, sigmaY: 18),
              child: Container(width: double.infinity, padding: const EdgeInsets.all(22),
                decoration: BoxDecoration(color: Colors.white.withValues(alpha: .065),
                  border: Border.all(color: NexusColors.border), borderRadius: BorderRadius.circular(28)),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(section.title.toUpperCase(), style: const TextStyle(color: NexusColors.cyan, letterSpacing: 2, fontWeight: FontWeight.w700)),
                  const SizedBox(height: 18),
                  Icon(section.icon, size: 42, color: NexusColors.violet),
                  const SizedBox(height: 14),
                  Text(section.description, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w600)),
                  const SizedBox(height: 14),
                  const Text('Fondasi aplikasi sedang disiapkan. Fitur realtime akan diaktifkan setelah skema backend dan layanan terkait dikonfigurasi.',
                    style: TextStyle(color: NexusColors.muted, height: 1.5)),
                ]),
              ))))),
        Padding(padding: const EdgeInsets.fromLTRB(12, 0, 12, 14),
          child: ClipRRect(borderRadius: BorderRadius.circular(24),
            child: BackdropFilter(filter: ImageFilter.blur(sigmaX: 18, sigmaY: 18),
              child: NavigationBar(selectedIndex: _index,
                onDestinationSelected: (value) => setState(() => _index = value),
                backgroundColor: Colors.white.withValues(alpha: .07),
                indicatorColor: NexusColors.violet.withValues(alpha: .25),
                destinations: const [
                  NavigationDestination(icon: Icon(Icons.chat_bubble_outline), label: 'Chats'),
                  NavigationDestination(icon: Icon(Icons.people_outline), label: 'Friends'),
                  NavigationDestination(icon: Icon(Icons.sports_esports_outlined), label: 'Arcade'),
                  NavigationDestination(icon: Icon(Icons.auto_awesome_outlined), label: 'Stories'),
                  NavigationDestination(icon: Icon(Icons.person_outline), label: 'Profile'),
                ]))))),
      ])),
    ]));
  }
}

class _SectionData {
  const _SectionData(this.title, this.icon, this.description);
  final String title;
  final IconData icon;
  final String description;
}
