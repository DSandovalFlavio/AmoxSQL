// @suite rapida
/** Las cifras que escribe la IA de Analyst, contra las tablas (F6): `server/analyst/cifras.js`. */
import { createRequire } from 'node:module';
const { cifrasSinRespaldo } = createRequire(import.meta.url)('../server/analyst/cifras.js');
let bien = 0, mal = 0;
const T = [{ total: 40, filas: [{ mes: '2025-03', zona: 'Norte', venta: '1284300.55', parte: 0.342, cambio: -18.4, n: 5230 }, { mes: '2025-04', zona: 'Sur 21', venta: 990000, parte: 0.658, cambio: null, n: 77 }] }];
const caso = (texto, espera, conocido) => {
    const r = cifrasSinRespaldo(texto, T, conocido).join('|');
    if (r === espera) { bien++; console.log(`  ok   ${texto}`); } else { mal++; console.log(`  MAL  ${texto} → «${r}», se esperaba «${espera}»`); }
};
for (const t of ['Norte sold 1,284,300.55', 'Norte vendió 1.284.300,55', 'Norte vendió 1 284 301', 'Norte sold $1.3M', 'casi 1,28 millones', 'about 1.28 million', '990k in Sur', '990 mil', 'cayó 18.4 %', 'cayó un 18%', 'es el 34 % del total', 'the 34.2%', 'en marzo de 2025', 'el 2025-03', 'las 3 regiones', 'Sur 21 sube', '5,230 ventas', '5.230 ventas', '40 filas', 'el Q3 y B2B', '']) caso(t, '');
caso('Norte sold 1.5M', '1.5M');
caso('cayó un 19 %', '19 %');
caso('bajó un 5%', '5%');
caso('294,300 más que Sur', '294,300');
caso('en 2024', '2024');
caso('en 2024', '', ['¿por qué bajó en 2024?']);
caso('77 y 78 y 78', '78');
console.log(`\n${bien} bien, ${mal} mal`);
process.exit(mal ? 1 : 0);
