{
  const $ = id => document.getElementById(id);
  // Ley 21.133: la tasa sube cada 1 de enero hasta 17% en 2028
  const TASAS = { 2026: 15.25, 2027: 16, 2028: 17 };
  const tasaDe = a => TASAS[Math.min(2028, Math.max(2026, a))];
  const tp = t => CL.num(t, t % 1 ? 2 : 0) + '%';
  // por defecto, el año en curso (antes de leer el estado guardado o el enlace)
  $('ano').value = String(Math.min(2028, Math.max(2026, new Date().getFullYear())));
  const st = CL.estado(['modo', 'monto', 'ano', 'n'], 'cl-honorarios');
  $('monto-r').value = $('monto').value;
  const modo = () => (document.querySelector('#modo input:checked') || {}).value || 'b2l';

  function calcular() {
    const m = modo(), monto = Math.max(0, +$('monto').value || 0), ano = +$('ano').value;
    const n = Math.min(60, Math.max(1, Math.round(+$('n').value || 1))), r = tasaDe(ano) / 100;
    const bruto = m === 'b2l' ? monto : Math.round(monto / (1 - r));
    const ret = Math.round(bruto * r), liq = bruto - ret;
    $('l-monto').textContent = m === 'b2l' ? 'Monto bruto de la boleta' : 'Monto líquido que quieres recibir';
    const UF = (CL.get() || {}).uf;
    $('o-monto').textContent = UF ? '≈ ' + CL.uf(monto / UF) + ' con la UF de hoy' : '';
    $('r-lbl').textContent = m === 'b2l' ? 'Recibes líquido' : 'Emite tu boleta por';
    $('r-big').textContent = CL.clp(m === 'b2l' ? liq : bruto);
    $('r-sub').textContent = `Retención de ${tp(r * 100)} en ${ano >= 2028 ? '2028 en adelante' : ano}`;
    $('r-bruto').textContent = CL.clp(bruto); $('r-ret').textContent = CL.clp(ret); $('r-liq').textContent = CL.clp(liq);
    $('r-anual-l').textContent = n === 1 ? 'Retenido en el año' : `Retenido en el año (${n} boletas)`;
    $('r-anual').textContent = CL.clp(ret * n);
    const fila = (t, v, c) => `<div class="bar"><span>${t}</span><div class="t${c ? ' ' + c : ''}" style="width:${bruto ? v / bruto * 100 : 0}%"></div><b>${CL.clp(v)}</b></div>`;
    $('bars').innerHTML = fila('Líquido', liq, 'neto') + fila('Retención', ret);
    const sig = ano < 2028 ? ano + 1 : 0;
    if (sig) {
      const r2 = tasaDe(sig) / 100;
      $('r-cmp').textContent = m === 'b2l'
        ? `Si emites la misma boleta en ${sig}, recibirás ${CL.clp(bruto * (r2 - r))} menos (retención de ${tp(r2 * 100)}).`
        : `En ${sig} tendrás que emitirla por ${CL.clp(monto / (1 - r2))} para recibir lo mismo.`;
    } else $('r-cmp').textContent = 'Desde 2028 la retención queda fija en 17%.';
    $('t').tBodies[0].innerHTML = [2025, 2026, 2027, 2028].map(a => {
      const t = a === 2025 ? 14.5 : tasaDe(a), rr = Math.round(bruto * t / 100);
      return `<tr${a === ano ? ' style="font-weight:700"' : ''}><td>${a === 2028 ? '2028 en adelante' : a}</td><td>${tp(t)}</td><td>${CL.clp(rr)}</td><td>${CL.clp(bruto - rr)}</td></tr>`;
    }).join('');
    st.guardar();
  }
  $('monto-r').addEventListener('input', () => { $('monto').value = $('monto-r').value; });
  $('monto').addEventListener('input', () => { $('monto-r').value = $('monto').value; });
  $('f').addEventListener('input', calcular);
  $('copiar').addEventListener('click', e => CL.copiar(e.target, st.enlace()));
  CL.onIndicadores(calcular);
  calcular();
}
