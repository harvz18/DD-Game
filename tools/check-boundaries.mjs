import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const simulationRoot = path.resolve('packages/simulation/src');
const prohibited = /(?:from\s+['"](?:react|react-dom|three|@react-three\/[^'"]+|zustand|ws)['"]|import\s*\(\s*['"](?:react|react-dom|three|@react-three\/[^'"]+|zustand|ws)['"]\s*\))/;

async function filesUnder(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(entries.map(async (entry) => {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) return filesUnder(entryPath);
    return entry.name.endsWith('.ts') ? [entryPath] : [];
  }));
  return nested.flat();
}

const violations = [];
for (const file of await filesUnder(simulationRoot)) {
  const source = await readFile(file, 'utf8');
  if (prohibited.test(source)) violations.push(path.relative(process.cwd(), file));
}

if (violations.length > 0) {
  throw new Error(`Simulation boundary violation(s): ${violations.join(', ')}`);
}

console.log('Simulation import boundary verified.');

