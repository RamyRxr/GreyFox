import { Stack } from 'expo-router';

import { stackScreenOptions } from '@/components/layout/stack-options';

export default function SettingsLayout() {
  return <Stack screenOptions={stackScreenOptions} />;
}
