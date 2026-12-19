/* Dynamic P&L: pure logic (dates, aggregation, projection, debrief engine). No DOM. */
const DPL = (function () {
  'use strict';

  /* ---------- dates (ISO strings, UTC math so DST never shifts a day) ---------- */
  const MS = 86400000;
  const p2 = n => String(n).padStart(2, '0');
  const parseISO = s => { const a = s.split('-'); return Date.UTC(+a[0], +a[1] - 1, +a[2]); };
  const toISO = ms => { const d = new Date(ms); return d.getUTCFullYear() + '-' + p2(d.getUTCMonth() + 1) + '-' + p2(d.getUTCDate()); };
  const addDays = (iso, n) => toISO(parseISO(iso) + n * MS);
  const diffDays = (a, b) => Math.round((parseISO(b) - parseISO(a)) / MS);
  const dow = iso => new Date(parseISO(iso)).getUTCDay(); // 0 = Sunday
  const mondayOf = iso => addDays(iso, -((dow(iso) + 6) % 7));
  const ym = iso => [+iso.slice(0, 4), +iso.slice(5, 7)];
  const monthStart = iso => iso.slice(0, 7) + '-01';
  const monthEnd = iso => { const a = ym(iso); return toISO(Date.UTC(a[0], a[1], 0)); };
  const qStartMonth = m => Math.floor((m - 1) / 3) * 3 + 1;
  const quarterStart = iso => { const a = ym(iso); return a[0] + '-' + p2(qStartMonth(a[1])) + '-01'; };
  const quarterEnd = iso => { const a = ym(iso); return toISO(Date.UTC(a[0], qStartMonth(a[1]) + 2, 0)); };
  const yearStart = iso => iso.slice(0, 4) + '-01-01';
  const yearEnd = iso => iso.slice(0, 4) + '-12-31';
  const quarterOf = iso => Math.floor((ym(iso)[1] - 1) / 3) + 1;
  const todayISO = () => { const d = new Date(); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); };

  const GRANS = ['day', 'week', 'month', 'quarter', 'year'];
  const bStart = (iso, g) => g === 'week' ? mondayOf(iso) : g === 'month' ? monthStart(iso) : g === 'quarter' ? quarterStart(iso) : g === 'year' ? yearStart(iso) : iso;
  const bEnd = (iso, g) => g === 'week' ? addDays(mondayOf(iso), 6) : g === 'month' ? monthEnd(iso) : g === 'quarter' ? quarterEnd(iso) : g === 'year' ? yearEnd(iso) : iso;
  const prevBucket = (startISO, g) => bStart(addDays(startISO, -1), g);

  /* ---------- categories ---------- */
  const P = (typeof DPL_PROFILE !== 'undefined' && DPL_PROFILE) ? DPL_PROFILE : null;
  const DEFAULT_CATS = (P && P.cats) ? P.cats : [
    { id: 'rev_sales', type: 'revenue', en: 'Product sales', es: 'Ventas de productos' },
    { id: 'rev_services', type: 'revenue', en: 'Services & other income', es: 'Servicios y otros ingresos' },
    { id: 'cogs_goods', type: 'cogs', en: 'Goods & materials', es: 'Mercadería e insumos' },
    { id: 'ox_payroll', type: 'opex', en: 'Payroll', es: 'Nómina' },
    { id: 'ox_rent', type: 'opex', en: 'Rent & utilities', es: 'Alquiler y servicios' },
    { id: 'ox_marketing', type: 'opex', en: 'Marketing', es: 'Mercadeo' },
    { id: 'ox_other', type: 'opex', en: 'Other expenses', es: 'Otros gastos' }
  ];
  const catMap = cats => { const m = {}; cats.forEach(c => { m[c.id] = c; }); return m; };

  /* ---------- aggregation ---------- */
  function entryTotals(e, cm) {
    let rev = 0, cogs = 0, opex = 0;
    const v = (e && e.v) || {};
    for (const id in v) {
      const c = cm[id], n = Number(v[id]);
      if (!c || !isFinite(n)) continue;
      if (c.type === 'revenue') rev += n; else if (c.type === 'cogs') cogs += n; else opex += n;
    }
    return { rev, cogs, opex };
  }

  function aggregate(entries, cm, start, end) {
    const o = { rev: 0, cogs: 0, opex: 0, byCat: {}, daily: [] };
    for (const date in entries) {
      if (date < start || date > end) continue;
      const e = entries[date], t = entryTotals(e, cm);
      o.rev += t.rev; o.cogs += t.cogs; o.opex += t.opex;
      const v = e.v || {};
      for (const id in v) { const n = Number(v[id]); if (cm[id] && isFinite(n)) o.byCat[id] = (o.byCat[id] || 0) + n; }
      o.daily.push({ date, rev: t.rev, cogs: t.cogs, opex: t.opex, net: t.rev - t.cogs - t.opex });
    }
    o.daily.sort((a, b) => a.date < b.date ? -1 : 1);
    o.days = o.daily.length;
    o.cost = o.cogs + o.opex;
    o.gp = o.rev - o.cogs;
    o.net = o.rev - o.cost;
    o.gm = o.rev ? o.gp / o.rev : null;
    o.nm = o.rev ? o.net / o.rev : null;
    return o;
  }

  function analyze(entries, cm, start, end) {
    const a = aggregate(entries, cm, start, end);
    const n = a.days;
    a.start = start; a.end = end; a.span = diffDays(start, end) + 1;
    a.avgRev = n ? a.rev / n : 0;
    a.avgCost = n ? a.cost / n : 0;
    a.avgNet = n ? a.net / n : 0;
    a.lossDays = a.daily.filter(d => d.net < 0).length;
    if (n) {
      a.best = a.daily.reduce((m, d) => d.net > m.net ? d : m, a.daily[0]);
      a.worst = a.daily.reduce((m, d) => d.net < m.net ? d : m, a.daily[0]);
    }
    a.dow = Array.from({ length: 7 }, () => ({ n: 0, net: 0, rev: 0 }));
    a.daily.forEach(d => { const w = dow(d.date); a.dow[w].n++; a.dow[w].net += d.net; a.dow[w].rev += d.rev; });
    if (n >= 8) {
      const h = Math.floor(n / 2);
      const avg = arr => arr.reduce((s, d) => s + d.net, 0) / arr.length;
      a.h1 = avg(a.daily.slice(0, h)); a.h2 = avg(a.daily.slice(n - h));
    }
    a.cv = null;
    const open = a.daily.filter(d => d.rev > 0); // closed days (zero revenue) are not "swings"
    if (open.length >= 2) {
      const mean = open.reduce((t, d) => t + d.rev, 0) / open.length;
      const ss = open.reduce((t, d) => t + (d.rev - mean) * (d.rev - mean), 0);
      a.cv = mean > 0 ? Math.sqrt(ss / (open.length - 1)) / mean : null;
    }
    return a;
  }

  function missingDates(entries, start, end) {
    const out = [];
    const n = diffDays(start, end) + 1;
    for (let i = 0; i < n; i++) { const d = addDays(start, i); if (!entries[d]) out.push(d); }
    return out;
  }

  /* ---------- time series for charts and tables ---------- */
  function series(entries, cm, gran, count, endISO) {
    let s = bStart(endISO, gran);
    const list = [];
    for (let i = 0; i < count; i++) {
      const e = bEnd(s, gran);
      const a = aggregate(entries, cm, s, e);
      list.push({ start: s, end: e, rev: a.rev, cogs: a.cogs, opex: a.opex, cost: a.cost, gp: a.gp, net: a.net, gm: a.gm, nm: a.nm, days: a.days, byCat: a.byCat, partial: e > endISO });
      s = prevBucket(s, gran);
    }
    return list.reverse();
  }

  /* ---------- projection: day-of-week run rate over the last 8 weeks ---------- */
  function project(entries, cm, start, end, windowDays) {
    const W = windowDays || 56;
    const all = Object.keys(entries).filter(d => d <= end).sort();
    if (!all.length) return null;
    const anchor = all[all.length - 1];
    if (anchor < start && diffDays(anchor, start) > 14) return null; // stale history: no basis
    const actual = anchor >= start ? aggregate(entries, cm, start, anchor) : aggregate(entries, cm, start, addDays(start, -1));
    const fromDay = anchor >= start ? addDays(anchor, 1) : start;
    const remaining = fromDay <= end ? diffDays(fromDay, end) + 1 : 0;

    let wStart = addDays(anchor, -(W - 1));
    if (wStart < all[0]) wStart = all[0];
    const win = [];
    for (const d of all) {
      if (d >= wStart && d <= anchor) {
        const t = entryTotals(entries[d], cm);
        win.push({ date: d, w: dow(d), rev: t.rev, cogs: t.cogs, opex: t.opex, net: t.rev - t.cogs - t.opex });
      }
    }
    const nWin = win.length;
    const occ = Array(7).fill(0);
    const spanDays = diffDays(wStart, anchor) + 1;
    for (let i = 0; i < spanDays; i++) occ[dow(addDays(wStart, i))]++;
    const mean = (rows, k) => rows.length ? rows.reduce((s, x) => s + x[k], 0) / rows.length : 0;
    const overall = { rev: mean(win, 'rev'), cogs: mean(win, 'cogs'), opex: mean(win, 'opex'), net: mean(win, 'net') };
    const per = Array.from({ length: 7 }, (_, w) => {
      const r = win.filter(x => x.w === w);
      if (r.length) return { n: r.length, rev: mean(r, 'rev'), cogs: mean(r, 'cogs'), opex: mean(r, 'opex'), net: mean(r, 'net'), src: 'own' };
      if (occ[w] >= 3 && nWin >= 10) return { n: 0, rev: 0, cogs: 0, opex: 0, net: 0, src: 'closed' };
      return { n: 0, rev: overall.rev, cogs: overall.cogs, opex: overall.opex, net: overall.net, src: 'avg' };
    });
    let fr = 0, fc = 0, fo = 0;
    for (let i = 0; i < remaining; i++) {
      const p = per[dow(addDays(fromDay, i))];
      fr += p.rev; fc += p.cogs; fo += p.opex;
    }
    const resid = k => {
      if (nWin < 3) return 0;
      let ss = 0;
      win.forEach(x => { const p = per[x.w]; const m = p.n >= 2 ? p[k] : overall[k]; ss += (x[k] - m) * (x[k] - m); });
      return Math.sqrt(ss / Math.max(1, nWin - 1));
    };
    const spread = Math.sqrt(remaining);
    const total = { rev: actual.rev + fr, cogs: actual.cogs + fc, opex: actual.opex + fo };
    total.cost = total.cogs + total.opex; total.gp = total.rev - total.cogs; total.net = total.rev - total.cost;
    total.gm = total.rev ? total.gp / total.rev : null;
    const dn = resid('net') * spread, dr = resid('rev') * spread;
    return {
      anchor, remaining, actual, total, samples: nWin, low: nWin < 7,
      forecast: { rev: fr, cogs: fc, opex: fo, net: fr - fc - fo },
      rangeNet: [total.net - dn, total.net + dn],
      rangeRev: [Math.max(actual.rev, total.rev - dr), total.rev + dr]
    };
  }

  /* ---------- debrief ---------- */
  function periodRange(preset, anchor, from, to) {
    if (preset === 'day') return { start: anchor, end: anchor };
    if (preset === 'week') return { start: mondayOf(anchor), end: addDays(mondayOf(anchor), 6) };
    if (preset === 'month') return { start: monthStart(anchor), end: monthEnd(anchor) };
    const a = from || anchor, b = to || anchor;
    return a <= b ? { start: a, end: b } : { start: b, end: a };
  }
  function prevRange(preset, start, end) {
    if (preset === 'day') return { start: addDays(start, -7), end: addDays(start, -7), kind: 'sameWeekday' };
    if (preset === 'week') return { start: addDays(start, -7), end: addDays(end, -7), kind: 'prevWeek' };
    if (preset === 'month') { const ps = monthStart(addDays(start, -1)); return { start: ps, end: monthEnd(ps), kind: 'prevMonth' }; }
    const n = diffDays(start, end) + 1;
    return { start: addDays(start, -n), end: addDays(start, -1), kind: 'prevPeriod' };
  }
  function stepAnchor(preset, anchor, dir) {
    if (preset === 'day') return addDays(anchor, dir);
    if (preset === 'week') return addDays(anchor, 7 * dir);
    if (preset === 'month') return dir < 0 ? monthStart(addDays(monthStart(anchor), -1)) : addDays(monthEnd(anchor), 1);
    return anchor;
  }

  const SEV = { bad: 0, warn: 1, good: 2, info: 3 };

  function buildDebrief(entries, cats, preset, start, end, today) {
    const cm = catMap(cats);
    const cur = analyze(entries, cm, start, end);
    const pr = prevRange(preset, start, end);
    const prev = analyze(entries, cm, pr.start, pr.end);
    const hasPrev = prev.days > 0;
    const lastDay = end < today ? end : today;
    const expected = Math.max(0, diffDays(start, lastDay) + 1);
    const missing = expected ? missingDates(entries, start, lastDay) : [];
    const R = { preset, start, end, cur, prev: hasPrev ? prev : null, prevRange: pr, expected, missing, findings: [], recs: [], head: null, proj: null, be: null, cmp: null, pace: false, movers: [] };
    if (!cur.days) return R;

    const pace = hasPrev && Math.abs(cur.days / prev.days - 1) > 0.1;
    R.pace = pace;
    const bv = (a, k) => pace ? (a.days ? a[k] / a.days : 0) : a[k];
    const pct = (c, p) => p ? (c - p) / Math.abs(p) : null;
    R.cmp = {};
    ['rev', 'cogs', 'gp', 'opex', 'net'].forEach(k => {
      const c = bv(cur, k), p = hasPrev ? bv(prev, k) : null;
      R.cmp[k] = { cur: c, prev: p, delta: p === null ? null : c - p, pct: p === null ? null : pct(c, p) };
    });
    R.cmp.gm = { cur: cur.gm, prev: hasPrev ? prev.gm : null };
    R.cmp.nm = { cur: cur.nm, prev: hasPrev ? prev.nm : null };

    R.head = { kind: cur.net >= 0 ? 'profit' : 'loss', net: cur.net, nm: cur.nm, hasPrev, pace, delta: hasPrev ? R.cmp.net.delta : null, perDay: cur.avgNet, prevPerDay: hasPrev ? prev.avgNet : null };

    const F = R.findings;
    const add = (sev, key, p) => F.push({ sev, key, p: p || {} });

    // revenue vs previous
    if (hasPrev && R.cmp.rev.prev > 0) {
      const p = R.cmp.rev.pct;
      if (p >= 0.05) add('good', 'revUp', { pct: p });
      else if (p <= -0.15) add('bad', 'revDown', { pct: -p });
      else if (p <= -0.05) add('warn', 'revDown', { pct: -p });
      else add('info', 'revFlat', { pct: p });
    }
    // gross margin shift
    if (hasPrev && cur.gm !== null && prev.gm !== null) {
      const pts = (cur.gm - prev.gm) * 100;
      if (pts <= -2) add('warn', 'gmDown', { from: prev.gm, to: cur.gm });
      else if (pts >= 2) add('good', 'gmUp', { from: prev.gm, to: cur.gm });
    }
    // cost movers (per recorded day so unequal periods compare fairly)
    let up = null, down = null;
    if (hasPrev) {
      cats.forEach(c => {
        if (c.type === 'revenue') return;
        const curT = cur.byCat[c.id] || 0, prevT = prev.byCat[c.id] || 0;
        const curPD = curT / cur.days, prevPD = prevT / prev.days;
        const m = { id: c.id, type: c.type, curPD, prevPD, delta: curPD - prevPD, pct: prevPD > 0 ? (curPD - prevPD) / prevPD : null, curT, prevT };
        R.movers.push(m);
        const shareCur = cur.cost > 0 ? curT / cur.cost : 0, sharePrev = prev.cost > 0 ? prevT / prev.cost : 0;
        if (m.delta > 0 && ((m.pct !== null && m.pct >= 0.1 && shareCur >= 0.05) || (prevPD === 0 && shareCur >= 0.1))) { if (!up || m.delta > up.delta) up = m; }
        if (m.delta < 0 && m.pct !== null && m.pct <= -0.1 && sharePrev >= 0.05) { if (!down || m.delta < down.delta) down = m; }
      });
      if (up) {
        if (up.pct === null) add('warn', 'costNew', { id: up.id, share: cur.cost > 0 ? up.curT / cur.cost : 0 });
        else add('warn', 'costUp', { id: up.id, pct: up.pct, curPD: up.curPD, prevPD: up.prevPD });
      }
      if (down) add('good', 'costDown', { id: down.id, pct: -down.pct, saving: (down.prevPD - down.curPD) * cur.days });
    }
    // loss days
    if (cur.days >= 5) {
      if (cur.lossDays / cur.days >= 0.3) add('warn', 'lossDays', { n: cur.lossDays, of: cur.days });
      else if (cur.lossDays === 0) add('good', 'noLoss', {});
    }
    // day-of-week pattern
    let dowInfo = null;
    if (cur.days >= 14 && cur.avgRev > 0) {
      const rows = cur.dow.map((x, w) => ({ w, n: x.n, avg: x.n ? x.net / x.n : 0, revAvg: x.n ? x.rev / x.n : 0 })).filter(x => x.n >= 2 && x.revAvg > 0);
      if (rows.length >= 4) {
        const best = rows.reduce((m, x) => x.avg > m.avg ? x : m, rows[0]);
        const worst = rows.reduce((m, x) => x.avg < m.avg ? x : m, rows[0]);
        if ((best.avg - worst.avg) / cur.avgRev >= 0.25 && best.w !== worst.w) { dowInfo = { best, worst }; add('info', 'dow', dowInfo); }
      }
    }
    // momentum inside the period
    let momentum = 0;
    if (cur.h1 !== undefined && cur.avgRev > 0) {
      const d = (cur.h2 - cur.h1) / cur.avgRev;
      if (d >= 0.05) { momentum = 1; add('good', 'momentumUp', { h1: cur.h1, h2: cur.h2 }); }
      else if (d <= -0.05) { momentum = -1; add('warn', 'momentumDown', { h1: cur.h1, h2: cur.h2 }); }
    }
    // volatility
    let volatile = false;
    if (cur.days >= 7 && cur.cv !== null && cur.cv >= 0.5) { volatile = true; add('info', 'volatile', { cv: cur.cv }); }
    // coverage
    let coverage = false;
    if (expected >= 3 && cur.days / expected < 0.8) { coverage = true; add('warn', 'coverage', { rec: cur.days, expected }); }
    // break-even
    if (cur.days >= 3 && cur.rev > 0 && cur.gp > 0 && cur.opex > 0) {
      const gmr = cur.gp / cur.rev, opexPD = cur.opex / cur.days, be = opexPD / gmr;
      R.be = { daily: be, avg: cur.avgRev, gm: gmr, opexPD };
      if (cur.avgRev >= be) add('good', 'beAbove', { be, avg: cur.avgRev, cushion: (cur.avgRev - be) / be });
      else add('bad', 'beBelow', { be, avg: cur.avgRev, gap: be - cur.avgRev });
    }
    // cost concentration
    let conc = null;
    if (cur.cost > 0) {
      let top = null;
      cats.forEach(c => { if (c.type === 'revenue') return; const t = cur.byCat[c.id] || 0; if (!top || t > top.t) top = { id: c.id, t }; });
      if (top && top.t / cur.cost >= 0.5) { conc = { id: top.id, share: top.t / cur.cost }; add('info', 'costConc', conc); }
    }
    // structure
    if (cur.rev > 0) add('info', 'structure', { cogsPct: cur.cogs / cur.rev, opexPct: cur.opex / cur.rev, nm: cur.nm });

    F.sort((a, b) => SEV[a.sev] - SEV[b.sev]);

    // outlook
    if (cur.days) {
      const pj = project(entries, cm, start, end);
      if (pj && pj.remaining > 0 && end >= today) R.proj = pj;
    }

    // recommendations
    const recs = R.recs;
    const rec = (pri, key, p) => recs.push({ pri, key, p: p || {} });
    const has = k => F.some(f => f.key === k);
    if (coverage) rec(1, 'recCoverage', { missing: missing.slice(0, 5), count: missing.length });
    if (R.be && R.be.avg < R.be.daily) { const gap = R.be.daily - R.be.avg; rec(1, 'recBreakEven', { gap, costCut: gap * R.be.gm }); }
    if (up) {
      if (up.type === 'cogs') rec(2, 'recCogs', { id: up.id, pct: up.pct || 0, onePt: cur.rev * 0.01 });
      else rec(2, 'recOpex', { id: up.id, pct: up.pct || 0, extra: (up.curPD - up.prevPD) * cur.days });
    } else if (has('gmDown')) rec(2, 'recPrice', { onePt: cur.rev * 0.01 });
    if (has('revDown')) rec(2, dowInfo ? 'recRevDownDow' : 'recRevDown', { worst: dowInfo ? dowInfo.worst.w : null });
    if (momentum < 0) rec(2, 'recMomentum', {});
    if (has('lossDays')) rec(3, 'recLoss', { n: cur.lossDays });
    if (dowInfo) rec(3, 'recDow', { best: dowInfo.best.w, worst: dowInfo.worst.w });
    if (conc) rec(3, 'recConc', { id: conc.id, share: conc.share });
    if (volatile) rec(4, 'recSmooth', {});
    if (R.be && R.be.avg >= R.be.daily) rec(3, 'recTarget', { target: R.be.daily * 1.1 });
    if (!F.some(f => f.sev === 'bad' || f.sev === 'warn')) rec(4, 'recProtect', {});
    recs.sort((a, b) => a.pri - b.pri);
    R.recs = recs.slice(0, 6);
    return R;
  }

  const api = {
    parseISO, toISO, addDays, diffDays, dow, mondayOf, monthStart, monthEnd, quarterStart, quarterEnd, yearStart, yearEnd, quarterOf, todayISO,
    GRANS, bStart, bEnd, prevBucket, DEFAULT_CATS, catMap, entryTotals, aggregate, analyze, missingDates, series, project,
    periodRange, prevRange, stepAnchor, buildDebrief
  };
  return api;
})();
if (typeof module !== 'undefined') module.exports = DPL;
