/* Utilidades comunes: formato, indicadores diarios (UF, UTM, dólar), gráfico y estado en URL. */
window.CL = (() => {
  const nf0 = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 0 });
  const nf2 = new Intl.NumberFormat('es-CL', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const clp = n => '$' + nf0.format(Math.round(n));
  const uf = n => nf2.format(n) + ' UF';
  const num = (n, d = 0) => new Intl.NumberFormat('es-CL', { minimumFractionDigits: d, maximumFractionDigits: d }).format(n);
  const pct = (n, d = 2) => num(n, d) + '%';
  const corto = n => {
    const a = Math.abs(n);
    if (a >= 1e9) return '$' + num(n / 1e9, 1) + ' mil M';
    if (a >= 1e6) return '$' + num(n / 1e6, a >= 1e7 ? 0 : 1) + ' M';
    if (a >= 1e3) return '$' + num(n / 1e3, 0) + ' mil';
    return clp(n);
  };
  const hoyISO = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const fechaTxt = iso => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('es-CL', { day: 'numeric', month: 'long', year: 'numeric' }); };

  /* ---------- Indicadores ----------
     1) data/indicadores.json (lo actualiza cada mañana el script programado)
     2) si no trae el día de hoy, se consulta mindicador.cl en vivo
     3) último valor guardado en este navegador como respaldo */
  const KEY = 'cl-indicadores-v1';
  let ind = null;
  const listeners = [];
  const leerCache = () => { try { return valido(JSON.parse(localStorage.getItem(KEY))); } catch { return null; } };
  const guardar = v => { v = valido(v); if (!v) return; try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { } };

  async function conTimeout(url, ms) {
    const c = new AbortController(); const t = setTimeout(() => c.abort(), ms);
    try { const r = await fetch(url, { signal: c.signal, cache: 'no-cache' }); if (!r.ok) throw 0; return await r.json(); }
    finally { clearTimeout(t); }
  }

  // Solo se aceptan números dentro de rangos razonables y fechas AAAA-MM-DD; cualquier otra cosa se descarta.
  const RANGO = { uf: [10000, 200000], utm: [10000, 500000], dolar: [100, 5000] };
  const fechaOK = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
  function valido(v) {
    if (!v || typeof v !== 'object') return null;
    const o = { fuente: typeof v.fuente === 'string' ? v.fuente.slice(0, 80) : '', enVivo: !!v.enVivo };
    for (const k in RANGO) {
      const n = Number(v[k]), f = v[k + 'Fecha'];
      if (!Number.isFinite(n) || n < RANGO[k][0] || n > RANGO[k][1] || !fechaOK(f)) return null;
      o[k] = n; o[k + 'Fecha'] = f;
    }
    return o;
  }

  function desdeArchivo(j) {
    const hoy = hoyISO();
    const ufHoy = j.ufSerie && j.ufSerie[hoy];
    return {
      uf: Number.isFinite(ufHoy) ? ufHoy : j.uf.valor, ufFecha: Number.isFinite(ufHoy) ? hoy : j.uf.fecha,
      utm: j.utm.valor, utmFecha: j.utm.fecha,
      dolar: j.dolar.valor, dolarFecha: j.dolar.fecha,
      fuente: j.fuente, enVivo: false
    };
  }

  async function cargar() {
    const hoy = hoyISO();
    const cache = leerCache();
    if (cache) emitir(cache);
    let base = null;
    try { base = valido(desdeArchivo(await conTimeout('data/indicadores.json', 5000))); if (base) emitir(base); } catch { }
    if (base && base.ufFecha === hoy && base.dolarFecha === hoy) { guardar(base); return; }
    try {
      const m = await conTimeout('https://mindicador.cl/api', 5000);
      const f = s => (s.fecha || '').slice(0, 10);
      const vivo = { uf: m.uf.valor, ufFecha: f(m.uf), utm: m.utm.valor, utmFecha: f(m.utm), dolar: m.dolar.valor, dolarFecha: f(m.dolar), fuente: 'mindicador.cl (Banco Central)', enVivo: true };
      // conservar la UF del archivo si es del día y la de la API viene atrasada
      if (base && base.ufFecha === hoy && vivo.ufFecha !== hoy) { vivo.uf = base.uf; vivo.ufFecha = hoy; }
      if (valido(vivo)) { emitir(vivo); guardar(vivo); }
    } catch { if (base) guardar(base); }
  }

  function emitir(v) {
    v = valido(v); if (!v) return;
    ind = v;
    const t = document.getElementById('ticker');
    if (t) {
      const set = (id, txt) => { const e = t.querySelector('[data-i=' + id + ']'); if (e) e.textContent = txt; };
      set('uf', '$' + num(v.uf, 2)); set('utm', clp(v.utm)); set('dolar', '$' + num(v.dolar, 2));
      set('src', 'UF al ' + fechaTxt(v.ufFecha) + ' · dólar al ' + fechaTxt(v.dolarFecha) + ' · ' + v.fuente);
    }
    listeners.forEach(fn => fn(v));
  }
  const onIndicadores = fn => { listeners.push(fn); if (ind) fn(ind); };
  const get = () => ind;

  /* ---------- Estado en la URL (para compartir) y en el navegador ---------- */
  function estado(ids, clave) {
    const q = new URLSearchParams(location.search);
    let mem = {}; try { mem = JSON.parse(localStorage.getItem(clave)) || {}; } catch { }
    ids.forEach(id => {
      const el = document.getElementById(id); if (!el) return;
      let v = q.has(id) ? q.get(id) : mem[id];
      if (v == null) return;
      v = String(v).slice(0, 40);
      if (el.type === 'checkbox') el.checked = v === '1' || v === 'true';
      else if (el.tagName === 'FIELDSET') { const r = [...el.querySelectorAll('input')].find(i => i.value === v); if (r) r.checked = true; }
      else if (el.tagName === 'SELECT') { if ([...el.options].some(o => o.value === v)) el.value = v; }
      else if (el.type === 'number' || el.type === 'range') {
        if (v.trim() === '') { if (el.type === 'number') el.value = ''; return; } // vacío no es 0
        const n = Number(v); if (!Number.isFinite(n)) return;
        const min = el.min !== '' ? +el.min : -Infinity, max = el.max !== '' ? +el.max : Infinity;
        el.value = Math.min(max, Math.max(min, n));
      }
      else if (el.type === 'date') { if (/^\d{4}-\d{2}-\d{2}$/.test(v)) el.value = v; }
      else el.value = v;
    });
    const leer = () => {
      const o = {};
      ids.forEach(id => {
        const el = document.getElementById(id); if (!el) return;
        o[id] = el.type === 'checkbox' ? (el.checked ? '1' : '0') : el.tagName === 'FIELDSET' ? (el.querySelector('input:checked') || {}).value : el.value;
      });
      return o;
    };
    return {
      guardar() { try { localStorage.setItem(clave, JSON.stringify(leer())); } catch { } },
      enlace() { const u = new URL(location.href); u.search = new URLSearchParams(leer()).toString(); u.hash = ''; return u.toString(); }
    };
  }
  async function copiar(btn, texto) {
    const orig = btn.textContent;
    try { await navigator.clipboard.writeText(texto); btn.textContent = 'Enlace copiado'; }
    catch { btn.textContent = 'No se pudo copiar'; }
    setTimeout(() => btn.textContent = orig, 2000);
  }

  /* ---------- Gráfico de barras apiladas (SVG) con tooltip ---------- */
  function barras(fig, { datos, series, etiquetaX, tooltip }) {
    const svg = fig.querySelector('svg'); const tip = fig.querySelector('.tip');
    let hover = -1;
    const draw = () => {
      const W = svg.clientWidth, H = svg.clientHeight; if (!W || !H) return;
      const chico = W < 520;
      const m = { l: chico ? 44 : 64, r: 8, t: 10, b: 26 };
      const iw = W - m.l - m.r, ih = H - m.t - m.b;
      const max = Math.max(1, ...datos.map(d => series.reduce((s, k) => s + d[k.k], 0)));
      const crudo = max / 4, e10 = Math.pow(10, Math.floor(Math.log10(crudo)));
      const paso = [1, 2, 2.5, 5, 10].map(f => f * e10).find(v => v >= crudo);
      const top = Math.ceil(max / paso) * paso;
      const ticks = []; for (let t = 0; t <= top + paso / 2; t += paso) ticks.push(t);
      const n = datos.length, bw = iw / n, gap = Math.min(2, bw * .25), w = Math.max(1, bw - gap);
      const y = v => m.t + ih - v / top * ih;
      let s = ticks.map(t => `<line class="grid" x1="${m.l}" x2="${W - m.r}" y1="${y(t)}" y2="${y(t)}"/><text class="axis" x="${m.l - 6}" y="${y(t) + 4}" text-anchor="end">${corto(t)}</text>`).join('');
      const cadaX = Math.ceil(n / (chico ? 5 : 10));
      datos.forEach((d, i) => {
        const x = m.l + i * bw + gap / 2; let acc = 0;
        series.forEach((k, j) => {
          const v = d[k.k]; if (v <= 0) return;
          const y0 = y(acc), y1 = y(acc + v); acc += v;
          const h = Math.max(0, y0 - y1 - (j ? 1 : 0)); const r = j === series.length - 1 ? Math.min(3, w / 2) : 0;
          s += `<path style="fill:${k.c}" opacity="${hover < 0 || hover === i ? 1 : .45}" d="M${x},${y0 - (j ? 1 : 0)}v${-h + r}q0,${-r} ${r},${-r}h${w - 2 * r}q${r},0 ${r},${r}v${h - r}z"/>`;
        });
        if (i % cadaX === 0 || i === n - 1 && (n - 1) % cadaX > cadaX / 2) s += `<text class="axis" x="${x + w / 2}" y="${H - 6}" text-anchor="middle">${etiquetaX(d, i)}</text>`;
      });
      s += `<rect x="${m.l}" y="${m.t}" width="${iw}" height="${ih}" fill="transparent" data-hit/>`;
      svg.innerHTML = s;
      svg.onpointermove = e => {
        const r = svg.getBoundingClientRect(); const i = Math.floor((e.clientX - r.left - m.l) / bw);
        if (i < 0 || i >= n) return ocultar();
        if (i !== hover) { hover = i; draw(); }
        tip.innerHTML = tooltip(datos[i], i); tip.style.opacity = 1;
        const tx = Math.min(Math.max(0, e.clientX - r.left + 12), W - tip.offsetWidth);
        tip.style.left = tx + 'px'; tip.style.top = Math.max(0, e.clientY - r.top - tip.offsetHeight - 10) + 'px';
      };
      svg.onpointerleave = ocultar;
    };
    function ocultar() { tip.style.opacity = 0; if (hover !== -1) { hover = -1; draw(); } }
    const ro = new ResizeObserver(draw); ro.observe(svg);
    draw();
    return { set(d, tt) { datos = d; if (tt) tooltip = tt; draw(); } };
  }

  const color = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  document.addEventListener('DOMContentLoaded', cargar);
  // los formularios solo recalculan: Enter no debe recargar la página
  document.addEventListener('submit', e => e.preventDefault());
  return { clp, uf, num, pct, corto, hoyISO, fechaTxt, onIndicadores, get, estado, copiar, barras, color, esc };
})();
