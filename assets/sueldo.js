{
  const $ = id => document.getElementById(id);
  // Comisiones AFP (% de la renta imponible), Superintendencia de Pensiones, vigentes 2026
  const AFP = [['uno', 'Uno', 0.46], ['modelo', 'Modelo', 0.58], ['planvital', 'PlanVital', 1.16], ['habitat', 'Habitat', 1.27], ['capital', 'Capital', 1.44], ['cuprum', 'Cuprum', 1.44], ['provida', 'Provida', 1.45]];
  // Impuesto único mensual en UTM (SII): desde, tasa, rebaja
  const TRAMOS = [[0, 0, 0], [13.5, .04, .54], [30, .08, 1.74], [50, .135, 4.49], [70, .23, 11.14], [90, .304, 17.8], [120, .35, 23.32], [310, .40, 38.82]];
  const TOPE_AFP = 90, TOPE_AFC = 135.2;
  // Respaldo si aún no cargan los indicadores (diciembre 2026)
  const RESPALDO = { uf: 41509.95, utm: 72802 };

  $('afp').innerHTML = AFP.map(([v, n, c]) => `<option value="${v}">${n} · comisión ${CL.pct(c)}</option>`).join('');
  $('afp').value = 'habitat';
  const st = CL.estado(['modo', 'monto', 'afp', 'salud', 'plan', 'contrato', 'noimp'], 'cl-sueldo');
  $('monto-r').value = $('monto').value;

  const radio = n => document.querySelector(`input[name=${n}]:checked`).value;

  // Las liquidaciones redondean cada descuento al peso.
  const r0 = Math.round;
  function liquido(bruto, p) {
    const imp = Math.min(bruto, TOPE_AFP * p.uf);
    const afp = r0(imp * (0.10 + p.com / 100));
    const salud7 = r0(imp * 0.07);
    // Isapre: si el plan cuesta más que el 7%, la diferencia es la "cotización adicional".
    const adicional = p.isapre ? Math.max(0, r0(p.plan * p.uf) - salud7) : 0;
    const salud = salud7 + adicional;
    const afc = p.indef ? r0(Math.min(bruto, TOPE_AFC * p.uf) * 0.006) : 0;
    // Para el impuesto se descuenta toda la cotización de salud (7% + adicional),
    // con tope del 7% de 90 UF (art. 42 N°1 Ley de la Renta).
    const saludTrib = Math.min(salud, r0(0.07 * TOPE_AFP * p.uf));
    const base = Math.max(0, bruto - afp - saludTrib - afc);
    let tr = 0; TRAMOS.forEach((t, i) => { if (base > t[0] * p.utm) tr = i; });
    const impuesto = Math.max(0, r0(base * TRAMOS[tr][1] - TRAMOS[tr][2] * p.utm));
    return { bruto, imp, afp, salud7, adicional, salud, afc, base, tr, impuesto, liq: bruto - afp - salud - afc - impuesto };
  }

  function calcular() {
    const I = CL.get() || RESPALDO;
    const p = { uf: I.uf || RESPALDO.uf, utm: I.utm || RESPALDO.utm, com: AFP.find(a => a[0] === $('afp').value)[2], isapre: radio('salud') === 'isapre', plan: +$('plan').value || 0, indef: radio('contrato') === 'indef' };
    $('isa').hidden = !p.isapre;
    const modo = radio('modo'), monto = Math.max(0, +$('monto').value || 0), noimp = Math.max(0, +$('noimp').value || 0);
    $('l-monto').textContent = modo === 'b2l' ? 'Sueldo bruto mensual' : 'Sueldo líquido que quieres recibir';

    let r;
    if (modo === 'b2l') r = liquido(monto, p);
    else { // búsqueda binaria del bruto que da ese líquido
      const meta = Math.max(0, monto - noimp);
      let lo = 0, hi = Math.max(1, meta) * 3;
      for (let k = 0; k < 60; k++) { const mid = (lo + hi) / 2; if (liquido(mid, p).liq < meta) lo = mid; else hi = mid; }
      r = liquido(Math.round(hi), p);
    }
    const liqTotal = r.liq + noimp;
    // Cada AFP muestra su % total y cuánto te descontaría en pesos con este sueldo
    [...$('afp').options].forEach((o, i) => { const c = AFP[i][2]; o.textContent = `${AFP[i][1]} · ${CL.pct(10 + c)} · ${CL.clp(r0(r.imp * (0.10 + c / 100)))}`; });
    if (modo === 'b2l') {
      $('r-lbl').textContent = 'Tu sueldo líquido'; $('r-big').textContent = CL.clp(liqTotal);
      $('r-sub').textContent = 'Desde un bruto de ' + CL.clp(r.bruto) + (noimp ? ' + ' + CL.clp(noimp) + ' no imponible' : '');
    } else {
      $('r-lbl').textContent = 'Sueldo bruto que debes pedir'; $('r-big').textContent = CL.clp(r.bruto);
      $('r-sub').textContent = 'Para recibir ' + CL.clp(liqTotal) + ' líquidos' + (noimp ? ', incluyendo ' + CL.clp(noimp) + ' no imponible' : '');
    }
    const filas = [['Sueldo bruto', r.bruto, 'neto'], ['AFP ' + CL.pct(10 + p.com), r.afp], [(p.isapre ? 'Isapre' : 'Fonasa') + ' 7%', r.salud7]];
    if (r.adicional) filas.push(['Adicional isapre', r.adicional]);
    filas.push(['Seguro cesantía', r.afc], ['Impuesto único', r.impuesto]);
    if (noimp) filas.push(['No imponibles', noimp, 'neto']);
    filas.push(['Sueldo líquido', liqTotal, 'neto']);
    const max = Math.max(r.bruto + noimp, 1);
    $('bars').innerHTML = filas.map(([n, v, c], i) => `<div class="bar"><span>${n}</span><div class="t ${c || ''}" style="width:${v / max * 100}%"></div><b>${i && !c ? '−' : ''}${CL.clp(v)}</b></div>`).join('');
    $('r-tramo').textContent = r.tr ? CL.pct(TRAMOS[r.tr][1] * 100, 1) + ' marginal' : 'Exento';
    const desc = r.bruto - r.liq;
    $('r-desc').textContent = r.bruto ? CL.pct(desc / r.bruto * 100, 1) : '—';
    $('r-uf').textContent = CL.uf(r.bruto / p.uf);
    $('r-base').textContent = CL.clp(r.base);
    $('r-tope').textContent = r.bruto > TOPE_AFP * p.uf ? 'Tu sueldo supera el tope imponible de 90 UF (' + CL.clp(TOPE_AFP * p.uf) + '): AFP y salud se calculan sobre ese tope.' : '';

    $('t-utm').textContent = 'Calculados con la UTM de ' + CL.clp(p.utm) + '. Tu tramo está destacado.';
    $('t').tBodies[0].innerHTML = TRAMOS.map((t, i) => {
      const hasta = TRAMOS[i + 1] ? CL.clp(TRAMOS[i + 1][0] * p.utm) : 'y más';
      return `<tr${i === r.tr ? ' style="background:var(--sea);font-weight:700"' : ''}><td>${i ? CL.clp(t[0] * p.utm + 0.01) : '$0'}</td><td>${hasta}</td><td>${t[1] ? CL.pct(t[1] * 100, 1) : 'Exento'}</td><td>${t[2] ? CL.clp(t[2] * p.utm) : '—'}</td></tr>`;
    }).join('');
    st.guardar();
  }
  $('monto-r').addEventListener('input', e => { $('monto').value = e.target.value; calcular(); });
  $('monto').addEventListener('input', e => { $('monto-r').value = e.target.value; calcular(); });
  $('f').addEventListener('input', calcular);
  $('f').addEventListener('change', calcular);
  $('copiar').addEventListener('click', e => CL.copiar(e.target, st.enlace()));
  CL.onIndicadores(calcular);
  calcular();
}
