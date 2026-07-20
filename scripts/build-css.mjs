// Compiles each theme entry (src/themes/*.scss) to a standalone stylesheet in dist/css/.
// The theme is chosen by which CSS the consumer imports — the JS stays theme-agnostic.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as sass from 'sass';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = resolve(root, 'dist/css');

/** entry (relative to src/themes) -> output file name in dist/css */
const THEMES = {
  'standalone.scss': 'selectpicker.css',
  'bootstrap4.scss': 'selectpicker-bootstrap4.css',
  'bootstrap5.scss': 'selectpicker-bootstrap5.css',
};

mkdirSync(outDir, { recursive: true });

let built = 0;
for (const [entry, outFile] of Object.entries(THEMES)) {
  const entryPath = resolve(root, 'src/themes', entry);
  if (!existsSync(entryPath)) {
    console.log(`  skip  ${entry} (not present yet)`);
    continue;
  }
  const result = sass.compile(entryPath, {
    style: 'compressed',
    sourceMap: true,
    loadPaths: [resolve(root, 'node_modules')],
  });
  writeFileSync(resolve(outDir, outFile), `${result.css}\n`);
  if (result.sourceMap) {
    writeFileSync(resolve(outDir, `${outFile}.map`), JSON.stringify(result.sourceMap));
  }
  console.log(`  built ${entry} -> dist/css/${outFile}`);
  built += 1;
}

console.log(`\nCSS build complete: ${built} theme(s).`);
