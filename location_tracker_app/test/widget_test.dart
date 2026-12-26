import 'package:flutter_test/flutter_test.dart';

import 'package:location_tracker/main.dart';

void main() {
  testWidgets('App renders title', (WidgetTester tester) async {
    await tester.pumpWidget(const LocationTrackerApp());
    expect(find.text('Location Tracker'), findsOneWidget);
  });
}
