// Packs every folder in plugins/ into dist-plugins/<id>.hpplugin (a zip with plugin.json at the top).
import { readdirSync, readFileSync, writeFileSync, mkdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { zipSync } from 'fflate';

const root = new URL('../plugins/', import.meta.url).pathname, out = new URL('../dist-plugins/', import.meta.url).pathname;
mkdirSync(out, { recursive: true });
const index = []; // plugins.json: the catalog the app shows under Plugins → Plugins zoeken
const walk = d => readdirSync(d).flatMap(f => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
for (const dir of readdirSync(root)) {
  const base = join(root, dir), manifest = JSON.parse(readFileSync(join(base, 'plugin.json'), 'utf8'));
  if (!/^[a-z0-9-]+$/.test(manifest.id) || !manifest.main) throw new Error(`${dir}: plugin.json needs id and main`);
  const files = {};
  for (const f of walk(base)) files[relative(base, f).replaceAll('\\', '/')] = [readFileSync(f), { level: /\.(jpe?g|png|webp|glb)$/i.test(f) ? 0 : 9 }];
  if (!files[manifest.main]) throw new Error(`${dir}: ${manifest.main} not found`);
  const zip = zipSync(files);
  writeFileSync(join(out, `${manifest.id}.hpplugin`), zip);
  const { id, name, version, description, author, minApp } = manifest;
  index.push({ id, name, version, description, author, minApp, file: `${id}.hpplugin`, size: zip.length });
  console.log(`${manifest.id}.hpplugin  ${(zip.length / 1e6).toFixed(1)} MB  (${Object.keys(files).length} files)`);
}
writeFileSync(join(out, 'plugins.json'), JSON.stringify(index, null, 2));
