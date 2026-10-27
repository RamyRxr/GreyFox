import { Alert, Linking, Pressable, Text, View } from 'react-native';
import { ArrowSquareOutIcon, LinkSimpleIcon } from 'phosphor-react-native';

import { EmptyState } from '../ui/empty-state';
import { colors, makeStyles, typography } from '@/theme';

interface Props {
  links: readonly string[];
  /** The line under "No links yet" — where links are added from here. */
  emptyHint: string;
}

/**
 * An exercise's links, each one opening in the browser or the app it belongs to.
 *
 * Its own component because two screens show the same list — the exercise
 * page and the set logger — and two copies of "open a link, and say so when
 * it cannot" drift the first time one of them is fixed.
 */
export function ExerciseLinks({ links, emptyHint }: Props) {
  const styles = useStyles();

  if (links.length === 0) {
    return (
      <EmptyState
        icon={<LinkSimpleIcon size={26} color={colors.textFaint} />}
        title="No links yet"
        hint={emptyHint}
      />
    );
  }

  return (
    <View style={styles.links}>
      {links.map((link) => (
        <Pressable
          key={link}
          style={styles.link}
          onPress={() => openLink(link)}
          accessibilityRole="link"
          accessibilityLabel={`Open ${link}`}
        >
          <LinkSimpleIcon size={15} color={colors.accent} />
          <Text style={styles.linkText} numberOfLines={1}>{link}</Text>
          <ArrowSquareOutIcon size={14} color={colors.textFaint} />
        </Pressable>
      ))}
    </View>
  );
}

/** Links are typed without a scheme far more often than with one. */
function normaliseUrl(url: string): string {
  return /^https?:\/\//i.test(url) ? url : `https://${url}`;
}

/**
 * Opens one of the exercise's links, and says so when it cannot.
 *
 * `Linking.openURL` rejects when nothing on the phone will handle the URL,
 * and the call sat in an `onPress` with nothing catching it — so a link
 * typed with a stray character did nothing at all, silently, with the row
 * still looking like a button that works.
 */
function openLink(link: string): void {
  Linking.openURL(normaliseUrl(link)).catch(() => {
    Alert.alert('Could not open that link', link);
  });
}

const useStyles = makeStyles((t) => ({
  links: { padding: t.spacing.md, gap: 5 },
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    paddingVertical: t.spacing.md,
    paddingHorizontal: t.spacing.md,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.inset,
  },
  linkText: { flex: 1, ...typography.caption, fontSize: 12, color: t.colors.accent },
}));
