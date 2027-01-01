import 'package:flutter_test/flutter_test.dart';
import 'package:nexus_chat/app/nexus_app.dart';

void main() {
  testWidgets('shows backend setup instructions when credentials are absent',
      (tester) async {
    await tester.pumpWidget(const NexusApp(backendConfigured: false));
    expect(find.text('NEXUS CHAT'), findsOneWidget);
    expect(find.textContaining('Backend belum dikonfigurasi'), findsOneWidget);
  });
}
