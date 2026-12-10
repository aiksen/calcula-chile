{
  const $ = id => document.getElementById(id);
  CL.onIndicadores(v => {
    $('h-uf').textContent = '$' + CL.num(v.uf, 2);
  });
  // Línea de la UF diaria desde el archivo de datos
  fetch('data/indicadores.json', { cache: 'no-cache' }).then(r => r.json()).then(j => {
    const serie = Object.entries(j.ufSerie || {}).filter(([k, v]) => /^\d{4}-\d{2}-\d{2}$/.test(k) && Number.isFinite(v) && v > 10000 && v < 200000).sort((a, b) => a[0] < b[0] ? -1 : 1);
    if (serie.length < 2) return;
    const hoy = CL.hoyISO();
    const iHoy = serie.findIndex(s => s[0] === hoy);
    const ini = serie[0][1], hasta = iHoy >= 0 ? serie[iHoy][1] : serie[serie.length - 1][1];
    $('h-var').textContent = '+' + CL.clp(hasta - ini) + ' desde el ' + CL.fechaTxt(serie[0][0]) + ' (' + CL.pct((hasta / ini - 1) * 100) + ')';
    const fig = $('h-fig'), svg = fig.querySelector('svg'), tip = fig.querySelector('.tip');
    const draw = () => {
      const W = svg.clientWidth, H = svg.clientHeight; if (!W) return;
      const m = { l: 4, r: 4, t: 12, b: 22 };
      const vals = serie.map(s => s[1]), mn = Math.min(...vals), mx = Math.max(...vals);
      const x = i => m.l + i / (serie.length - 1) * (W - m.l - m.r);
      const y = v => m.t + (1 - (v - mn) / (mx - mn || 1)) * (H - m.t - m.b);
      const pts = serie.map((s, i) => x(i).toFixed(1) + ',' + y(s[1]).toFixed(1));
      const corte = iHoy >= 0 ? iHoy : serie.length - 1;
      let s = `<polyline points="${pts.slice(0, corte + 1).join(' ')}" fill="none" style="stroke:var(--acc)" stroke-width="2.5" stroke-linejoin="round"/>`;
      if (corte < serie.length - 1) s += `<polyline points="${pts.slice(corte).join(' ')}" fill="none" style="stroke:var(--acc)" stroke-width="2" stroke-dasharray="4 4" opacity=".6"/>`;
      s += `<circle cx="${x(corte)}" cy="${y(serie[corte][1])}" r="5" style="fill:var(--acc);stroke:var(--card)" stroke-width="2"/>`;
      const mes = iso => new Date(iso + 'T12:00').toLocaleDateString('es-CL', { day: 'numeric', month: 'short' });
      s += `<text class="axis" x="${m.l}" y="${H - 4}">${mes(serie[0][0])}</text><text class="axis" x="${W - m.r}" y="${H - 4}" text-anchor="end">${mes(serie[serie.length - 1][0])}</text>`;
      svg.innerHTML = s;
      svg.onpointermove = e => {
        const r = svg.getBoundingClientRect();
        const i = Math.max(0, Math.min(serie.length - 1, Math.round((e.clientX - r.left - m.l) / (W - m.l - m.r) * (serie.length - 1))));
        tip.innerHTML = CL.fechaTxt(serie[i][0]) + '<br><b>$' + CL.num(serie[i][1], 2) + '</b>' + (i > corte ? ' (publicado)' : '');
        tip.style.opacity = 1;
        tip.style.left = Math.min(W - tip.offsetWidth, Math.max(0, x(i) - tip.offsetWidth / 2)) + 'px';
        tip.style.top = Math.max(0, y(serie[i][1]) - tip.offsetHeight - 12) + 'px';
      };
      svg.onpointerleave = () => tip.style.opacity = 0;
    };
    const ro = new ResizeObserver(draw); ro.observe(svg); draw();
    if (corte_label()) $('h-cap').textContent = 'UF diaria. La línea punteada son valores ya publicados por el Banco Central para los próximos días.';
    function corte_label() { return iHoy >= 0 && iHoy < serie.length - 1; }
  }).catch(() => { $('h-cap').textContent = ''; });
}
