{
  const $ = id => document.getElementById(id);
  const ids = ['valor', 'pie', 'plazo', 'tasa', 'seg', 'desg', 'inc', 'ces', 'cesp'];
  const st = CL.estado(ids, 'cl-hipotecario');
  $('valor-r').value = $('valor').value;
  let chart = null;

  function calcular() {
    const UF = (CL.get() || {}).uf || 0;
    const valor = Math.max(0, +$('valor').value || 0);
    const pie = +$('pie').value / 100, anos = +$('plazo').value, tasa = +$('tasa').value / 100;
    const seg = $('seg').checked, desg = (+$('desg').value || 0) / 100, inc = (+$('inc').value || 0) / 100;
    const ces = seg && $('ces').checked ? (+$('cesp').value || 0) / 100 : 0;
    $('cesp').disabled = !$('ces').checked;
    const C = valor * (1 - pie), n = anos * 12, i = tasa / 12;
    const cuota = i ? C * i / (1 - Math.pow(1 + i, -n)) : C / n;

    $('o-valor').textContent = CL.num(valor) + ' UF';
    $('o-pie').textContent = CL.num(pie * 100) + '% · ' + CL.num(valor * pie) + ' UF';
    $('o-plazo').textContent = anos + ' años';
    $('o-tasa').textContent = CL.pct(tasa * 100);

    let saldo = C, filas = [], totInt = 0, totSeg = 0, primero = 0, seg1 = [0, 0, 0];
    for (let a = 1; a <= anos; a++) {
      let cap = 0, int = 0, sg = 0;
      for (let m = 0; m < 12; m++) {
        const im = saldo * i, s = seg ? saldo * desg + valor * inc + cuota * ces : 0;
        if (a === 1 && m === 0) { primero = cuota + s; seg1 = [saldo * desg, valor * inc, cuota * ces]; }
        int += im; cap += cuota - im; sg += s; saldo -= cuota - im;
      }
      saldo = Math.max(0, saldo); totInt += int; totSeg += sg;
      filas.push({ a, cap, int, sg, saldo });
    }

    $('r-div').textContent = UF ? CL.clp(primero * UF) : CL.uf(primero);
    $('r-div-uf').textContent = CL.uf(primero) + (seg ? ' con seguros (' + CL.uf(cuota) + ' sin seguros)' : ' sin seguros') + (UF ? ' · UF a ' + CL.clp(UF) : '');
    $('r-seg').textContent = seg ? 'Seguros del primer mes: desgravamen ' + CL.uf(seg1[0]) + ', incendio y sismo ' + CL.uf(seg1[1]) + (ces ? ', cesantía ' + CL.uf(seg1[2]) : '') + '.' : '';
    const ambos = v => CL.uf(v) + (UF ? ' · ' + CL.corto(v * UF) : '');
    $('r-cred').textContent = ambos(C);
    $('r-pie').textContent = ambos(valor * pie);
    $('r-renta').textContent = UF ? CL.clp(primero * UF * 4) : CL.uf(primero * 4);
    $('r-int').textContent = ambos(totInt);

    $('t').tBodies[0].innerHTML = filas.map(f => `<tr><td>${f.a}</td><td>${CL.num(f.cap + f.int + f.sg, 2)}</td><td>${CL.num(f.cap, 2)}</td><td>${CL.num(f.int, 2)}</td><td>${CL.num(f.sg, 2)}</td><td>${CL.num(f.saldo, 2)}</td><td>${UF ? CL.clp(f.saldo * UF) : '—'}</td></tr>`).join('');

    const datos = filas.map(f => ({ a: f.a, cap: f.cap * (UF || 1), int: f.int * (UF || 1), saldo: f.saldo }));
    const opts = {
      datos,
      series: [{ k: 'cap', c: 'var(--cap)' }, { k: 'int', c: 'var(--acc)' }],
      etiquetaX: d => 'Año ' + d.a,
      tooltip: d => `Año ${d.a}<br>Capital <b>${CL.clp(d.cap)}</b><br>Intereses <b>${CL.clp(d.int)}</b><br>Saldo al cierre <b>${CL.uf(d.saldo)}</b>`
    };
    if (!UF) opts.tooltip = d => `Año ${d.a}<br>Capital <b>${CL.uf(d.cap)}</b><br>Intereses <b>${CL.uf(d.int)}</b>`;
    if (chart) chart.set(datos, opts.tooltip); else chart = CL.barras($('fig'), opts);
    st.guardar();
  }

  $('valor-r').addEventListener('input', e => { $('valor').value = e.target.value; calcular(); });
  $('valor').addEventListener('input', e => { $('valor-r').value = e.target.value; calcular(); });
  $('f').addEventListener('input', calcular);
  $('copiar').addEventListener('click', e => CL.copiar(e.target, st.enlace()));
  CL.onIndicadores(calcular);
  calcular();
}
