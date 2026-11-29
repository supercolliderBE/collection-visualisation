// Genre history: lanes by tradition, x = year a style emerged, arrows = influence
dash.draw('glin', {
  mount(el) {
    el.replaceChildren();
    const root = d3.select(el);
    const svg = root.append('svg').attr('class', 'mc-svg').attr('role', 'img').attr('aria-label', 'Timeline of musical styles, one lane per tradition, with arrows from each influence to the style it shaped');
    const defs = svg.append('defs');
    defs.append('marker').attr('id', 'mc-harrow').attr('viewBox', '0 0 10 10').attr('refX', 9).attr('refY', 5).attr('markerWidth', 5).attr('markerHeight', 5).attr('orient', 'auto')
      .append('path').attr('d', 'M0,0 L10,5 L0,10 z').style('fill', 'var(--color-fg-muted)');
    const bands = svg.append('g'), axis = svg.append('g').attr('class', 'mc-axis'), lg = svg.append('g'), ng = svg.append('g');
    const tip = root.append('div').attr('class', 'mc-tip').node();
    svg.on('click', (e) => { if (e.target === svg.node() || e.target.classList.contains('mc-hband')) mcHSel(null); });
    mcMaxButton(root.append('div').attr('class', 'mc-zoombar mc-zoombar-bottom'));
    return {svg, bands, axis, lg, ng, tip, key: null};
  },
  update(el, m) {
    const H = dash.data('history');
    if (H.status === 'loading') return;
    el.classList.remove('dash-skeleton');
    if (H.status !== 'ok') { m.svg.attr('height', 0); return; }
    const calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const w = el.clientWidth || 900, sm = w < 700, max = !!el.closest('.mc-max');
    const avail = max ? Math.max(420, window.innerHeight - el.getBoundingClientRect().top - 20) : 0;
    const key = w + '|' + avail;
    if (m.key !== key) {
      m.key = key;
      const gut = sm ? 0 : 150, top = 30, padR = 18;
      const x = d3.scaleLinear().domain([1815, 1900, 1945, 1960, 1975, 1990, 2000, 2012]).range([0, 0.055, 0.165, 0.29, 0.46, 0.665, 0.8, 0.93].map((f) => gut + 10 + f * (w - gut - 10 - padR)));
      const fs = sm ? 10.5 : 11.5, lw = (s) => s.length * fs * 0.56 + 8;
      const nodes = H.data.genres.map((d) => ({...d, x: x(Math.max(1815, d.year)), r: d.records ? Math.min(13, 3.6 + Math.sqrt(d.records) * 1.15) : 4.2}));
      const byId = new Map(nodes.map((n) => [n.id, n]));
      // pack each lane into rows so no two labels overlap
      let rowsTotal = 0;
      const lanes = H.data.lanes.map((ln) => {
        // each label goes right of its dot, or left when that packs tighter or the right edge is too close
        const ns = nodes.filter((n) => n.lane === ln.id).sort((a, b) => a.x - b.x), rows = [];
        const fits = (r, a, b) => rows[r].every(([c, d]) => b + 6 < c || a > d + 6);
        ns.forEach((n) => {
          const L = lw(n.name), R0 = [n.x - n.r - 3, n.x + n.r + 5 + L], L0 = [n.x - n.r - 5 - L, n.x + n.r + 3];
          const rightOk = R0[1] < w - 6, leftOk = L0[0] > gut + 4;
          let rr = rightOk ? rows.findIndex((_, i) => fits(i, ...R0)) : -1, rl = leftOk ? rows.findIndex((_, i) => fits(i, ...L0)) : -1;
          if (rr < 0 && rightOk) rr = rows.length; if (rl < 0 && leftOk) rl = rows.length;
          n.left = rr < 0 || (rl >= 0 && rl < rr);
          const r = n.left ? rl : rr, iv = n.left ? L0 : R0;
          if (r === rows.length) rows.push([]);
          rows[r].push(iv); n.row = r;
        });
        rowsTotal += Math.max(1, rows.length);
        return {...ln, rows: Math.max(1, rows.length), ns};
      });
      const gap = 14, rowH = max ? Math.max(24, Math.min(42, (avail - top - lanes.length * gap) / rowsTotal)) : (sm ? 24 : 27);
      let y = top;
      lanes.forEach((ln) => { ln.y0 = y; ln.h = ln.rows * rowH + gap; ln.ns.forEach((n) => { n.y = y + gap / 2 + rowH * (n.row + 0.5); }); y += ln.h; });
      const h = y + 6;
      m.svg.attr('viewBox', `0 0 ${w} ${h}`).attr('height', h);
      Object.assign(m, {nodes, byId, w, h});
      MC.hpos = new Map(nodes.map((n) => [n.id, {x: n.x / w, y: n.y, h}]));
      const links = H.data.links.map((l) => ({...l, s: byId.get(l.source), t: byId.get(l.target)}));
      m.links = links;
      m.out = d3.group(links, (l) => l.source); m.in = d3.group(links, (l) => l.target);

      m.bands.selectAll('*').remove();
      lanes.forEach((ln, i) => {
        m.bands.append('rect').attr('class', 'mc-hband').attr('x', 0).attr('y', ln.y0).attr('width', w).attr('height', ln.h).style('fill', i % 2 ? 'transparent' : 'var(--color-bg)').style('opacity', 0.55);
        if (!sm) m.bands.append('text').attr('class', 'mc-hlane').attr('x', 10).attr('y', ln.y0 + 18).text(ln.name);
        else m.bands.append('text').attr('class', 'mc-hlane').attr('x', w - 8).attr('text-anchor', 'end').attr('y', ln.y0 + 12).text(ln.name);
      });
      const ticks = [1820, 1900, 1920, 1940, 1960, 1970, 1980, 1990, 2000, 2010].filter((t) => !sm || [1900, 1940, 1960, 1980, 2000].includes(t));
      m.axis.selectAll('*').remove();
      ticks.forEach((t) => {
        m.axis.append('line').attr('x1', x(t)).attr('x2', x(t)).attr('y1', top - 6).attr('y2', h).style('stroke', 'var(--cds-chart-axis)').style('stroke-dasharray', '2 4').style('opacity', 0.7);
        m.axis.append('text').attr('x', x(t)).attr('y', top - 12).attr('text-anchor', 'middle').text(t === 1820 ? '19th c.' : t);
      });

      const path = (l) => { const {x: x1, y: y1} = l.s, x2 = l.t.x - l.t.r - 2, y2 = l.t.y, dx = Math.max(30, Math.abs(x2 - x1) * 0.5);
        return `M${x1},${y1} C${x1 + dx},${y1} ${x2 - dx},${y2} ${x2},${y2}`; };
      m.lsel = m.lg.selectAll('path').data(links).join('path').attr('d', path).style('fill', 'none')
        .style('stroke', (l) => l.s.g ? mcColor(l.s.g) : 'var(--color-fg-muted)').attr('stroke-width', 1.2).attr('marker-end', 'url(#mc-harrow)')
        .on('mousemove', (e, l) => mcTip(m.tip, el, e, [l.s.name + ' → ' + l.t.name, l.note]))
        .on('mouseleave', () => { m.tip.style.opacity = 0; });
      m.nsel = m.ng.selectAll('g').data(nodes, (d) => d.id).join((en) => { const g = en.append('g').attr('class', 'mc-hnode'); g.append('circle'); g.append('text'); return g; })
        .attr('transform', (d) => `translate(${d.x},${d.y})`)
        .on('mousemove', (e, d) => mcTip(m.tip, el, e, [d.name, d.year + ' · ' + d.place, d.records ? d.records + ' records in the collection' : 'Not in the collection']))
        .on('mouseleave', () => { m.tip.style.opacity = 0; })
        .on('click', (e, d) => { e.stopPropagation(); mcHSel(MC.hsel === d.id ? null : d.id); });
      m.nsel.select('circle').attr('r', (d) => d.r)
        .style('fill', (d) => d.records ? mcColor(d.g) : 'var(--color-panel)')
        .style('stroke', (d) => d.records ? 'var(--color-panel)' : 'var(--color-fg-muted)').attr('stroke-width', 1.3).attr('stroke-dasharray', (d) => d.records ? null : '2 1.5');
      m.nsel.select('text').attr('class', (d) => 'mc-hname' + (d.records ? '' : ' mc-ghost')).style('font-size', fs + 'px').attr('text-anchor', (d) => d.left ? 'end' : 'start').attr('x', (d) => d.left ? -d.r - 4 : d.r + 4).attr('y', 4).text((d) => d.name);
      if (!calm && !m.shown) { m.shown = true; m.nsel.attr('opacity', 0).transition().delay((d) => (d.x / w) * 900).duration(400).attr('opacity', 1); m.lsel.style('opacity', 0).transition().delay(700).duration(800).style('opacity', 1); }
    }
    // lineage: everything upstream and downstream of the selection
    const s = MC.hsel && m.byId.has(MC.hsel) ? MC.hsel : null, up = new Set(), down = new Set();
    if (s) {
      const walk = (id, map, key, seen) => (map.get(id) || []).forEach((l) => { const o = l[key]; if (!seen.has(o)) { seen.add(o); walk(o, map, key, seen); } });
      walk(s, m.in, 'source', up); walk(s, m.out, 'target', down);
    }
    const D = calm ? 0 : 350, lin = (id) => id === s || up.has(id) || down.has(id);
    m.nsel.transition('h').duration(D).attr('opacity', (d) => !s || lin(d.id) ? 1 : 0.18);
    m.nsel.select('circle').style('stroke', (d) => d.id === s ? 'var(--color-fg)' : d.records ? 'var(--color-panel)' : 'var(--color-fg-muted)').attr('stroke-width', (d) => d.id === s ? 2.5 : 1.3);
    m.lsel.transition('h').duration(D)
      .attr('opacity', (l) => !s ? 0.2 : (l.source === s || l.target === s) ? 0.95 : (lin(l.source) && lin(l.target) && (up.has(l.source) === up.has(l.target) || l.target === s || l.source === s)) ? 0.5 : 0.04)
      .attr('stroke-width', (l) => s && (l.source === s || l.target === s) ? 2.4 : 1.2);
    m.lsel.filter((l) => s && (l.source === s || l.target === s)).raise();
  }
});

window.mcHSel = (id) => { MC.hsel = id; dash.draw('glin'); dash.draw('gdetail'); };

dash.draw('gdetail', (el) => {
  const H = dash.data('history');
  if (mcState(el, H.status, 'the genre history')) return;
  el.replaceChildren();
  const mk = (tag, txt, cls) => { const x = document.createElement(tag); if (cls) x.className = cls; if (txt != null) x.textContent = txt; return x; };
  el.classList.toggle('mc-hint', !MC.hsel);
  if (!MC.hsel) { el.append(mk('p', 'Select a style to trace where it came from and what it led to.', 'mc-muted')); return; }
  const n = H.data.genres.find((x) => x.id === MC.hsel); if (!n) return;
  const by = new Map(H.data.genres.map((x) => [x.id, x]));
  const x = mk('button', '×', 'mc-btn mc-close'); x.type = 'button'; x.setAttribute('aria-label', 'Close'); x.onclick = () => mcHSel(null); el.append(x);
  const h = mk('h3', n.name); if (!n.records) h.append(mk('span', 'not in the collection', 'mc-badge mc-out')); el.append(h);
  el.append(mk('p', 'From about ' + n.year + ' · ' + n.place, 'mc-muted mc-hmeta'));
  const lk = mk('div', null, 'mc-links'); lk.append(mcA(mcWikiUrl(n.name, n.wiki), n.wiki ? 'Wikipedia' : 'Search Wikipedia')); el.append(lk);
  el.append(mk('p', n.about, 'mc-habout'));
  if (n.pioneers.length) { el.append(mk('h4', 'Key figures')); const p = mk('p', null, 'mc-hlist'); n.pioneers.forEach((a, i) => { if (i) p.append(document.createTextNode(', ')); p.append(mcA(mcWikiUrl(a, a), a)); }); el.append(p); }
  if (n.landmarks.length) { el.append(mk('h4', 'Landmark records')); const ul = mk('ul'); n.landmarks.forEach((t) => ul.append(mk('li', t))); el.append(ul); }
  if (n.artists.length) {
    el.append(mk('h4', 'In the collection · ' + n.records + (n.records === 1 ? ' record' : ' records')));
    const p = mk('p', null, 'mc-hchips');
    n.artists.forEach((a) => { const b = mk('button', a, 'mc-chip'); b.type = 'button'; b.title = 'Show in the constellation';
      b.onclick = () => { mcSet({sel: a, genre: ''}); document.querySelectorAll('#constellation').forEach((s) => s.scrollIntoView({behavior: 'smooth', block: 'start'})); }; p.append(b); });
    el.append(p);
  }
  [['Shaped by', (l) => l.target === n.id, 'source'], ['Went on to shape', (l) => l.source === n.id, 'target']].forEach(([t, f, side]) => {
    const ls = H.data.links.filter(f).sort((a, b) => by.get(a[side]).year - by.get(b[side]).year); if (!ls.length) return;
    el.append(mk('h4', t)); const ul = mk('ul');
    ls.forEach((l) => { const o = by.get(l[side]), li = mk('li'), b = mk('button', o.name, 'mc-link'); b.type = 'button'; b.onclick = () => mcHSel(o.id);
      li.append(b, document.createTextNode(' · ' + o.year), mk('br'), document.createTextNode(l.note)); ul.append(li); });
    el.append(ul);
  });
  // float the panel beside the selected style, on the side away from it
  requestAnimationFrame(() => {
    const p = MC.hpos && MC.hpos.get(n.id); if (!p || getComputedStyle(el).position !== 'absolute') return;
    el.style.top = Math.max(12, Math.min(p.y - 80, p.h - el.offsetHeight - 12)) + 'px';
    el.style.left = p.x > 0.55 ? '12px' : 'auto'; el.style.right = p.x > 0.55 ? 'auto' : '12px';
  });
});
