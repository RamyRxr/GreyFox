import { toPoints } from '../to-points';

describe('toPoints', () => {
  it('makes one point per written line and drops the blank ones', () => {
    expect(toPoints('Brace first\n\n  Drive through the heels  \r\nLock out')).toEqual([
      { step: null, text: 'Brace first' },
      { step: null, text: 'Drive through the heels' },
      { step: null, text: 'Lock out' },
    ]);
  });

  it('keeps a step number as the marker rather than adding a dot before it', () => {
    expect(toPoints('A hip hinge.\n1. Stand tall.\n2) Push the hips back.\nTip: Keep the bar close.')).toEqual([
      { step: null, text: 'A hip hinge.' },
      { step: '1', text: 'Stand tall.' },
      { step: '2', text: 'Push the hips back.' },
      { step: null, text: 'Tip: Keep the bar close.' },
    ]);
  });

  it('leaves a line that only begins with a number as it was written', () => {
    expect(toPoints('3 sets of 10\n2.5 kg plates each side\n12.')).toEqual([
      { step: null, text: '3 sets of 10' },
      { step: null, text: '2.5 kg plates each side' },
      { step: null, text: '12.' },
    ]);
  });
});
