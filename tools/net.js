dash.draw('net', {
  mount(el) {
    el.replaceChildren();
    const root = d3.select(el);
    const svg = root.append('svg').attr('class', 'mc-svg').attr('role', 'img').attr('aria-label', 'Network of the artists in the collection and related artists outside it, grouped by genre and joined by collaborations, shared members and influences');
    const defs = svg.append('defs');
    [['mc-arrow', 'var(--color-fg-muted)'], ['mc-arrow-out', '#e0a458']].forEach(([id, c]) => defs.append('marker').attr('id', id).attr('viewBox', '0 0 10 10').attr('refX', 10).attr('refY', 5).attr('markerWidth', 6).attr('markerHeight', 6).attr('orient', 'auto-start-reverse')
      .append('path').attr('d', 'M0,0 L10,5 L0,10 z').style('fill', c));
    const g = svg.append('g');
    const gl = g.append('g'), lg = g.append('g'), ng = g.append('g'), tg = g.append('g');
    const tip = root.append('div').attr('class', 'mc-tip').node();
    const m = {svg, g, gl, lg, ng, tg, tip, key: null, k: 1};
    // labels and genre names keep a readable size while the view zooms
    const zoom = d3.zoom().scaleExtent([0.5, 8]).filter((e) => e.type !== 'wheel' && e.type !== 'dblclick' && !e.button).on('zoom', (e) => {
      g.attr('transform', e.transform); m.k = e.transform.k; mcNetLabels(m);
    });
    svg.call(zoom);
    m.zoom = zoom;
    const bar = root.append('div').attr('class', 'mc-zoombar');
    [['+', 1.6, 'Zoom in'], ['−', 1 / 1.6, 'Zoom out'], ['Reset', 0, 'Reset view']].forEach(([t, k, a]) => bar.append('button').attr('class', 'mc-btn').attr('type', 'button').attr('aria-label', a).text(t)
      .on('click', () => { if (k) svg.transition().duration(350).call(zoom.scaleBy, k); else if (MC.sel || MC.genre) mcSet({sel: null, genre: ''}); else svg.transition().duration(600).ease(d3.easeCubicInOut).call(zoom.transform, d3.zoomIdentity); }));
    mcMaxButton(bar);
    svg.on('click', (e) => { if (e.target === svg.node()) mcSet({sel: null}); });
    return m;
  },
  update(el, m) {
    const R = dash.data('records'), C = dash.data('connections'), A = dash.data('artists');
    if (R.status === 'loading') return;
    el.classList.remove('dash-skeleton');
    if (R.status !== 'ok') { m.svg.attr('height', 0); m.tip.textContent = ''; return; }
    const calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const max = !!el.closest('.mc-max'), w = el.clientWidth || 800, sm = w < 640, k = sm ? 0.7 : 1;
    const h = max ? Math.max(420, Math.round(window.innerHeight - el.getBoundingClientRect().top - 16)) : sm ? Math.round(w * 1.7) : Math.max(580, Math.min(940, Math.round(w * (w > 900 ? 0.72 : 1.0))));
    const links0 = C.status === 'ok' ? C.data : [], meta = A.status === 'ok' ? A.data : {};
    const key = R.data.length + '|' + links0.length + '|' + w + '|' + h + '|' + MC.ghosts;
    const fresh = m.key !== key, first = m.key === null;
    if (fresh) {
      m.key = key; m.focus = null;
      const nodes = new Map();
      R.data.forEach((r) => String(r.artists || '').split('|').filter(Boolean).forEach((a) => {
        let n = nodes.get(a);
        if (!n) { n = {id: a, count: 0, g: {}, recs: []}; nodes.set(a, n); }
        n.count++; n.g[r.genre] = (n.g[r.genre] || 0) + 1; n.recs.push(r);
      }));
      nodes.forEach((n) => { n.genre = Object.entries(n.g).sort((a, b) => b[1] - a[1])[0][0]; n.r = (2.4 + Math.sqrt(n.count) * 2.5) * k; });
      const keep = (l) => MC.ghosts || l.where !== 'outside';
      if (MC.ghosts) links0.forEach((l) => [l.source, l.target].forEach((a) => {
        if (!nodes.has(a) && meta[a] && meta[a].outside) nodes.set(a, {id: a, count: 0, recs: [], ghost: true, genre: meta[a].genre, about: meta[a].about, r: 3.2 * k});
      }));
      const arr = [...nodes.values()];
      const links = links0.filter((l) => keep(l) && nodes.has(l.source) && nodes.has(l.target) && l.source !== l.target).map((l) => ({...l, s: l.source, t: l.target}));
      const adj = new Map(arr.map((n) => [n.id, new Set()]));
      links.forEach((l) => { adj.get(l.s).add(l.t); adj.get(l.t).add(l.s); });
      const gs = MC_G.map((x) => x[0]).filter((gname) => arr.some((n) => n.genre === gname));
      const cx = {}, cy = {};
      gs.forEach((gname, i) => { const a = i / gs.length * 2 * Math.PI - Math.PI / 2; cx[gname] = w / 2 + Math.cos(a) * w * 0.34; cy[gname] = h / 2 + 8 + Math.sin(a) * h * (sm ? 0.37 : 0.33); });
      arr.forEach((n, i) => { n.x = (cx[n.genre] ?? w / 2) + ((i * 37) % 41) - 20; n.y = (cy[n.genre] ?? h / 2) + ((i * 53) % 41) - 20; });
      // a looser layout: more repulsion, longer links, more room between dots
      const sim = d3.forceSimulation(arr)
        .force('link', d3.forceLink(links).id((d) => d.id).distance((l) => l.type === 'Same people' ? 22 : 42).strength((l) => l.where === 'outside' ? 0.06 : 0.14))
        .force('charge', d3.forceManyBody().strength((d) => -10 - d.r * 2.2).distanceMax(230))
        .force('x', d3.forceX((d) => cx[d.genre] ?? w / 2).strength((d) => d.ghost ? 0.05 : 0.11))
        .force('y', d3.forceY((d) => cy[d.genre] ?? h / 2).strength((d) => d.ghost ? 0.05 : 0.11))
        .force('collide', d3.forceCollide((d) => d.r + 3).iterations(2)).stop();
      for (let i = 0; i < 360; i++) sim.tick();
      // scale the finished layout to fit the frame, leaving a margin for the genre names
      { const mx = sm ? 26 : 70, my = sm ? 30 : 40, qx = arr.map((n) => n.x).sort(d3.ascending), qy = arr.map((n) => n.y).sort(d3.ascending);
        const x0 = d3.quantile(qx, 0.005) - 6, x1 = d3.quantile(qx, 0.995) + 6, y0 = d3.quantile(qy, 0.005) - 6, y1 = d3.quantile(qy, 0.995) + 6;
        const f = Math.min((w - 2 * mx) / (x1 - x0), (h - 2 * my) / (y1 - y0)), ox = (w - (x1 - x0) * f) / 2, oy = (h - (y1 - y0) * f) / 2;
        arr.forEach((n) => { n.x = Math.max(n.r + 4, Math.min(w - n.r - 4, ox + (n.x - x0) * f)); n.y = Math.max(n.r + 4, Math.min(h - n.r - 4, oy + (n.y - y0) * f)); n.bx = n.x; n.by = n.y; });
        Object.keys(cx).forEach((g) => { cx[g] = ox + (cx[g] - x0) * f; cy[g] = oy + (cy[g] - y0) * f; }); }
      Object.assign(m, {nodes: arr, links, adj, w, h, byId: nodes});
      m.svg.attr('viewBox', `0 0 ${w} ${h}`).attr('height', h);
      m.gpos = gs.map((d) => { const ms = arr.filter((n) => n.genre === d && !n.ghost); if (!ms.length) return null; const mx = d3.mean(ms, (n) => n.x), my = d3.mean(ms, (n) => n.y);
        const rr = d3.quantile(ms.map((n) => Math.hypot(n.x - mx, n.y - my) + n.r).sort(d3.ascending), 0.9) || 10;
        const dx = mx - w / 2, dy = my - h / 2, dd = Math.hypot(dx, dy) || 1, ux = dx / dd, uy = dy / dd;
        const a = ux > 0.35 ? 'start' : ux < -0.35 ? 'end' : 'middle', tl = d.length * (sm ? 6.4 : 8.2);
        let x = mx + ux * (rr + 10), y = Math.max(16, Math.min(h - 8, my + uy * (rr + 10) + 4));
        x = a === 'end' ? Math.max(tl + 6, Math.min(w - 6, x)) : a === 'start' ? Math.max(6, Math.min(w - tl - 6, x)) : Math.max(tl / 2 + 6, Math.min(w - tl / 2 - 6, x));
        if (y < 42 && x + (a === 'start' ? tl : a === 'middle' ? tl / 2 : 0) > w - 150) y = 46;
        return {d, x, y, a, cx: cx[d], cy: cy[d]}; }).filter(Boolean);
      m.gsel = m.gl.selectAll('text').data(m.gpos, (p) => p.d).join('text').attr('class', 'mc-glabel').style('font-size', sm ? '9px' : null)
        .attr('text-anchor', (p) => p.a).attr('x', (p) => p.x).attr('y', (p) => p.y)
        .style('fill', (p) => mcColor(p.d)).text((p) => p.d).style('cursor', 'pointer').style('pointer-events', 'all')
        .on('click', (e, p) => { e.stopPropagation(); mcSet({genre: MC.genre === p.d ? '' : p.d, sel: null}); });
      m.lsel = m.lg.selectAll('line').data(links).join('line')
        .style('stroke', (l) => l.where === 'outside' ? '#e0a458' : 'var(--color-fg-muted)')
        .attr('vector-effect', 'non-scaling-stroke')
        .attr('stroke-width', (l) => l.type === 'Same people' ? 2.2 : 1.2)
        .attr('stroke-linecap', 'round')
        .attr('stroke-dasharray', (l) => l.type === 'Same people' ? '1 3.5' : l.type === 'Influence' ? '4 3' : null)
        .attr('marker-end', (l) => l.type === 'Influence' ? (l.where === 'outside' ? 'url(#mc-arrow-out)' : 'url(#mc-arrow)') : null);
      m.nsel = m.ng.selectAll('circle').data(arr, (d) => d.id).join('circle')
        .attr('r', (d) => d.r)
        .style('fill', (d) => d.ghost ? 'var(--color-panel)' : mcColor(d.genre)).style('cursor', 'pointer')
        .attr('stroke-dasharray', (d) => d.ghost ? '2 1.5' : null).attr('vector-effect', 'non-scaling-stroke')
        .on('mouseenter', function (e, d) { d.hover = true; d3.select(this).interrupt('hover').transition('hover').duration(calm ? 0 : 160).attr('r', d.r * 1.45); mcNetLabels(m); })
        .on('mousemove', (e, d) => mcTip(m.tip, el, e, d.ghost ? [d.id, 'Not in the collection · ' + d.about, m.adj.get(d.id).size + ' connections to artists in the collection'] : [d.id, d.genre + ' · ' + d.count + (d.count === 1 ? ' record' : ' records') + (m.adj.get(d.id).size ? ' · ' + m.adj.get(d.id).size + ' connections' : '')]))
        .on('mouseleave', function (e, d) { d.hover = false; m.tip.style.opacity = 0; d3.select(this).interrupt('hover').transition('hover').duration(calm ? 0 : 220).attr('r', d.r); mcNetLabels(m); })
        .on('click', (e, d) => { e.stopPropagation(); mcSet({sel: MC.sel === d.id ? null : d.id}); });
      m.tsel = m.tg.selectAll('text').data(arr, (d) => d.id).join('text').attr('class', (d) => 'mc-nlabel' + (d.ghost ? ' mc-ghost' : '')).attr('text-anchor', 'middle').text((d) => d.id);
      // opening bloom: every dot grows out of its genre's centre
      m.bloom = first && !calm;
      if (m.bloom) {
        arr.forEach((n) => { n.x = (cx[n.genre] ?? w / 2); n.y = (cy[n.genre] ?? h / 2); });
        mcNetPlace(m, 0);
        arr.forEach((n) => { n.x = n.bx; n.y = n.by; });
        m.nsel.attr('r', 0);
        mcNetPlace(m, 1300, (d, i) => (i % 60) * 9);
        m.nsel.transition('grow').delay((d, i) => (i % 60) * 9).duration(900).ease(d3.easeBackOut.overshoot(1.4)).attr('r', (d) => d.r);
        m.gsel.style('opacity', 0).transition().delay(700).duration(600).style('opacity', 1);
      } else mcNetPlace(m, 0);
    }

    const sel = MC.sel && m.adj.has(MC.sel) ? MC.sel : null, nb = sel ? m.adj.get(sel) : null, filt = mcFiltered();
    const match = new Set(m.nodes.filter((d) => !d.ghost && (!filt || d.recs.some(mcMatch))).map((d) => d.id));
    const on = (d) => sel ? (d.id === sel || nb.has(d.id)) : (d.ghost ? (!filt || [...m.adj.get(d.id)].some((x) => match.has(x))) : match.has(d.id));
    m.on = on; m.sel = sel;

    // focus: the selected artist's connections spread out into a ring, then the view glides in
    const focus = (sel || '') + '|' + (sel ? '' : MC.genre);
    if (focus !== m.focus) {
      const D = calm ? 0 : (fresh ? 0 : 850);
      m.focus = focus;
      m.nodes.forEach((n) => { n.x = n.bx; n.y = n.by; });
      let box = null;
      if (sel) {
        const s = m.byId.get(sel), ns = [...nb].map((id) => m.byId.get(id));
        ns.sort((a, b) => Math.atan2(a.by - s.by, a.bx - s.bx) - Math.atan2(b.by - s.by, b.bx - s.bx));
        const n = ns.length, R0 = Math.max(70, Math.min(260, n * 13)), two = n > 14;
        ns.forEach((o, i) => { const a = i / Math.max(1, n) * 2 * Math.PI - Math.PI / 2, rr = two && i % 2 ? R0 * 1.32 : R0;
          o.x = s.bx + Math.cos(a) * rr; o.y = s.by + Math.sin(a) * rr; });
        box = [s, ...ns];
      } else if (MC.genre) box = m.nodes.filter((d) => !d.ghost && d.genre === MC.genre);
      if (!(fresh && m.bloom && !box)) mcNetPlace(m, D, null, d3.easeCubicInOut);
      let t = d3.zoomIdentity;
      // on wide screens the artist panel floats over the right of the map: centre the focus in the space left of it
      const pane = document.getElementById('artist-detail'), off = sel && pane && getComputedStyle(pane).position === 'absolute' ? 344 : 0;
      if (box && box.length) {
        const pad = 46, x0 = d3.min(box, (d) => d.x - d.r) - pad, x1 = d3.max(box, (d) => d.x + d.r) + pad, y0 = d3.min(box, (d) => d.y - d.r) - pad, y1 = d3.max(box, (d) => d.y + d.r) + pad + 14;
        const aw = m.w - off, kk = Math.max(1, Math.min(sel ? 3.2 : 2.6, 0.92 * Math.min(aw / (x1 - x0), m.h / (y1 - y0))));
        t = d3.zoomIdentity.translate(aw / 2, m.h / 2).scale(kk).translate(-(x0 + x1) / 2, -(y0 + y1) / 2);
      }
      // d3's zoom transition flies out and back in (van Wijk smooth zoom)
      m.svg.transition('zoom').duration(D ? D * 1.1 : 0).ease(d3.easeCubicInOut).call(m.zoom.transform, t);
    }

    m.nsel.transition('fade').duration(calm ? 0 : 400).attr('opacity', (d) => on(d) ? 1 : (sel ? 0.035 : 0.12));
    m.nsel.style('stroke', (d) => d.id === sel ? 'var(--color-fg)' : d.ghost ? mcColor(d.genre) : 'var(--color-panel)').attr('stroke-width', (d) => d.id === sel ? 2.5 : d.ghost ? 1.4 : 0.8);
    m.lsel.style('display', (l) => MC.show[l.type] ? null : 'none')
      .transition('fade').duration(calm ? 0 : 400)
      .attr('opacity', (l) => sel ? (l.s === sel || l.t === sel ? 0.95 : 0.03) : (filt ? (on(l.source) && on(l.target) ? 0.6 : 0.04) : (l.where === 'outside' ? 0.32 : 0.4)));
    m.gsel.transition('fade').duration(calm ? 0 : 400).style('opacity', (p) => sel ? 0.25 : (MC.genre && MC.genre !== p.d ? 0.3 : 1));
    mcNetLabels(m);
  }
});

// move dots, lines and labels to each node's x/y, animated when dur > 0
window.mcNetPlace = (m, dur, delay, ease) => {
  const tr = (s) => dur ? s.transition('move').delay(delay || 0).duration(dur).ease(ease || d3.easeCubicOut) : s;
  const end = (l, c) => { const dx = l.target.x - l.source.x, dy = l.target.y - l.source.y, d = Math.hypot(dx, dy) || 1; return l.type === 'Influence' ? l.target[c] - (c === 'x' ? dx : dy) / d * (l.target.r + 2) : l.target[c]; };
  tr(m.nsel).attr('cx', (d) => d.x).attr('cy', (d) => d.y);
  tr(m.lsel).attr('x1', (l) => l.source.x).attr('y1', (l) => l.source.y).attr('x2', (l) => end(l, 'x')).attr('y2', (l) => end(l, 'y'));
  tr(m.tsel).attr('x', (d) => d.x).attr('y', (d) => d.y);
};

// which names are shown, and at what size for the current zoom
window.mcNetLabels = (m) => {
  if (!m.tsel) return;
  const z = m.k || 1, fs = 11 * Math.pow(z, -0.7), on = m.on || (() => true), sel = m.sel, filt = mcFiltered();
  const big = (d) => !d.ghost && (d.count >= 6 || m.adj.get(d.id).size >= 5);
  const zoomedGenre = !sel && MC.genre && z > 1.3;
  const few = (filt && m.nodes.filter(on).length <= 40) || zoomedGenre;
  m.tsel.style('font-size', fs + 'px').style('stroke-width', 3 * Math.pow(z, -0.7) + 'px')
    .attr('dy', (d) => d.r + fs)
    .style('display', (d) => d.hover || (sel ? on(d) : (on(d) && (big(d) || few || z > 2.2))) ? null : 'none');
  m.gsel.style('font-size', (m.w < 640 ? 9 : 12) * Math.pow(z, -0.85) + 'px');
};
