import { Redirect } from 'expo-router';

/**
 * The app has no screen of its own at `/` — every screen belongs to a tab.
 * Opening the app lands on Today, which is where logging happens.
 */
export default function Index() {
  return <Redirect href="/today" />;
}
