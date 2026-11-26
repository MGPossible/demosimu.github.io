import { describe, expect, it } from 'vitest';
import { C, N_SOLUTE, equilibrium, step, turgor, cIn, type State } from './model';

const run = (type: 'animal' | 'plant', v: number, cOut: number, secs: number): State => {
  let s: State = { v, t: 0, lysed: false };
  for (let i = 0; i < secs / C.dt; i++) s = step(type, s, cOut, C.dt);
  return s;
};

describe('Osmose-Modell', () => {
  it('isotone Tierzelle bleibt bei V = 1', () => expect(run('animal', 1, 300, 60).v).toBeCloseTo(1, 6));
  it('Tierzelle (hyperton) erreicht analytisches Gleichgewicht V = Vb + N/c_out', () => {
    expect(run('animal', 1, 600, 300).v).toBeCloseTo(C.vb + N_SOLUTE / 600, 4);
    expect(equilibrium('animal', 600)).toBeCloseTo(C.vb + N_SOLUTE / 600, 6);
  });
  it('Tierzelle platzt in reinem Wasser', () => expect(run('animal', 1, 0, 60).lysed).toBe(true));
  it('Pflanzenzelle in Wasser: turgeszent, c_in = Turgor', () => {
    const v = equilibrium('plant', 0);
    expect(v).toBeGreaterThan(1);
    expect(cIn(v)).toBeCloseTo(turgor('plant', v), 4);
  });
  it('Grenzplasmolyse bei c_out = c0 (V = 1); darüber Plasmolyse', () => {
    expect(equilibrium('plant', C.c0)).toBeCloseTo(1, 6);
    expect(equilibrium('plant', 500)).toBeLessThan(1);
  });
  it('Deplasmolyse: Rückkehr nach Wasserzugabe', () => {
    const p = run('plant', 1.07, 600, 120);
    expect(p.v).toBeCloseTo(equilibrium('plant', 600), 4);
    expect(run('plant', p.v, 0, 120).v).toBeCloseTo(equilibrium('plant', 0), 4);
  });
  it('Zeitschritt-Unabhängigkeit (dt vs. dt/2)', () => {
    let a: State = { v: 1, t: 0, lysed: false }, b = a;
    for (let i = 0; i < 500; i++) a = step('plant', a, 500, 0.02);
    for (let i = 0; i < 1000; i++) b = step('plant', b, 500, 0.01);
    expect(a.v).toBeCloseTo(b.v, 5);
  });
});
