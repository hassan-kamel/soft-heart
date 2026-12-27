import { space } from '@good-heart/design-system';
import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { pickBackupFile } from '../../lib/backup-file';
import {
  chooseBackupFolder,
  openSafFolder,
  type BackupFolderState,
} from '../../lib/backup-folder';
import { requestBackup, useDay } from '../../lib/day-store';
import { restoreFromFolder } from '../../lib/folder-adopt';
import { useCopy } from '../../lib/i18n/locale-context';
import { fetchQadaPlan, restoreData } from '../../lib/local';
import type { FoundBackup } from '../../lib/local/backup-folder-sync';
import { findLatestBackup } from '../../lib/local/backup-folder-sync';
import { Banner, PrimaryButton, SecondaryButton } from '../ui';
import { Lead, StepTitle } from './parts';

type Pending = Pick<FoundBackup, 'backup' | 'summary'> & {
  /** Set when it came from a folder, which is then kept for backups. */
  folder?: BackupFolderState;
};

/** Brings back an earlier install before any question is asked. */
export function RestoreStep({
  onRestored,
}: {
  onRestored: (hasPlan: boolean) => void;
}) {
  const copy = useCopy();
  const { refresh } = useDay();
  const [pending, setPending] = useState<Pending | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  async function onPickFolder() {
    setNote(null);
    const folder = await chooseBackupFolder().catch(() => null);
    if (!folder) return;
    const found = await findLatestBackup(openSafFolder(folder.uri)).catch(
      () => null,
    );
    if (found) setPending({ ...found, folder });
    else setNote(copy.restoreOfferNone);
  }

  async function onPickFile() {
    setNote(null);
    try {
      const parsed = await pickBackupFile();
      if (!parsed) return;
      if (parsed.ok) setPending(parsed);
      else
        setNote(
          parsed.reason === 'newer_schema'
            ? copy.backupNewer
            : copy.backupInvalid,
        );
    } catch {
      setNote(copy.backupInvalid);
    }
  }

  async function onConfirm() {
    if (!pending) return;
    setBusy(true);
    setNote(null);
    try {
      const { backup, summary, folder } = pending;
      if (folder)
        await restoreFromFolder(
          { ok: true, backup, summary, fileName: '' },
          folder,
        );
      else {
        await restoreData(backup);
        requestBackup();
      }
      const plan = await fetchQadaPlan();
      await refresh();
      onRestored(plan !== null);
    } catch {
      setNote(copy.backupImportFailed);
      setBusy(false);
    }
  }

  const s = pending?.summary;
  return (
    <View style={styles.box}>
      <View>
        <StepTitle>{copy.onboarding.restoreTitle}</StepTitle>
        <Lead>{copy.onboarding.restoreBody}</Lead>
      </View>
      {note ? <Banner tone="negative">{note}</Banner> : null}
      {pending ? (
        <>
          <Banner tone="accent">
            {s?.firstDate && s.lastDate
              ? copy.backupImportSummary(s.firstDate, s.lastDate, s.dayCount)
              : copy.backupImportEmpty}
          </Banner>
          <PrimaryButton
            label={busy ? copy.backupImportBusy : copy.backupImportConfirm}
            busy={busy}
            onPress={() => void onConfirm()}
          />
          <SecondaryButton
            label={copy.backupImportCancel}
            disabled={busy}
            onPress={() => setPending(null)}
          />
        </>
      ) : (
        <>
          {Platform.OS === 'android' ? (
            <SecondaryButton
              label={copy.restoreOfferPick}
              onPress={() => void onPickFolder()}
            />
          ) : null}
          <SecondaryButton
            label={copy.backupImport}
            onPress={() => void onPickFile()}
          />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: space.lg },
});
