import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../../../theme/nexus_theme.dart';
import '../../../widgets/nexus_glass.dart';

class AutoReplyScreen extends StatefulWidget {
  const AutoReplyScreen({super.key});

  @override
  State<AutoReplyScreen> createState() => _AutoReplyScreenState();
}

class _AutoReplyScreenState extends State<AutoReplyScreen> {
  final _client = Supabase.instance.client;
  final _messageController = TextEditingController();
  late Future<Map<String, dynamic>> _future = _load();
  bool _enabled = false;
  bool _saving = false;
  bool _hasLoaded = false;

  Future<Map<String, dynamic>> _load() async {
    final row = await _client
        .from('nexus_auto_replies')
        .select('user_id,enabled,message')
        .eq('user_id', _client.auth.currentUser!.id)
        .maybeSingle();
    final result = row == null
        ? <String, dynamic>{'enabled': false, 'message': ''}
        : Map<String, dynamic>.from(row);
    _enabled = result['enabled'] as bool? ?? false;
    _messageController.text = result['message'] as String? ?? '';
    _hasLoaded = true;
    return result;
  }

  void _reload() {
    setState(() {
      _hasLoaded = false;
      _future = _load();
    });
  }

  Future<void> _save() async {
    final message = _messageController.text.trim();
    if (_enabled && message.isEmpty) {
      _message('Isi pesan otomatis sebelum mengaktifkan fitur ini.');
      return;
    }
    if (message.length > 500) {
      _message('Pesan otomatis maksimal 500 karakter.');
      return;
    }
    setState(() => _saving = true);
    try {
      await _client.from('nexus_auto_replies').upsert({
        'user_id': _client.auth.currentUser!.id,
        'enabled': _enabled,
        'message': message,
      }, onConflict: 'user_id');
      _message(_enabled
          ? 'Auto-reply berhasil diaktifkan.'
          : 'Pengaturan auto-reply berhasil disimpan.');
      _reload();
    } catch (_) {
      _message('Pengaturan belum dapat disimpan. Coba lagi.');
    } finally {
      if (mounted) {
        setState(() => _saving = false);
      }
    }
  }

  void _message(String text) {
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(text)),
      );
    }
  }

  @override
  void dispose() {
    _messageController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.transparent,
      appBar: AppBar(title: const Text('Auto Reply')),
      body: NexusBackdrop(
        child: SafeArea(
          top: false,
          child: FutureBuilder<Map<String, dynamic>>(
            future: _future,
            builder: (context, snapshot) {
              if (snapshot.connectionState == ConnectionState.waiting &&
                  !snapshot.hasData) {
                return const Center(child: CircularProgressIndicator());
              }
              if (snapshot.hasError) {
                return Center(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const Text('Pengaturan auto-reply belum dapat dimuat.'),
                      TextButton(
                        onPressed: _reload,
                        child: const Text('COBA LAGI'),
                      ),
                    ],
                  ),
                );
              }
              if (!_hasLoaded) {
                return const Center(child: CircularProgressIndicator());
              }
              return ListView(
                padding: const EdgeInsets.fromLTRB(18, 12, 18, 28),
                children: [
                  const GlassSurface(
                    tint: Color(0x553F367E),
                    child: Row(
                      children: [
                        Icon(Icons.bolt_rounded,
                            color: NexusColors.cyan, size: 28),
                        SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                'SMART RESPONSE',
                                style: TextStyle(
                                  color: NexusColors.cyan,
                                  letterSpacing: 1.8,
                                  fontSize: 9,
                                  fontWeight: FontWeight.w900,
                                ),
                              ),
                              SizedBox(height: 5),
                              Text(
                                'Balasan otomatis saat kamu sedang tidak aktif.',
                                style: TextStyle(
                                  fontSize: 13,
                                  fontWeight: FontWeight.w800,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 14),
                  GlassSurface(
                    padding: const EdgeInsets.all(17),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        SwitchListTile(
                          contentPadding: EdgeInsets.zero,
                          value: _enabled,
                          onChanged: _saving
                              ? null
                              : (value) => setState(() => _enabled = value),
                          title: const Text(
                            'Aktifkan auto-reply',
                            style: TextStyle(fontWeight: FontWeight.w900),
                          ),
                          subtitle: const Text(
                            'Balasan dikirim otomatis pada percakapan pribadi.',
                            style: TextStyle(
                              color: NexusColors.muted,
                              fontSize: 11,
                            ),
                          ),
                          activeThumbColor: NexusColors.cyan,
                        ),
                        const SizedBox(height: 13),
                        const Text(
                          'PESAN OTOMATIS',
                          style: TextStyle(
                            color: NexusColors.cyan,
                            fontSize: 9,
                            letterSpacing: 1.5,
                            fontWeight: FontWeight.w900,
                          ),
                        ),
                        const SizedBox(height: 8),
                        TextField(
                          controller: _messageController,
                          enabled: !_saving,
                          maxLength: 500,
                          maxLines: 4,
                          minLines: 3,
                          decoration: const InputDecoration(
                            hintText: 'Contoh: Aku sedang tidak aktif. Nanti kubalas, ya.',
                            alignLabelWithHint: true,
                          ),
                        ),
                        const SizedBox(height: 8),
                        SizedBox(
                          width: double.infinity,
                          height: 50,
                          child: FilledButton.icon(
                            onPressed: _saving ? null : _save,
                            style: FilledButton.styleFrom(
                              backgroundColor: NexusColors.violet,
                            ),
                            icon: _saving
                                ? const SizedBox(
                                    width: 18,
                                    height: 18,
                                    child: CircularProgressIndicator(
                                        strokeWidth: 2),
                                  )
                                : const Icon(Icons.save_rounded),
                            label: Text(
                              _saving ? 'MENYIMPAN…' : 'SIMPAN PENGATURAN',
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 12),
                  const GlassSurface(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'CARA KERJA',
                          style: TextStyle(
                            color: NexusColors.cyan,
                            fontSize: 9,
                            letterSpacing: 1.4,
                            fontWeight: FontWeight.w900,
                          ),
                        ),
                        SizedBox(height: 8),
                        Text(
                          'Balasan otomatis hanya aktif pada chat pribadi. Backend membatasi pengiriman berulang pada percakapan yang sama agar tidak mengirim pesan terus-menerus.',
                          style: TextStyle(
                            color: NexusColors.muted,
                            fontSize: 11,
                            height: 1.5,
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              );
            },
          ),
        ),
      ),
    );
  }
}
