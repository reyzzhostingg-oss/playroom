import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../../../theme/nexus_theme.dart';
import '../../../widgets/nexus_glass.dart';

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});
  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _email = TextEditingController();
  final _password = TextEditingController();
  bool _busy = false;
  bool _register = false;
  bool _obscure = true;

  @override
  void dispose() {
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  void _message(String value) {
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(value)));
    }
  }

  Future<void> _submit() async {
    final email = _email.text.trim();
    final password = _password.text;
    if (!RegExp(r'^[^@\s]+@[^@\s]+\.[^@\s]+$').hasMatch(email) ||
        password.length < 8) {
      _message('Masukkan email yang valid dan kata sandi minimal 8 karakter.');
      return;
    }
    setState(() => _busy = true);
    try {
      final auth = Supabase.instance.client.auth;
      if (_register) {
        final response = await auth.signUp(email: email, password: password);
        if (mounted && response.session == null) {
          _message('Pendaftaran diproses. Periksa email untuk verifikasi akun.');
        }
      } else {
        await auth.signInWithPassword(email: email, password: password);
      }
    } on AuthException catch (error) {
      _message(error.message);
    } catch (_) {
      _message('Terjadi kendala. Periksa koneksi lalu coba lagi.');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _googleSignIn() async {
    setState(() => _busy = true);
    try {
      await Supabase.instance.client.auth.signInWithOAuth(
        OAuthProvider.google,
        redirectTo: 'com.nexuschat.nexus_chat://login-callback',
      );
    } on AuthException catch (error) {
      _message(error.message);
    } catch (_) {
      _message('Google Sign-In belum siap. Periksa konfigurasi OAuth di Supabase.');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _resetPassword() async {
    final email = _email.text.trim();
    if (!RegExp(r'^[^@\s]+@[^@\s]+\.[^@\s]+$').hasMatch(email)) {
      _message('Masukkan alamat email yang valid terlebih dahulu.');
      return;
    }
    setState(() => _busy = true);
    try {
      await Supabase.instance.client.auth.resetPasswordForEmail(email);
      _message('Instruksi reset dikirim jika email terdaftar.');
    } on AuthException catch (error) {
      _message(error.message);
    } catch (_) {
      _message('Permintaan reset belum berhasil. Coba lagi.');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.transparent,
      body: NexusBackdrop(
        child: SafeArea(
          child: Center(
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(22),
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 440),
                child: GlassSurface(
                  padding: const EdgeInsets.fromLTRB(24, 28, 24, 23),
                  radius: 30,
                  blur: 24,
                  tint: const Color(0xB812182B),
                  borderColor: Colors.white.withValues(alpha: .19),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Center(
                        child: Container(
                          width: 76,
                          height: 76,
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            gradient: const LinearGradient(
                              begin: Alignment.topLeft,
                              end: Alignment.bottomRight,
                              colors: [NexusColors.violet, NexusColors.blue, NexusColors.cyan],
                            ),
                            boxShadow: [
                              BoxShadow(
                                color: NexusColors.violet.withValues(alpha: .34),
                                blurRadius: 32,
                                spreadRadius: 1,
                              ),
                            ],
                          ),
                          child: const Icon(Icons.hub_rounded, color: Colors.white, size: 38),
                        ),
                      ),
                      const SizedBox(height: 20),
                      const Text(
                        'NEXUS CHAT',
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          fontSize: 27,
                          fontWeight: FontWeight.w900,
                          letterSpacing: 2.2,
                        ),
                      ),
                      const SizedBox(height: 7),
                      Text(
                        _register ? 'Buat identitas NEXUS milikmu' : 'Masuk ke ruang sosialmu',
                        textAlign: TextAlign.center,
                        style: const TextStyle(color: NexusColors.muted, fontSize: 12),
                      ),
                      const SizedBox(height: 28),
                      TextField(
                        controller: _email,
                        keyboardType: TextInputType.emailAddress,
                        textInputAction: TextInputAction.next,
                        autocorrect: false,
                        decoration: const InputDecoration(
                          prefixIcon: Icon(Icons.alternate_email_rounded),
                          labelText: 'Email',
                        ),
                      ),
                      const SizedBox(height: 13),
                      TextField(
                        controller: _password,
                        obscureText: _obscure,
                        textInputAction: TextInputAction.done,
                        onSubmitted: (_) => _busy ? null : _submit(),
                        decoration: InputDecoration(
                          prefixIcon: const Icon(Icons.lock_outline_rounded),
                          labelText: 'Kata sandi',
                          suffixIcon: IconButton(
                            onPressed: () => setState(() => _obscure = !_obscure),
                            icon: Icon(_obscure
                                ? Icons.visibility_rounded
                                : Icons.visibility_off_rounded),
                          ),
                        ),
                      ),
                      const SizedBox(height: 20),
                      SizedBox(
                        height: 54,
                        child: FilledButton(
                          onPressed: _busy ? null : _submit,
                          style: FilledButton.styleFrom(
                            backgroundColor: NexusColors.violet,
                            foregroundColor: Colors.white,
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(17),
                            ),
                          ),
                          child: _busy
                              ? const SizedBox(
                                  width: 20,
                                  height: 20,
                                  child: CircularProgressIndicator(strokeWidth: 2),
                                )
                              : Text(
                                  _register ? 'BUAT AKUN' : 'MASUK',
                                  style: const TextStyle(
                                    fontWeight: FontWeight.w900,
                                    letterSpacing: 1.4,
                                  ),
                                ),
                        ),
                      ),
                      const SizedBox(height: 12),
                      OutlinedButton.icon(
                        onPressed: _busy ? null : _googleSignIn,
                        icon: const Icon(Icons.g_mobiledata_rounded, size: 25),
                        label: const Text('LANJUTKAN DENGAN GOOGLE'),
                        style: OutlinedButton.styleFrom(
                          minimumSize: const Size.fromHeight(49),
                          side: BorderSide(color: Colors.white.withValues(alpha: .19)),
                          foregroundColor: Colors.white,
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(16),
                          ),
                          textStyle: const TextStyle(
                            fontSize: 10,
                            fontWeight: FontWeight.w900,
                            letterSpacing: .7,
                          ),
                        ),
                      ),
                      const SizedBox(height: 9),
                      TextButton(
                        onPressed: _busy ? null : () => setState(() => _register = !_register),
                        child: Text(_register
                            ? 'Sudah punya akun? Masuk'
                            : 'Belum punya akun? Daftar'),
                      ),
                      if (!_register)
                        TextButton(
                          onPressed: _busy ? null : _resetPassword,
                          child: const Text('Lupa kata sandi?'),
                        ),
                      const SizedBox(height: 8),
                      const Text(
                        'Gunakan email yang dapat kamu akses untuk verifikasi akun dan pemulihan kata sandi.',
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          color: NexusColors.muted,
                          fontSize: 10,
                          height: 1.45,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
