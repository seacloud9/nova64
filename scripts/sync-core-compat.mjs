// Copy the shared pure-JS blocks into the Godot shim, between their BEGIN/END
// marker comments: createCoreCompat (runtime/core-compat.js),
// createProceduralSurfaces (runtime/procedural-surfaces.js) and
// createTitleScreen (runtime/title-screen.js). The shim is a
// single script evaluated by QuickJS, so it can't import the modules. Run after
// editing either file; tests/test-core-compat.js and
// tests/test-procedural-surfaces.js check the copies match.
import { readFileSync, writeFileSync } from 'node:fs';

const SHIM = 'nova64-godot/godot_project/shim/nova64-compat.js';
const BLOCKS = [
  { src: 'runtime/core-compat.js', name: 'core-compat' },
  { src: 'runtime/procedural-surfaces.js', name: 'procedural-surfaces' },
  { src: 'runtime/title-screen.js', name: 'title-screen' },
];

let shim = readFileSync(SHIM, 'utf8');
const nl = shim.includes('\r\n') ? '\r\n' : '\n';
for (const { src: file, name } of BLOCKS) {
  const BEGIN = `// BEGIN ${name}`;
  const END = `// END ${name}`;
  const src = readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  const block = src.slice(src.indexOf(BEGIN), src.indexOf(END) + END.length);
  const a = shim.indexOf('  ' + BEGIN);
  const b = shim.indexOf(END, a) + END.length;
  if (a < 0 || b < a) throw new Error(`${name} markers not found in ${SHIM}`);
  const indented = block
    .split('\n')
    .map(l => (l.trim() ? '  ' + l : l))
    .join(nl);
  shim = shim.slice(0, a) + indented + shim.slice(b);
  console.log(`synced ${name} into ${SHIM}`);
}
writeFileSync(SHIM, shim);
