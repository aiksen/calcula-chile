{
  const $ = id => document.getElementById(id);
  const radio = n => document.querySelector(`input[name=${n}]:checked`).value;
  // Expectativa de vida al jubilar (tablas CMF / SP): mujer 60 → 90,8 años; hombre 65 → 86,6 años
  const ANCLA = { m: [60, 30.8], h: [65, 21.6] };
  const PGU = { max: 250275, max6574: 231732, inf: 789139, sup: 1252602 };
  const TOPE_UF = 90, RESPALDO_UF = 41509.95;
  const B = 0.11; // pendiente de mortalidad tipo Gompertz

  // mortalidad Gompertz mu(x) = c·e^{B(x−x0)}, con c ajustado a la expectativa de vida de la tabla
  const sobrev = (c, x, x0, t) => Math.exp(-c * Math.exp(B * (x - x0)) / B * (Math.exp(B * t) - 1));
  const vida = (c, x, x0) => { let e = 0; for (let k = 0; k < 600; k++) e += sobrev(c, x, x0, (k + .5) / 12) / 12; return e; };
  const C = {};
  for (const s in ANCLA) {
    const [x0, e0] = ANCLA[s]; let lo = 1e-5, hi = 1;
    for (let k = 0; k < 60; k++) { const m = Math.sqrt(lo * hi); if (vida(m, x0, x0) > e0) lo = m; else hi = m; }
    C[s] = Math.sqrt(lo * hi);
  }
  // valor presente de pagar $1 al mes de por vida
  const factor = (s, x, r) => { const v = Math.pow(1 + r, -1 / 12); let f = 0; for (let k = 0; k < 600; k++) f += sobrev(C[s], x, ANCLA[s][0], k / 12) * Math.pow(v, k); return f; };
  // aporte del empleador a la cuenta individual (reforma, Ley 21.735): de 0,1% en 2026 a 4,5% en 2033
  const aporteEmp = anio => anio < 2027 ? 0.001 : anio >= 2033 ? 0.045 : 0.001 + (0.045 - 0.001) * (anio - 2026) / 7;

  const st = CL.estado(['sexo', 'edad', 'ret', 'saldo', 'sueldo', 'dens', 'rent', 'anosc', 'emp', 'tint'], 'cl-jubilacion');
  let chart = null, ultimoSexo = radio('sexo');

  function calcular() {
    const UF = (CL.get() || {}).uf || RESPALDO_UF;
    const sexo = radio('sexo');
    if (sexo !== ultimoSexo) { $('ret').value = sexo === 'm' ? 60 : 65; ultimoSexo = sexo; }
    const edad = +$('edad').value, ret = Math.max(edad, +$('ret').value);
    const saldo0 = Math.max(0, +$('saldo').value || 0), sueldo = Math.max(0, +$('sueldo').value || 0);
    const dens = +$('dens').value / 100, r = +$('rent').value / 100, tint = +$('tint').value / 100;
    const emp = $('emp').checked, anosc = Math.max(0, +$('anosc').value || 0);
    $('o-edad').textContent = edad + ' años'; $('o-ret').textContent = ret + ' años';
    $('o-dens').textContent = CL.num(dens * 100) + '%'; $('o-rent').textContent = CL.pct(r * 100); $('o-tint').textContent = CL.pct(tint * 100, 1);
    $('o-saldo').textContent = saldo0 ? '≈ ' + CL.uf(saldo0 / UF) + '. Lo ves en tu cartola o en la app de tu AFP.' : 'Lo ves en tu cartola o en la app de tu AFP (cuenta obligatoria).';

    // proyección mensual en pesos de hoy
    const imp = Math.min(sueldo, TOPE_UF * UF), rm = Math.pow(1 + r, 1 / 12) - 1;
    const anio0 = new Date().getFullYear();
    let saldo = saldo0, aportes = saldo0; const filas = [{ e: edad, apo: saldo0, ren: 0, saldo: saldo0 }];
    for (let a = 0; a < ret - edad; a++) {
      const tasa = 0.10 + (emp ? aporteEmp(anio0 + a) : 0);
      for (let m = 0; m < 12; m++) { const ap = imp * tasa * dens; saldo = saldo * (1 + rm) + ap; aportes += ap; }
      filas.push({ e: edad + a + 1, apo: aportes, ren: Math.max(0, saldo - aportes), saldo });
    }
    const f = factor(sexo, ret, tint);
    const auto = saldo / f;
    const esperanza = vida(C[sexo], ret, ANCLA[sexo][0]);

    // PGU (desde los 65), decrece linealmente entre los umbrales
    const anioRet = anio0 + (ret - edad);
    const maxPGU = anioRet >= 2028 || ret >= 75 ? PGU.max : PGU.max6574;
    const pgu = auto <= PGU.inf ? maxPGU : auto >= PGU.sup ? 0 : maxPGU * (PGU.sup - auto) / (PGU.sup - PGU.inf);
    // Beneficio por años cotizados
    const anosTot = anosc + (ret - edad) * dens;
    const minAnos = sexo === 'h' ? 20 : (anioRet >= 2035 ? 15 : anioRet >= 2028 ? Math.min(15, 10 + (anioRet - 2027) * 0.625) : 10);
    const bac = anosTot >= minAnos ? 0.1 * Math.min(25, Math.floor(anosTot)) * UF : 0;
    const desde65 = ret >= 65;
    const total = auto + (desde65 ? pgu + bac : 0);

    $('r-tot').textContent = CL.clp(total);
    $('r-sub').textContent = '≈ ' + CL.uf(total / UF) + ' al mes, jubilando a los ' + ret + ' años' + (ret < 65 ? ' (PGU y beneficio por años cotizados se suman desde los 65)' : '');
    const d65 = desde65 ? '' : ' (desde los 65)';
    const partes = [['Pensión de tu fondo', auto, 'neto'], ['PGU' + d65, pgu], ['Años cotizados' + d65, bac]];
    const max = Math.max(auto + pgu + bac, 1);
    $('bars').innerHTML = partes.map(([n, v, c]) => `<div class="bar"><span>${n}</span><div class="t ${c || ''}" style="width:${v / max * 100}%"></div><b>${c ? '' : '+'}${CL.clp(v)}</b></div>`).join('');
    $('r-saldo').textContent = CL.corto(saldo) + ' · ' + CL.num(saldo / UF) + ' UF';
    $('r-reemp').textContent = sueldo ? CL.pct(total / sueldo * 100, 0) : '—';
    $('r-vida').textContent = CL.num(esperanza, 1) + ' años';
    const notas = [];
    if (ret < 65) notas.push('Desde los 65 años la pensión sube a ' + CL.clp(auto + pgu + bac) + ' con PGU y beneficio por años cotizados.');
    if (pgu === 0) notas.push('Con esta pensión base no te corresponde PGU (supera ' + CL.clp(PGU.sup) + ').');
    if (!bac) notas.push('No alcanzas el mínimo de ' + CL.num(minAnos, 1) + ' años cotizados para el beneficio por años cotizados (llegarías a ' + CL.num(anosTot, 1) + ').');
    $('r-nota').textContent = notas.join(' ');

    const datos = filas.slice(1).length ? filas : [filas[0]];
    const tooltip = d => `${d.e} años<br>Aportes y saldo inicial <b>${CL.clp(d.apo)}</b><br>Rentabilidad <b>${CL.clp(d.ren)}</b><br>Saldo <b>${CL.clp(d.saldo)}</b>`;
    if (chart) chart.set(datos, tooltip);
    else chart = CL.barras($('fig'), { datos, series: [{ k: 'apo', c: 'var(--cap)' }, { k: 'ren', c: 'var(--acc)' }], etiquetaX: d => d.e + ' a', tooltip });
    st.guardar();
  }
  $('f').addEventListener('input', calcular);
  $('f').addEventListener('change', calcular);
  $('copiar').addEventListener('click', e => CL.copiar(e.target, st.enlace()));
  CL.onIndicadores(calcular);
  calcular();
}
