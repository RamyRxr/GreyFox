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
import { useStrings } from '@/i18n';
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
  const t = useStrings();
  const words = t.settings.backup;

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
        Alert.alert(words.noShareSheet, words.noShareSheetBody);
      }
    } catch (cause) {
      fail(words.exportFailed, cause);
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
        words.holds.hours(summary.hourEntries),
        words.holds.meals(summary.meals),
        words.holds.workouts(summary.workouts),
        words.holds.cardio(summary.cardioSessions),
        // Only when there are any: a backup from before media was carried has none to count.
        ...(summary.mediaFiles > 0 ? [words.holds.media(summary.mediaFiles)] : []),
      ];
      Alert.alert(
        words.replaceTitle,
        words.replaceBody(holds),
        [
          { text: t.common.cancel, style: 'cancel', onPress: discardStagedBackup },
          {
            text: words.replace,
            style: 'destructive',
            onPress: async () => {
              try {
                applyBackup();
              } catch (cause) {
                fail(words.restoreFailed, cause);
                return;
              }
              // Starts again on the restored database; asks only if this build cannot restart itself.
              if (!(await restartApp())) {
                Alert.alert(words.restoredTitle, words.restoredBody);
              }
            },
          },
        ],
      );
    } catch (cause) {
      discardStagedBackup();
      fail(words.unreadable, cause);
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
        Alert.alert(words.erasedTitle, words.erasedBody);
      }
    } catch (cause) {
      fail(words.deleteFailed, cause);
    } finally {
      setBusy(false);
    }
  };

  const runErase = () => {
    if (busy) return;
    if (recording) {
      Alert.alert(words.recordingTitle, words.recordingBody);
      return;
    }
    const lastExport = lastBackupAt === null
      ? words.neverExported
      : words.lastExportWas(t.dates.backupAge(lastBackupAt));
    Alert.alert(
      words.eraseTitle,
      words.eraseBody(lastExport),
      [
        { text: t.common.cancel, style: 'cancel' },
        { text: words.exportFirst, onPress: () => { void runExport(); } },
        { text: words.deleteEverything, style: 'destructive', onPress: () => { void doErase(); } },
      ],
    );
  };

  return (
    <Screen>
      <ScreenHeader
        variant="page"
        subtitle={t.tabs.settings}
        title={t.settings.hub.backup}
        divider
        inline
      />

      <Card>
        <CardLabel icon={<WarningIcon size={14} color={colors.gold} />}>
          {words.onlyCopy}
        </CardLabel>
        <Text style={styles.body}>{words.onlyCopyBody}</Text>
      </Card>

      <SectionDivider
        label={words.exportSection}
        icon={<DownloadSimpleIcon size={13} color={colors.textSecondary} />}
      />

      <Card>
        <Row
          label={words.exportRow}
          sub={words.exportSub}
          icon={<DownloadSimpleIcon size={17} color={colors.accent} />}
          onPress={runExport}
        />
        <Row label={words.lastExport} value={t.dates.backupAge(lastBackupAt)} />
      </Card>

      <SectionDivider
        label={words.restoreSection}
        icon={<UploadSimpleIcon size={13} color={colors.textSecondary} />}
      />

      <Card>
        <Row
          label={words.importRow}
          sub={words.importSub}
          icon={<UploadSimpleIcon size={17} color={colors.textSecondary} />}
          onPress={runImport}
        />
      </Card>

      <Button label={busy ? words.working : words.exportNow} onPress={runExport} />

      <Text style={styles.note}>{words.note}</Text>

      <SectionDivider
        label={words.deleteSection}
        icon={<TrashIcon size={13} color={colors.textSecondary} />}
      />

      <Card>
        <Row
          label={words.deleteAll}
          sub={words.deleteAllSub}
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
