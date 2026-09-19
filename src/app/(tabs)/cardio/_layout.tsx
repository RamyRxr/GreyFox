import { Stack } from 'expo-router';

import { stackScreenOptions } from '@/components/layout/stack-options';

export default function CardioLayout() {
  return <Stack screenOptions={stackScreenOptions} />;
}
