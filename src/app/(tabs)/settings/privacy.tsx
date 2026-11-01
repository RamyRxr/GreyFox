import { Fragment } from 'react';
import { Text, View } from 'react-native';
import { ShieldCheckIcon } from 'phosphor-react-native';

import { Card, Screen, ScreenHeader, SectionDivider } from '@/components';
import { useStrings } from '@/i18n';
import { parseDocument } from '@/lib';
import { colors, makeStyles, typography } from '@/theme';
import policy from '../../../../docs/privacy-policy.md';
import frenchPolicy from '../../../../docs/privacy-policy.fr.md';

/**
 * The privacy policy, shown from `docs/privacy-policy.md` itself.
 *
 * That file is the one copy: it is what a store listing will link to, and the
 * build turns it into text inside the app (`inline-import` in
 * `babel.config.js`). A policy typed out a second time in a screen would be
 * a second policy the day one of them is edited.
 *
 * French is the one exception, and a translation rather than a second policy:
 * `docs/privacy-policy.fr.md`, the same sections in the same order, checked by
 * the same test for the same promises. Change one, change the other.
 *
 * Both are parsed once, here — they are text, not the app's current words —
 * and the screen picks the one for the language it is showing.
 */
const DOCUMENTS = {
  en: parseDocument(policy),
  fr: parseDocument(frenchPolicy),
};

export default function PrivacyScreen() {
  const styles = useStyles();
  const t = useStrings();
  const shown = DOCUMENTS[t.language];

  return (
    <Screen>
      <ScreenHeader
        variant="page"
        subtitle={t.tabs.settings}
        title={t.settings.hub.privacy}
        divider
        inline
      />

      <Card>
        <View style={styles.body}>
          {shown.intro.map((text) => (
            <Text key={text} style={styles.paragraph}>{text}</Text>
          ))}
        </View>
      </Card>

      {shown.sections.map((section) => (
        <Fragment key={section.heading}>
          <SectionDivider
            label={section.heading}
            icon={<ShieldCheckIcon size={13} color={colors.textSecondary} />}
          />
          <Card>
            <View style={styles.body}>
              {section.blocks.map((block, index) => (
                block.kind === 'point' ? (
                  <View key={`${index}-${block.text}`} style={styles.point}>
                    <View style={styles.pointDot} />
                    <Text style={styles.pointText}>{block.text}</Text>
                  </View>
                ) : (
                  <Text key={`${index}-${block.text}`} style={styles.paragraph}>{block.text}</Text>
                )
              ))}
            </View>
          </Card>
        </Fragment>
      ))}
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  body: { padding: t.spacing.lg, gap: t.spacing.sm },
  paragraph: { ...typography.row, color: t.colors.textSecondary, lineHeight: 21 },
  point: { flexDirection: 'row', gap: t.spacing.md },
  pointDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    marginTop: 8,
    backgroundColor: t.colors.accent,
  },
  pointText: { flex: 1, ...typography.row, color: t.colors.text, lineHeight: 21 },
}));
