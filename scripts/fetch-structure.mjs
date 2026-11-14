import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const target = resolve(root, 'public/data/1LYZ.pdb');
const url = 'https://files.rcsb.org/download/1LYZ.pdb';

try {
  const existing = await readFile(target, 'utf8');
  if (existing.includes('HEADER') && existing.includes('ATOM  ')) {
    console.log('1LYZ.pdb already exists; keeping the local copy.');
    process.exit(0);
  }
} catch {
  // Structure file will be downloaded below.
}

console.log(`Downloading experimental PDB coordinates: ${url}`);
const response = await fetch(url, { headers: { 'User-Agent': 'LysozymeLab/1.0 educational app' } });
if (!response.ok) {
  throw new Error(`RCSB download failed (${response.status}). Save the 1LYZ PDB file to public/data/1LYZ.pdb and retry.`);
}
const pdb = await response.text();
if (!pdb.includes('HEADER') || !pdb.includes('ATOM  ') || !pdb.includes('1LYZ')) {
  throw new Error('Downloaded data do not look like the expected 1LYZ PDB file.');
}
await mkdir(dirname(target), { recursive: true });
await writeFile(target, pdb, 'utf8');
console.log(`Saved ${pdb.split(/\r?\n/).filter((line) => line.startsWith('ATOM  ')).length} atom records to public/data/1LYZ.pdb`);
