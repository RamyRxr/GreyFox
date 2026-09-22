import { CentreNotice } from '../ui/centre-notice';

interface Props {
  /** The group being deleted, or null when nothing is being confirmed. */
  groupName: string | null;
  onConfirm: () => void;
  onDismiss: () => void;
}

/**
 * The one question asked before a muscle group is removed.
 *
 * **One component because there is one rule, and it was already drifting.**
 * Two screens can delete a group — the group's own page, and the grid in Gym
 * settings — and each had written this dialog out for itself. The wording had
 * already diverged between them in the space of a single session.
 *
 * That matters more than ordinary duplication because of what the words
 * promise. The delete is not a purge: the group is soft-deleted, its exercises
 * are archived, and every set already logged against them survives. If that
 * behaviour is ever changed — to a real purge, say — a copy left saying "stay
 * in your history" is a lie printed on the only screen that could have
 * stopped you.
 *
 * The name is the whole state: non-null means the question is up. That keeps
 * the caller from having to hold a separate boolean beside the id it is
 * already holding, and makes "which group" and "is it asking" impossible to
 * disagree.
 */
export function DeleteGroupNotice({ groupName, onConfirm, onDismiss }: Props) {
  return (
    <CentreNotice
      visible={groupName !== null}
      title="Delete this group?"
      message={
        `If you delete ${groupName ?? 'this group'}, every exercise in it goes `
        + 'too — they leave the library and every template. Sets you have '
        + 'already logged against them stay in your history.'
      }
      action="Keep it"
      confirmLabel="Delete group"
      onConfirm={onConfirm}
      onDismiss={onDismiss}
    />
  );
}
