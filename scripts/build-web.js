// Builds the workspace front end into web/dist. The output is committed, so the
// deploy on the free Node instance needs no build step and no dev dependencies.
const esbuild = require('esbuild');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const outdir = path.join(root, 'web', 'dist');

fs.rmSync(outdir, { recursive: true, force: true });
fs.mkdirSync(outdir, { recursive: true });

esbuild
  .build({
    entryPoints: [path.join(root, 'web', 'src', 'main.tsx')],
    bundle: true,
    minify: true,
    sourcemap: false,
    format: 'iife',
    target: ['es2019'],
    outfile: path.join(outdir, 'app.js'),
    loader: { '.tsx': 'tsx', '.ts': 'ts' },
    logLevel: 'warning',
  })
  .then(() => {
    fs.copyFileSync(path.join(root, 'web', 'index.html'), path.join(outdir, 'index.html'));
    fs.copyFileSync(path.join(root, 'web', 'src', 'styles.css'), path.join(outdir, 'styles.css'));
    const size = fs.statSync(path.join(outdir, 'app.js')).size;
    console.log(`built web/dist/app.js (${(size / 1024).toFixed(1)} kB)`);
  })
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
