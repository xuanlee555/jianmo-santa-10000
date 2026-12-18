import { build, transform } from 'esbuild';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.dirname(fileURLToPath(import.meta.url));
const [template, css, bundle] = await Promise.all([
  readFile(path.join(root, 'src/page.html'), 'utf8'),
  readFile(path.join(root, 'src/style.css'), 'utf8'),
  build({
    entryPoints: [path.join(root, 'src/app.js')],
    bundle: true,
    format: 'iife',
    minify: true,
    target: 'es2021',
    write: false,
  }),
]);
const minCss = await transform(css, { loader: 'css', minify: true });
const js = bundle.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const html = template
  .replace('/*__CSS__*/', () => minCss.code)
  .replace('/*__JS__*/', () => js);

const out = path.resolve(root, process.env.BUILD_OUT || '圣诞老人一万年.html');
await writeFile(out, html);
console.log('Built standalone HTML:', (Buffer.byteLength(html) / 1024).toFixed(1), 'KB');
