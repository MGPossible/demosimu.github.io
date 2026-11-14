import type { ProteinModel } from './pdb';

export interface ModelIndicators {
  unfolded: number;
  native: number;
  helixRetention: number;
  sheetRetention: number;
  order: number;
}

// Teaching model only: a smooth sigmoid, not an experimentally fitted transition curve.
// It is deliberately documented as a normalised index, not a measured population fraction.
export function getUnfoldedIndex(concentration: number): number {
  const c = Math.max(0, Math.min(8, concentration));
  const logistic = (value: number) => 1 / (1 + Math.exp(-1.35 * (value - 5.25)));
  const atZero = logistic(0);
  const atEight = logistic(8);
  return Math.max(0, Math.min(1, (logistic(c) - atZero) / (atEight - atZero)));
}

export function getIndicators(concentration: number): ModelIndicators {
  const unfolded = getUnfoldedIndex(concentration);
  return {
    unfolded,
    native: 1 - unfolded,
    helixRetention: 1 - 0.82 * unfolded,
    sheetRetention: 1 - 0.9 * unfolded,
    order: 1 - unfolded,
  };
}

export function getStructureState(concentration: number, unfolded: number, direction: 'up' | 'down'): string {
  if (concentration <= 0.02) return 'Nativ gefaltet';
  if (direction === 'down' && unfolded < 0.72) return unfolded < 0.13 ? 'Weitgehend renaturiert' : 'Renaturierend';
  if (unfolded < 0.13) return 'Nahezu nativ';
  if (unfolded < 0.72) return 'Teilweise entfaltet';
  return 'Stark entfaltet';
}

export function morphCoordinates(model: ProteinModel, unfolded: number): Array<[number, number, number]> {
  const amount = Math.max(0, Math.min(1, unfolded));
  const n = model.residues.length;
  const center = model.residues.reduce<[number, number, number]>(
    (sum, residue) => [sum[0] + residue.xyz[0] / n, sum[1] + residue.xyz[1] / n, sum[2] + residue.xyz[2] / n],
    [0, 0, 0],
  );
  const pairByResidue = new Map<number, number>();
  for (const bond of model.disulfides) {
    pairByResidue.set(bond.a, bond.b);
    pairByResidue.set(bond.b, bond.a);
  }
  const displacement = model.residues.map((residue, index): [number, number, number] => {
    const t = index / Math.max(1, n - 1) - 0.5;
    const phase = residue.seq * 0.105;
    const pairedSeq = pairByResidue.get(residue.seq);
    if (pairedSeq !== undefined) {
      const partner = model.residues.find((candidate) => candidate.seq === pairedSeq);
      if (partner) {
        const partnerPhase = partner.seq * 0.105;
        return [
          (Math.sin(phase) + Math.sin(partnerPhase)) * 0.9,
          (Math.cos(phase) + Math.cos(partnerPhase)) * 0.9,
          (Math.sin(phase * 0.7) + Math.sin(partnerPhase * 0.7)) * 0.75 + t * 1.5,
        ];
      }
    }
    return [Math.sin(phase) * 1.8, Math.cos(phase) * 1.8, Math.sin(phase * 0.7) * 1.4 + t * 1.5];
  });

  const morphed = model.residues.map((residue, index): [number, number, number] => {
    const p = residue.xyz;
    const d = displacement[index];
    const radialScale = 1 + 0.7 * amount;
    const axialExtension = (index / Math.max(1, n - 1) - 0.5) * 13.5 * amount;
    const localFlex = amount * (residue.secondary === 'loop' ? 1.35 : 0.78);
    return [
      center[0] + (p[0] - center[0]) * radialScale + axialExtension + d[0] * localFlex,
      center[1] + (p[1] - center[1]) * radialScale + Math.sin(index * 0.13) * 3.2 * amount + d[1] * localFlex,
      center[2] + (p[2] - center[2]) * radialScale + Math.cos(index * 0.12) * 2.7 * amount + d[2] * localFlex,
    ];
  });

  // Apply one shared displacement to both sides of each S-S pair. The tether stays intact
  // in the coarse model, even though this is not an atomistic disulfide geometry solver.
  const indexBySeq = new Map<number, number>();
  model.residues.forEach((residue, index) => indexBySeq.set(residue.seq, index));
  for (const bond of model.disulfides) {
    const ia = indexBySeq.get(bond.a);
    const ib = indexBySeq.get(bond.b);
    if (ia === undefined || ib === undefined) continue;
    const nativeA = model.residues[ia].xyz;
    const nativeB = model.residues[ib].xyz;
    const moveA = [morphed[ia][0] - nativeA[0], morphed[ia][1] - nativeA[1], morphed[ia][2] - nativeA[2]];
    const moveB = [morphed[ib][0] - nativeB[0], morphed[ib][1] - nativeB[1], morphed[ib][2] - nativeB[2]];
    const shared = [(moveA[0] + moveB[0]) / 2, (moveA[1] + moveB[1]) / 2, (moveA[2] + moveB[2]) / 2];
    morphed[ia] = [nativeA[0] + shared[0], nativeA[1] + shared[1], nativeA[2] + shared[2]];
    morphed[ib] = [nativeB[0] + shared[0], nativeB[1] + shared[1], nativeB[2] + shared[2]];
  }
  return morphed;
}

export function getConcentrationCurve(): Array<{ concentration: number; index: number }> {
  return Array.from({ length: 81 }, (_, index) => {
    const concentration = index / 10;
    return { concentration, index: getUnfoldedIndex(concentration) };
  });
}
