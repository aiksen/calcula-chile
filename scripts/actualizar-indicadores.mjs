// Actualiza data/indicadores.json con UF, UTM y dólar del día desde mindicador.cl (Banco Central / SII).
// Uso: node scripts/actualizar-indicadores.mjs   (Node 18+, sin dependencias)
import { readFile, writeFile } from 'node:fs/promises';

const ARCHIVO = new URL('../data/indicadores.json', import.meta.url);
const espera = ms => new Promise(r => setTimeout(r, ms));
// mindicador.cl a veces corta la conexión: se reintenta hasta 4 veces
const get = async url => {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': 'calculadoras-chile' }, signal: AbortSignal.timeout(20000) });
      if (!r.ok) throw new Error(url + ' ' + r.status);
      return await r.json();
    } catch (e) { if (i >= 4) throw e; console.warn('Reintento', i, url, e.message); await espera(5000 * i); }
  }
};
const dia = s => s.slice(0, 10);

const previo = JSON.parse(await readFile(ARCHIVO, 'utf8').catch(() => '{}'));
const [todo, ufMes] = await Promise.all([get('https://mindicador.cl/api'), get('https://mindicador.cl/api/uf')]);

const serie = { ...(previo.ufSerie || {}) };
for (const p of ufMes.serie || []) serie[dia(p.fecha)] = p.valor;
// guardar solo los últimos ~70 días
const claves = Object.keys(serie).sort().slice(-70);
const ufSerie = Object.fromEntries(claves.map(k => [k, serie[k]]));

const hoy = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Santiago' });
const datos = {
  actualizado: hoy,
  fuente: 'Banco Central y SII vía mindicador.cl',
  uf: { valor: todo.uf.valor, fecha: dia(todo.uf.fecha) },
  utm: { valor: todo.utm.valor, fecha: dia(todo.utm.fecha) },
  dolar: { valor: todo.dolar.valor, fecha: dia(todo.dolar.fecha) },
  ufSerie
};
if (!(datos.uf.valor > 0 && datos.utm.valor > 0 && datos.dolar.valor > 0)) throw new Error('Datos inválidos, no se escribe el archivo');
await writeFile(ARCHIVO, JSON.stringify(datos, null, 1) + '\n');
console.log('UF', datos.uf.valor, 'UTM', datos.utm.valor, 'Dólar', datos.dolar.valor);
