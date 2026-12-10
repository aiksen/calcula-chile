{
  const $ = id => document.getElementById(id);
  const st = CL.estado(['ini', 'apo', 'tasa', 'anos', 'real', 'inf', 'sube'], 'cl-compuesto');
  let chart = null;

  function calcular() {
    const UF = (CL.get() || {}).uf || 0;
    const ini = Math.max(0, +$('ini').value || 0), apo = Math.max(0, +$('apo').value || 0);
    const tn = +$('tasa').value / 100, anos = +$('anos').value, real = $('real').checked;
    const inf = (+$('inf').value || 0) / 100, sube = $('sube').value === '1';
    $('o-tasa').textContent = CL.pct(tn * 100, 1); $('o-anos').textContent = anos + (anos === 1 ? ' año' : ' años');
    $('o-ini').textContent = UF ? '≈ ' + CL.uf(ini / UF) : ''; $('o-apo').textContent = UF ? '≈ ' + CL.uf(apo / UF) + ' al mes' : '';
    $('inf').disabled = $('sube').disabled = !real;

    // en pesos de hoy: tasa real y aporte constante (si sube con IPC) o que se desvaloriza (si es fijo)
    const t = real ? (1 + tn) / (1 + inf) - 1 : tn;
    const im = Math.pow(1 + t, 1 / 12) - 1, infm = Math.pow(1 + inf, 1 / 12) - 1;
    let saldo = ini, aportado = ini, filas = [], k = 0;
    for (let a = 1; a <= anos; a++) {
      for (let m = 0; m < 12; m++) {
        k++;
        const ap = real && !sube ? apo / Math.pow(1 + infm, k) : apo;
        saldo = saldo * (1 + im) + ap; aportado += ap;
      }
      filas.push({ a, apo: aportado, int: saldo - aportado, saldo });
    }
    const f = filas[filas.length - 1];
    $('r-lbl').textContent = real ? 'Tendrás al final, en pesos de hoy' : 'Tendrás al final';
    $('r-fin').textContent = CL.clp(f.saldo);
    $('r-uf').textContent = UF ? '≈ ' + CL.uf(f.saldo / UF) + (real ? ' (poder de compra actual)' : ' a la UF de hoy') : '';
    $('r-apo').textContent = CL.clp(f.apo);
    $('r-int').textContent = CL.clp(Math.max(0, f.int));
    $('r-pct').textContent = f.saldo > 0 ? CL.pct(Math.max(0, f.int) / f.saldo * 100, 0) : '—';
    $('r-dup').textContent = t > 0 ? CL.num(Math.log(2) / Math.log(1 + t), 1) + ' años' : 'no se duplica';

    $('t').tBodies[0].innerHTML = filas.map(r => `<tr><td>${r.a}</td><td>${CL.clp(r.apo)}</td><td>${CL.clp(Math.max(0, r.int))}</td><td>${CL.clp(r.saldo)}</td><td>${UF ? CL.num(r.saldo / UF, 2) : '—'}</td></tr>`).join('');
    const datos = filas.map(r => ({ a: r.a, apo: r.apo, int: Math.max(0, r.int), saldo: r.saldo }));
    const tooltip = d => `Año ${d.a}<br>Aportado <b>${CL.clp(d.apo)}</b><br>Intereses <b>${CL.clp(d.int)}</b><br>Saldo <b>${CL.clp(d.saldo)}</b>`;
    if (chart) chart.set(datos, tooltip);
    else chart = CL.barras($('fig'), { datos, series: [{ k: 'apo', c: 'var(--cap)' }, { k: 'int', c: 'var(--acc)' }], etiquetaX: d => 'Año ' + d.a, tooltip });
    st.guardar();
  }
  $('f').addEventListener('input', calcular);
  $('copiar').addEventListener('click', e => CL.copiar(e.target, st.enlace()));
  CL.onIndicadores(calcular);
  calcular();
}
