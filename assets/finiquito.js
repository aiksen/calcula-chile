{
  const $ = id => document.getElementById(id);
  const RESPALDO_UF = 41509.95, TOPE_UF = 90, TOPE_AFC_UF = 135.2, TOPE_ANOS = 11;
  const CAUSAL = {
    161: { ias: true, aviso: true, recargo: 0.30, txt: 'Te corresponde indemnización por años de servicio y, si no te avisaron, un mes de aviso.' },
    159: { ias: false, aviso: false, recargo: 0, txt: 'Recibes días trabajados y vacaciones. No hay indemnización por años de servicio, salvo pacto en tu contrato.' },
    160: { ias: false, aviso: false, recargo: 0.80, txt: 'Sin indemnización, salvo que un juez declare el despido injustificado.' },
    171: { ias: true, aviso: true, recargo: 0.50, txt: 'Si el tribunal te da la razón, recibes indemnización, aviso y un recargo de al menos 50%.' }
  };

  // feriados nacionales principales (fecha nominal) + Viernes y Sábado Santo
  function pascua(y) {
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(y, mes - 1, dia);
  }
  const cacheF = {};
  function feriados(y) {
    if (cacheF[y]) return cacheF[y];
    const s = new Set(['01-01', '05-01', '05-21', '06-21', '06-29', '07-16', '08-15', '09-18', '09-19', '10-12', '10-31', '11-01', '12-08', '12-25'].map(md => y + '-' + md));
    const p = pascua(y); [-2, -1].forEach(o => { const d = new Date(p); d.setDate(d.getDate() + o); s.add(iso(d)); });
    return cacheF[y] = s;
  }
  const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const parse = s => { const [y, m, d] = (s || '').split('-').map(Number); return y ? new Date(y, m - 1, d) : null; };
  const habil = d => d.getDay() !== 0 && d.getDay() !== 6 && !feriados(d.getFullYear()).has(iso(d));

  // días hábiles → días corridos a pagar, contando desde el día siguiente al término
  function corridos(fin, habiles) {
    if (habiles <= 0) return 0;
    const d = new Date(fin); let h = 0, c = 0;
    const enteros = Math.floor(habiles), frac = habiles - enteros;
    while (h < enteros) { d.setDate(d.getDate() + 1); c++; if (habil(d)) h++; }
    return c + frac;
  }
  // meses y días entre dos fechas (inclusive el día de término)
  function antig(ini, fin) {
    const f = new Date(fin); f.setDate(f.getDate() + 1);
    let meses = (f.getFullYear() - ini.getFullYear()) * 12 + f.getMonth() - ini.getMonth();
    let dias = f.getDate() - ini.getDate();
    if (dias < 0) { meses--; dias += new Date(f.getFullYear(), f.getMonth(), 0).getDate(); }
    return { meses: Math.max(0, meses), dias: Math.max(0, dias) };
  }

  if (!$('fin').value) $('fin').value = CL.hoyISO();
  const st = CL.estado(['ini', 'fin', 'causal', 'aviso', 'injust', 'sueldo', 'noimp', 'pend', 'dias', 'afc', 'afcm'], 'cl-finiquito-2'); // -2: descarta el aporte AFC en 0 que se guardaba por error
  // los días guardados solo cuentan como escritos a mano si difieren del valor automático
  const diasAuto = f => Math.min(30, f.getDate());
  const finGuardado = parse($('fin').value);
  let diasManual = $('dias').value !== '' && !(finGuardado && +$('dias').value === diasAuto(finGuardado));
  $('dias').addEventListener('input', () => diasManual = $('dias').value !== '');

  function calcular() {
    const UF = (CL.get() || {}).uf || RESPALDO_UF;
    const ini = parse($('ini').value), fin = parse($('fin').value);
    const body = $('t').tBodies[0];
    if (!ini || !fin || fin < ini) { $('r-tot').textContent = '—'; $('r-sub').textContent = 'Revisa las fechas: el término debe ser posterior al ingreso.'; body.innerHTML = ''; return; }
    const c = CAUSAL[$('causal').value];
    const causal = $('causal').value;
    const injust = causal === '171' || (causal === '161' || causal === '160') && $('injust').checked;
    const pagaIAS = c.ias || (causal === '160' && injust);
    $('o-causal').textContent = c.txt;
    $('f-aviso').hidden = causal !== '161';
    $('f-injust').hidden = !(causal === '161' || causal === '160');

    const sueldo = Math.max(0, +$('sueldo').value || 0), noimp = Math.max(0, +$('noimp').value || 0);
    const base = Math.min(sueldo + noimp, TOPE_UF * UF);
    const { meses, dias } = antig(ini, fin);
    const anosComp = Math.floor(meses / 12), resto = meses % 12 + dias / 30;
    const anosIAS = Math.min(TOPE_ANOS, anosComp + (resto > 6 ? 1 : 0));

    // 1) días trabajados del último mes
    if (!diasManual) $('dias').value = diasAuto(fin);
    const dt = Math.max(0, +$('dias').value || 0);
    const remu = sueldo / 30 * dt + noimp / 30 * dt;
    $('o-dias').textContent = 'Desde el 1 de ' + fin.toLocaleDateString('es-CL', { month: 'long' }) + ' hasta el término';

    // 2) vacaciones: saldo de días hábiles pendientes al término (incluye proporcionales y progresivos)
    const pend = Math.max(0, +$('pend').value || 0);
    const diasPag = corridos(fin, pend);
    const vac = (sueldo / 30) * diasPag;

    // 3) aviso previo
    const avisoMonto = !pagaIAS ? 0 : causal === '161' && $('aviso').checked ? 0 : base;
    // 4) indemnización por años de servicio (mínimo 1 año)
    const ias = pagaIAS && meses >= 12 ? base * anosIAS : 0;
    const recargo = injust ? ias * c.recargo : 0;
    // 5) descuento AFC (solo necesidades de la empresa y sin juicio ganado)
    let afc = 0, afcEst = Math.min(sueldo, TOPE_AFC_UF * UF) * 0.016 * Math.min(meses, (fin.getFullYear() - 2002) * 12 + fin.getMonth() - 9);
    $('o-afc').textContent = 'Estimado: ' + CL.clp(afcEst) + ' (1,6% del sueldo por mes). Míralo en tu cartola AFC para el monto exacto.';
    if (causal === '161' && $('afc').checked && !injust && ias > 0) afc = Math.min(ias, $('afcm').value !== '' ? +$('afcm').value : afcEst);

    const filas = [
      ['Días trabajados', dt + ' días del último mes (bruto)', remu],
      ['Vacaciones', CL.num(pend, 2) + ' días hábiles → ' + CL.num(diasPag, 2) + ' días pagados', vac],
      ['Aviso previo', avisoMonto ? '1 mes de remuneración' : 'No corresponde', avisoMonto],
      ['Años de servicio', ias ? anosIAS + (anosIAS === 1 ? ' año' : ' años') + ' × ' + CL.clp(base) : (pagaIAS ? 'Menos de 1 año de antigüedad' : 'No corresponde'), ias]
    ];
    if (recargo) filas.push(['Recargo legal', CL.pct(c.recargo * 100, 0) + ' sobre años de servicio', recargo]);
    if (afc) filas.push(['Descuento seguro de cesantía', 'Aporte del empleador a tu cuenta AFC', -afc]);
    const total = filas.reduce((s, f) => s + f[2], 0);
    body.innerHTML = filas.map(([a, b, v]) => `<tr><td>${a}</td><td style="text-align:left;white-space:normal">${b}</td><td>${v < 0 ? '−' + CL.clp(-v) : CL.clp(v)}</td></tr>`).join('') +
      `<tr style="font-weight:800"><td>Total</td><td></td><td>${CL.clp(total)}</td></tr>`;
    $('r-tot').textContent = CL.clp(total);
    $('r-sub').textContent = 'Antigüedad: ' + anosComp + ' años, ' + (meses % 12) + ' meses y ' + dias + ' días';
    const notas = [];
    if (sueldo + noimp > TOPE_UF * UF && pagaIAS) notas.push('Tu remuneración supera el tope de 90 UF (' + CL.clp(TOPE_UF * UF) + '): aviso e indemnización se calculan con ese tope.');
    if (anosComp + (resto > 6 ? 1 : 0) > TOPE_ANOS && pagaIAS) notas.push('La indemnización tiene tope de 11 años (salvo contratos anteriores a agosto de 1981 o pactos mejores).');
    notas.push('A los días trabajados se les descuentan cotizaciones e impuesto; el resto no paga ni cotizaciones ni impuesto.');
    $('r-nota').textContent = notas.join(' ');
    st.guardar();
  }
  $('f').addEventListener('input', calcular);
  $('f').addEventListener('change', calcular);
  $('copiar').addEventListener('click', e => CL.copiar(e.target, st.enlace()));
  CL.onIndicadores(calcular);
  calcular();
}
