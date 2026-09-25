import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';

import { Card, Row, Screen, ScreenHeader, SectionDivider } from '@/components';
import { CardioSection } from '@/components/graphs/cardio-section';
import { GymSection } from '@/components/graphs/gym-section';
import { HoursSection } from '@/components/graphs/hours-section';
import { NutritionSection } from '@/components/graphs/nutrition-section';
import { useHourCategories } from '@/features/hours';
import { useNutritionFields } from '@/features/nutrition';
import { useCardioSessions } from '@/features/cardio';
import { usePeriodData, type PeriodData } from '@/features/home';
import { useSettings, useStreak } from '@/features/settings';
import { todayKey } from '@/lib';
import { makeStyles, typography } from '@/theme';
import type { GraphView } from '@/types';

/**
 * `home` — every domain's trends, on one page.
 *
 * **Each section keeps its own period.** Hours, Gym and Cardio each carry their
 * own week/month/year switch and their own position in history, because they
 * are separate questions: looking at March's training says nothing about
 * wanting to see March's sleep. A single shared control forced all three to
 * move together and reset each other, which made scrolling between them lose
 * your place.
 *
 * The charts pass `disableScroll` deliberately. gifted-charts renders its own
 * horizontal ScrollView by default, and several of those inside the page's
 * vertical one swallow the scroll gesture entirely.
 *
 * This tab never writes. Every figure is an aggregate computed on read.
 */
export default function HomeScreen() {
  const styles = useStyles();

  const router = useRouter();
  const streak = useStreak();
  const categories = useHourCategories();
  const fields = useNutritionFields();
  const sessions = useCardioSessions();

  /*
    Four independent cursors, one per section, all following the setting.

    **"Default graph view" in Settings had nothing reading it.** It was
    written to the database, read back by its own control so the selection
    looked right, and consumed by nothing — so the only thing it did was
    remember what you had last pressed. Every section here opened on `week`
    whatever it said.

    Seeding `useState` with it was the obvious fix and only half of one: a
    tab screen mounts once and stays mounted, so an initialiser runs on the
    first visit and never again. Change the setting in Settings, come back,
    and this screen is still showing what it was built with — which looks
    exactly like the setting doing nothing, because from here it is.
  */
  const { defaultGraphView } = useSettings();

  const [hoursView, setHoursView] = useState<GraphView>(defaultGraphView);
  const [hoursOffset, setHoursOffset] = useState(0);
  const [nutritionView, setNutritionView] = useState<GraphView>(defaultGraphView);
  const [nutritionOffset, setNutritionOffset] = useState(0);
  const [gymView, setGymView] = useState<GraphView>(defaultGraphView);
  const [gymOffset, setGymOffset] = useState(0);
  const [cardioView, setCardioView] = useState<GraphView>(defaultGraphView);
  const [cardioOffset, setCardioOffset] = useState(0);

  /*
    So the setting is *followed*, not merely read once.

    Adjusted during render rather than from an effect. React documents this
    shape for "reset state when a value changes": the assignment below makes
    React throw away this render and immediately redo it with the new state,
    before anything is painted. An effect would paint the old period first
    and correct it a frame later, which is a visible flicker on four charts
    at once — and it would add another `set-state-in-effect` to a codebase
    already carrying eight of them.

    Each section keeps its own switch afterwards. This only moves them when
    the *setting* changes, so choosing "month" here and then flicking one
    section to "year" leaves the other three alone, which is the whole point
    of them being independent.
  */
  const [appliedDefault, setAppliedDefault] = useState(defaultGraphView);
  if (appliedDefault !== defaultGraphView) {
    setAppliedDefault(defaultGraphView);
    setHoursView(defaultGraphView);
    setNutritionView(defaultGraphView);
    setGymView(defaultGraphView);
    setCardioView(defaultGraphView);
    // The position in history means nothing across a period change: "three
    // back" is three weeks or three years depending on which you just chose.
    setHoursOffset(0);
    setNutritionOffset(0);
    setGymOffset(0);
    setCardioOffset(0);
  }

  const hoursData = usePeriodData(hoursView, hoursOffset);
  const nutritionData = usePeriodData(nutritionView, nutritionOffset);
  const gymData = usePeriodData(gymView, gymOffset);
  const cardioData = usePeriodData(cardioView, cardioOffset);

  /**
   * Which date a bar stands for.
   *
   * Asked of the bucket rather than worked out again from the view and the
   * offset. The old version rebuilt the week from scratch and hardcoded Monday
   * while doing it, so on a Sunday-start week every bar opened the wrong day.
   * A bucket already knows its dates; one day means one day to open, and a
   * year bar covering a whole month means there is nothing single to open.
   */
  const openDay = (data: PeriodData, index: number) => {
    const dates = data.buckets[index]?.dates;
    if (!dates || dates.length !== 1) return;
    router.push(`/home/day/${dates[0]}`);
  };

  return (
    <Screen>
      {/*
        "Home" said where you were, not what was here. The tab bar already
        says where you are; the header is the one line that can say what the
        screen is for — and this one is four domains of history under a
        period switch, which is a different promise from a landing page.
      */}
      <ScreenHeader
        variant="root"
        title="Graphs"
        subtitle="A closer look at your progress across the day, week, month and year"
        streak={streak}
      />

      <HoursSection
        data={hoursData}
        view={hoursView}
        offset={hoursOffset}
        categories={categories}
        onView={(next) => { setHoursView(next); setHoursOffset(0); }}
        onStep={(direction) => setHoursOffset((current) => current + direction)}
        onNow={() => setHoursOffset(0)}
      />

      <NutritionSection
        data={nutritionData}
        view={nutritionView}
        offset={nutritionOffset}
        fields={fields}
        onView={(next) => { setNutritionView(next); setNutritionOffset(0); }}
        onStep={(direction) => setNutritionOffset((current) => current + direction)}
        onNow={() => setNutritionOffset(0)}
      />

      <GymSection
        data={gymData}
        view={gymView}
        offset={gymOffset}
        onView={(next) => { setGymView(next); setGymOffset(0); }}
        onStep={(direction) => setGymOffset((current) => current + direction)}
        onNow={() => setGymOffset(0)}
        onOpenDay={(index) => openDay(gymData, index)}
      />

      <CardioSection
        data={cardioData}
        view={cardioView}
        offset={cardioOffset}
        sessions={sessions}
        onView={(next) => { setCardioView(next); setCardioOffset(0); }}
        onStep={(direction) => setCardioOffset((current) => current + direction)}
        onNow={() => setCardioOffset(0)}
        onOpenDay={(index) => openDay(cardioData, index)}
      />

      <SectionDivider label="Browse" />

      <Card>
        <Row
          label="Day details"
          sub="Everything logged on a single day"
          onPress={() => router.push(`/home/day/${todayKey()}`)}
        />
      </Card>

      <Text style={styles.note}>
        Days you have logged are your own. Past days with nothing stored are
        filled in with a stand-in figure until history is kept — the shapes are
        stable, those numbers are not yours yet.
      </Text>
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  note: {
    ...typography.caption,
    fontSize: 12,
    color: t.colors.textFaint,
    textAlign: 'center',
    lineHeight: 14,
  },
}));
