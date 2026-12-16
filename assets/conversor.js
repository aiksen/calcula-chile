{
  const $ = id => document.getElementById(id);
  const st = CL.estado(['monto', 'de', 'fecha'], 'cl-conversor');
  const serie = {}; // fecha -> UF, desde data/indicadores.json
  const unidad = () => (document.querySelector('#de input:checked') || {}).value || 'uf';
  const NOMBRE = { uf: 'UF', utm: 'UTM', dolar: 'dólares', clp: 'pesos' };
  const fmt = (k, v) => k === 'clp' ? CL.clp(v) : k === 'uf' ? CL.uf(v) : k === 'utm' ? CL.num(v, 2) + ' UTM' : 'US$' + CL.num(v, 2);
  const AYUDA = 'Déjalo vacío para usar la UF de hoy. Disponible para los días del mes pasado y de este mes.';

  function calcular() {
    const ind = CL.get(); if (!ind) return;
    const f = $('fecha').value, ufDia = f && Number.isFinite(serie[f]) ? serie[f] : null;
    const uf = ufDia || ind.uf, ufFecha = ufDia ? f : ind.ufFecha;
    $('o-fecha').textContent = f && !ufDia ? 'No hay dato para ese día; se usa la UF de hoy.' : f ? 'UF del ' + CL.fechaTxt(f) + ': $' + CL.num(uf, 2) : AYUDA;
    const valor = { uf, utm: ind.utm, dolar: ind.dolar, clp: 1 };
    const de = unidad(), monto = Math.max(0, +$('monto').value || 0), pesos = monto * valor[de];
    const destino = de === 'clp' ? 'uf' : 'clp';
    $('r-lbl').textContent = fmt(de, monto) + ' equivale a';
    $('r-big').textContent = fmt(destino, pesos / valor[destino]);
    $('r-sub').textContent = 'UF al ' + CL.fechaTxt(ufFecha) + ': $' + CL.num(uf, 2) + ' · UTM ' + CL.clp(ind.utm) + ' · dólar $' + CL.num(ind.dolar, 2);
    $('kpis').innerHTML = ['clp', 'uf', 'utm', 'dolar'].filter(k => k !== de && k !== destino)
      .map(k => `<div class="kpi"><span>En ${NOMBRE[k]}</span><b>${fmt(k, pesos / valor[k])}</b></div>`).join('');
    $('t-rapida').tBodies[0].innerHTML = [0.5, 1, 2, 5, 10, 20, 50, 100, 500, 1000, 2000, 3000]
      .map(n => `<tr><td>${CL.num(n, n < 1 ? 1 : 0)} UF</td><td>${CL.clp(n * ind.uf)}</td></tr>`).join('');
    st.guardar();
  }

  function tablaMes() {
    const dias = Object.keys(serie).sort();
    if (!dias.length) return;
    const hoy = CL.hoyISO();
    let lista = dias.filter(d => d.startsWith(hoy.slice(0, 7)));
    if (!lista.length) lista = dias.slice(-31);
    const nom = new Date(lista[0] + 'T12:00').toLocaleDateString('es-CL', { month: 'long', year: 'numeric' });
    $('h-mes').textContent = 'Valor de la UF en ' + nom;
    $('t-mes').tBodies[0].innerHTML = lista.map(d => {
      const i = dias.indexOf(d), cambio = i > 0 ? serie[d] - serie[dias[i - 1]] : null;
      const marca = d === hoy ? ' (hoy)' : d > hoy ? ' (publicada)' : '';
      const txt = cambio == null ? '—' : (cambio >= 0 ? '+' : '−') + '$' + CL.num(Math.abs(cambio), 2);
      return `<tr${d === hoy ? ' style="font-weight:700"' : ''}><td>${CL.fechaTxt(d)}${marca}</td><td>$${CL.num(serie[d], 2)}</td><td>${txt}</td></tr>`;
    }).join('');
    $('fecha').min = dias[0]; $('fecha').max = dias[dias.length - 1];
  }

  fetch('data/indicadores.json', { cache: 'no-cache' }).then(r => r.json()).then(j => {
    for (const [k, v] of Object.entries(j.ufSerie || {}))
      if (/^\d{4}-\d{2}-\d{2}$/.test(k) && Number.isFinite(v) && v > 10000 && v < 200000) serie[k] = v;
    tablaMes(); calcular();
  }).catch(() => { });
  $('f').addEventListener('input', calcular);
  $('copiar').addEventListener('click', e => CL.copiar(e.target, st.enlace()));
  CL.onIndicadores(calcular);
}
