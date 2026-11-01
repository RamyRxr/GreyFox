import { useState } from 'react';

import { WindowFrame } from '../layout/window-frame';
import { Button } from './button';
import { Field } from './field';
import { useStrings } from '@/i18n';
import { makeStyles } from '@/theme';

interface Props {
  visible: boolean;
  title: string;
  label: string;
  placeholder?: string;
  /** Optional second field, e.g. the unit for a nutrition field. */
  secondLabel?: string;
  secondPlaceholder?: string;
  onCancel: () => void;
  onSubmit: (value: string, second: string) => void;
}

/**
 * A minimal "name this thing" prompt.
 *
 * Every "Add …" affordance needs somewhere for the name to come from, and a
 * whole screen per creation flow is more than these deserve. This keeps the
 * add buttons honest until forms move to React Hook Form with the database.
 *
 * Submit stays disabled on an empty name, so the dialog cannot create a
 * nameless row.
 *
 * In a `WindowFrame` like every other window, so it closes from its X and
 * not from a stray tap beside it — the frame's rule for anything you type in.
 */
export function NameDialog({
  visible, title, label, placeholder, secondLabel, secondPlaceholder, onCancel, onSubmit,
}: Props) {
  const styles = useStyles();
  const t = useStrings();

  const [value, setValue] = useState('');
  const [second, setSecond] = useState('');

  // Clear on open so a cancelled entry does not reappear next time.
  /*
    Cleared on the render that opens the window, not in an effect after it:
    an effect paints the last entry for one frame first, and resets only
    after the window is already showing it.
  */
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setValue('');
      setSecond('');
    }
  }

  const canSubmit = value.trim().length > 0;

  return (
    <WindowFrame
      visible={visible}
      title={title}
      onClose={onCancel}
      footer={
        <>
          <Button variant="secondary" label={t.common.cancel} onPress={onCancel} style={styles.action} />
          <Button
            label={t.common.add}
            onPress={() => canSubmit && onSubmit(value.trim(), second.trim())}
            style={[styles.action, !canSubmit && styles.disabled]}
          />
        </>
      }
    >
      <Field
        label={label}
        value={value}
        onChangeText={setValue}
        placeholder={placeholder}
      />
      {secondLabel ? (
        <Field
          label={secondLabel}
          value={second}
          onChangeText={setSecond}
          placeholder={secondPlaceholder}
        />
      ) : null}
    </WindowFrame>
  );
}

const useStyles = makeStyles(() => ({
  action: { flex: 1 },
  disabled: { opacity: 0.4 },
}));
