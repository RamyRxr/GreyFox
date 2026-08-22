import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  BarbellIcon, CaretRightIcon, ChartLineUpIcon, ClockIcon, SneakerMoveIcon,
} from 'phosphor-react-native';

import { Card, CardLabel, DeltaChip, Row, Screen, ScreenHeader, Sparkline } from '@/components';
import { useStreak } from '@/features/settings';
import { useHourCategories } from '@/features/hours';
import {
  usePreviousWeek, useWeekCardioKm, useWeekGymVolume, useWeekHours, useWeekLabel,
} from '@/features/home';
import { formatKg, formatKm, todayKey } from '@/lib';
import { colors, spacing, typography } from '@/theme';

/**
 * `home` — three summary cards, one per domain, for the current week.
 *
 * This tab never writes. It is the only part of the app whose job is purely to
 * look backwards, which is why every figure on it is an aggregate computed on
 * read rather than a stored total.
 *
 * The delta chips are the point of the redesign: the charts always showed the
 * trend line, but never the actual week-over-week change. A shape tells you
 * the direction; the chip tells you the amount.
 */
export default function HomeScreen() {
  const router = useRouter();
  const streak = useStreak();
  const categories = useHourCategories();
  const weekHoursByCategory = useWeekHours();
  const weekGymVolume = useWeekGymVolume();
  const weekCardioKm = useWeekCardioKm();
  const weekLabel = useWeekLabel();
  const previous = usePreviousWeek();

  const totalHours = Object.values(weekHoursByCategory)
    .flat()
    .reduce((sum, hours) => sum + hours, 0);
  const totalKg = weekGymVolume.reduce((sum, day) => sum + day.kg, 0);
  const gymSessions = weekGymVolume.filter((day) => day.kg > 0).length;
  const totalKm = weekCardioKm.reduce((sum, km) => sum + km, 0);
  const runs = weekCardioKm.filter((km) => km > 0).length;

  // Daily totals across every category, so the sparkline shows overall shape.
  const hoursPerDay = Array.from({ length: 7 }, (_, index) =>
    Object.values(weekHoursByCategory).reduce((sum, series) => sum + (series[index] ?? 0), 0),
  );

  return (
    <Screen>
      <ScreenHeader variant="root" kicker={weekLabel} title="Home" streak={streak} />

      <SummaryCard
        icon={<ClockIcon size={17} color={colors.accent} />}
        label="Hours"
        value={`${totalHours.toFixed(1)} h`}
        sub={`${categories.length} categories tracked`}
        spark={hoursPerDay}
        delta={<DeltaChip current={totalHours} previous={previous.hours} unit="h" />}
        onPress={() => router.push('/home/hours')}
      />
      <SummaryCard
        icon={<BarbellIcon size={17} color={colors.accent} />}
        label="Gym"
        value={formatKg(totalKg)}
        sub={`${gymSessions} sessions this week`}
        spark={weekGymVolume.map((day) => day.kg)}
        delta={<DeltaChip current={totalKg} previous={previous.gymKg} unit="kg" />}
        onPress={() => router.push('/home/gym')}
      />
      <SummaryCard
        icon={<SneakerMoveIcon size={17} color={colors.accent} />}
        label="Cardio"
        value={formatKm(totalKm * 1000, 1)}
        sub={`${runs} sessions this week`}
        spark={weekCardioKm}
        delta={<DeltaChip current={totalKm} previous={previous.cardioKm} unit="km" />}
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
  spark: number[];
  delta: React.ReactNode;
  onPress: () => void;
}

function SummaryCard({ icon, label, value, sub, spark, delta, onPress }: SummaryProps) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button">
      <Card>
        <View style={styles.card}>
          {icon}
          <View style={styles.texts}>
            <View style={styles.titleRow}>
              <Text style={styles.label}>{label}</Text>
              {delta}
            </View>
            <Text style={styles.sub}>{sub}</Text>
          </View>
          <Sparkline values={spark} />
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
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  label: { ...typography.row, color: colors.text },
  sub: { ...typography.caption, color: colors.textMuted },
  value: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.accent,
    fontVariant: ['tabular-nums'],
  },
});
