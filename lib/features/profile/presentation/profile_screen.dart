import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../../../theme/nexus_theme.dart';
import '../../../widgets/nexus_glass.dart';

class ProfileScreen extends StatefulWidget {
  const ProfileScreen({super.key});
  @override
  State<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends State<ProfileScreen> {
  final _client = Supabase.instance.client;
  final _username = TextEditingController();
  final _displayName = TextEditingController();
  final _bio = TextEditingController();
  late Future<Map<String, dynamic>?> _profileFuture;
  bool _saving = false;

  @override
  void initState() {
    super.initState();
    final email = _client.auth.currentUser?.email ?? '';
    final candidate = email.split('@').first.toLowerCase().replaceAll(RegExp(r'[^a-z0-9_.]'), '');
    _username.text = candidate.length >= 3 ? candidate.substring(0, candidate.length > 24 ? 24 : candidate.length) : 'nexus_user';
    _displayName.text = _client.auth.currentUser?.userMetadata?['full_name'] as String? ?? 'Nexus User';
    _profileFuture = _loadProfile();
  }

  Future<Map<String, dynamic>?> _loadProfile() async {
    final userId = _client.auth.currentUser!.id;
    final row = await _client.from('nexus_profiles')
      .select('id,username,display_name,avatar_url,bio,created_at')
      .eq('id', userId)
      .maybeSingle();
    if (row != null) {
      _username.text = row['username'] as String? ?? _username.text;
      _displayName.text = row['display_name'] as String? ?? _displayName.text;
      _bio.text = row['bio'] as String? ?? '';
    }
    return row == null ? null : Map<String, dynamic>.from(row);
  }

  void _reloadProfile() {
    setState(() => _profileFuture = _loadProfile());
  }

  Future<void> _save() async {
    final username = _username.text.trim().toLowerCase();
    final displayName = _displayName.text.trim();
    final bio = _bio.text.trim();
    if (!RegExp(r'^[a-z0-9_.]{3,24}$').hasMatch(username)) {
      _message('Username harus 3–24 karakter: huruf, angka, titik, atau garis bawah.');
      return;
    }
    if (displayName.isEmpty || displayName.length > 40 || bio.length > 160) {
      _message('Nama wajib diisi (maksimal 40 karakter), bio maksimal 160 karakter.');
      return;
    }
    setState(() => _saving = true);
    try {
      await _client.from('nexus_profiles').upsert({
        'id': _client.auth.currentUser!.id,
        'username': username,
        'display_name': displayName,
        'bio': bio,
      }, onConflict: 'id');
      _message('Profil berhasil disimpan.');
    } on PostgrestException catch (error) {
      _message(error.code == '23505'
        ? 'Username tersebut sudah dipakai akun lain.'
        : 'Profil belum dapat disimpan. Periksa koneksi dan coba lagi.');
    } catch (_) {
      _message('Profil belum dapat disimpan. Coba lagi.');
    } finally {
      if (mounted) {
        setState(() => _saving = false);
      }
    }
  }

  void _message(String text) {
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(text)));
    }
  }

  @override
  void dispose() {
    _username.dispose();
    _displayName.dispose();
    _bio.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final user = _client.auth.currentUser;
    final email = user?.email ?? 'Akun NEXUS';
    return ListView(
      padding: const EdgeInsets.fromLTRB(18, 10, 18, 30),
      children: [
        const NexusSectionTitle(
          title: 'Profile',
          subtitle: 'Atur identitas dan cara teman mengenal akunmu.',
        ),
        const SizedBox(height: 18),
        GlassSurface(
          padding: const EdgeInsets.all(20),
          child: Row(children: [
            Container(
              width: 66,
              height: 66,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                gradient: const LinearGradient(
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                  colors: [NexusColors.violet, NexusColors.blue, NexusColors.cyan],
                ),
                boxShadow: [
                  BoxShadow(color: NexusColors.violet.withValues(alpha: .28), blurRadius: 24),
                ],
              ),
              child: const Icon(Icons.person_rounded, size: 34, color: Colors.white),
            ),
            const SizedBox(width: 15),
            Expanded(child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text('NEXUS MEMBER', style: TextStyle(
                  color: NexusColors.cyan, fontSize: 10, letterSpacing: 2,
                  fontWeight: FontWeight.w900,
                )),
                const SizedBox(height: 6),
                Text(email, maxLines: 1, overflow: TextOverflow.ellipsis,
                  style: const TextStyle(fontWeight: FontWeight.w700)),
                const SizedBox(height: 3),
                const Text('Identitas akun', style: TextStyle(
                  color: NexusColors.muted, fontSize: 11,
                )),
              ],
            )),
          ]),
        ),
        const SizedBox(height: 18),
        FutureBuilder<Map<String, dynamic>?>(
          future: _profileFuture,
          builder: (context, snapshot) {
            if (snapshot.connectionState == ConnectionState.waiting) {
              return const GlassSurface(
                child: Padding(
                  padding: EdgeInsets.all(22),
                  child: Center(child: CircularProgressIndicator()),
                ),
              );
            }
            if (snapshot.hasError) {
              return GlassSurface(
                child: Column(children: [
                  const Icon(Icons.cloud_off_rounded, color: NexusColors.muted, size: 32),
                  const SizedBox(height: 10),
                  const Text('Data profil belum dapat dimuat.'),
                  TextButton(
                    onPressed: _reloadProfile,
                    child: const Text('Muat ulang'),
                  ),
                ]),
              );
            }
            return GlassSurface(
              padding: const EdgeInsets.all(18),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const Text('Edit profil', style: TextStyle(
                    fontSize: 18, fontWeight: FontWeight.w900,
                  )),
                  const SizedBox(height: 5),
                  Text(snapshot.data == null
                      ? 'Buat username agar teman bisa menemukanmu.'
                      : 'Perubahan akan tersimpan ke akun NEXUS-mu.',
                    style: const TextStyle(color: NexusColors.muted, fontSize: 12)),
                  const SizedBox(height: 20),
                  TextField(
                    controller: _username,
                    autocorrect: false,
                    textCapitalization: TextCapitalization.none,
                    decoration: const InputDecoration(
                      labelText: 'Username',
                      prefixText: '@',
                      prefixIcon: Icon(Icons.alternate_email_rounded),
                    ),
                  ),
                  const SizedBox(height: 13),
                  TextField(
                    controller: _displayName,
                    textCapitalization: TextCapitalization.words,
                    maxLength: 40,
                    decoration: const InputDecoration(
                      labelText: 'Nama tampilan',
                      prefixIcon: Icon(Icons.badge_outlined),
                    ),
                  ),
                  const SizedBox(height: 4),
                  TextField(
                    controller: _bio,
                    maxLength: 160,
                    minLines: 3,
                    maxLines: 4,
                    decoration: const InputDecoration(
                      labelText: 'Bio',
                      alignLabelWithHint: true,
                      prefixIcon: Icon(Icons.notes_rounded),
                    ),
                  ),
                  const SizedBox(height: 14),
                  SizedBox(
                    height: 52,
                    child: FilledButton.icon(
                      onPressed: _saving ? null : _save,
                      style: FilledButton.styleFrom(
                        backgroundColor: NexusColors.violet,
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
                      ),
                      icon: _saving
                        ? const SizedBox(width: 18, height: 18,
                            child: CircularProgressIndicator(strokeWidth: 2))
                        : const Icon(Icons.save_rounded),
                      label: Text(_saving ? 'MENYIMPAN…' : 'SIMPAN PROFIL'),
                    ),
                  ),
                ],
              ),
            );
          },
        ),
        const SizedBox(height: 14),
        const GlassSurface(
          padding: EdgeInsets.all(16),
          child: Row(children: [
            Icon(Icons.shield_outlined, color: NexusColors.cyan),
            SizedBox(width: 12),
            Expanded(child: Text(
              'Username bersifat unik dan dapat ditemukan melalui pencarian teman. Jangan gunakan informasi pribadi sensitif pada bio.',
              style: TextStyle(color: NexusColors.muted, fontSize: 11, height: 1.45),
            )),
          ]),
        ),
      ],
    );
  }
}
