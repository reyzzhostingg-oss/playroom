import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:nexus_chat/app.dart';

void main() {
  testWidgets('renders NEXUS CHAT shell and primary navigation', (tester) async {
    await tester.pumpWidget(
      const ProviderScope(child: NexusApp()),
    );

    expect(find.text('NEXUS CHAT'), findsOneWidget);
    expect(find.text('Home'), findsOneWidget);
    expect(find.text('Chats'), findsOneWidget);
    expect(find.text('Social'), findsOneWidget);
    expect(find.text('Arcade'), findsOneWidget);
    expect(find.text('Profile'), findsOneWidget);
  });
}