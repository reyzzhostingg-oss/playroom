import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../../../theme/nexus_theme.dart';
import '../../../widgets/nexus_glass.dart';
import '../../chat/data/conversation_repository.dart';

class PollsScreen extends StatefulWidget {
  const PollsScreen({super.key});

  @override
  State<PollsScreen> createState() => _PollsScreenState();
}

class _PollsScreenState extends State<PollsScreen> {
  final _client = Supabase.instance.client;
  late Future<List<Map<String, dynamic>>> _conversations;
  late Future<List<Map<String, dynamic>>> _polls;
  String? _selectedConversationId;
  final Map<String, int> _selectedOptions = {};
  bool _working = false;

  @override
  void initState() {
    super.initState();
    _conversations = _loadConversations();
    _polls = Future.value([]);
  }

  Future<List<Map<String, dynamic>>> _loadConversations() async {
    final rows = await ConversationRepository(_client).myConversations();
    final conversations = rows.map((row) {
      return Map<String, dynamic>.from(row['nexus_conversations'] as Map);
    }).toList();
    if (_selectedConversationId == null && conversations.isNotEmpty) {
      _selectedConversationId = conversations.first['id'] as String;
      _polls = _loadPolls(_selectedConversationId!);
    }
    return conversations;
  }

  Future<List<Map<String, dynamic>>> _loadPolls(String conversationId) async {
    final rows = await _client
        .from('nexus_polls')
        .select('id,conversation_id,created_by,question,options,created_at')
        .eq('conversation_id', conversationId)
        .order('created_at', ascending: false)
        .limit(50);
    final polls = List<Map<String, dynamic>>.from(rows);
    if (polls.isEmpty) {
      return [];
    }
    final ids = polls.map((poll) => poll['id'] as String).toList();
    final votesRaw = await _client
        .from('nexus_poll_votes')
        .select('poll_id,user_id,option_index')
        .inFilter('poll_id', ids);
    final votes = List<Map<String, dynamic>>.from(votesRaw);
    final userId = _client.auth.currentUser!.id;
    return polls.map((poll) {
      final pollId = poll['id'] as String;
      final options = List<String>.from(poll['options'] as List);
      final pollVotes = votes.where((vote) => vote['poll_id'] == pollId).toList();
      final counts = List<int>.filled(options.length, 0);
      int? myVote;
      for (final vote in pollVotes) {
        final optionIndex = vote['option_index'] as int;
        if (optionIndex >= 0 && optionIndex < counts.length) {
          counts[optionIndex] += 1;
          if (vote['user_id'] == userId) {
            myVote = optionIndex;
          }
        }
      }
      return {
        ...poll,
        'option_labels': options,
        'counts': counts,
        'my_vote': myVote,
        'total_votes': pollVotes.length,
      };
    }).toList();
  }

  void _selectConversation(String id) {
    setState(() {
      _selectedConversationId = id;
      _selectedOptions.clear();
      _polls = _loadPolls(id);
    });
  }

  void _refresh() {
    final id = _selectedConversationId;
    setState(() {
      _conversations = _loadConversations();
      if (id != null) {
        _polls = _loadPolls(id);
      }
    });
  }

  Future<void> _createPoll() async {
    final conversationId = _selectedConversationId;
    if (conversationId == null) {
      _message('Pilih percakapan terlebih dahulu.');
      return;
    }
    final questionController = TextEditingController();
    final optionControllers = List.generate(4, (_) => TextEditingController());
    final values = await showDialog<List<String>>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Buat polling'),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(
                controller: questionController,
                maxLength: 180,
                decoration: const InputDecoration(labelText: 'Pertanyaan'),
              ),
              const SizedBox(height: 10),
              ...List.generate(4, (index) {
                final optionNumber = index + 1;
                return Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: TextField(
                    controller: optionControllers[index],
                    maxLength: 80,
                    decoration: InputDecoration(
                      labelText: 'Pilihan $optionNumber',
                    ),
                  ),
                );
              }),
            ],
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text('BATAL'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, [
              questionController.text.trim(),
              ...optionControllers.map((controller) => controller.text.trim()),
            ]),
            child: const Text('BUAT POLLING'),
          ),
        ],
      ),
    );
    questionController.dispose();
    for (final controller in optionControllers) {
      controller.dispose();
    }
    if (values == null || !mounted) {
      return;
    }
    final question = values.first;
    final options = values.skip(1).where((value) => value.isNotEmpty).toList();
    if (question.isEmpty || question.length > 180 ||
        options.length < 2 || options.any((value) => value.length > 80)) {
      _message('Isi pertanyaan dan minimal dua pilihan (maksimal 80 karakter per pilihan).');
      return;
    }
    setState(() => _working = true);
    try {
      await _client.from('nexus_polls').insert({
        'conversation_id': conversationId,
        'created_by': _client.auth.currentUser!.id,
        'question': question,
        'options': options,
      });
      _message('Polling berhasil dibuat.');
      _refresh();
    } catch (_) {
      _message('Polling belum dapat dibuat. Pastikan kamu anggota percakapan.');
    } finally {
      if (mounted) {
        setState(() => _working = false);
      }
    }
  }

  Future<void> _vote(String pollId, int optionIndex, int? currentVote) async {
    setState(() => _working = true);
    try {
      final userId = _client.auth.currentUser!.id;
      if (currentVote == null) {
        await _client.from('nexus_poll_votes').insert({
          'poll_id': pollId,
          'user_id': userId,
          'option_index': optionIndex,
        });
      } else {
        await _client.from('nexus_poll_votes')
            .update({'option_index': optionIndex})
            .eq('poll_id', pollId)
            .eq('user_id', userId);
      }
      final conversationId = _selectedConversationId;
      if (conversationId != null) {
        setState(() => _polls = _loadPolls(conversationId));
      }
    } on PostgrestException catch (error) {
      _message(error.code == '23505'
          ? 'Kamu sudah memberikan suara pada polling ini.'
          : 'Suara belum tersimpan.');
    } catch (_) {
      _message('Suara belum tersimpan. Coba lagi.');
    } finally {
      if (mounted) {
        setState(() => _working = false);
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

  Widget _pollCard(Map<String, dynamic> poll) {
    final options = poll['option_labels'] as List<String>;
    final counts = poll['counts'] as List<int>;
    final myVote = poll['my_vote'] as int?;
    final total = poll['total_votes'] as int;
    final pollId = poll['id'] as String;
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: GlassSurface(
        padding: const EdgeInsets.all(16),
        radius: 21,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              'NEXUS POLL',
              style: TextStyle(
                color: NexusColors.cyan,
                fontSize: 9,
                letterSpacing: 1.7,
                fontWeight: FontWeight.w900,
              ),
            ),
            const SizedBox(height: 8),
            Text(
              poll['question'] as String,
              style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w900),
            ),
            const SizedBox(height: 14),
            ...List.generate(options.length, (index) {
              final count = counts[index];
              final fraction = total == 0 ? 0.0 : count / total;
              final isSelected = _selectedOptions[pollId] == index;
              final isVoted = myVote == index;
              final showResults = myVote != null;
              final percent = total == 0 ? 0 : (fraction * 100).round();
              return Padding(
                padding: const EdgeInsets.only(bottom: 8),
                child: InkWell(
                  borderRadius: BorderRadius.circular(14),
                  onTap: showResults || _working
                      ? null
                      : () => setState(() => _selectedOptions[pollId] = index),
                  child: Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: isSelected || isVoted
                          ? NexusColors.violet.withValues(alpha: .17)
                          : Colors.white.withValues(alpha: .035),
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(
                        color: isSelected || isVoted
                            ? NexusColors.violet
                            : NexusColors.border,
                      ),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Icon(
                              showResults
                                  ? (isVoted
                                      ? Icons.check_circle_rounded
                                      : Icons.circle_outlined)
                                  : (isSelected
                                      ? Icons.radio_button_checked_rounded
                                      : Icons.radio_button_unchecked_rounded),
                              size: 18,
                              color: isSelected || isVoted
                                  ? NexusColors.cyan
                                  : NexusColors.muted,
                            ),
                            const SizedBox(width: 9),
                            Expanded(
                              child: Text(options[index],
                                  style: const TextStyle(
                                      fontWeight: FontWeight.w700,
                                      fontSize: 12)),
                            ),
                            if (showResults)
                              Text(
                                '$percent%',
                                style: const TextStyle(
                                  color: NexusColors.cyan,
                                  fontSize: 11,
                                  fontWeight: FontWeight.w900,
                                ),
                              ),
                          ],
                        ),
                        if (showResults) ...[
                          const SizedBox(height: 8),
                          ClipRRect(
                            borderRadius: BorderRadius.circular(8),
                            child: LinearProgressIndicator(
                              value: fraction,
                              minHeight: 5,
                              backgroundColor: Colors.white.withValues(alpha: .08),
                              color: NexusColors.violet,
                            ),
                          ),
                        ],
                      ],
                    ),
                  ),
                ),
              );
            }),
            const SizedBox(height: 5),
            Row(
              children: [
                Expanded(
                  child: Text(
                    '$total suara',
                    style: const TextStyle(
                      color: NexusColors.muted,
                      fontSize: 10,
                    ),
                  ),
                ),
                if (myVote == null)
                  FilledButton(
                    onPressed: _working || !_selectedOptions.containsKey(pollId)
                        ? null
                        : () => _vote(
                            pollId, _selectedOptions[pollId]!, myVote),
                    style: FilledButton.styleFrom(
                      backgroundColor: NexusColors.violet,
                    ),
                    child: const Text('VOTE'),
                  )
                else
                  const Text(
                    'SUARA TERSIMPAN',
                    style: TextStyle(
                      color: NexusColors.cyan,
                      fontSize: 9,
                      letterSpacing: 1.1,
                      fontWeight: FontWeight.w900,
                    ),
                  ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.fromLTRB(18, 10, 18, 28),
      children: [
        NexusSectionTitle(
          title: 'Polls',
          subtitle: 'Buat keputusan bersama dalam percakapan.',
          trailing: IconButton.filled(
            tooltip: 'Buat polling',
            onPressed: _working ? null : _createPoll,
            style: IconButton.styleFrom(backgroundColor: NexusColors.violet),
            icon: const Icon(Icons.add_rounded),
          ),
        ),
        const SizedBox(height: 17),
        FutureBuilder<List<Map<String, dynamic>>>(
          future: _conversations,
          builder: (context, snapshot) {
            if (snapshot.connectionState == ConnectionState.waiting) {
              return const Padding(
                padding: EdgeInsets.all(22),
                child: Center(child: CircularProgressIndicator()),
              );
            }
            if (snapshot.hasError) {
              return const GlassSurface(
                child: Text(
                  'Daftar percakapan belum dapat dimuat.',
                  style: TextStyle(color: NexusColors.muted),
                ),
              );
            }
            final conversations = snapshot.data ?? [];
            if (conversations.isEmpty) {
              return const GlassSurface(
                child: Text(
                  'Buat percakapan atau grup lebih dulu untuk membuat polling.',
                  style: TextStyle(color: NexusColors.muted, fontSize: 12),
                ),
              );
            }
            return Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'PILIH PERCAKAPAN',
                  style: TextStyle(
                    color: NexusColors.cyan,
                    fontSize: 9,
                    letterSpacing: 1.5,
                    fontWeight: FontWeight.w900,
                  ),
                ),
                const SizedBox(height: 8),
                Wrap(
                  spacing: 7,
                  runSpacing: 7,
                  children: conversations.map((conversation) {
                    final id = conversation['id'] as String;
                    final title = (conversation['title'] as String?)?.trim();
                    final name = title == null || title.isEmpty
                        ? 'Percakapan'
                        : title;
                    return ChoiceChip(
                      label: Text(name),
                      selected: _selectedConversationId == id,
                      onSelected: (_) => _selectConversation(id),
                    );
                  }).toList(),
                ),
              ],
            );
          },
        ),
        const SizedBox(height: 17),
        Row(
          children: [
            const Expanded(
              child: Text(
                'POLLING TERBARU',
                style: TextStyle(
                  color: NexusColors.cyan,
                  fontSize: 9,
                  letterSpacing: 1.6,
                  fontWeight: FontWeight.w900,
                ),
              ),
            ),
            IconButton(
              tooltip: 'Muat ulang',
              onPressed: _refresh,
              icon: const Icon(Icons.refresh_rounded, color: NexusColors.muted),
            ),
          ],
        ),
        FutureBuilder<List<Map<String, dynamic>>>(
          future: _polls,
          builder: (context, snapshot) {
            if (_selectedConversationId == null) {
              return const SizedBox.shrink();
            }
            if (snapshot.connectionState == ConnectionState.waiting) {
              return const Padding(
                padding: EdgeInsets.all(18),
                child: Center(child: CircularProgressIndicator()),
              );
            }
            if (snapshot.hasError) {
              return const GlassSurface(
                child: Text(
                  'Polling belum dapat dimuat. Coba muat ulang.',
                  style: TextStyle(color: NexusColors.muted, fontSize: 12),
                ),
              );
            }
            final polls = snapshot.data ?? [];
            if (polls.isEmpty) {
              return const GlassSurface(
                child: Text(
                  'Belum ada polling di percakapan ini.',
                  style: TextStyle(color: NexusColors.muted, fontSize: 12),
                ),
              );
            }
            return Column(children: polls.map(_pollCard).toList());
          },
        ),
      ],
    );
  }
}
