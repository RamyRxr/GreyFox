import { Stack } from 'expo-router';

import { useStackScreenOptions } from '@/components/layout/stack-options';

export default function SettingsLayout() {
  const screenOptions = useStackScreenOptions();

  return <Stack screenOptions={screenOptions} />;
}
