import { ENGLISH_FORMATS, FRENCH_FORMATS } from '../format';

/** Numbers with units in French — and English unchanged from before. */

const fr = FRENCH_FORMATS;
const en = ENGLISH_FORMATS;

describe('French numbers', () => {
  test('weights, distances and speeds take a decimal comma', () => {
    expect(fr.kg(82.5)).toBe('82,5 kg');
    expect(fr.kg(1250)).toBe('1 250 kg');
    expect(fr.km(5200)).toBe('5,20 km');
    expect(fr.speed(9.14)).toBe('9,1 km/h');
    expect(fr.number(7.5)).toBe('7,5');
    expect(fr.number(7)).toBe('7');
    expect(fr.axisTick(2.5)).toBe('2,5');
    expect(fr.axisTick(1200)).toBe('1,2k');
  });

  test('calories group thousands with a narrow space', () => {
    expect(fr.kcal(2450)).toBe('2 450 kcal');
    expect(fr.count(16800)).toBe('16 800');
  });

  test('time is written the French way', () => {
    expect(fr.rest(45)).toBe('45 s');
    expect(fr.rest(90)).toBe('1 min 30 s');
    expect(fr.rest(120)).toBe('2 min');
    expect(fr.restTight(90)).toBe('1 min 30');
    expect(fr.minutes(45)).toBe('45 min');
    expect(fr.minutes(145)).toBe('2 h 25');
    expect(fr.minutes(125)).toBe('2 h 05');
    expect(fr.minutes(120)).toBe('2 h');
    expect(fr.spanHm(145)).toBe('2 h 25');
  });
});

describe('English is what the app always wrote', () => {
  test('the same output as lib/format', () => {
    expect(en.kg(82.5)).toBe('82.5 kg');
    expect(en.kcal(2450)).toBe('2,450 kcal');
    expect(en.rest(90)).toBe('1m 30s');
    expect(en.minutes(145)).toBe('2h 25m');
    expect(en.km(5200)).toBe('5.20 km');
  });
});
