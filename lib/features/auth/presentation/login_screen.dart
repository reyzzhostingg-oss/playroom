import 'dart:ui';
import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../../../theme/nexus_theme.dart';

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

  Future<void> _submit() async {
    final email = _email.text.trim();
    final password = _password.text;
    if (email.isEmpty || password.length < 8) {
      _message('Masukkan email dan kata sandi minimal 8 karakter.');
      return;
    }
    setState(() => _busy = true);
    try {
      final auth = Supabase.instance.client.auth;
      if (_register) {
        await auth.signUp(email: email, password: password);
        if (mounted) _message('Pendaftaran diproses. Periksa email untuk verifikasi.');
      } else {
        await auth.signInWithPassword(email: email, password: password);
      }
    } on AuthException catch (error) {
      if (mounted) _message(error.message);
    } catch (_) {
      if (mounted) _message('Terjadi kendala. Coba lagi nanti.');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _resetPassword() async {
    final email = _email.text.trim();
    if (email.isEmpty) { _message('Isi alamat email terlebih dahulu.'); return; }
    try {
      await Supabase.instance.client.auth.resetPasswordForEmail(email);
      if (mounted) _message('Instruksi reset dikirim jika email terdaftar.');
    } on AuthException catch (error) {
      if (mounted) _message(error.message);
    }
  }

  void _message(String value) =>
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(value)));

  @override
  Widget build(BuildContext context) => Scaffold(
    body: Stack(children: [
      const Positioned.fill(child: DecoratedBox(decoration: BoxDecoration(
        gradient: LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight,
          colors: [Color(0xFF10152B), Color(0xFF070A13), Color(0xFF101C2A)])))),
      SafeArea(child: Center(child: SingleChildScrollView(
        padding: const EdgeInsets.all(24),
        child: ConstrainedBox(constraints: const BoxConstraints(maxWidth: 440),
          child: ClipRRect(borderRadius: BorderRadius.circular(30),
            child: BackdropFilter(filter: ImageFilter.blur(sigmaX: 22, sigmaY: 22),
              child: Container(padding: const EdgeInsets.all(26),
                decoration: BoxDecoration(color: Colors.white.withValues(alpha: .075),
                  borderRadius: BorderRadius.circular(30),
                  border: Border.all(color: Colors.white.withValues(alpha: .20)),
                  boxShadow: [BoxShadow(color: NexusColors.violet.withValues(alpha: .12), blurRadius: 48)]),
                child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                  const Icon(Icons.hub_rounded, size: 48, color: NexusColors.cyan),
                  const SizedBox(height: 18),
                  const Text('NEXUS CHAT', textAlign: TextAlign.center,
                    style: TextStyle(fontSize: 27, fontWeight: FontWeight.w900, letterSpacing: 1.8)),
                  const SizedBox(height: 7),
                  Text(_register ? 'Buat akun baru' : 'Masuk ke ruang percakapanmu',
                    textAlign: TextAlign.center, style: const TextStyle(color: NexusColors.muted)),
                  const SizedBox(height: 30),
                  TextField(controller: _email, keyboardType: TextInputType.emailAddress,
                    decoration: const InputDecoration(prefixIcon: Icon(Icons.alternate_email), labelText: 'Email')),
                  const SizedBox(height: 14),
                  TextField(controller: _password, obscureText: _obscure,
                    decoration: InputDecoration(prefixIcon: const Icon(Icons.lock_outline), labelText: 'Kata sandi',
                      suffixIcon: IconButton(onPressed: () => setState(() => _obscure = !_obscure),
                        icon: Icon(_obscure ? Icons.visibility : Icons.visibility_off)))),
                  const SizedBox(height: 22),
                  FilledButton(onPressed: _busy ? null : _submit,
                    style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(54),
                      backgroundColor: NexusColors.violet, foregroundColor: Colors.white),
                    child: _busy ? const CircularProgressIndicator() : Text(_register ? 'DAFTAR' : 'MASUK')),
                  TextButton(onPressed: _busy ? null : () => setState(() => _register = !_register),
                    child: Text(_register ? 'Sudah punya akun? Masuk' : 'Belum punya akun? Daftar')),
                  if (!_register) TextButton(onPressed: _busy ? null : _resetPassword,
                    child: const Text('Lupa kata sandi?')),
                ]),
              ))),
        ),
      ))),
    ]),
  );
}
