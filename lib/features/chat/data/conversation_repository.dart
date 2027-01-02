import 'package:supabase_flutter/supabase_flutter.dart';

class ConversationRepository {
  ConversationRepository(this._client);
  final SupabaseClient _client;

  Future<List<Map<String, dynamic>>> myConversations() async {
    final userId = _client.auth.currentUser?.id;
    if (userId == null) {
      throw StateError('Sesi login tidak ditemukan.');
    }
    final rows = await _client
        .from('nexus_members')
        .select('conversation_id, role, nexus_conversations!inner(id, kind, title, description, created_at)')
        .eq('user_id', userId)
        .order('created_at', referencedTable: 'nexus_conversations', ascending: false);
    return List<Map<String, dynamic>>.from(rows);
  }

  Stream<List<Map<String, dynamic>>> watchMessages(String conversationId) {
    return _client
        .from('nexus_messages')
        .stream(primaryKey: ['id'])
        .eq('conversation_id', conversationId)
        .order('created_at');
  }

  Future<void> sendMessage(String conversationId, String body) async {
    final userId = _client.auth.currentUser?.id;
    if (userId == null) {
      throw const AuthException('Sesi login tidak ditemukan.');
    }
    final text = body.trim();
    if (text.isEmpty) {
      return;
    }
    await _client.from('nexus_messages').insert({
      'conversation_id': conversationId,
      'sender_id': userId,
      'body': text,
    });
  }
}
