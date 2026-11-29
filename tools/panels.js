// Shared building blocks for the two info panels
window.mcP = {
  el(tag, txt, cls) { const x = document.createElement(tag); if (cls) x.className = cls; if (txt != null) x.textContent = txt; return x; },
  close(onclick) { const x = mcP.el('button', '×', 'mc-btn mc-close'); x.type = 'button'; x.setAttribute('aria-label', 'Close'); x.onclick = onclick; return x; },
  section(title, count) { const s = mcP.el('div', null, 'mc-psec'), h = mcP.el('h4', title); if (count != null) h.append(mcP.el('span', ' ' + count, 'mc-pcount')); s.append(h); return s; },
  // a list that shows the first n items and a "show all" toggle
  more(box, items, n, render, label) {
    const draw = (all) => { box.replaceChildren(...items.slice(0, all ? items.length : n).map(render));
      if (items.length > n) { const b = mcP.el('button', all ? 'Show fewer' : (label || 'Show all') + ' ' + items.length, 'mc-more'); b.type = 'button'; b.onclick = () => draw(!all); box.append(b); } };
    draw(false); return box;
  },
  chip(text, sub, onclick, cls, title) { const b = mcP.el('button', text, 'mc-pchip' + (cls ? ' ' + cls : '')); b.type = 'button'; if (sub) b.append(mcP.el('small', sub)); if (title) b.title = title; b.onclick = onclick; return b; },
  why(rows) { const d = mcP.el('details', null, 'mc-pwhy'); d.append(mcP.el('summary', 'How they connect')); const ul = mcP.el('ul'); rows.forEach((r) => ul.append(r)); d.append(ul); return d; },
};

dash.draw('detail', (el) => {
  const R = dash.data('records'), C = dash.data('connections'), A = dash.data('artists'), P = mcP;
  if (mcState(el, R.status, 'the records')) return;
  el.replaceChildren();
  el.classList.toggle('mc-hint', !MC.sel);
  if (!MC.sel) { el.append(P.el('p', 'Click a dot to see that artist’s records and connections, with links to Wikipedia and Discogs. Drag to pan, and use + and − to zoom.', 'mc-muted')); return; }
  const meta = A.status === 'ok' ? A.data : {}, me = meta[MC.sel] || {};
  const recs = R.data.filter((r) => String(r.artists || '').split('|').includes(MC.sel)).sort((a, b) => (a.year || 9999) - (b.year || 9999));
  el.append(P.close(() => mcSet({sel: null})), P.el('h3', MC.sel, 'mc-ph'));
  if (me.outside) el.append(P.el('p', 'Not in the collection · ' + me.about, 'mc-psub'));
  else { const g = [...new Set(recs.map((r) => r.genre))]; el.append(P.el('p', g.join(', ') + ' · ' + recs.length + (recs.length === 1 ? ' record' : ' records'), 'mc-psub')); }
  const lk = P.el('div', null, 'mc-links'); lk.append(mcA(mcArtistWiki(MC.sel), me.wiki === null ? 'Search Wikipedia' : 'Wikipedia'), mcA(mcDiscogsArtist(MC.sel), 'Discogs')); el.append(lk);

  if (recs.length) {
    const s = P.section('Records', recs.length);
    s.append(P.more(P.el('div'), recs, 6, (r) => {
      const row = P.el('div', null, 'mc-prow'), t = mcA(mcDiscogsRelease(r.release_id), r.title, 'mc-ext mc-ptitle');
      t.title = r.title + (r.label ? ' · ' + r.label : '');
      row.append(t, P.el('span', [r.year || '—', r.medium === 'Vinyl' ? r.size : r.medium].join(' · '), 'mc-pmeta')); return row;
    }, 'Show all'));
    el.append(s);
  }

  const cons = (C.status === 'ok' ? C.data : []).filter((l) => (l.source === MC.sel || l.target === MC.sel) && (MC.ghosts || l.where !== 'outside'));
  if (cons.length) {
    const s = P.section('Connections', cons.length), other = (l) => l.source === MC.sel ? l.target : l.source;
    const order = {credited: 0, owned: 1, in: 2, outside: 3};
    [['Worked with', (l) => l.type === 'Collaboration'], ['Same people', (l) => l.type === 'Same people'], ['Influenced by', (l) => l.type === 'Influence' && l.target === MC.sel], ['Influenced', (l) => l.type === 'Influence' && l.source === MC.sel]].forEach(([t, f]) => {
      const ls = cons.filter(f).sort((a, b) => order[a.where] - order[b.where]); if (!ls.length) return;
      const g = P.el('div', null, 'mc-pgroup'); g.append(P.el('div', t, 'mc-plabel'));
      const chips = P.el('div', null, 'mc-pchips');
      ls.forEach((l) => { const o = other(l), out = (meta[o] || {}).outside; chips.append(P.chip(o, null, () => mcSet({sel: o}), out ? 'mc-out' : '', l.note + (out ? ' (not in the collection)' : ''))); });
      g.append(chips); s.append(g);
    });
    s.append(P.why(cons.sort((a, b) => order[a.where] - order[b.where]).map((l) => {
      const li = P.el('li'); li.append(P.el('b', other(l)), document.createTextNode(' · ' + l.note));
      if (l.release_id) { li.append(document.createTextNode(' · ')); li.append(mcA(mcDiscogsRelease(l.release_id), l.release)); }
      else if (l.type === 'Collaboration') li.append(P.el('span', ' · not in the collection', 'mc-pout'));
      return li;
    })));
    el.append(s);
  }
});

dash.draw('gdetail', (el) => {
  const H = dash.data('history'), P = mcP;
  if (mcState(el, H.status, 'the genre history')) return;
  el.replaceChildren();
  el.classList.toggle('mc-hint', !MC.hsel);
  if (!MC.hsel) { el.append(P.el('p', 'Select a style to trace where it came from and what it led to.', 'mc-muted')); return; }
  const n = H.data.genres.find((x) => x.id === MC.hsel); if (!n) return;
  const by = new Map(H.data.genres.map((x) => [x.id, x]));
  el.append(P.close(() => mcHSel(null)), P.el('h3', n.name, 'mc-ph'));
  el.append(P.el('p', 'From about ' + n.year + ' · ' + n.place + (n.records ? '' : ' · not in the collection'), 'mc-psub'));
  el.append(P.el('p', n.about, 'mc-pabout'));

  if (n.pioneers.length) {
    const s = P.section('Key figures'), p = P.el('p', null, 'mc-pfig');
    n.pioneers.forEach((a, i) => { if (i) p.append(P.el('span', ' · ', 'mc-pdot')); p.append(mcA(mcWikiUrl(a, a), a, 'mc-plain')); });
    s.append(p); el.append(s);
  }
  if (n.landmarks.length) {
    const s = P.section('Landmark records');
    n.landmarks.forEach((t) => {
      const m = t.match(/^(.*?) – (.*?) \(([^)]*)\)$/), row = P.el('div', null, 'mc-prow mc-prec');
      if (m) { const left = P.el('span', null, 'mc-ptitle'); left.append(P.el('i', m[2]), P.el('span', ' · ' + m[1], 'mc-pby')); row.append(left, P.el('span', m[3], 'mc-pmeta')); }
      else row.append(P.el('span', t, 'mc-ptitle'));
      s.append(row);
    });
    el.append(s);
  }
  if (n.artists.length) {
    const s = P.section('In the collection', n.records + (n.records === 1 ? ' record' : ' records'));
    s.append(P.more(P.el('div', null, 'mc-pchips'), n.artists, 10, (a) => P.chip(a, null, () => { mcSet({sel: a, genre: ''}); document.querySelectorAll('#constellation').forEach((x) => x.scrollIntoView({behavior: 'smooth', block: 'start'})); }, '', 'Show ' + a + ' in the constellation'), 'Show all'));
    el.append(s);
  }
  const ins = H.data.links.filter((l) => l.target === n.id).sort((a, b) => by.get(a.source).year - by.get(b.source).year);
  const outs = H.data.links.filter((l) => l.source === n.id).sort((a, b) => by.get(a.target).year - by.get(b.target).year);
  if (ins.length || outs.length) {
    const s = P.section('Lineage');
    [['Shaped by', ins, 'source'], ['Led to', outs, 'target']].forEach(([t, ls, side]) => {
      if (!ls.length) return;
      const g = P.el('div', null, 'mc-pgroup'); g.append(P.el('div', t, 'mc-plabel'));
      const chips = P.el('div', null, 'mc-pchips');
      ls.forEach((l) => { const o = by.get(l[side]); chips.append(P.chip(o.name, String(o.year), () => mcHSel(o.id), o.records ? '' : 'mc-out', l.note)); });
      g.append(chips); s.append(g);
    });
    s.append(P.why([...ins.map((l) => [by.get(l.source).name + ' → ' + n.name, l.note]), ...outs.map((l) => [n.name + ' → ' + by.get(l.target).name, l.note])].map(([a, b]) => { const li = P.el('li'); li.append(P.el('b', a), document.createTextNode(' · ' + b)); return li; })));
    el.append(s);
  }
  const f = P.el('div', null, 'mc-links mc-pfoot'); f.append(mcA(mcWikiUrl(n.name, n.wiki), n.wiki ? 'Read more on Wikipedia' : 'Search Wikipedia')); el.append(f);

  // float the panel beside the selected style, on the side away from it
  requestAnimationFrame(() => {
    const p = MC.hpos && MC.hpos.get(n.id); if (!p || getComputedStyle(el).position !== 'absolute') return;
    el.style.top = Math.max(12, Math.min(p.y - 80, p.h - el.offsetHeight - 12)) + 'px';
    el.style.left = p.x > 0.55 ? '12px' : 'auto'; el.style.right = p.x > 0.55 ? 'auto' : '12px';
  });
});
