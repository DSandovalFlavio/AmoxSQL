// @suite rapida: no carga el motor; corre en cada PR (pnpm test:rapidas).
/**
 * Lo que llega de la interfaz para lanzar conda no puede colar órdenes en el
 * shell (6.1.1): `server/dbt/condaSeguro.js`, usado por /api/dbt/conda-envs,
 * /api/dbt/check-env-dbt y /api/dbt/execute.
 *
 *   node scripts/probarCondaSeguro.mjs
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { rutaDeConda, nombreDeEntorno } = require('../server/dbt/condaSeguro.js');

let bien = 0, mal = 0;
const comprobar = (t, ok) => { if (ok) { bien++; console.log(`  ok   ${t}`); } else { mal++; console.log(`  MAL  ${t}`); } };
const lanza = (f) => { try { f(); return false; } catch { return true; } };

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'conda-'));
const exe = path.join(dir, process.platform === 'win32' ? 'conda.exe' : 'conda');
fs.writeFileSync(exe, '');

comprobar('sin ruta, o «conda», es conda del PATH', rutaDeConda(undefined) === 'conda' && rutaDeConda('') === 'conda' && rutaDeConda('conda') === 'conda');
comprobar('la ruta absoluta de un conda que existe pasa', rutaDeConda(exe) === exe);
comprobar('una orden metida tras unas comillas no pasa', lanza(() => rutaDeConda('conda" & calc & "')));
comprobar('tuberías, punto y coma, $(…) y variables no pasan', ['conda | whoami', 'conda; id', '$(id)', '%COMSPEC%', 'conda`id`', 'a\nb'].every(v => lanza(() => rutaDeConda(v))));
comprobar('una ruta relativa no pasa', lanza(() => rutaDeConda('bin/conda')));
comprobar('un ejecutable que no se llama conda no pasa', lanza(() => rutaDeConda(process.execPath)));
comprobar('un conda que no existe no pasa', lanza(() => rutaDeConda(path.join(dir, 'otro', 'conda.exe'))));
comprobar('un entorno normal pasa', nombreDeEntorno('dbt-env_1.8') === 'dbt-env_1.8');
comprobar('un entorno con órdenes no pasa', ['x && calc', 'x;id', 'x y', '', null].every(v => lanza(() => nombreDeEntorno(v))));

fs.rmSync(dir, { recursive: true, force: true });
console.log(`\n${bien} bien, ${mal} mal`);
process.exit(mal ? 1 : 0);
