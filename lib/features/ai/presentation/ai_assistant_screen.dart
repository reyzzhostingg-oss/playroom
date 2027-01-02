import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../../../theme/nexus_theme.dart';
import '../../../widgets/nexus_glass.dart';

class AiAssistantScreen extends StatefulWidget {
  const AiAssistantScreen({super.key});

  @override
  State<AiAssistantScreen> createState() => _AiAssistantScreenState();
}

class _AiAssistantScreenState extends State<AiAssistantScreen> {
  final _client = Supabase.instance.client;
  final _input = TextEditingController();
  final _scroll = ScrollController();
  final List<Map<String, String>> _messages = [];
  List<String> _models = [];
  String? _model;
  bool _loadingModels = true;
  bool _sending = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _loadModels();
  }

  @override
  void dispose() {
    _input.dispose();
    _scroll.dispose();
    super.dispose();
  }

  Future<void> _loadModels() async {
    setState(() {
      _loadingModels = true;
      _error = null;
    });
    try {
      final response = await _client.functions.invoke(
        'nexus-ai',
        body: {'action': 'models'},
      );
      final data = Map<String, dynamic>.from(response.data as Map);
      final models = (data['models'] as List? ?? [])
          .map((item) => item is Map ? item['id']?.toString() ?? '' : item.toString())
          .where((id) => id.isNotEmpty)
          .toList();
      if (!mounted) return;
      setState(() {
        _models = models;
        _model ??= models.isEmpty ? null : models.first;
        if (models.isEmpty) {
          _error = 'Model belum tersedia. Periksa konfigurasi API di server.';
        }
      });
    } catch (_) {
      if (mounted) {
        setState(() => _error =
            'AI belum terhubung. Admin perlu memasang secret PGROUTER_API_KEY di Supabase.');
      }
    } finally {
      if (mounted) setState(() => _loadingModels = false);
    }
  }

  Future<void> _send() async {
    final prompt = _input.text.trim();
    if (prompt.isEmpty || _sending || _model == null) return;
    setState(() {
      _sending = true;
      _input.clear();
      _error = null;
      _messages.add({'role': 'user', 'content': prompt});
    });
    try {
      final response = await _client.functions.invoke(
        'nexus-ai',
        body: {
          'action': 'chat',
          'model': _model,
          'messages': _messages
              .map((message) => {
                    'role': message['role'],
                    'content': message['content'],
                  })
              .toList(),
        },
      );
      final data = Map<String, dynamic>.from(response.data as Map);
      final answer = data['content']?.toString().trim() ?? '';
      if (answer.isEmpty) throw Exception('Empty AI response');
      if (mounted) {
        setState(() => _messages.add({'role': 'assistant', 'content': answer}));
        WidgetsBinding.instance.addPostFrameCallback((_) {
          if (_scroll.hasClients) {
            _scroll.animateTo(
              _scroll.position.maxScrollExtent,
              duration: const Duration(milliseconds: 260),
              curve: Curves.easeOut,
            );
          }
        });
      }
    } catch (_) {
      if (mounted) {
        setState(() {
          _error = 'Permintaan AI gagal. Periksa API key, model, dan koneksi server.';
          _messages.removeLast();
          _input.text = prompt;
        });
      }
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return NexusBackdrop(
      child: SafeArea(
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(18, 12, 18, 10),
              child: Row(
                children: [
                  IconButton(
                    onPressed: () => Navigator.maybePop(context),
                    icon: const Icon(Icons.arrow_back_rounded),
                  ),
                  const SizedBox(width: 5),
                  const Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('NEXUS AI',
                            style: TextStyle(
                                fontSize: 22, fontWeight: FontWeight.w900,
                                letterSpacing: 1.2)),
                        Text('POWERED BY PGRouter',
                            style: TextStyle(
                                color: NexusColors.cyan, fontSize: 9,
                                letterSpacing: 1.4, fontWeight: FontWeight.w800)),
                      ],
                    ),
                  ),
                  IconButton(
                    tooltip: 'Muat model',
                    onPressed: _loadingModels ? null : _loadModels,
                    icon: const Icon(Icons.refresh_rounded, color: NexusColors.cyan),
                  ),
                ],
              ),
            ),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              child: GlassSurface(
                radius: 16,
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 5),
                child: Row(
                  children: [
                    const Icon(Icons.memory_rounded, color: NexusColors.cyan, size: 18),
                    const SizedBox(width: 9),
                    const Text('MODEL', style: TextStyle(
                        fontSize: 9, letterSpacing: 1.2,
                        color: NexusColors.muted, fontWeight: FontWeight.w900)),
                    const SizedBox(width: 12),
                    Expanded(
                      child: _loadingModels
                          ? const LinearProgressIndicator(minHeight: 2)
                          : DropdownButtonHideUnderline(
                              child: DropdownButton<String>(
                                isExpanded: true,
                                value: _model,
                                hint: const Text('Model belum tersedia'),
                                dropdownColor: const Color(0xFF182139),
                                items: _models.map((id) => DropdownMenuItem(
                                  value: id,
                                  child: Text(id, overflow: TextOverflow.ellipsis,
                                      style: const TextStyle(fontSize: 11)),
                                )).toList(),
                                onChanged: (value) => setState(() => _model = value),
                              ),
                            ),
                    ),
                  ],
                ),
              ),
            ),
            if (_error != null)
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 10, 16, 0),
                child: GlassSurface(
                  radius: 14,
                  borderColor: NexusColors.cyan.withValues(alpha: .35),
                  child: Text(_error!, style: const TextStyle(
                      color: NexusColors.muted, fontSize: 11, height: 1.4)),
                ),
              ),
            Expanded(
              child: _messages.isEmpty
                  ? Center(
                      child: Padding(
                        padding: const EdgeInsets.all(28),
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Container(
                              width: 76, height: 76,
                              decoration: BoxDecoration(
                                shape: BoxShape.circle,
                                gradient: const LinearGradient(
                                  colors: [NexusColors.violet, NexusColors.blue, NexusColors.cyan],
                                ),
                                boxShadow: [BoxShadow(
                                  color: NexusColors.violet.withValues(alpha: .28),
                                  blurRadius: 30,
                                )],
                              ),
                              child: const Icon(Icons.auto_awesome_rounded,
                                  color: Colors.white, size: 36),
                            ),
                            const SizedBox(height: 18),
                            const Text('Apa yang ingin kamu buat?',
                                style: TextStyle(fontSize: 18, fontWeight: FontWeight.w900)),
                            const SizedBox(height: 7),
                            const Text('Tanya, coding, debug, atau brainstorming bersama Nexus AI.',
                                textAlign: TextAlign.center,
                                style: TextStyle(color: NexusColors.muted, fontSize: 12)),
                          ],
                        ),
                      ),
                    )
                  : ListView.builder(
                      controller: _scroll,
                      padding: const EdgeInsets.fromLTRB(16, 18, 16, 16),
                      itemCount: _messages.length + (_sending ? 1 : 0),
                      itemBuilder: (context, index) {
                        if (index == _messages.length) {
                          return const Align(
                            alignment: Alignment.centerLeft,
                            child: Padding(
                              padding: EdgeInsets.all(12),
                              child: SizedBox(width: 18, height: 18,
                                  child: CircularProgressIndicator(strokeWidth: 2)),
                            ),
                          );
                        }
                        final message = _messages[index];
                        final user = message['role'] == 'user';
                        return Align(
                          alignment: user ? Alignment.centerRight : Alignment.centerLeft,
                          child: Container(
                            constraints: const BoxConstraints(maxWidth: 330),
                            margin: const EdgeInsets.only(bottom: 10),
                            padding: const EdgeInsets.all(14),
                            decoration: BoxDecoration(
                              color: user
                                  ? NexusColors.violet.withValues(alpha: .23)
                                  : const Color(0xC0182034),
                              borderRadius: BorderRadius.circular(18),
                              border: Border.all(
                                  color: user ? NexusColors.violet.withValues(alpha: .55)
                                      : NexusColors.border),
                            ),
                            child: SelectableText(message['content'] ?? '',
                                style: const TextStyle(fontSize: 12, height: 1.5)),
                          ),
                        );
                      },
                    ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(14, 4, 14, 12),
              child: GlassSurface(
                radius: 20,
                padding: const EdgeInsets.fromLTRB(13, 5, 5, 5),
                child: Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: _input,
                        minLines: 1,
                        maxLines: 5,
                        textInputAction: TextInputAction.newline,
                        decoration: const InputDecoration(
                          hintText: 'Tulis pesan atau kode...',
                          border: InputBorder.none,
                          isDense: true,
                        ),
                        onSubmitted: (_) => _send(),
                      ),
                    ),
                    const SizedBox(width: 5),
                    IconButton.filled(
                      onPressed: _sending || _model == null ? null : _send,
                      style: IconButton.styleFrom(
                        backgroundColor: NexusColors.violet,
                        foregroundColor: Colors.white,
                      ),
                      icon: _sending
                          ? const SizedBox(width: 17, height: 17,
                              child: CircularProgressIndicator(strokeWidth: 2))
                          : const Icon(Icons.arrow_upward_rounded),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
