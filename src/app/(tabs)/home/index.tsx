import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BarbellIcon, CaretRightIcon, ChartLineUpIcon, ClockIcon, SneakerMoveIcon } from 'phosphor-react-native';

import { Card, CardLabel, Row, Screen, ScreenHeader } from '@/components';
import { useStreak } from '@/features/settings';
import { useHourCategories } from '@/features/hours';
import {
  useWeekCardioKm, useWeekGymVolume, useWeekHours, useWeekLabel,
} from '@/features/home';
import { formatKg, formatKm, todayKey } from '@/lib';
import { colors, spacing, typography } from '@/theme';

/**
 * `home` — three summary cards, one per domain, for the current week.
 *
 * This tab never writes. It is the only part of the app whose job is purely to
 * look backwards, which is why every figure on it is an aggregate computed on
 * read rather than a stored total.
 */
export default function HomeScreen() {
  const router = useRouter();
  const streak = useStreak();
  const categories = useHourCategories();
  const weekHoursByCategory = useWeekHours();
  const weekGymVolume = useWeekGymVolume();
  const weekCardioKm = useWeekCardioKm();
  const weekLabel = useWeekLabel();

  const totalHours = Object.values(weekHoursByCategory)
    .flat()
    .reduce((sum, hours) => sum + hours, 0);
  const totalKg = weekGymVolume.reduce((sum, day) => sum + day.kg, 0);
  const gymSessions = weekGymVolume.filter((day) => day.kg > 0).length;
  const totalKm = weekCardioKm.reduce((sum, km) => sum + km, 0);
  const runs = weekCardioKm.filter((km) => km > 0).length;

  return (
    <Screen>
      <ScreenHeader kicker={weekLabel} title="Home" streak={streak} />

      <SummaryCard
        icon={<ClockIcon size={17} color={colors.accent} />}
        label="Hours"
        value={`${totalHours.toFixed(1)} h`}
        sub={`${categories.length} categories tracked`}
        onPress={() => router.push('/home/hours')}
      />
      <SummaryCard
        icon={<BarbellIcon size={17} color={colors.accent} />}
        label="Gym"
        value={formatKg(totalKg)}
        sub={`${gymSessions} sessions this week`}
        onPress={() => router.push('/home/gym')}
      />
      <SummaryCard
        icon={<SneakerMoveIcon size={17} color={colors.accent} />}
        label="Cardio"
        value={formatKm(totalKm * 1000, 1)}
        sub={`${runs} sessions this week`}
        onPress={() => router.push('/home/cardio')}
      />

      <Card>
        <CardLabel>Browse</CardLabel>
        <Row
          label="Day details"
          sub="Everything logged on a single day"
          icon={<ChartLineUpIcon size={17} color={colors.textSecondary} />}
          onPress={() => router.push(`/home/day/${todayKey()}`)}
        />
      </Card>
    </Screen>
  );
}

interface SummaryProps {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub: string;
  onPress: () => void;
}

function SummaryCard({ icon, label, value, sub, onPress }: SummaryProps) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button">
      <Card>
        <View style={styles.card}>
          {icon}
          <View style={styles.texts}>
            <Text style={styles.label}>{label}</Text>
            <Text style={styles.sub}>{sub}</Text>
          </View>
          <Text style={styles.value}>{value}</Text>
          <CaretRightIcon size={15} color={colors.textFaint} />
        </View>
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
  },
  texts: { flex: 1, gap: 2 },
  label: { ...typography.row, color: colors.text },
  sub: { ...typography.caption, color: colors.textMuted },
  value: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.accent,
    fontVariant: ['tabular-nums'],
  },
});
