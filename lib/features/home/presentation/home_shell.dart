import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../../../theme/nexus_theme.dart';
import '../../../widgets/nexus_glass.dart';
import '../../arcade/presentation/arcade_screen.dart';
import '../../chat/presentation/chat_list_screen.dart';
import '../../communities/presentation/communities_screen.dart';
import '../../polls/presentation/polls_screen.dart';
import '../../auto_reply/presentation/auto_reply_screen.dart';
import '../../ai/presentation/ai_assistant_screen.dart';
import '../../friends/presentation/friends_screen.dart';
import '../../groups/presentation/groups_channels_screen.dart';
import '../../notifications/presentation/notifications_screen.dart';
import '../../profile/presentation/profile_screen.dart';
import '../../stories/presentation/stories_screen.dart';
import '../../streaks/presentation/streaks_screen.dart';

class HomeShell extends StatefulWidget {
  const HomeShell({super.key});

  @override
  State<HomeShell> createState() => _HomeShellState();
}

class _HomeShellState extends State<HomeShell> {
  int _index = 0;
  bool _signingOut = false;

  static const _destinations = [
    _Destination('Chats', Icons.chat_bubble_rounded),
    _Destination('Friends', Icons.people_alt_rounded),
    _Destination('Arcade', Icons.sports_esports_rounded),
    _Destination('Stories', Icons.auto_awesome_rounded),
    _Destination('Profile', Icons.person_rounded),
  ];

  static const _pages = [
    ChatListScreen(),
    FriendsScreen(),
    ArcadeScreen(),
    StoriesScreen(),
    ProfileScreen(),
  ];

  void _showMoreMenu() {
    showModalBottomSheet<void>(
      context: context,
      backgroundColor: Colors.transparent,
      builder: (sheetContext) => GlassSurface(
        radius: 26,
        tint: const Color(0xF0182034),
        padding: const EdgeInsets.fromLTRB(14, 18, 14, 18),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Text('NEXUS MORE',
              style: TextStyle(color: NexusColors.cyan, letterSpacing: 2,
                fontSize: 10, fontWeight: FontWeight.w900)),
            const SizedBox(height: 12),
            _moreItem(sheetContext, Icons.hub_rounded, 'Communities',
              const CommunitiesScreen()),
            _moreItem(sheetContext, Icons.poll_rounded, 'Polls',
              const PollsScreen()),
            _moreItem(sheetContext, Icons.bolt_rounded, 'Auto Reply',
              const AutoReplyScreen()),
            _moreItem(sheetContext, Icons.auto_awesome_rounded, 'Nexus AI',
              const AiAssistantScreen()),
            _moreItem(sheetContext, Icons.groups_rounded, 'Groups & Channels',
              const GroupsChannelsScreen()),
            _moreItem(sheetContext, Icons.notifications_active_rounded, 'Notifications',
              const NotificationsScreen()),
            _moreItem(sheetContext, Icons.local_fire_department_rounded, 'Streaks',
              const StreaksScreen()),
          ],
        ),
      ),
    );
  }

  Widget _moreItem(BuildContext sheetContext, IconData icon, String title, Widget page) {
    return ListTile(
      leading: Icon(icon, color: NexusColors.cyan),
      title: Text(title, style: const TextStyle(fontWeight: FontWeight.w800)),
      trailing: const Icon(Icons.chevron_right_rounded, color: NexusColors.muted),
      onTap: () {
        Navigator.pop(sheetContext);
        Navigator.of(context).push(MaterialPageRoute(builder: (_) => page));
      },
    );
  }

  Future<void> _signOut() async {
    if (_signingOut) return;
    setState(() => _signingOut = true);
    try {
      await Supabase.instance.client.auth.signOut();
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Tidak dapat keluar. Coba lagi.')),
        );
      }
    } finally {
      if (mounted) setState(() => _signingOut = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.transparent,
      body: NexusBackdrop(
        child: SafeArea(
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(19, 13, 14, 12),
                child: Row(
                  children: [
                    Container(
                      width: 42,
                      height: 42,
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(14),
                        gradient: const LinearGradient(
                          begin: Alignment.topLeft,
                          end: Alignment.bottomRight,
                          colors: [NexusColors.violet, NexusColors.blue, NexusColors.cyan],
                        ),
                        boxShadow: [
                          BoxShadow(
                            color: NexusColors.violet.withValues(alpha: .24),
                            blurRadius: 20,
                            offset: const Offset(0, 5),
                          ),
                        ],
                      ),
                      child: const Icon(Icons.hub_rounded, color: Colors.white, size: 24),
                    ),
                    const SizedBox(width: 11),
                    const Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text('NEXUS', style: TextStyle(
                            fontSize: 19,
                            fontWeight: FontWeight.w900,
                            letterSpacing: 2.4,
                          )),
                          SizedBox(height: 2),
                          Text('YOUR SOCIAL UNIVERSE', style: TextStyle(
                            color: NexusColors.muted,
                            fontSize: 8,
                            letterSpacing: 1.7,
                            fontWeight: FontWeight.w800,
                          )),
                        ],
                      ),
                    ),
                    IconButton(
                      tooltip: 'Lainnya',
                      onPressed: _showMoreMenu,
                      icon: const Icon(Icons.grid_view_rounded, color: NexusColors.cyan),
                    ),
                    IconButton(
                      tooltip: 'Keluar',
                      onPressed: _signingOut ? null : _signOut,
                      icon: _signingOut
                        ? const SizedBox(width: 18, height: 18,
                            child: CircularProgressIndicator(strokeWidth: 2))
                        : const Icon(Icons.logout_rounded, color: NexusColors.muted),
                    ),
                  ],
                ),
              ),
              Expanded(
                child: IndexedStack(
                  index: _index,
                  children: _pages,
                ),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(13, 0, 13, 12),
                child: GlassSurface(
                  radius: 22,
                  padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 4),
                  tint: const Color(0xB8111728),
                  blur: 24,
                  child: NavigationBar(
                    height: 66,
                    selectedIndex: _index,
                    onDestinationSelected: (value) => setState(() => _index = value),
                    backgroundColor: Colors.transparent,
                    elevation: 0,
                    indicatorColor: NexusColors.violet.withValues(alpha: .28),
                    labelBehavior: NavigationDestinationLabelBehavior.onlyShowSelected,
                    destinations: _destinations.map((destination) {
                      return NavigationDestination(
                        icon: Icon(destination.icon, size: 21),
                        selectedIcon: Icon(destination.icon, size: 22, color: NexusColors.cyan),
                        label: destination.label,
                      );
                    }).toList(),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _Destination {
  const _Destination(this.label, this.icon);
  final String label;
  final IconData icon;
}
