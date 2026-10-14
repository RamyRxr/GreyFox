import { useState } from 'react';
import { Alert, Text } from 'react-native';
import {
  DownloadSimpleIcon, TrashIcon, UploadSimpleIcon, WarningIcon,
} from 'phosphor-react-native';

import {
  Button, Card, CardLabel, Row, Screen, ScreenHeader, SectionDivider,
} from '@/components';
import {
  applyBackup, discardStagedBackup, exportBackup, inspectBackup, pickBackupFile,
} from '@/db/backup';
import { restartApp } from '@/features/native';
import { useSettings } from '@/features/settings';
import { eraseEverything } from '@/features/settings/erase';
import { backupAge, plural } from '@/lib';
import { useCardioRecording } from '@/stores/cardio-recording';
import { colors, makeStyles, typography } from '@/theme';

/**
 * `settings-backup` — added, because the prototype's General screen has a
 * backup row with nothing behind it.
 *
 * This is the only screen that matters if the phone is lost. There is no server
 * and no cloud copy, so the export is the sole way data survives a broken
 * phone, a reinstall, or a move to a new device.
 */
export default function BackupSettingsScreen() {
  const styles = useStyles();

  // Read from the settings row, which the export writes — screen state forgot
  // it the moment this screen closed.
  const { lastBackupAt } = useSettings();
  const [busy, setBusy] = useState(false);
  const recording = useCardioRecording((state) => state.active !== null);

  const fail = (what: string, cause: unknown) =>
    Alert.alert(what, cause instanceof Error ? cause.message : String(cause));

  const runExport = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const name = await exportBackup();
      if (name === null) {
        Alert.alert('No share sheet', 'This device cannot share files.');
      }
    } catch (cause) {
      fail('Export failed', cause);
    } finally {
      setBusy(false);
    }
  };

  /*
    Import is two steps on purpose.

    Restoring replaces everything on the device, so the confirmation has to be
    answerable with facts rather than a filename — the file is opened, checked
    that it really is a GreyFox database, and counted first. Nothing touches
    the live database until that has been seen and agreed to.
  */
  const runImport = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const uri = await pickBackupFile();
      if (uri === null) return;

      const summary = inspectBackup(uri);
      const holds = [
        `${summary.hourEntries} logged ${plural(summary.hourEntries, 'hour')}`,
        `${summary.meals} ${plural(summary.meals, 'meal')}`,
        `${summary.workouts} ${plural(summary.workouts, 'workout')}`,
        `${summary.cardioSessions} cardio ${plural(summary.cardioSessions, 'session')}`,
        // Only when there are any: a backup from before media was carried has none to count.
        ...(summary.mediaFiles > 0
          ? [`${summary.mediaFiles} ${plural(summary.mediaFiles, 'photo or clip', 'photos and clips')}`]
          : []),
      ];
      Alert.alert(
        'Replace everything on this device?',
        `That backup holds ${holds.slice(0, -1).join(', ')} and ${holds[holds.length - 1]}.

`
        + 'Everything currently in the app is deleted and replaced. This cannot be undone.',
        [
          { text: 'Cancel', style: 'cancel', onPress: discardStagedBackup },
          {
            text: 'Replace',
            style: 'destructive',
            onPress: async () => {
              try {
                applyBackup();
              } catch (cause) {
                fail('Restore failed', cause);
                return;
              }
              // Starts again on the restored database; asks only if this build cannot restart itself.
              if (!(await restartApp())) {
                Alert.alert(
                  'Restored — close and reopen the app',
                  'The database has been replaced. GreyFox has to be fully closed and '
                  + 'reopened before it can read it; until then the screens are still '
                  + 'holding the old one.',
                );
              }
            },
          },
        ],
      );
    } catch (cause) {
      discardStagedBackup();
      fail('That file could not be read', cause);
    } finally {
      setBusy(false);
    }
  };

  /*
    "Delete all data" — the one thing on this screen that cannot be undone, so
    it says exactly what goes, when the last export was, and offers to make one
    first. Not while a cardio session records: its route is being written as
    it arrives, and the location service is running for it.
  */
  const doErase = async () => {
    setBusy(true);
    try {
      if (!(await eraseEverything())) {
        Alert.alert(
          'Deleted — close and reopen the app',
          'Everything has been deleted. Close GreyFox fully and open it again to start fresh.',
        );
      }
    } catch (cause) {
      fail('Delete failed', cause);
    } finally {
      setBusy(false);
    }
  };

  const runErase = () => {
    if (busy) return;
    if (recording) {
      Alert.alert(
        'A cardio session is recording',
        'Finish or discard it first, then delete.',
      );
      return;
    }
    const lastExport = lastBackupAt === null
      ? 'You have never exported a backup.'
      : `Last export: ${backupAge(lastBackupAt)}.`;
    Alert.alert(
      'Delete all data?',
      'Every logged hour, meal, workout and cardio route, every photo and clip, and '
      + 'all your settings are erased from this phone. GreyFox then starts again as '
      + `if it had just been installed. This cannot be undone.\n\n${lastExport}`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Export first', onPress: () => { void runExport(); } },
        { text: 'Delete everything', style: 'destructive', onPress: () => { void doErase(); } },
      ],
    );
  };

  return (
    <Screen>
      <ScreenHeader variant="page" subtitle="Settings" title="Backup & restore" divider inline />

      <Card>
        <CardLabel icon={<WarningIcon size={14} color={colors.gold} />}>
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
          sub="Everything, photos and clips included, as one file for the share sheet"
          icon={<DownloadSimpleIcon size={17} color={colors.accent} />}
          onPress={runExport}
        />
        <Row label="Last export" value={backupAge(lastBackupAt)} />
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
          onPress={runImport}
        />
      </Card>

      <Button label={busy ? 'Working…' : 'Export now'} onPress={runExport} />

      <Text style={styles.note}>
        One file holds everything: every entry, every recorded route, your food
        photos, and the photos and clips on each exercise. Keep it somewhere that
        is not this phone.
      </Text>

      <SectionDivider
        label="Delete"
        icon={<TrashIcon size={13} color={colors.textSecondary} />}
      />

      <Card>
        <Row
          label="Delete all data"
          sub="Erases everything on this phone and starts fresh"
          icon={<TrashIcon size={17} color={colors.warm} />}
          danger
          onPress={runErase}
        />
      </Card>
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  body: {
    ...typography.caption,
    color: t.colors.textSecondary,
    lineHeight: 17,
    paddingHorizontal: t.spacing.lg,
    paddingBottom: t.spacing.md,
  },
  note: {
    ...typography.caption,
    color: t.colors.textFaint,
    textAlign: 'center',
    lineHeight: 15,
  },
}));
