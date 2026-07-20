import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import dts from 'vite-plugin-dts';

/**
 * Two-pass library build, selected via LIB_FORMAT:
 *
 * - `es` (default): tree-shakeable ESM under dist/esm/, module structure preserved
 *   (so i18n locales stay separately importable). `@floating-ui/dom` stays external
 *   — it is a real runtime dependency for bundler consumers. Emits `.d.ts` to dist/types.
 * - `umd`: single self-contained UMD bundle (global `Selectpicker`) under dist/umd/,
 *   with `@floating-ui/dom` bundled in — ready to drop in via a `<script>` / CDN.
 *
 * `npm run build:js` runs both passes; each writes to its own dist subfolder.
 */
const isUmd = process.env.LIB_FORMAT === 'umd';

export default defineConfig({
  plugins: isUmd
    ? []
    : [
        dts({
          include: ['src'],
          outDirs: ['dist/types'],
          entryRoot: 'src',
          tsconfigPath: 'tsconfig.src.json',
        }),
      ],
  build: {
    outDir: isUmd ? 'dist/umd' : 'dist/esm',
    emptyOutDir: true,
    sourcemap: true,
    target: 'es2020',
    minify: isUmd,
    lib: {
      entry: resolve(import.meta.dirname, 'src/index.ts'),
      name: 'Selectpicker',
      formats: isUmd ? ['umd'] : ['es'],
      fileName: () => (isUmd ? 'selectpicker.umd.cjs' : 'index.js'),
    },
    rollupOptions: {
      external: isUmd ? [] : ['@floating-ui/dom'],
      output: isUmd
        ? { exports: 'named' }
        : {
            preserveModules: true,
            preserveModulesRoot: 'src',
            entryFileNames: '[name].js',
          },
    },
  },
});
