import { Stack } from 'expo-router';

import { stackScreenOptions } from '@/components/layout/stack-options';

export default function HomeLayout() {
  return <Stack screenOptions={stackScreenOptions} />;
}
