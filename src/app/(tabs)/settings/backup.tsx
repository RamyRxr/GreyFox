import { Alert, StyleSheet, Text } from 'react-native';
import { DownloadSimpleIcon, UploadSimpleIcon, WarningIcon } from 'phosphor-react-native';

import {
  Button, Card, CardLabel, Row, Screen, ScreenHeader, SectionDivider,
} from '@/components';
import { colors, spacing, typography } from '@/theme';

/**
 * `settings-backup` — added, because the prototype's General screen has a
 * backup row with nothing behind it.
 *
 * This is the only screen that matters if the phone is lost. There is no server
 * and no cloud copy, so the export is the sole way data survives a broken
 * phone, a reinstall, or a move to a new device.
 */
export default function BackupSettingsScreen() {
  const notYet = () =>
    Alert.alert(
      'Not yet',
      'Export needs the database and the file system, which arrive with persistence. Nothing is stored on disk yet, so there is nothing to export.',
    );

  return (
    <Screen>
      <ScreenHeader variant="page" subtitle="Settings" title="Backup & restore" />

      <Card>
        <CardLabel icon={<WarningIcon size={14} color="#d9b784" />}>
          The phone is the only copy
        </CardLabel>
        <Text style={styles.body}>
          Nothing is uploaded anywhere. Uninstalling the app deletes every entry,
          every exercise and every recorded route. An export is the only way any
          of it survives.
        </Text>
      </Card>

      <SectionDivider
        label="Export"
        icon={<DownloadSimpleIcon size={13} color={colors.textSecondary} />}
      />

      <Card>
        <Row
          label="Export backup"
          sub="Database and media as a single zip, sent to the share sheet"
          icon={<DownloadSimpleIcon size={17} color={colors.accent} />}
          onPress={notYet}
        />
        <Row label="Last export" value="Never" />
      </Card>

      <SectionDivider
        label="Restore"
        icon={<UploadSimpleIcon size={13} color={colors.textSecondary} />}
      />

      <Card>
        <Row
          label="Import backup"
          sub="Replaces everything currently on this device"
          icon={<UploadSimpleIcon size={17} color={colors.textSecondary} />}
          onPress={notYet}
        />
      </Card>

      <Button label="Export now" onPress={notYet} />

      <Text style={styles.note}>
        Recorded GPS routes will be the largest part of a backup — a year of
        running is roughly 35 MB.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: {
    ...typography.caption,
    color: colors.textSecondary,
    lineHeight: 17,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
  },
  note: {
    ...typography.caption,
    color: colors.textFaint,
    textAlign: 'center',
    lineHeight: 15,
  },
});
