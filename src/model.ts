/**
 * Osmose-Modell (reine Berechnung, ohne UI). Volumen relativ zu V0, Konzentrationen in mOsm/L.
 * Zellmembran: nur Wasser passiert; Zellwand der Pflanzenzelle ist für gelöste Ionen durchlässig.
 * Innen: Gesamtstoffmenge N_SOLUTE bleibt konstant (Erhaltung), c_in = N/(V - Vb)  (Boyle-van't-Hoff).
 * Wasserfluss ~ Differenz der Wasserpotenziale:  dV/dt = k * (c_in - c_out - P)   (P = Turgor in mOsm-Äquivalenten)
 * Parameterwerte sind didaktisch gewählt, keine Messwerte.
 */
export type CellType = 'animal' | 'plant';
export const C = {
  vb: 0.15, // osmotisch inaktiver Volumenanteil (didaktisch)
  c0: 300, // Osmolalität innen bei V = 1
  k: 0.0004, // relative Wasserpermeabilität (1/(s·mOsm/L)), nur Zeitskala
  eps: 4000, // Wandelastizität in mOsm/L-Äquivalenten (≈ 9,7 MPa)
  lysis: 1.6, // didaktische Platzgrenze der Tierzelle (V/V0)
  vMin: 0.25,
  dt: 0.01,
  RT: 2.437, // MPa·L/mol bei 20 °C (R·T)
} as const;
export const N_SOLUTE = C.c0 * (1 - C.vb);
export interface State { v: number; t: number; lysed: boolean }

export const cIn = (v: number): number => N_SOLUTE / (v - C.vb);
export const turgor = (type: CellType, v: number): number => (type === 'plant' ? C.eps * Math.max(0, v - 1) : 0);
export const dVdt = (type: CellType, v: number, cOut: number): number => C.k * (cIn(v) - cOut - turgor(type, v));

/** Ein RK4-Schritt; cOut = Osmolalität außen (mOsm/L). */
export function step(type: CellType, s: State, cOut: number, dt: number): State {
  if (s.lysed) return { ...s, t: s.t + dt };
  const f = (v: number) => dVdt(type, Math.max(v, C.vMin), cOut);
  const k1 = f(s.v), k2 = f(s.v + (dt * k1) / 2), k3 = f(s.v + (dt * k2) / 2), k4 = f(s.v + dt * k3);
  const v = Math.max(C.vMin, s.v + (dt * (k1 + 2 * k2 + 2 * k3 + k4)) / 6);
  return { v, t: s.t + dt, lysed: type === 'animal' && v > C.lysis };
}

/** Gleichgewichtsvolumen per Bisektion (dV/dt = 0). */
export function equilibrium(type: CellType, cOut: number): number {
  let lo: number = C.vMin, hi = 4;
  for (let i = 0; i < 80; i++) {
    const m = (lo + hi) / 2;
    if (cIn(m) - cOut - turgor(type, m) > 0) lo = m; else hi = m;
  }
  return (lo + hi) / 2;
}

export function stateLabel(type: CellType, v: number, rate: number, lysed: boolean): string {
  if (lysed) return 'Zelle geplatzt (Zytolyse)';
  if (type === 'plant') {
    if (v > 1.002) return 'Turgeszent';
    if (v >= 0.995) return 'Grenzplasmolyse';
    return rate > 0.002 ? 'Deplasmolyse läuft' : rate < -0.002 ? 'Plasmolyse läuft' : 'Plasmolysiert (Gleichgewicht)';
  }
  if (rate > 0.002) return 'Zelle schwillt (hypoton)';
  if (rate < -0.002) return 'Zelle schrumpft (hyperton)';
  return v > 1.05 ? 'Geschwollen (Gleichgewicht)' : v < 0.95 ? 'Geschrumpft (Gleichgewicht)' : 'Isoton (Gleichgewicht)';
}
