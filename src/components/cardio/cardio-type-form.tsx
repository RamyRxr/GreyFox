import { View } from 'react-native';
import { PencilSimpleIcon, PersonSimpleRunIcon, TargetIcon } from 'phosphor-react-native';

import { Card, CardLabel } from '../layout/card';
import { SectionDivider } from '../layout/section-divider';
import { Field } from '../ui/field';
import { KindPicker } from './kind-picker';
import { useStrings } from '@/i18n';
import { colors, makeStyles } from '@/theme';
import type { CardioKind } from '@/types';

export interface CardioTypeDraft {
  name: string;
  description: string;
  kind: CardioKind;
  /** As typed, in km. */
  distanceGoal: string;
  sessionGoal: string;
}

interface Props {
  draft: CardioTypeDraft;
  onChange: (draft: CardioTypeDraft) => void;
}

/**
 * The fields of an activity: its name, what it is, which calorie model it
 * follows, and its optional weekly goals. Shared by Add activity and the edit
 * page Settings opens, so the two ask the same questions the same way.
 */
export function CardioTypeForm({ draft, onChange }: Props) {
  const styles = useStyles();
  const words = useStrings().cardio.typeForm;
  const set = (patch: Partial<CardioTypeDraft>) => onChange({ ...draft, ...patch });

  return (
    <>
      <SectionDivider label={words.details} icon={<PencilSimpleIcon size={13} color={colors.textSecondary} />} />
      <Card>
        <View style={[styles.pad, styles.fields]}>
          <Field
            label={words.name} value={draft.name} onChangeText={(name) => set({ name })}
            placeholder={words.namePlaceholder}
          />
          <Field
            label={words.description} multiline value={draft.description}
            onChangeText={(description) => set({ description })}
            placeholder={words.descriptionPlaceholder}
          />
        </View>
      </Card>

      <SectionDivider
        label={words.kindOfMovement}
        icon={<PersonSimpleRunIcon size={13} color={colors.textSecondary} />}
      />
      <Card>
        <CardLabel>{words.kindNote}</CardLabel>
        <View style={styles.pad}>
          <KindPicker value={draft.kind} onChange={(kind) => set({ kind })} />
        </View>
      </Card>

      <SectionDivider label={words.weeklyGoals} icon={<TargetIcon size={13} color={colors.textSecondary} />} />
      <Card>
        <CardLabel>{words.optional}</CardLabel>
        <View style={[styles.pad, styles.fields]}>
          <Field
            label={words.distance} suffix="km" keyboardType="decimal-pad"
            value={draft.distanceGoal} onChangeText={(distanceGoal) => set({ distanceGoal })} placeholder="15"
          />
          <Field
            label={words.sessions} suffix={words.perWeek} keyboardType="numeric"
            value={draft.sessionGoal} onChangeText={(sessionGoal) => set({ sessionGoal })} placeholder="4"
          />
        </View>
      </Card>
    </>
  );
}

const useStyles = makeStyles((t) => ({
  pad: { paddingHorizontal: 12, paddingBottom: 12 },
  fields: { gap: t.spacing.md },
}));
