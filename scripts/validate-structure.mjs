import { readFile } from 'node:fs/promises';

const pdb = await readFile(new URL('../public/data/1LYZ.pdb', import.meta.url), 'utf8');
const atoms = pdb.split(/\r?\n/).filter((line) => line.startsWith('ATOM  '));
const ca = atoms.filter((line) => line.slice(12, 16).trim() === 'CA');
const residues = new Set(ca.map((line) => `${line[21]}:${line.slice(22, 26).trim()}`));
const chains = new Set(ca.map((line) => line[21]));
if (!/1LYZ/i.test(pdb.slice(0, 1600)) || ca.length < 100 || residues.size !== 129 || chains.size !== 1) {
  throw new Error(`Unexpected PDB structure: CA=${ca.length}, residues=${residues.size}, chains=${chains.size}. Expected chain A with 129 residues.`);
}
console.log(`Validated PDB 1LYZ: ${atoms.length} atoms, ${residues.size} residues, chain ${[...chains][0]}.`);
