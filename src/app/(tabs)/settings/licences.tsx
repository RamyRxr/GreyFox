import { useState } from 'react';
import { FlatList, Text, View } from 'react-native';

import { Card, Row, Screen, ScreenHeader } from '@/components';
import { OPEN_SOURCE_LICENCES, type OpenSourceLicence } from '@/features/settings/licences-data';
import { useStrings } from '@/i18n';
import { makeStyles, typography } from '@/theme';

/**
 * Every open-source package GreyFox ships with, and its licence.
 *
 * Most of them, MIT above all, are free to use on one condition: their
 * notice travels with the software. This screen is where it travels. The list
 * is generated from `node_modules` (`npm run make:licences`), two hundred
 * packages long, so it is a list drawn a screen at a time, and a package's
 * full text opens under it on a tap rather than being laid out for all of them.
 */
export default function LicencesScreen() {
  const styles = useStyles();
  const t = useStrings();
  const words = t.settings.licences;
  const [open, setOpen] = useState<string | null>(null);

  return (
    <Screen scroll={false}>
      <FlatList
        data={OPEN_SOURCE_LICENCES}
        keyExtractor={(entry) => entry.name}
        extraData={open}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View style={styles.header}>
            <ScreenHeader
              variant="page"
              subtitle={t.settings.about.title}
              title={t.settings.about.licences}
              divider
              inline
            />
            <Text style={styles.intro}>{words.intro(OPEN_SOURCE_LICENCES.length)}</Text>
            {/* The texts stay as written: the original is the version that holds. */}
            {words.originalLanguage ? (
              <Text style={styles.intro}>{words.originalLanguage}</Text>
            ) : null}
          </View>
        }
        renderItem={({ item }) => (
          <LicenceCard
            entry={item}
            open={open === item.name}
            onToggle={() => setOpen((current) => (current === item.name ? null : item.name))}
          />
        )}
      />
    </Screen>
  );
}

function LicenceCard({ entry, open, onToggle }: {
  entry: OpenSourceLicence;
  open: boolean;
  onToggle: () => void;
}) {
  const styles = useStyles();

  return (
    <Card>
      <Row
        label={entry.name}
        sub={`${entry.version} · ${entry.licence}`}
        onPress={onToggle}
        chevron
      />
      {open ? (
        <Text style={styles.text} selectable>
          {entry.text}
        </Text>
      ) : null}
    </Card>
  );
}

const useStyles = makeStyles((t) => ({
  list: { gap: t.layout.cardGap, paddingBottom: t.spacing.lg },
  header: { gap: t.layout.cardGap },
  intro: {
    ...typography.caption,
    color: t.colors.textMuted,
    lineHeight: 19,
    textAlign: 'center',
    paddingHorizontal: t.spacing.md,
  },
  text: {
    ...typography.caption,
    fontSize: 12,
    color: t.colors.textSecondary,
    lineHeight: 17,
    paddingHorizontal: t.spacing.lg,
    paddingBottom: t.spacing.lg,
  },
}));
