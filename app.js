/* Dynamic P&L: interface. Depends on DPL (logic.js), I18N (i18n.js) and DEMO (demo-data.js).
   Demo build: all data is fictional and lives in the visitor's browser only (localStorage). */
(function () {
  'use strict';

  const TABS = ['dashboard', 'entry', 'trends', 'profit', 'debrief'];
  const TODAY = DPL.todayISO();
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const h = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } };
  const lsDel = k => { try { localStorage.removeItem(k); } catch (e) { /* storage unavailable */ } };

  let LANG = (function () {
    const v = lsGet('dpl.lang');
    if (v === 'en' || v === 'es') return v;
    return /^es/i.test(navigator.language || '') ? 'es' : 'en';
  })();

  const S = {
    tab: 'dashboard', loaded: false, mode: 'local', canWrite: true,
    entries: {}, cats: DPL.DEFAULT_CATS.map(c => Object.assign({}, c)), catsSig: '', formCatsSig: '',
    sample: false, dl: null, resetArmed: false,
    gran: 'month',
    entry: { date: TODAY, dirty: false, confirmDel: false, saving: false },
    deb: { preset: 'month', anchor: TODAY, from: DPL.monthStart(TODAY), to: TODAY },
    lastText: '', lastTitle: '', lastRange: null
  };
  let F = I18N.makeF(LANG, () => S.cats);
  const u = () => I18N.T[LANG].ui;
  const view = () => $('#view');

  const data = () => ({ entries: S.entries, cats: S.cats });

  /* ---------- small helpers ---------- */
  let toastTimer = 0;
  function toast(msg) {
    const t = $('#toast'); if (!t) return;
    t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 2600);
  }
  function chip(curV, prevV, invert) {
    if (!prevV) return '';
    const p = (curV - prevV) / Math.abs(prevV);
    const good = invert ? p <= 0 : p >= 0;
    return '<span class="chip ' + (good ? 'good' : 'bad') + '">' + (p >= 0 ? '▲ ' : '▼ ') + F.pc(Math.abs(p)) + '</span>';
  }
  const sevLabel = s => ({ bad: u().sevBad, warn: u().sevWarn, good: u().sevGood, info: u().sevInfo }[s]);
  function parseAmt(str) {
    let s = String(str).trim().replace(/[$\s]/g, '');
    if (s === '') return null;
    if (s.indexOf(',') > -1 && s.indexOf('.') === -1) s = /,\d{1,2}$/.test(s) ? s.replace(',', '.') : s.replace(/,/g, '');
    else s = s.replace(/,/g, '');
    if (!/^-?(\d+\.?\d*|\.\d+)$/.test(s)) return NaN;
    const n = Number(s);
    return isFinite(n) ? Math.round(n * 100) / 100 : NaN;
  }
  const typeLabel = t => ({ revenue: u().typeRevenue, cogs: u().typeCogs, opex: u().typeOpex }[t]);

  /* ---------- browser downloads (replaces the host-provided save dialog) ---------- */
  S.dl = {
    save: async function (o) {
      const isBlob = typeof Blob !== 'undefined' && o.data instanceof Blob;
      const csv = /\.csv$/i.test(o.filename);
      const blob = isBlob ? o.data : new Blob([csv ? '\ufeff' + o.data : o.data], { type: csv ? 'text/csv;charset=utf-8' : 'text/plain;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = o.filename; a.style.display = 'none';
      document.body.appendChild(a); a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    }
  };

  /* ---------- storage (local only) ---------- */
  const store = {
    async saveEntry(date, doc) { S.entries[date] = doc; lsSet('dpl.entries', JSON.stringify(S.entries)); onData(); },
    async deleteEntry(date) { delete S.entries[date]; lsSet('dpl.entries', JSON.stringify(S.entries)); onData(); },
    saveCats(list) { lsSet('dpl.cats', JSON.stringify(list)); }
  };

  function seedDemo() {
    S.entries = DEMO.makeEntries(TODAY, 420, { addDays: DPL.addDays, dow: DPL.dow, parseISO: DPL.parseISO });
    S.cats = DPL.DEFAULT_CATS.map(c => Object.assign({}, c)); S.catsSig = JSON.stringify(S.cats);
    const ps = DEMO.profitShare(), bs = DEMO.balance(DPL.yearStart(TODAY));
    lsSet('dpl.entries', JSON.stringify(S.entries)); lsSet('dpl.cats', JSON.stringify(S.cats));
    lsSet('dpl.ps', JSON.stringify(ps)); lsSet('dpl.bs', JSON.stringify(bs)); lsSet('dpl.demo', window.DPL_VERSION);
    psSig = ''; bsSig = ''; S.psConfirm = '';
    applyPs(ps); applyBs(bs);
  }

  function initStore() {
    S.mode = 'local';
    let ok = lsGet('dpl.demo') === window.DPL_VERSION;
    if (ok) {
      try { const e = JSON.parse(lsGet('dpl.entries') || 'null'); if (e && typeof e === 'object') S.entries = e; else ok = false; } catch (x) { ok = false; }
    }
    if (!ok) { seedDemo(); }
    else {
      try { const c = JSON.parse(lsGet('dpl.cats') || 'null'); if (Array.isArray(c) && c.length) S.cats = c; } catch (x) { /* keep defaults */ }
      S.catsSig = JSON.stringify(S.cats);
      try { applyPs(JSON.parse(lsGet('dpl.ps') || 'null')); } catch (x) { /* keep defaults */ }
      try { applyBs(JSON.parse(lsGet('dpl.bs') || 'null')); } catch (x) { /* keep defaults */ }
    }
    S.loaded = true; onData();
  }

  function resetDemo() {
    ['dpl.entries', 'dpl.cats', 'dpl.ps', 'dpl.bs', 'dpl.demo'].forEach(lsDel);
    S.gen = null; S.resetArmed = false; S.entry.date = TODAY; S.entry.dirty = false;
    seedDemo(); renderShell(); mountTab(); toast(u().resetDone);
  }

  /* ---------- shell ---------- */
  function renderShell() {
    document.documentElement.lang = LANG;
    $('#tag').textContent = u().tagline;
    $('#demo-tag').textContent = u().demoTag;
    $('#foot').textContent = u().footer;
    $$('[data-lang]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === LANG ? 'true' : 'false'));
    $('#langbox').setAttribute('aria-label', u().language);
    const names = { dashboard: u().tabDashboard, entry: u().tabEntry, trends: u().tabTrends, profit: PS_T[LANG].tab, debrief: u().tabDebrief };
    $('#tabs').innerHTML = TABS.map(t => '<button class="tab" role="tab" data-tab="' + t + '" aria-selected="' + (t === S.tab) + '">' + h(names[t]) + '</button>').join('');
    renderBanners();
  }
  function renderBanners() {
    let html = '<div class="banner"><span>' + h(u().demoBanner) + '</span><button class="btn small" data-act="reset-demo">' + h(S.resetArmed ? u().resetConfirm : u().resetDemo) + '</button></div>';
    if (!S.canWrite) html += '<div class="banner warn"><span>' + h(u().readOnlyBanner) + '</span></div>';
    $('#banners').innerHTML = html;
  }
  function go(tab) {
    if (!TABS.includes(tab)) return;
    S.tab = tab;
    renderShell(); mountTab();
    if (location.hash !== '#' + tab) { try { location.hash = tab; } catch (e) { /* hash writes can be refused */ } }
  }
  function mountTab() {
    CHARTS.length = 0;
    if (!S.loaded) { view().innerHTML = '<div class="skel" aria-busy="true"><i></i><i></i><i></i><p>' + h(u().loading) + '</p></div>'; return; }
    if (S.tab === 'dashboard') mountDashboard();
    else if (S.tab === 'entry') mountEntry();
    else if (S.tab === 'trends') mountTrends();
    else if (S.tab === 'profit') mountProfit();
    else mountDebrief();
    drawCharts();
  }
  function onData() {
    renderBanners();
    if (!S.loaded) return;
    if (S.tab === 'entry' && $('#e-form')) refreshEntry();
    else if (S.tab === 'debrief' && $('#report')) renderReport();
    else if (S.tab === 'profit' && $('#ps-root')) refreshProfit(false);
    else mountTab();
  }

  /* ---------- charts ---------- */
  const CHARTS = [];
  function niceTicks(lo, hi, count) {
    if (hi <= lo) hi = lo + 1;
    const raw = (hi - lo) / count, mag = Math.pow(10, Math.floor(Math.log10(raw))), norm = raw / mag;
    const step = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10) * mag;
    const a = Math.floor(lo / step) * step, b = Math.ceil(hi / step) * step, t = [];
    for (let v = a; v <= b + step / 2; v += step) t.push(Math.round(v / step) * step);
    return t;
  }
  function bucketLabel(s, gran, short) {
    const d = (iso, o) => F.date(iso, o);
    if (gran === 'day') return short ? [d(s.start, { month: 'short', day: 'numeric' }), ''] : [F.dowShort(DPL.dow(s.start)), d(s.start, { month: 'short', day: 'numeric' })];
    if (gran === 'week') return short ? [d(s.start, { month: 'short', day: 'numeric' }), ''] : [d(s.start, { month: 'short', day: 'numeric' }) + '–' + d(s.end, { month: 'short', day: 'numeric' }), ''];
    if (gran === 'month') return [d(s.start, short ? { month: 'short' } : { month: 'short', year: 'numeric' }), ''];
    if (gran === 'quarter') return [(LANG === 'es' ? 'T' : 'Q') + DPL.quarterOf(s.start) + (short ? '' : ' ' + s.start.slice(0, 4)), ''];
    return [s.start.slice(0, 4), ''];
  }
  function drawChart(host, ser, gran) {
    const W = Math.max(280, Math.floor(host.clientWidth || 640)), H = W < 520 ? 240 : 300;
    const m = { l: 58, r: 8, t: 10, b: 26 }, pw = W - m.l - m.r, ph = H - m.t - m.b;
    const vals = [0]; ser.forEach(s => { if (s.days) vals.push(s.rev, s.cost, s.net); });
    const ticks = niceTicks(Math.min.apply(null, vals), Math.max.apply(null, vals), 4);
    const y0 = ticks[0], y1 = ticks[ticks.length - 1];
    const y = v => m.t + ph * (1 - (v - y0) / (y1 - y0));
    const n = ser.length, band = pw / n, bw = Math.max(2, Math.min(26, band * 0.36)), z = y(0);
    const every = Math.ceil(n / Math.max(1, Math.floor(pw / 64)));
    let grid = '', bars = '', labels = '', dots = '', path = '', last = -2;
    ticks.forEach(t => {
      const yy = y(t).toFixed(1);
      grid += '<line class="gl' + (t === 0 ? ' zero' : '') + '" x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + yy + '" y2="' + yy + '"/>';
      labels += '<text x="' + (m.l - 8) + '" y="' + (y(t) + 4).toFixed(1) + '" text-anchor="end">' + h(F.compact(t)) + '</text>';
    });
    ser.forEach((s, i) => {
      const cx = m.l + band * (i + 0.5);
      if (s.days) {
        const cls = s.partial ? ' part' : '';
        const bar = (x, v, c) => { const yy = y(v); return '<rect class="' + c + cls + '" x="' + x.toFixed(1) + '" y="' + Math.min(yy, z).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + Math.max(1, Math.abs(z - yy)).toFixed(1) + '" rx="1.5"/>'; };
        bars += bar(cx - bw - 1, s.rev, 'b-rev') + bar(cx + 1, s.cost, 'b-cost');
        path += (last === i - 1 ? ' L' : ' M') + cx.toFixed(1) + ' ' + y(s.net).toFixed(1);
        dots += '<circle class="ndot" cx="' + cx.toFixed(1) + '" cy="' + y(s.net).toFixed(1) + '" r="' + (band < 14 ? 2.2 : 3.4) + '"/>';
        last = i;
      }
      if ((n - 1 - i) % every === 0) labels += '<text x="' + cx.toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle">' + h(bucketLabel(s, gran, true)[0]) + '</text>';
    });
    const latest = ser.slice().reverse().find(s => s.days);
    const aria = u().granLong[gran] + ': ' + (latest ? u().net + ' ' + F.m0(latest.net) : u().noData);
    host.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" role="img" aria-label="' + h(aria) + '">' +
      grid + '<rect class="hov" x="0" y="' + m.t + '" width="0" height="' + ph + '"/>' + bars + (path ? '<path class="nline" d="' + path.trim() + '"/>' : '') + dots + labels +
      '<rect class="hit" x="' + m.l + '" y="' + m.t + '" width="' + pw + '" height="' + ph + '" fill="transparent"/></svg><div class="tip" hidden></div>';
    const svg = host.querySelector('svg'), tip = host.querySelector('.tip'), hov = host.querySelector('.hov');
    const hide = () => { tip.hidden = true; hov.setAttribute('width', 0); };
    const show = ev => {
      const r = svg.getBoundingClientRect(), x = (ev.clientX - r.left) * (W / r.width);
      const i = Math.floor((x - m.l) / band);
      if (i < 0 || i >= n) { hide(); return; }
      const s = ser[i], lab = bucketLabel(s, gran, false);
      hov.setAttribute('x', (m.l + band * i).toFixed(1)); hov.setAttribute('width', band.toFixed(1));
      let html = '<b>' + h(lab[0] + (lab[1] ? ' ' + lab[1] : '')) + (s.partial ? ' · ' + h(u().inProgress) : '') + '</b>';
      if (!s.days) html += '<div><em>' + h(u().noData) + '</em></div>';
      else html += '<div><em>' + h(u().revenue) + '</em><span>' + h(F.m0(s.rev)) + '</span></div><div><em>' + h(u().costs) + '</em><span>' + h(F.m0(s.cost)) + '</span></div><div><em>' + h(u().net) + '</em><span>' + h(F.acct(s.net)) + '</span></div><div><em>' + h(u().nm) + '</em><span>' + h(F.pc(s.nm)) + '</span></div>';
      tip.innerHTML = html; tip.hidden = false;
      const cx = (m.l + band * (i + 0.5)) * (r.width / W);
      tip.style.left = Math.max(0, Math.min(r.width - tip.offsetWidth, cx - tip.offsetWidth / 2)).toFixed(0) + 'px';
    };
    const hit = host.querySelector('.hit');
    hit.addEventListener('pointermove', show); hit.addEventListener('pointerdown', show); hit.addEventListener('pointerleave', hide);
  }
  function drawCharts() { CHARTS.forEach(c => { const el = $(c.sel); if (el) drawChart(el, c.ser, c.gran); }); }
  let rzTimer = 0, rzW = 0;
  window.addEventListener('resize', () => { clearTimeout(rzTimer); rzTimer = setTimeout(() => { const w = document.documentElement.clientWidth; if (w !== rzW) { rzW = w; drawCharts(); } }, 150); });
  const legend = () => '<div class="legend"><span><i class="rev"></i>' + h(u().legendRev) + '</span><span><i class="cost"></i>' + h(u().legendCost) + '</span><span><i class="net"></i>' + h(u().legendNet) + '</span></div>';

  /* ---------- dashboard ---------- */
  function mountDashboard() {
    const D = data(), cm = DPL.catMap(D.cats);
    const ms = DPL.monthStart(TODAY), me = DPL.monthEnd(TODAY);
    const cur = DPL.analyze(D.entries, cm, ms, TODAY);
    const pms = DPL.monthStart(DPL.addDays(ms, -1)), pme = DPL.monthEnd(pms);
    let pe = DPL.addDays(pms, DPL.diffDays(ms, TODAY)); if (pe > pme) pe = pme;
    const prev = DPL.analyze(D.entries, cm, pms, pe);
    const monthName = F.date(ms, { month: 'long', year: 'numeric' });
    const has = cur.days > 0;
    const kpi = (lab, val, sub) => '<div class="kpi"><div class="lab">' + h(lab) + '</div><div class="val">' + (has ? h(val) : '—') + '</div><div class="sub">' + (has ? sub : '') + '</div></div>';
    const kpis = '<div class="kpis">' +
      kpi(u().revenue, F.m0(cur.rev), chip(cur.rev, prev.days ? prev.rev : 0, false)) +
      kpi(u().gp, F.m0(cur.gp), '<span>' + h(u().gm) + ' ' + h(F.pc(cur.gm)) + '</span>' + chip(cur.gp, prev.days ? prev.gp : 0, false)) +
      kpi(u().opex, F.m0(cur.opex), chip(cur.opex, prev.days ? prev.opex : 0, true)) +
      kpi(u().net, F.acct(cur.net), '<span>' + h(u().nm) + ' ' + h(F.pc(cur.nm)) + '</span>' + chip(cur.net, prev.days ? prev.net : 0, false)) + '</div>';

    const periods = [['monthEnd', ms, me], ['quarterEnd', DPL.quarterStart(TODAY), DPL.quarterEnd(TODAY)], ['yearEnd', DPL.yearStart(TODAY), DPL.yearEnd(TODAY)]];
    const proj = periods.map(p => {
      const pj = DPL.project(D.entries, cm, p[1], p[2]);
      let body;
      if (!pj) body = '<p class="hint">' + h(u().noProj) + '</p>';
      else {
        const share = pj.total.rev > 0 ? Math.max(0, Math.min(1, pj.actual.rev / pj.total.rev)) : 0;
        body = '<div class="big' + (pj.total.net < 0 ? ' neg' : '') + '">' + h(F.acct(pj.total.net)) + '</div>' +
          '<div class="hint">' + h(u().projNet) + '</div>' +
          '<div class="row"><span>' + h(u().projRev) + '</span><b>' + h(F.m0(pj.total.rev)) + '</b></div>' +
          '<div class="row"><span>' + h(u().range) + '</span><b>' + h(F.acct(pj.rangeNet[0])) + ' – ' + h(F.acct(pj.rangeNet[1])) + '</b></div>' +
          '<div class="bar" role="img" aria-label="' + h(u().recorded + ' ' + F.pc(share)) + '"><i style="width:' + (share * 100).toFixed(1) + '%"></i></div>' +
          '<div class="foot"><span>' + h(u().recorded) + ' ' + h(F.m0(pj.actual.rev)) + '</span><span>' + h(pj.remaining ? u().daysLeft(pj.remaining) : u().periodDone) + '</span></div>' +
          (pj.low ? '<p class="hint">' + h(u().lowConf) + '</p>' : '');
      }
      return '<div class="pcol"><div class="lab">' + h(u()[p[0]]) + '</div>' + body + '</div>';
    }).join('');

    const R = DPL.buildDebrief(D.entries, D.cats, 'month', ms, me, TODAY), X = I18N.ctx(LANG, R);
    let sig = R.findings.filter(f => f.sev !== 'info').slice(0, 4);
    if (sig.length < 2) sig = sig.concat(R.findings.filter(f => f.sev === 'info').slice(0, 2 - sig.length));
    const sigHtml = R.cur.days && sig.length
      ? '<ul class="sig">' + sig.map(f => '<li><span class="pill ' + f.sev + '">' + h(sevLabel(f.sev)) + '</span><span>' + h(I18N.findingText(LANG, f, F, X)) + '</span></li>').join('') + '</ul>'
      : '<p class="hint">' + h(R.cur.days ? u().noSignals : u().noEntriesMonth) + '</p>';

    view().innerHTML =
      '<section class="sec"><div class="sec-row"><h2 class="sec-h">' + h(u().mtd) + ' · ' + h(monthName) + '</h2><span class="hint">' + h(has ? u().mtdNote : u().noEntriesMonth) + '</span></div>' + kpis + '</section>' + '<section class="sec" id="pl-sec"></section>' + '<section class="sec" id="gen-sec"></section>' +
      '<section class="sec"><div class="sec-row"><h2 class="sec-h">' + h(u().projections) + '</h2><span class="hint">' + h(u().projNote) + '</span></div><div class="proj">' + proj + '</div></section>' +
      '<section class="sec"><div class="sec-row"><h2 class="sec-h">' + h(u().last30) + '</h2><span class="hint">' + h(u().last30Note) + '</span></div><div class="panel">' + legend() + '<div class="chart" id="ch-dash"></div></div></section>' +
      '<section class="sec"><h2>' + h(u().signals) + '</h2><div class="panel">' + sigHtml + '<button class="link" data-tab="debrief">' + h(u().openDebrief) + ' →</button></div></section>';
    CHARTS.push({ sel: '#ch-dash', ser: DPL.series(D.entries, cm, 'day', 30, TODAY), gran: 'day' });
    renderPL();
  }

  /* ---------- profit & loss bar chart (dashboard) ---------- */
  const PL_PRESETS = ['mtd', 'd7', 'd30', 'lastm', 'qtd', 'ytd', 'custom'];
  function plRange(p) {
    const T = TODAY;
    if (p === 'd7') return { start: DPL.addDays(T, -6), end: T };
    if (p === 'd30') return { start: DPL.addDays(T, -29), end: T };
    if (p === 'lastm') { const s = DPL.monthStart(DPL.addDays(DPL.monthStart(T), -1)); return { start: s, end: DPL.monthEnd(s) }; }
    if (p === 'qtd') return { start: DPL.quarterStart(T), end: T };
    if (p === 'ytd') return { start: DPL.yearStart(T), end: T };
    return { start: DPL.monthStart(T), end: T };
  }
  function plState() {
    if (!S.pl) { const r = plRange('mtd'); S.pl = { preset: 'mtd', from: r.start, to: r.end }; }
    return S.pl;
  }
  function plCurrent() { const st = plState(); return st.preset === 'custom' ? { start: st.from, end: st.to } : plRange(st.preset); }
  function renderPL() {
    const sec = $('#pl-sec'); if (!sec) return;
    const st = plState(), L = u();
    const names = { mtd: L.plMtd, d7: L.plD7, d30: L.plD30, lastm: L.plLastM, qtd: L.plQtd, ytd: L.plYtd, custom: L.plCustom };
    const titles = { mtd: L.mtd, qtd: L.plQtdT, ytd: L.plYtdT };
    sec.innerHTML =
      '<div class="sec-row"><h2 class="sec-h">' + h(L.plTitle) + '</h2><span class="hint" id="pl-sub"></span></div>' +
      '<div class="panel"><div class="plctl"><div class="seg" role="group" aria-label="' + h(L.plRange) + '">' +
      PL_PRESETS.map(p => '<button data-plp="' + p + '" aria-pressed="' + (p === st.preset) + '"' + (titles[p] ? ' title="' + h(titles[p]) + '"' : '') + '>' + h(names[p]) + '</button>').join('') + '</div>' +
      '<div class="dcustom" id="pl-custom"' + (st.preset === 'custom' ? '' : ' hidden') + '><label for="pl-from">' + h(L.from) + '<input type="date" id="pl-from" value="' + st.from + '"></label><label for="pl-to">' + h(L.to) + '<input type="date" id="pl-to" value="' + st.to + '"></label></div><button type="button" class="btn primary" data-act="gen" title="' + h(BS_T[LANG].genTitle) + '">' + h(BS_T[LANG].gen) + '</button></div>' +
      '<div class="plsum" id="pl-sum"></div><div class="legend" id="pl-leg"></div><div class="chart" id="ch-pl"></div></div>';
    drawPL();
    renderGen();
  }
  let plW = 0;
  function drawPL() {
    const host = $('#ch-pl'); if (!host) return;
    const L = u(), D = data(), cm = DPL.catMap(D.cats), rg = plCurrent();
    const a = DPL.analyze(D.entries, cm, rg.start, rg.end);
    $('#pl-sub').textContent = (rg.start === rg.end ? F.date(rg.start) : F.date(rg.start) + ' – ' + F.date(rg.end)) + ' · ' + L.plDays(a.days, a.span);
    const sum = $('#pl-sum'), leg = $('#pl-leg');
    if (!a.days) {
      sum.innerHTML = ''; leg.innerHTML = '';
      host.innerHTML = '<p class="hint plempty">' + h(L.plEmpty) + '</p>'; plW = host.clientWidth; return;
    }
    const loss = a.net < 0;
    sum.innerHTML = '<span class="pill ' + (loss ? 'bad' : 'good') + '">' + h(loss ? L.plLoss : L.plProfit) + '</span><span class="big">' + h(F.acct(a.net)) + '</span><span class="hint">' + h(L.nm) + ' ' + h(F.pc(a.nm)) + '</span><span class="plutil" title="' + h(L.plUtilNote) + '"><span class="hint">' + h(L.plUtil) + '</span><b>' + h(a.rev > 0 ? F.pc(a.cogs / a.rev) : '—') + '</b><span class="hint">' + h(L.plOfRev) + '</span></span>';
    leg.innerHTML = '<span><i class="rev"></i>' + h(L.plLegInc) + '</span><span><i class="cost"></i>' + h(L.plLegCost) + '</span><span><i class="' + (loss ? 'net-bad' : 'net-box') + '"></i>' + h(loss ? L.plLoss : L.plProfit) + '</span>';
    const rows = [
      { label: L.revenue, v: a.rev, cls: 'b-rev', fmt: F.m0 },
      { label: L.cogs, v: a.cogs, cls: 'b-cost', fmt: F.m0, pct: true },
      { label: L.gp, v: a.gp, cls: 'b-rev', fmt: F.acct },
      { label: L.opex, v: a.opex, cls: 'b-cost', fmt: F.m0 },
      { label: loss ? L.plLoss : L.plProfit, v: a.net, cls: loss ? 'b-loss' : 'b-net', fmt: F.acct, key: true }
    ];
    const W = Math.max(280, Math.floor(host.clientWidth || 640)), rowH = 56, bh = 22, H = rows.length * rowH + 4;
    rows.forEach(r => { r.txt = r.fmt(r.v) + (r.pct && a.rev > 0 ? ' · ' + F.pc(a.cogs / a.rev) : ''); r.tw = r.txt.length * 7.4 + 12; });
    const vals = rows.map(r => r.v), lo = Math.min(0, Math.min.apply(null, vals)), hi = Math.max(0, Math.max.apply(null, vals));
    const padL = lo < 0 ? Math.max.apply(null, rows.filter(r => r.v < 0).map(r => r.tw)) : 4;
    const padR = hi > 0 ? Math.max.apply(null, rows.filter(r => r.v > 0).map(r => r.tw)) : 4;
    const avail = Math.max(40, W - padL - padR), span = (hi - lo) || 1, k = avail / span, x0 = padL + (-lo) * k;
    let g = '';
    rows.forEach((r, i) => {
      const top = 4 + i * rowH, by = top + 22, w = Math.abs(r.v) * k, x1 = r.v < 0 ? x0 - w : x0 + w;
      let bar = '';
      if (w >= 0.5) {
        const rad = Math.min(4, w / 2);
        bar = r.v >= 0
          ? 'M' + x0.toFixed(1) + ' ' + by + 'H' + (x1 - rad).toFixed(1) + 'A' + rad + ' ' + rad + ' 0 0 1 ' + x1.toFixed(1) + ' ' + (by + rad) + 'V' + (by + bh - rad) + 'A' + rad + ' ' + rad + ' 0 0 1 ' + (x1 - rad).toFixed(1) + ' ' + (by + bh) + 'H' + x0.toFixed(1) + 'Z'
          : 'M' + x0.toFixed(1) + ' ' + by + 'H' + (x1 + rad).toFixed(1) + 'A' + rad + ' ' + rad + ' 0 0 0 ' + x1.toFixed(1) + ' ' + (by + rad) + 'V' + (by + bh - rad) + 'A' + rad + ' ' + rad + ' 0 0 0 ' + (x1 + rad).toFixed(1) + ' ' + (by + bh) + 'H' + x0.toFixed(1) + 'Z';
      }
      const tx = r.v < 0 ? x1 - 8 : x1 + 8, anchor = r.v < 0 ? 'end' : 'start';
      g += '<g class="plrow" data-i="' + i + '" tabindex="0" role="img" aria-label="' + h(r.label + ': ' + r.txt) + '"><rect class="rowhit" x="0" y="' + top + '" width="' + W + '" height="' + (rowH - 4) + '" rx="6"/>' +
        '<text class="rl" x="4" y="' + (top + 15) + '">' + h(r.label) + '</text>' +
        (bar ? '<path class="' + r.cls + '" d="' + bar + '"/>' : '') +
        '<text class="rv' + (r.key ? ' key' : '') + '" x="' + tx.toFixed(1) + '" y="' + (by + 15.5) + '" text-anchor="' + anchor + '">' + h(r.txt) + '</text></g>';
    });
    const base = '<line class="gl zero" x1="' + x0.toFixed(1) + '" x2="' + x0.toFixed(1) + '" y1="4" y2="' + (H - 4) + '"/>';
    const tbl = '<table class="plsr"><caption>' + h(L.plTable) + '</caption><tbody>' + rows.map(r => '<tr><th scope="row">' + h(r.label) + '</th><td>' + h(r.txt) + '</td><td>' + (a.rev > 0 ? h(F.pc(r.v / a.rev) + ' ' + L.plOfRev) : '') + '</td></tr>').join('') + '</tbody></table>';
    host.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" role="group" aria-label="' + h(L.plTitle) + '">' + base + g + '</svg><div class="tip" hidden></div>' + tbl;
    plW = host.clientWidth;
    const svg = host.querySelector('svg'), tip = host.querySelector('.tip');
    const showTip = (el) => {
      const r = rows[+el.dataset.i], rr = svg.getBoundingClientRect(), sc = rr.width / W;
      tip.innerHTML = '<b>' + h(r.label) + '</b><div><em>' + h(rg.start === rg.end ? F.date(rg.start) : F.date(rg.start, { month: 'short', day: 'numeric' }) + ' – ' + F.date(rg.end, { month: 'short', day: 'numeric' })) + '</em><span>' + h(r.txt) + '</span></div>' + (a.rev > 0 ? '<div><em>' + h(L.plOfRev) + '</em><span>' + h(F.pc(r.v / a.rev)) + '</span></div>' : '');
      tip.hidden = false;
      const top = (4 + (+el.dataset.i) * rowH) * sc;
      tip.style.top = Math.max(0, top + (rowH * sc) - 4) + 'px';
      tip.style.left = Math.max(0, Math.min(rr.width - tip.offsetWidth, (x0 + (r.v < 0 ? -1 : 1) * Math.abs(r.v) * k / 2) * sc - tip.offsetWidth / 2)).toFixed(0) + 'px';
    };
    $$('.plrow', svg).forEach(el => {
      el.addEventListener('pointermove', () => showTip(el)); el.addEventListener('pointerdown', () => showTip(el));
      el.addEventListener('pointerleave', () => { tip.hidden = true; });
      el.addEventListener('focus', () => showTip(el)); el.addEventListener('blur', () => { tip.hidden = true; });
    });
  }
  document.addEventListener('click', ev => {
    const b = ev.target.closest && ev.target.closest('[data-plp]'); if (!b) return;
    const st = plState(), p = b.dataset.plp;
    if (p === 'custom' && st.preset !== 'custom') { const r = plCurrent(); st.from = r.start; st.to = r.end; }
    st.preset = p; renderPL();
  });
  document.addEventListener('change', ev => {
    const t = ev.target;
    if ((t.id !== 'pl-from' && t.id !== 'pl-to') || !/^\d{4}-\d{2}-\d{2}$/.test(t.value)) return;
    const st = plState();
    if (t.id === 'pl-from') { st.from = t.value; if (st.to < st.from) st.to = st.from; } else { st.to = t.value; if (st.from > st.to) st.from = st.to; }
    $('#pl-from').value = st.from; $('#pl-to').value = st.to; drawPL();
  });
  let plRz = 0;
  window.addEventListener('resize', () => { clearTimeout(plRz); plRz = setTimeout(() => { const el = $('#ch-pl'); if (el && el.clientWidth !== plW) drawPL(); }, 150); });

  /* ---------- trends ---------- */
  const CHART_N = { day: 30, week: 12, month: 12, quarter: 8, year: 5 };
  const TABLE_N = { day: 14, week: 12, month: 12, quarter: 8, year: 5 };
  function grans() { return '<div class="seg" role="group" aria-label="' + h(u().view) + '">' + DPL.GRANS.map(g => '<button data-gran="' + g + '" aria-pressed="' + (g === S.gran) + '">' + h(u().gran[g]) + '</button>').join('') + '</div>'; }
  function mountTrends() {
    const D = data();
    view().innerHTML =
      '<section class="sec"><div class="ctl"><span class="hint">' + h(u().view) + '</span>' + grans() + '<span class="grow"></span><button class="btn" data-act="export-csv">' + h(u().exportCsv) + '</button></div></section>' +
      '<section class="sec"><div class="panel">' + legend() + '<div class="chart" id="ch-trend"></div></div></section>' +
      '<section class="sec"><div class="sec-row"><h2 class="sec-h">' + h(u().statement) + ' · ' + h(u().granLong[S.gran]) + '</h2><span class="hint">' + h(u().statementNote) + '</span></div><div class="tbl-wrap" id="stmt"></div></section>';
    const cm = DPL.catMap(D.cats), ser = DPL.series(D.entries, cm, S.gran, CHART_N[S.gran], TODAY);
    CHARTS.push({ sel: '#ch-trend', ser, gran: S.gran });
    $('#stmt').innerHTML = stmtTable(ser.slice(-TABLE_N[S.gran]), D.cats, S.gran);
    const w = $('#stmt'); w.scrollLeft = w.scrollWidth;
  }
  function stmtTable(ser, cats, gran) {
    const showCat = c => !c.archived || ser.some(s => s.days && (s.byCat[c.id] || 0) !== 0);
    const cell = (s, fn, cls) => s.days ? '<td' + (cls ? ' class="' + cls(s) + '"' : '') + '>' + fn(s) + '</td>' : '<td class="empty">—</td>';
    const row = (label, fn, rowCls, cellCls, ind) => '<tr class="' + (rowCls || '') + '"><th class="lbl' + (ind ? ' ind' : '') + '" scope="row">' + h(label) + '</th>' + ser.map(s => cell(s, fn, cellCls)).join('') + '</tr>';
    const sec = label => '<tr class="sh"><th class="lbl" scope="row">' + h(label) + '</th>' + ser.map(() => '<td></td>').join('') + '</tr>';
    const negCls = fn => s => fn(s) < 0 ? 'neg' : '';
    const catRows = type => cats.filter(c => c.type === type && showCat(c)).map(c => row(F.cat(c.id) + (c.archived ? ' (' + u().archived.toLowerCase() + ')' : ''), s => F.acct(s.byCat[c.id] || 0), '', null, true)).join('');
    const head = '<tr><th class="lbl"></th>' + ser.map(s => { const l = bucketLabel(s, gran, false); return '<th>' + h(l[0]) + (l[1] ? '<small>' + h(l[1]) + '</small>' : '') + (s.partial ? '<small>' + h(u().inProgress) + '</small>' : '') + '</th>'; }).join('') + '</tr>';
    const chg = ser.map((s, i) => { const p = ser[i - 1]; if (!i || !s.days || !p.days || !p.rev || s.partial) return '<td class="empty">—</td>'; const v = (s.rev - p.rev) / Math.abs(p.rev); return '<td class="' + (v >= 0 ? 'pos' : 'neg') + '">' + h(F.pcs(v)) + '</td>'; }).join('');
    const body =
      sec(u().revenue) + catRows('revenue') + row(u().totalRev, s => F.acct(s.rev), 'sub') +
      '<tr class="ratio"><th class="lbl" scope="row">' + h(u().revChange) + '</th>' + chg + '</tr>' +
      sec(u().cogs) + catRows('cogs') + row(u().totalCogs, s => F.acct(s.cogs), 'sub') +
      row(u().gp, s => F.acct(s.gp), 'sub', negCls(s => s.gp)) + row(u().gm, s => F.pc(s.gm), 'ratio') +
      sec(u().opex) + catRows('opex') + row(u().totalOpex, s => F.acct(s.opex), 'sub') +
      row(u().net, s => F.acct(s.net), 'key', negCls(s => s.net)) + row(u().nm, s => F.pc(s.nm), 'ratio');
    return '<table class="stmt"><thead>' + head + '</thead><tbody>' + body + '</tbody></table>';
  }
  function csvOf(ser, cats, gran) {
    const q = x => '"' + String(x).replace(/"/g, '""') + '"';
    const head = ['start', 'end'].concat(cats.map(c => q(F.cat(c.id))), [q(u().totalRev), q(u().totalCogs), q(u().gp), q(u().totalOpex), q(u().net)]);
    const r2 = x => (Math.round(x * 100) / 100).toFixed(2);
    const rows = ser.filter(s => s.days).map(s => [s.start, s.end].concat(cats.map(c => r2(s.byCat[c.id] || 0)), [r2(s.rev), r2(s.cogs), r2(s.gp), r2(s.opex), r2(s.net)]).join(','));
    return [head.join(',')].concat(rows).join('\n');
  }
  async function saveFile(name, text, okMsg) {
    try { await S.dl.save({ filename: name, data: text }); toast(okMsg); }
    catch (e) { toast(u().exportFail); }
  }

  /* ---------- daily entry ---------- */
  const cmap = () => DPL.catMap(S.cats);
  function mountEntry() {
    view().innerHTML =
      '<section class="sec"><div class="datebar">' +
      '<button class="btn icon" data-act="e-prev" aria-label="' + h(u().prevDay) + '">‹</button>' +
      '<input type="date" id="e-date" value="' + S.entry.date + '" aria-label="' + h(u().date) + '">' +
      '<button class="btn icon" data-act="e-next" aria-label="' + h(u().nextDay) + '">›</button>' +
      '<button class="btn" data-act="e-today">' + h(u().today) + '</button><span class="status" id="e-status"></span></div>' +
      '<form id="e-form" class="panel entry" autocomplete="off" novalidate><div id="e-groups"></div>' +
      '<div class="fld"><label for="e-note">' + h(u().note) + '</label><textarea id="e-note" rows="2" maxlength="500" placeholder="' + h(u().notePh) + '"></textarea></div>' +
      '<div class="sumstrip" id="e-sum"></div><div class="actions" id="e-actions"></div></form></section>' +
      '<section class="sec"><h2>' + h(u().recent) + '</h2><div id="e-recent"></div></section>' +
      '<section class="sec"><details class="panel manage" id="e-manage"><summary>' + h(u().manage) + '</summary><div id="e-manage-body"></div></details></section>';
    buildGroups(); loadForm(); renderRecent(); renderManage();
    S.formCatsSig = S.catsSig;
  }
  function buildGroups() {
    const types = [['revenue', u().revenue], ['cogs', u().cogs], ['opex', u().opex]];
    $('#e-groups').innerHTML = types.map(t => {
      const cs = S.cats.filter(c => c.type === t[0] && !c.archived);
      const fields = cs.map(c => '<div class="fld"><label for="f-' + c.id + '">' + h(F.cat(c.id)) + '</label><div class="amt"><span aria-hidden="true">$</span><input id="f-' + c.id + '" data-cat="' + c.id + '" inputmode="decimal" placeholder="0.00"></div></div>').join('');
      return '<fieldset class="grp"><legend>' + h(t[1]) + '</legend><div class="fields">' + (fields || '<p class="hint">—</p>') + '</div></fieldset>';
    }).join('');
  }
  function loadForm() {
    const e = S.entries[S.entry.date];
    $$('#e-groups input').forEach(i => {
      const v = e && e.v ? e.v[i.dataset.cat] : undefined;
      i.value = (v === undefined || v === null) ? '' : String(v);
      i.closest('.amt').classList.remove('bad');
    });
    $('#e-note').value = (e && e.note) || '';
    S.entry.dirty = false; S.entry.confirmDel = false;
    updateStatus(); updateSum(); renderActions();
  }
  function rebuildForm() {
    const vals = {}; $$('#e-groups input').forEach(i => { vals[i.dataset.cat] = i.value; });
    buildGroups();
    $$('#e-groups input').forEach(i => { if (vals[i.dataset.cat] !== undefined) i.value = vals[i.dataset.cat]; });
    updateSum();
  }
  function updateStatus() {
    const exists = !!S.entries[S.entry.date];
    $('#e-status').innerHTML = '<strong>' + h(F.date(S.entry.date, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })) + '</strong><span class="chip ' + (exists ? 'accent' : '') + '">' + h(exists ? u().savedDay : u().newDay) + '</span><span class="chip mono" title="Internal ID">' + h('CQ-' + S.entry.date) + '</span>';
    if (S.entry.date === $('#e-date').value) return;
    $('#e-date').value = S.entry.date;
  }
  function formTotals() {
    const cm = cmap(); let rev = 0, cogs = 0, opex = 0;
    const add = (c, v) => { if (c.type === 'revenue') rev += v; else if (c.type === 'cogs') cogs += v; else opex += v; };
    $$('#e-groups input').forEach(i => { let v = parseAmt(i.value); if (typeof v !== 'number' || !isFinite(v)) v = 0; add(cm[i.dataset.cat], v); });
    const e = S.entries[S.entry.date];
    if (e && e.v) for (const id in e.v) { const c = cm[id]; if (c && c.archived && isFinite(Number(e.v[id]))) add(c, Number(e.v[id])); }
    return { rev, cogs, opex, gp: rev - cogs, net: rev - cogs - opex };
  }
  function updateSum() {
    const t = formTotals(), cell = (l, v, neg) => '<div><small>' + h(l) + '</small><b' + (neg && v < 0 ? ' class="neg"' : '') + '>' + h(F.acct(v)) + '</b></div>';
    $('#e-sum').innerHTML = cell(u().totalRev, t.rev) + cell(u().totalCogs, t.cogs) + cell(u().gp, t.gp, true) + cell(u().totalOpex, t.opex) + cell(u().dayNet, t.net, true);
  }
  function renderActions() {
    const exists = !!S.entries[S.entry.date], dis = S.entry.saving || !S.canWrite ? ' disabled' : '';
    let del = '';
    if (exists) del = S.entry.confirmDel
      ? '<span class="confirm"><span>' + h(u().delConfirm) + '</span><button type="button" class="btn danger small" data-act="e-del-yes"' + dis + '>' + h(u().delYes) + '</button><button type="button" class="btn small ghost" data-act="e-del-no">' + h(u().cancel) + '</button></span>'
      : '<button type="button" class="btn danger" data-act="e-del"' + dis + '>' + h(u().del) + '</button>';
    $('#e-actions').innerHTML = '<button type="submit" class="btn primary"' + dis + '>' + h(S.entry.saving ? u().saving : u().save) + '</button>' +
      '<button type="button" class="btn" data-act="e-copy"' + dis + '>' + h(u().copyPrev) + '</button>' +
      '<button type="button" class="btn" data-act="e-closed" title="' + h(u().closedHint) + '"' + dis + '>' + h(u().markClosed) + '</button><span class="sp"></span>' + del;
  }
  function renderRecent() {
    const el = $('#e-recent'), dates = Object.keys(S.entries).sort().reverse().slice(0, 14);
    if (!dates.length) { el.innerHTML = '<p class="hint">' + h(u().noRecent) + '</p>'; return; }
    const cm = cmap();
    el.innerHTML = '<div class="tbl-wrap"><table class="stmt rec"><thead><tr><th class="lbl">' + h(u().date) + '</th><th>' + h(u().revenue) + '</th><th>' + h(u().costs) + '</th><th>' + h(u().net) + '</th><th></th></tr></thead><tbody>' +
      dates.map(d => { const t = DPL.entryTotals(S.entries[d], cm), net = t.rev - t.cogs - t.opex; return '<tr' + (d === S.entry.date ? ' class="cur"' : '') + '><th class="lbl" scope="row">' + h(F.date(d, { weekday: 'short', month: 'short', day: 'numeric' })) + '</th><td>' + h(F.m0(t.rev)) + '</td><td>' + h(F.m0(t.cogs + t.opex)) + '</td><td class="' + (net < 0 ? 'neg' : '') + '">' + h(F.acct(net)) + '</td><td><button class="btn small ghost" data-act="e-edit" data-date="' + d + '">' + h(u().edit) + '</button></td></tr>'; }).join('') +
      '</tbody></table></div>';
  }
  function renderManage() {
    const rows = S.cats.map(c => '<div class="mrow' + (c.archived ? ' arch' : '') + '"><span class="tp tp-' + c.type + '">' + h(typeLabel(c.type)) + '</span><input type="text" class="mname" data-id="' + c.id + '" maxlength="60" value="' + h(F.cat(c.id)) + '" aria-label="' + h(u().lineName) + '"' + (c.archived ? ' disabled' : '') + '><button type="button" class="btn small ghost" data-act="m-arch" data-id="' + c.id + '">' + h(c.archived ? u().restore : u().archive) + '</button></div>').join('');
    $('#e-manage-body').innerHTML = '<p class="hint">' + h(u().manageNote) + '</p><div class="mlist">' + rows + '</div>' +
      '<div class="madd"><div class="fld"><label for="m-name">' + h(u().lineName) + '</label><input type="text" id="m-name" maxlength="60"></div>' +
      '<div class="fld"><label for="m-type">' + h(u().lineType) + '</label><select id="m-type"><option value="revenue">' + h(u().typeRevenue) + '</option><option value="cogs">' + h(u().typeCogs) + '</option><option value="opex" selected>' + h(u().typeOpex) + '</option></select></div>' +
      '<button type="button" class="btn" data-act="m-add">' + h(u().addLine) + '</button></div>';
  }
  function refreshEntry() {
    if (S.formCatsSig !== S.catsSig) { rebuildForm(); renderManage(); S.formCatsSig = S.catsSig; }
    renderRecent(); updateStatus();
    if (!S.entry.dirty) { const keep = S.entry.confirmDel; loadForm(); S.entry.confirmDel = keep; renderActions(); } else renderActions();
  }
  function setDate(d) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return;
    if (S.entry.dirty) toast(u().discarded);
    S.entry.date = d; loadForm(); renderRecent();
  }
  async function onSave(closed) {
    if (S.entry.saving) return;
    if (!S.canWrite) { toast(u().noWrite); return; }
    const cm = cmap(), v = {}; let bad = false;
    $$('#e-groups input').forEach(i => {
      const box = i.closest('.amt'); box.classList.remove('bad');
      if (closed) { v[i.dataset.cat] = 0; i.value = '0'; return; }
      const n = parseAmt(i.value);
      if (Number.isNaN(n)) { bad = true; box.classList.add('bad'); } else if (n !== null) v[i.dataset.cat] = n;
    });
    if (bad) { toast(u().invalid); return; }
    const old = S.entries[S.entry.date];
    if (old && old.v) for (const id in old.v) { if (!cm[id] || cm[id].archived) v[id] = old.v[id]; }
    const date = S.entry.date, doc = { date, ref: 'CQ-' + date, v, note: $('#e-note').value.trim(), at: new Date().toISOString() };
    S.entry.saving = true; renderActions();
    try { await store.saveEntry(date, doc); S.entry.dirty = false; toast(u().saved); }
    catch (e) { toast(u().saveFail); }
    S.entry.saving = false;
    if ($('#e-form')) { updateSum(); renderActions(); updateStatus(); renderRecent(); }
  }
  async function onDelete() {
    if (S.entry.saving || !S.canWrite) return;
    S.entry.saving = true; renderActions();
    try { await store.deleteEntry(S.entry.date); toast(u().saved); S.entry.confirmDel = false; }
    catch (e) { toast(u().saveFail); }
    S.entry.saving = false;
    if ($('#e-form')) { S.entry.dirty = false; loadForm(); renderRecent(); }
  }
  function copyLast() {
    const prev = Object.keys(S.entries).filter(d => d < S.entry.date).sort().pop();
    if (!prev) { toast(u().copyPrevNone); return; }
    const v = S.entries[prev].v || {};
    $$('#e-groups input').forEach(i => { const x = v[i.dataset.cat]; i.value = x === undefined || x === null ? '' : String(x); });
    S.entry.dirty = true; updateSum();
  }
  function commitCats(list) {
    S.cats = list; S.catsSig = JSON.stringify(list); S.formCatsSig = S.catsSig;
    store.saveCats(list);
    rebuildForm(); renderManage(); renderRecent();
  }

  /* ---------- debrief ---------- */
  function mountDebrief() {
    const presets = [['day', u().presetDay], ['week', u().presetWeek], ['month', u().presetMonth], ['custom', u().presetCustom]];
    view().innerHTML = '<section class="sec"><div class="dctl"><div class="seg" role="group" aria-label="' + h(u().tabDebrief) + '">' +
      presets.map(p => '<button data-preset="' + p[0] + '" aria-pressed="' + (S.deb.preset === p[0]) + '">' + h(p[1]) + '</button>').join('') + '</div>' +
      '<div class="dstep" id="d-step"><button class="btn icon" data-act="d-prev" aria-label="' + h(u().prev) + '">‹</button><input type="date" id="d-anchor" value="' + S.deb.anchor + '" aria-label="' + h(u().anchor) + '"><button class="btn icon" data-act="d-next" aria-label="' + h(u().next) + '">›</button></div>' +
      '<div class="dcustom" id="d-custom"><label for="d-from">' + h(u().from) + '<input type="date" id="d-from" value="' + S.deb.from + '"></label><label for="d-to">' + h(u().to) + '<input type="date" id="d-to" value="' + S.deb.to + '"></label></div></div></section><div id="report"></div>';
    syncDebriefControls(); renderReport();
  }
  function syncDebriefControls() {
    const custom = S.deb.preset === 'custom';
    $('#d-step').hidden = custom; $('#d-custom').hidden = !custom;
    $$('[data-preset]').forEach(b => b.setAttribute('aria-pressed', b.dataset.preset === S.deb.preset ? 'true' : 'false'));
    $('#d-anchor').value = S.deb.anchor;
  }
  function periodTitle(preset, rg) {
    if (preset === 'day') return F.date(rg.start, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
    if (preset === 'month') return F.date(rg.start, { month: 'long', year: 'numeric' });
    return F.date(rg.start) + ' – ' + F.date(rg.end);
  }
  function renderReport() {
    const el = $('#report'); if (!el) return;
    const D = data(), d = S.deb, rg = DPL.periodRange(d.preset, d.anchor, d.from, d.to);
    const R = DPL.buildDebrief(D.entries, D.cats, d.preset, rg.start, rg.end, TODAY), X = I18N.ctx(LANG, R);
    const title = periodTitle(d.preset, rg);
    const rangeLabel = rg.start === rg.end ? F.date(rg.start) : F.date(rg.start) + ' – ' + F.date(rg.end);
    S.lastR = R;
    const head = '<div class="rhead"><div><div class="eyebrow">' + h(u().eyebrow[X.kind]) + '</div><h2>' + h(title) + '</h2>' +
      (d.preset === 'month' || d.preset === 'week' || d.preset === 'custom' ? '<p class="cover">' + h(rangeLabel) + '</p>' : '') + '</div>';
    if (!R.cur.days) {
      S.lastText = '';
      el.innerHTML = '<article class="report">' + head + '</div><div class="empty"><b>' + h(u().emptyDebrief) + '</b>' + h(u().emptyDebriefHint) + '</div></article>';
      return;
    }
    S.lastText = I18N.reportToText(LANG, R, F, u().eyebrow[X.kind] + ': ' + title, rangeLabel);
    S.lastTitle = title; S.lastRange = rg;
    const act = '<div class="ract"><button class="btn" data-act="copy-debrief">' + h(u().copyDebrief) + '</button><button class="btn" data-act="save-debrief">' + h(u().saveFile) + '</button></div></div>';
    const cov = '<p class="cover">' + h(u().coverage(R.cur.days, R.expected || R.cur.days)) + (R.prev ? ' · ' + h(u().compared) + ': ' + h(X.prev) + ' (' + h(F.date(R.prevRange.start, { month: 'short', day: 'numeric' }) + (R.prevRange.end !== R.prevRange.start ? ' – ' + F.date(R.prevRange.end, { month: 'short', day: 'numeric' }) : '')) + ')' : '') + '</p>';
    const rows = [['rev', u().revenue, false], ['cogs', u().cogs, true], ['gp', u().gp, false], ['opex', u().opex, true], ['net', u().net, false]];
    const mk = rows.map(r => {
      const c = R.cmp[r[0]], good = r[2] ? c.pct <= 0 : c.pct >= 0;
      return '<tr' + (r[0] === 'net' ? ' class="key"' : '') + '><th scope="row">' + h(r[1]) + '</th><td>' + h(F.acct(c.cur)) + '</td>' + (R.prev ? '<td>' + h(F.acct(c.prev)) + '</td><td>' + (c.pct === null ? '—' : '<span class="' + (good ? 'pos' : 'neg') + '">' + h(F.pcs(c.pct)) + '</span>') + '</td>' : '') + '</tr>';
    }).join('');
    const pts = (a, b) => (a === null || b === null) ? '—' : '<span class="' + (a - b >= 0 ? 'pos' : 'neg') + '">' + h(F.pts((a - b) * 100)) + '</span>';
    const mg = [['gm', u().gm], ['nm', u().nm]].map(r => '<tr><th scope="row">' + h(r[1]) + '</th><td>' + h(F.pc(R.cmp[r[0]].cur)) + '</td>' + (R.prev ? '<td>' + h(F.pc(R.cmp[r[0]].prev)) + '</td><td>' + pts(R.cmp[r[0]].cur, R.cmp[r[0]].prev) + '</td>' : '') + '</tr>').join('');
    const th = '<tr><th></th><th>' + h(u().thisPeriod) + (R.pace ? '<small>' + h(u().perDay) + '</small>' : '') + '</th>' + (R.prev ? '<th>' + h(X.prev) + (R.pace ? '<small>' + h(u().perDay) + '</small>' : '') + '</th><th>' + h(u().change) + '</th>' : '') + '</tr>';
    const findings = R.findings.map(f => '<li><span class="pill ' + f.sev + '">' + h(sevLabel(f.sev)) + '</span><span>' + h(I18N.findingText(LANG, f, F, X)) + '</span></li>').join('');
    const outlook = R.proj ? '<h3>' + h(u().outlook) + '</h3><p class="body">' + h(I18N.outlookText(LANG, R, F)) + (R.proj.low ? ' ' + h(u().lowConfShort) : '') + '</p>' : '';
    const recs = R.recs.map(r => '<li>' + h(I18N.recText(LANG, r, F, X)) + '</li>').join('');
    el.innerHTML = '<article class="report">' + head + act + cov +
      '<p class="headline">' + h(I18N.headText(LANG, R, F, X)) + '</p>' +
      '<h3>' + h(u().keyNumbers) + '</h3><div class="kn-wrap"><table class="kn"><thead>' + th + '</thead><tbody>' + mk + mg + '</tbody></table></div>' + (R.pace ? '<p class="hint" style="margin-top:8px">' + h(u().perDayNote) + '</p>' : '') +
      '<h3>' + h(u().happened) + '</h3><ul class="fl">' + findings + '</ul>' + outlook +
      '<h3>' + h(u().recs) + '</h3><ol class="recs">' + recs + '</ol><textarea id="copybox" class="copybox" readonly hidden rows="8" aria-label="' + h(u().copyDebrief) + '"></textarea></article>';
  }
  async function copyDebrief() {
    if (!S.lastText) return;
    try { await navigator.clipboard.writeText(S.lastText); toast(u().copied); return; } catch (e) { /* fall through to manual copy */ }
    const box = $('#copybox'); if (!box) return;
    box.hidden = false; box.value = S.lastText; box.focus(); box.select(); toast(u().copyFail);
  }

  /* ---------- profit share: distance to break-even and employee pool ---------- */
  const PS_T = {
    en: {
      tab: 'Profit share', secBreak: 'How close to profitable', secShare: 'Profit share', period: 'Period',
      shareNote: 'Paid from net profit after all expenses',
      periods: { month: 'Month to date', quarter: 'Quarter to date', year: 'Year to date' },
      noEntries: 'No entries recorded in this period yet. Add daily entries to see how close you are.',
      profitable: a => 'Profitable: ' + a + ' above break-even',
      covered: (p, g) => p + ' of costs covered, ' + g + ' to go',
      revenue: 'Revenue', costs: 'Costs (goods + operating)', net: 'Net profit', toGo: 'To break even', above: 'Above break-even',
      breakEven: 'Break-even',
      paceOk: a => 'The last 14 days averaged ' + a + ' a day in net profit.',
      paceUp: (a, n, d) => 'The last 14 days averaged ' + a + ' a day. At that pace the gap closes in about ' + n + (n === 1 ? ' day' : ' days') + ', around ' + d + '.',
      paceDown: a => 'The last 14 days averaged ' + a + ' a day, so the gap is not closing at this pace.',
      projPos: (a, lo, hi) => 'Projected to finish the period ' + a + ' above break-even (range ' + lo + ' to ' + hi + ').',
      projNeg: (a, lo, hi) => 'Projected to finish the period ' + a + ' short of break-even (range ' + lo + ' to ' + hi + ').',
      noProj: 'Not enough recent entries to project the period end.',
      chartTitle: 'Cumulative net profit', lgNet: 'Net to date', lgProj: 'Projected to period end',
      lblPct: 'Profit share pool', pctHint: 'of net profit after all expenses. Only paid when the period is profitable. Split equally among eligible employees.',
      addLabel: 'Add employee', addPh: 'Employee name', add: 'Add',
      kNet: 'Net profit to date', kPool: 'Profit-share pool', kPer: 'Per eligible employee', kKeep: 'Kept by the business',
      poolSub: p => p + '% of net profit', eligCount: (n, m) => n + ' of ' + m + ' eligible',
      noPool: 'No pool yet: net profit is not positive in this period.',
      rosterH: 'Employees', all: 'All eligible', none: 'None eligible',
      toDate: 'To date', projected: 'Projected', eligible: 'Eligible', notEligible: 'Not eligible',
      remove: 'Remove', confirmRemove: 'Confirm remove',
      emptyT: 'No employees yet', emptyB: 'Add the people who take part in profit share, then switch each one on or off.',
      noEligible: 'No one is marked eligible, so the pool is not allocated.',
      totalOut: 'Distributed to date', totalProj: 'Projected at period end',
      eligibleFor: n => 'Eligible for profit share: ' + n
    },
    es: {
      tab: 'Reparto de utilidades', secBreak: 'Qué tan cerca de la utilidad', secShare: 'Reparto de utilidades', period: 'Período',
      shareNote: 'Se paga de la utilidad neta después de todos los gastos',
      periods: { month: 'Mes a la fecha', quarter: 'Trimestre a la fecha', year: 'Año a la fecha' },
      noEntries: 'Aún no hay registros en este período. Agregue registros diarios para ver qué tan cerca está.',
      profitable: a => 'Con utilidad: ' + a + ' sobre el punto de equilibrio',
      covered: (p, g) => p + ' de los costos cubiertos, faltan ' + g,
      revenue: 'Ingresos', costs: 'Costos (insumos + operación)', net: 'Utilidad neta', toGo: 'Para el equilibrio', above: 'Sobre el equilibrio',
      breakEven: 'Equilibrio',
      paceOk: a => 'Los últimos 14 días promediaron ' + a + ' diarios de utilidad neta.',
      paceUp: (a, n, d) => 'Los últimos 14 días promediaron ' + a + ' diarios. A ese ritmo la brecha se cierra en unos ' + n + (n === 1 ? ' día' : ' días') + ', cerca del ' + d + '.',
      paceDown: a => 'Los últimos 14 días promediaron ' + a + ' diarios, así que a este ritmo la brecha no se cierra.',
      projPos: (a, lo, hi) => 'Se proyecta cerrar el período ' + a + ' sobre el equilibrio (rango ' + lo + ' a ' + hi + ').',
      projNeg: (a, lo, hi) => 'Se proyecta cerrar el período ' + a + ' por debajo del equilibrio (rango ' + lo + ' a ' + hi + ').',
      noProj: 'No hay suficientes registros recientes para proyectar el cierre del período.',
      chartTitle: 'Utilidad neta acumulada', lgNet: 'Neto a la fecha', lgProj: 'Proyectado al cierre',
      lblPct: 'Fondo de utilidades', pctHint: 'de la utilidad neta después de todos los gastos. Solo se paga si el período tiene utilidad. Se divide por igual entre los empleados elegibles.',
      addLabel: 'Agregar empleado', addPh: 'Nombre del empleado', add: 'Agregar',
      kNet: 'Utilidad neta a la fecha', kPool: 'Fondo de utilidades', kPer: 'Por empleado elegible', kKeep: 'Queda en el negocio',
      poolSub: p => p + '% de la utilidad neta', eligCount: (n, m) => n + ' de ' + m + ' elegibles',
      noPool: 'Aún no hay fondo: la utilidad neta no es positiva en este período.',
      rosterH: 'Empleados', all: 'Todos elegibles', none: 'Ninguno elegible',
      toDate: 'A la fecha', projected: 'Proyectado', eligible: 'Elegible', notEligible: 'No elegible',
      remove: 'Quitar', confirmRemove: 'Confirmar',
      emptyT: 'Aún no hay empleados', emptyB: 'Agregue a las personas que participan en el reparto y active o desactive a cada una.',
      noEligible: 'Nadie está marcado como elegible, así que el fondo no se asigna.',
      totalOut: 'Repartido a la fecha', totalProj: 'Proyectado al cierre',
      eligibleFor: n => 'Elegible para el reparto: ' + n
    }
  };
  const PS_DEFAULT = () => ({ pct: 10, employees: [] });
  S.ps = PS_DEFAULT(); S.psPeriod = 'month'; S.psConfirm = '';
  let psSig = '', psTimer = 0, psW = 0;
  const usd = (n, d) => new Intl.NumberFormat(I18N.localeOf(LANG), { style: 'currency', currency: 'USD', minimumFractionDigits: d, maximumFractionDigits: d }).format(n);
  const usdC = n => new Intl.NumberFormat(I18N.localeOf(LANG), { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 1 }).format(n);

  function applyPs(raw) {
    const d = PS_DEFAULT();
    if (raw && typeof raw === 'object') {
      const p = Number(raw.pct); if (isFinite(p)) d.pct = Math.max(0, Math.min(100, p));
      if (Array.isArray(raw.employees)) d.employees = raw.employees.filter(e => e && e.id && typeof e.name === 'string').map(e => ({ id: String(e.id), name: e.name.slice(0, 60), eligible: e.eligible !== false }));
    }
    const sig = JSON.stringify(d);
    if (sig === psSig) return;
    psSig = sig; S.ps = d;
    if (S.loaded && S.tab === 'profit' && $('#ps-root')) refreshProfit(true);
  }
  function savePs() {
    psSig = JSON.stringify(S.ps);
    clearTimeout(psTimer);
    psTimer = setTimeout(() => { lsSet('dpl.ps', JSON.stringify({ pct: S.ps.pct, employees: S.ps.employees })); }, 350);
  }

  function psModel() {
    const D = data(), cm = DPL.catMap(D.cats), p = S.psPeriod;
    const start = p === 'month' ? DPL.monthStart(TODAY) : p === 'quarter' ? DPL.quarterStart(TODAY) : DPL.yearStart(TODAY);
    const end = p === 'month' ? DPL.monthEnd(TODAY) : p === 'quarter' ? DPL.quarterEnd(TODAY) : DPL.yearEnd(TODAY);
    const cur = DPL.analyze(D.entries, cm, start, TODAY);
    const pj = DPL.project(D.entries, cm, start, end);
    const rec = DPL.analyze(D.entries, cm, DPL.addDays(TODAY, -13), TODAY);
    const pts = []; let run = 0;
    cur.daily.forEach(d => { run += d.net; pts.push({ date: d.date, v: run }); });
    return { start, end, cur, pj, rec, pts };
  }

  function psChart(m, W) {
    const t = PS_T[LANG], pts = m.pts;
    if (!pts.length) return '';
    const H = 210, L = 58, R = 18, T = 18, B = 28;
    const span = Math.max(1, DPL.diffDays(m.start, m.end));
    const xOf = d => L + (W - L - R) * (DPL.diffDays(m.start, d) / span);
    const pe = m.pj ? m.pj.total.net : null;
    let rawLo = 0, rawHi = 0;
    pts.forEach(p => { rawLo = Math.min(rawLo, p.v); rawHi = Math.max(rawHi, p.v); });
    if (pe !== null) { rawLo = Math.min(rawLo, pe); rawHi = Math.max(rawHi, pe); }
    let lo = rawLo, hi = rawHi;
    if (hi - lo < 1) hi = lo + 1;
    const pad = (hi - lo) * 0.08; if (lo < 0) lo -= pad; if (hi > 0) hi += pad;
    const y = v => T + (H - T - B) * (1 - (v - lo) / (hi - lo));
    const z = y(0), pw = W - L - R;
    const line = pts.map((p, i) => (i ? 'L' : 'M') + xOf(p.date).toFixed(1) + ' ' + y(p.v).toFixed(1)).join('');
    const first = pts[0], last = pts[pts.length - 1];
    const area = line + 'L' + xOf(last.date).toFixed(1) + ' ' + z.toFixed(1) + 'L' + xOf(first.date).toFixed(1) + ' ' + z.toFixed(1) + 'Z';
    const ticks = [];
    [rawHi, 0, rawLo].forEach(v => { if (!ticks.some(x => Math.abs(y(x) - y(v)) < 15)) ticks.push(v); });
    let g = '<defs><clipPath id="psUp"><rect x="' + L + '" y="' + T + '" width="' + pw + '" height="' + Math.max(0, z - T).toFixed(1) + '"/></clipPath>' +
      '<clipPath id="psDn"><rect x="' + L + '" y="' + z.toFixed(1) + '" width="' + pw + '" height="' + Math.max(0, H - B - z).toFixed(1) + '"/></clipPath></defs>';
    ticks.forEach(v => { if (v !== 0) g += '<line class="gl" x1="' + L + '" x2="' + (W - R) + '" y1="' + y(v).toFixed(1) + '" y2="' + y(v).toFixed(1) + '"/>'; });
    g += '<path class="up" clip-path="url(#psUp)" d="' + area + '"/><path class="dn" clip-path="url(#psDn)" d="' + area + '"/>';
    g += '<line class="zl" x1="' + L + '" x2="' + (W - R) + '" y1="' + z.toFixed(1) + '" y2="' + z.toFixed(1) + '"/>';
    ticks.forEach(v => { g += '<text x="' + (L - 8) + '" y="' + (y(v) + 4).toFixed(1) + '" text-anchor="end">' + h(usdC(v)) + '</text>'; });
    g += '<path class="ln" d="' + line + '"/>';
    if (pe !== null && m.end > last.date) {
      const ex = xOf(m.end), ey = y(pe);
      g += '<path class="pj" d="M' + xOf(last.date).toFixed(1) + ' ' + y(last.v).toFixed(1) + 'L' + ex.toFixed(1) + ' ' + ey.toFixed(1) + '"/>' +
        '<circle class="dot hollow" cx="' + ex.toFixed(1) + '" cy="' + ey.toFixed(1) + '" r="4.5"/>' +
        '<text class="pjl" x="' + ex.toFixed(1) + '" y="' + (ey - 9).toFixed(1) + '" text-anchor="end">' + h(F.acct(pe)) + '</text>';
    }
    g += '<circle class="dot" cx="' + xOf(last.date).toFixed(1) + '" cy="' + y(last.v).toFixed(1) + '" r="4.5"/>';
    g += '<text x="' + L + '" y="' + (H - 8) + '" text-anchor="start">' + h(F.date(m.start, { month: 'short', day: 'numeric' })) + '</text>' +
      '<text x="' + (W - R) + '" y="' + (H - 8) + '" text-anchor="end">' + h(F.date(m.end, { month: 'short', day: 'numeric' })) + '</text>';
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" role="img" aria-label="' + h(t.chartTitle) + '">' + g + '</svg>';
  }

  function psViz(m, W) {
    const t = PS_T[LANG], c = m.cur;
    if (!c.days) return '<div class="panel"><div class="ps-empty"><b>' + h(t.secBreak) + '</b>' + h(t.noEntries) + '</div></div>';
    const rev = c.rev, cost = c.cost, net = c.net, gap = Math.max(0, cost - rev);
    const scale = (Math.max(rev, cost) * 1.1) || 1;
    const cp = cost / scale * 100, rw = Math.min(rev, cost) / scale * 100;
    const sp = rev > cost ? (rev - cost) / scale * 100 : 0;
    const head = net >= 0
      ? '<div class="ps-head good">' + h(t.profitable(F.m0(net))) + '</div>'
      : '<div class="ps-head">' + h(t.covered(F.pc(cost ? rev / cost : 0), F.m0(gap))) + '</div>';
    const gauge = '<div class="ps-gauge" role="img" aria-label="' + h(t.revenue + ' ' + F.m0(rev) + ', ' + t.costs + ' ' + F.m0(cost)) + '">' +
      '<div class="ps-track"><i class="ps-fill" style="width:' + rw.toFixed(1) + '%"></i>' + (sp ? '<i class="ps-surplus" style="left:' + cp.toFixed(1) + '%;width:' + sp.toFixed(1) + '%"></i>' : '') + '<b class="ps-mark" style="left:' + cp.toFixed(1) + '%"></b></div>' +
      '<div class="ps-scale"><span>$0</span><span class="ps-marklab' + (cp < 24 ? ' left' : '') + '" style="left:' + cp.toFixed(1) + '%">' + h(t.breakEven + ' ' + F.m0(cost)) + '</span></div></div>';
    const kpi = (lab, val, cls) => '<div class="kpi"><div class="lab">' + h(lab) + '</div><div class="val ' + (cls || '') + '">' + h(val) + '</div></div>';
    const kpis = '<div class="kpis" style="margin-top:6px">' + kpi(t.revenue, F.m0(rev)) + kpi(t.costs, F.m0(cost)) + kpi(t.net, F.acct(net), net < 0 ? 'neg' : 'pos') + kpi(net >= 0 ? t.above : t.toGo, F.m0(net >= 0 ? net : gap)) + '</div>';
    const notes = [];
    if (m.rec.days) {
      const a = usd(m.rec.avgNet, 0);
      if (net >= 0) notes.push(t.paceOk(a));
      else if (m.rec.avgNet > 0) { const n = Math.ceil(-net / m.rec.avgNet); notes.push(t.paceUp(a, n, F.date(DPL.addDays(TODAY, n), { month: 'short', day: 'numeric' }))); }
      else notes.push(t.paceDown(a));
    }
    if (m.pj) { const pn = m.pj.total.net, lo = F.acct(m.pj.rangeNet[0]), hi = F.acct(m.pj.rangeNet[1]); notes.push(pn >= 0 ? t.projPos(F.m0(pn), lo, hi) : t.projNeg(F.m0(-pn), lo, hi)); }
    else notes.push(t.noProj);
    const legendHtml = '<div class="legend"><span><i class="net"></i>' + h(t.lgNet) + '</span><span><i class="dash"></i>' + h(t.lgProj) + '</span></div>';
    return '<div class="panel">' + head + '<p class="ps-sub">' + h(F.date(m.start, { month: 'short', day: 'numeric' }) + ' – ' + F.date(TODAY, { month: 'short', day: 'numeric' })) + '</p>' + gauge + '<div class="ps-notes">' + notes.map(n => '<p>' + h(n) + '</p>').join('') + '</div></div>' +
      kpis +
      '<div class="panel" style="margin-top:14px"><div class="sec-h" style="margin-bottom:6px">' + h(t.chartTitle) + '</div>' + legendHtml + '<div class="ps-chart">' + psChart(m, W) + '</div></div>';
  }

  function psOut(m) {
    const t = PS_T[LANG], c = m.cur, ps = S.ps, emp = ps.employees;
    const dis = S.canWrite ? '' : ' disabled';
    const net = c.days ? c.net : 0;
    const pool = Math.max(0, net) * ps.pct / 100;
    const pjNet = m.pj ? m.pj.total.net : null;
    const poolP = pjNet === null ? null : Math.max(0, pjNet) * ps.pct / 100;
    const nEl = emp.filter(e => e.eligible).length;
    const per = nEl ? pool / nEl : 0, perP = nEl && poolP !== null ? poolP / nEl : null;
    const kpi = (lab, val, sub, cls) => '<div class="kpi"><div class="lab">' + h(lab) + '</div><div class="val ' + (cls || '') + '">' + h(val) + '</div><div class="sub">' + sub + '</div></div>';
    const kpis = '<div class="kpis" style="margin-top:14px">' +
      kpi(t.kNet, F.acct(net), '') +
      kpi(t.kPool, usd(pool, 2), '<span>' + h(t.poolSub(String(ps.pct))) + '</span>') +
      kpi(t.kPer, nEl ? usd(per, 2) : '—', '<span>' + h(t.eligCount(nEl, emp.length)) + '</span>') +
      kpi(t.kKeep, F.acct(net - pool), '') + '</div>';
    const poolNote = c.days && net <= 0 ? '<div class="banner" style="margin-top:10px"><span>' + h(t.noPool) + '</span></div>' : '';
    let roster;
    if (!emp.length) roster = '<div class="ps-empty"><b>' + h(t.emptyT) + '</b>' + h(t.emptyB) + '</div>';
    else {
      roster = '<div class="ps-row cols"><span>' + h(t.rosterH) + '</span><span>' + h(t.toDate) + '</span><span>' + h(t.projected) + '</span></div>' + emp.map(e => {
        const conf = S.psConfirm === e.id;
        return '<div class="ps-row' + (e.eligible ? '' : ' off') + '">' +
          '<button type="button" class="sw" role="switch" aria-checked="' + (e.eligible ? 'true' : 'false') + '" aria-label="' + h(t.eligibleFor(e.name)) + '" data-ps-act="toggle" data-ps-id="' + h(e.id) + '"' + dis + '></button>' +
          '<div class="ps-name"><b>' + h(e.name) + '</b><span class="pill' + (e.eligible ? ' good' : '') + '">' + h(e.eligible ? t.eligible : t.notEligible) + '</span></div>' +
          '<div class="ps-amt now"><small>' + h(t.toDate) + '</small><b>' + h(e.eligible ? usd(per, 2) : '—') + '</b></div>' +
          '<div class="ps-amt proj"><small>' + h(t.projected) + '</small><b>' + h(e.eligible && perP !== null ? usd(perP, 2) : '—') + '</b></div>' +
          '<button type="button" class="btn small ghost danger rm" data-ps-act="del" data-ps-id="' + h(e.id) + '"' + dis + '>' + h(conf ? t.confirmRemove : t.remove) + '</button></div>';
      }).join('');
      roster += nEl
        ? '<div class="ps-total"><span>' + h(t.totalOut) + ' <b>' + h(usd(pool, 2)) + '</b></span>' + (poolP !== null ? '<span>' + h(t.totalProj) + ' <b>' + h(usd(poolP, 2)) + '</b></span>' : '') + '</div>'
        : '<div class="ps-total warn"><span>' + h(t.noEligible) + '</span></div>';
    }
    const acts = emp.length ? '<div class="acts"><button type="button" class="btn small" data-ps-act="all"' + dis + '>' + h(t.all) + '</button><button type="button" class="btn small" data-ps-act="none"' + dis + '>' + h(t.none) + '</button></div>' : '';
    return kpis + poolNote + '<div class="ps-roster"><div class="ps-rhead"><h3>' + h(t.rosterH) + '</h3>' + acts + '</div>' + roster + '</div>';
  }

  function refreshProfit(sync) {
    const root = $('#ps-root'); if (!root) return;
    const m = psModel(), viz = $('#ps-viz');
    const W = Math.max(280, Math.floor((viz.clientWidth || root.clientWidth || 640) - 34));
    psW = document.documentElement.clientWidth;
    viz.innerHTML = psViz(m, W);
    $('#ps-out').innerHTML = psOut(m);
    if (sync) {
      const a = $('#ps-pct'), r = $('#ps-range');
      if (a && document.activeElement !== a) a.value = S.ps.pct;
      if (r && document.activeElement !== r) r.value = Math.min(50, S.ps.pct);
    }
  }

  function mountProfit() {
    const t = PS_T[LANG], dis = S.canWrite ? '' : ' disabled';
    view().innerHTML = '<div id="ps-root">' +
      '<section class="sec"><div class="sec-row"><h2 class="sec-h">' + h(t.secBreak) + '</h2><div class="seg" role="group" aria-label="' + h(t.period) + '">' +
      ['month', 'quarter', 'year'].map(p => '<button type="button" data-ps-period="' + p + '" aria-pressed="' + (p === S.psPeriod) + '">' + h(t.periods[p]) + '</button>').join('') + '</div></div><div id="ps-viz"></div></section>' +
      '<section class="sec"><div class="sec-row"><h2 class="sec-h">' + h(t.secShare) + '</h2><span class="hint">' + h(t.shareNote) + '</span></div>' +
      '<div class="panel"><div class="ps-ctl"><div><label for="ps-pct">' + h(t.lblPct) + '</label>' +
      '<div class="ps-pctrow"><div class="amt suf"><input id="ps-pct" type="number" min="0" max="100" step="0.5" inputmode="decimal" value="' + S.ps.pct + '"' + dis + '><span>%</span></div>' +
      '<input id="ps-range" type="range" min="0" max="50" step="0.5" value="' + Math.min(50, S.ps.pct) + '" aria-label="' + h(t.lblPct) + '"' + dis + '></div>' +
      '<p class="hint" style="margin-top:6px">' + h(t.pctHint) + '</p></div>' +
      '<form id="ps-form" class="ps-add"><div class="fld"><label for="ps-name">' + h(t.addLabel) + '</label><input id="ps-name" type="text" maxlength="60" autocomplete="off" placeholder="' + h(t.addPh) + '"' + dis + '></div><button class="btn primary" type="submit"' + dis + '>' + h(t.add) + '</button></form></div></div>' +
      '<div id="ps-out"></div></section></div>';
    refreshProfit(false);
  }

  document.addEventListener('click', ev => {
    const t = ev.target.closest('[data-ps-period],[data-ps-act]'); if (!t) return;
    if (t.dataset.psPeriod) {
      S.psPeriod = t.dataset.psPeriod;
      $$('[data-ps-period]').forEach(b => b.setAttribute('aria-pressed', b === t ? 'true' : 'false'));
      refreshProfit(false); return;
    }
    if (!S.canWrite) { toast(u().noWrite); return; }
    const id = t.dataset.psId, emp = S.ps.employees;
    switch (t.dataset.psAct) {
      case 'toggle': { const e = emp.find(x => x.id === id); if (e) { e.eligible = !e.eligible; savePs(); } break; }
      case 'del':
        if (S.psConfirm !== id) { S.psConfirm = id; break; }
        S.psConfirm = ''; S.ps.employees = emp.filter(x => x.id !== id); savePs(); break;
      case 'all': emp.forEach(e => { e.eligible = true; }); savePs(); break;
      case 'none': emp.forEach(e => { e.eligible = false; }); savePs(); break;
      default: return;
    }
    refreshProfit(false);
  });
  document.addEventListener('input', ev => {
    const t = ev.target;
    if (t.id !== 'ps-pct' && t.id !== 'ps-range') return;
    if (!S.canWrite || t.value === '') return;
    const v = Number(String(t.value).replace(',', '.')); if (!isFinite(v)) return;
    S.ps.pct = Math.round(Math.max(0, Math.min(100, v)) * 10) / 10;
    if (t.id === 'ps-range') { const a = $('#ps-pct'); if (a) a.value = S.ps.pct; }
    else { const r = $('#ps-range'); if (r) r.value = Math.min(50, S.ps.pct); }
    savePs(); refreshProfit(false);
  });
  document.addEventListener('submit', ev => {
    if (ev.target.id !== 'ps-form') return;
    ev.preventDefault();
    if (!S.canWrite) { toast(u().noWrite); return; }
    const inp = $('#ps-name'), name = inp.value.trim().slice(0, 60); if (!name) { inp.focus(); return; }
    S.ps.employees.push({ id: 'p' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36), name, eligible: true });
    inp.value = ''; savePs(); refreshProfit(false); inp.focus();
  });
  let psRz = 0;
  window.addEventListener('resize', () => { clearTimeout(psRz); psRz = setTimeout(() => { if (S.tab === 'profit' && $('#ps-root') && document.documentElement.clientWidth !== psW) refreshProfit(false); }, 180); });

  /* ---------- generated statements: P&L + balance sheet for the selected dates ---------- */
  const BS_T = {
    en: {
      gen: 'Generate', genTitle: 'Generate the P&L and balance sheet for the selected dates',
      eyebrow: 'Financial statements', is: 'Profit & loss statement', bs: 'Balance sheet', asOfEnd: d => 'Balance sheet as of ' + d,
      amount: 'Amount', ofRev: '% of revenue', noEntries: 'No entries in this date range, so the P&L is empty.',
      assets: 'Assets', cash: 'Cash', inventory: 'Inventory', fixed: 'Equipment & furniture', other: 'Other assets', totalAssets: 'Total assets',
      liab: 'Liabilities', ap: 'Accounts payable', loans: 'Loans', totalLiab: 'Total liabilities',
      equity: 'Equity', capital: "Owner's capital", re: 'Retained earnings', totalEq: 'Total equity', totalLE: 'Total liabilities & equity',
      bsNote: (o, e, s) => 'Cash and retained earnings start from your opening balances on ' + o + ' and add the net profit recorded through ' + e + ' (' + s + '). Other lines stay at the values you set below, so update them when they change.',
      bsBefore: o => 'The end date is before your opening balances date (' + o + '). Move the opening date earlier or pick a later range.',
      bsUnset: 'Enter your opening balances below to complete the balance sheet.',
      inputs: 'Balance sheet inputs', inputsNote: 'Balances at the start of the opening date. Retained earnings is calculated so the sheet balances.', asOf: 'Opening balances date',
      copy: 'Copy', save: 'Save as file', close: 'Close',
      pdf: 'Download PDF', pdfFail: 'Could not create the PDF. Try again in a moment.', generated: d => 'Generated ' + d, file: 'cafe-quinteros-demo-financial-statements-'
    },
    es: {
      gen: 'Generar', genTitle: 'Generar el estado de resultados y el balance general para las fechas seleccionadas',
      eyebrow: 'Estados financieros', is: 'Estado de pérdidas y ganancias', bs: 'Balance general', asOfEnd: d => 'Balance general al ' + d,
      amount: 'Monto', ofRev: '% de ingresos', noEntries: 'No hay registros en este rango de fechas, así que el estado de resultados está vacío.',
      assets: 'Activos', cash: 'Efectivo', inventory: 'Inventario', fixed: 'Equipo y mobiliario', other: 'Otros activos', totalAssets: 'Total activos',
      liab: 'Pasivos', ap: 'Cuentas por pagar', loans: 'Préstamos', totalLiab: 'Total pasivos',
      equity: 'Patrimonio', capital: 'Capital del dueño', re: 'Utilidades retenidas', totalEq: 'Total patrimonio', totalLE: 'Total pasivos y patrimonio',
      bsNote: (o, e, s) => 'El efectivo y las utilidades retenidas parten de sus saldos iniciales del ' + o + ' y suman la utilidad neta registrada hasta el ' + e + ' (' + s + '). Las demás líneas mantienen los valores que defina abajo; actualícelas cuando cambien.',
      bsBefore: o => 'La fecha final es anterior a la fecha de saldos iniciales (' + o + '). Adelante la fecha inicial o elija un rango posterior.',
      bsUnset: 'Ingrese sus saldos iniciales abajo para completar el balance general.',
      inputs: 'Datos del balance general', inputsNote: 'Saldos al inicio de la fecha inicial. Las utilidades retenidas se calculan para que el balance cuadre.', asOf: 'Fecha de saldos iniciales',
      copy: 'Copiar', save: 'Guardar como archivo', close: 'Cerrar',
      pdf: 'Descargar PDF', pdfFail: 'No se pudo crear el PDF. Inténtelo de nuevo en un momento.', generated: d => 'Generado el ' + d, file: 'cafe-quinteros-demo-estados-financieros-'
    }
  };
  const BS_KEYS = ['cash', 'inventory', 'fixed', 'other', 'ap', 'loans', 'capital'];
  const BS_DEFAULT = () => { const d = { asOf: DPL.yearStart(TODAY) }; BS_KEYS.forEach(k => { d[k] = 0; }); return d; };
  S.bs = BS_DEFAULT(); S.gen = null;
  let bsSig = '', bsTimer = 0;
  const bsZero = () => BS_KEYS.every(k => !S.bs[k]);

  function applyBs(raw) {
    const d = BS_DEFAULT();
    if (raw && typeof raw === 'object') {
      if (typeof raw.asOf === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.asOf)) d.asOf = raw.asOf;
      BS_KEYS.forEach(k => { const n = Number(raw[k]); if (isFinite(n)) d[k] = Math.round(n * 100) / 100; });
    }
    const sig = JSON.stringify(d);
    if (sig === bsSig) return;
    bsSig = sig; S.bs = d;
    if ($('#gen-stmts')) { renderGenStmts(); syncBsInputs(false); }
  }
  function saveBs() {
    bsSig = JSON.stringify(S.bs);
    clearTimeout(bsTimer);
    bsTimer = setTimeout(() => { lsSet('dpl.bs', JSON.stringify(S.bs)); }, 350);
  }
  function genModel(rg) {
    const D = data(), cm = DPL.catMap(D.cats), b = S.bs;
    const a = DPL.analyze(D.entries, cm, rg.start, rg.end);
    const openL = b.ap + b.loans, openRE = b.cash + b.inventory + b.fixed + b.other - openL - b.capital;
    let bs = null;
    if (rg.end >= b.asOf) {
      const since = DPL.aggregate(D.entries, cm, b.asOf, rg.end).net, cash = b.cash + since;
      bs = { since, cash, assets: cash + b.inventory + b.fixed + b.other, liab: openL, re: openRE + since, equity: b.capital + openRE + since };
    }
    return { a, bs, cats: D.cats };
  }
  function genRows(m) {
    const t = BS_T[LANG], L = u(), a = m.a, b = S.bs;
    const r = (k, lab, v, ind) => ({ k, lab, v, ind: !!ind });
    const cl = type => m.cats.filter(c => c.type === type && (!c.archived || (a.byCat[c.id] || 0) !== 0)).map(c => r('line', F.cat(c.id), a.byCat[c.id] || 0, true));
    const is = [r('sh', L.revenue)].concat(cl('revenue'), [r('sub', L.totalRev, a.rev), r('sh', L.cogs)], cl('cogs'),
      [r('sub', L.totalCogs, a.cogs), r('sub', L.gp, a.gp), r('sh', L.opex)], cl('opex'), [r('sub', L.totalOpex, a.opex), r('key', L.net, a.net)]);
    let bs = null;
    if (m.bs) {
      const x = m.bs;
      bs = [r('sh', t.assets), r('line', t.cash, x.cash, 1), r('line', t.inventory, b.inventory, 1), r('line', t.fixed, b.fixed, 1), r('line', t.other, b.other, 1), r('sub', t.totalAssets, x.assets),
        r('sh', t.liab), r('line', t.ap, b.ap, 1), r('line', t.loans, b.loans, 1), r('sub', t.totalLiab, x.liab),
        r('sh', t.equity), r('line', t.capital, b.capital, 1), r('line', t.re, x.re, 1), r('sub', t.totalEq, x.equity), r('key', t.totalLE, x.liab + x.equity)];
    }
    return { is, bs };
  }
  function rowsHtml(rows, rev, pct) {
    const t = BS_T[LANG];
    const head = '<thead><tr><th class="lbl"></th><th>' + h(t.amount) + '</th>' + (pct ? '<th>' + h(t.ofRev) + '</th>' : '') + '</tr></thead>';
    const body = rows.map(x => {
      if (x.k === 'sh') return '<tr class="sh"><th class="lbl" scope="row">' + h(x.lab) + '</th><td></td>' + (pct ? '<td></td>' : '') + '</tr>';
      return '<tr class="' + (x.k === 'line' ? '' : x.k) + '"><th class="lbl' + (x.ind ? ' ind' : '') + '" scope="row">' + h(x.lab) + '</th><td' + (x.v < 0 ? ' class="neg"' : '') + '>' + h(F.acct(x.v)) + '</td>' +
        (pct ? '<td class="muted">' + (rev > 0 ? h(F.pc(x.v / rev)) : '—') + '</td>' : '') + '</tr>';
    }).join('');
    return '<div class="tbl-wrap"><table class="stmt">' + head + '<tbody>' + body + '</tbody></table></div>';
  }
  const genRange = rg => rg.start === rg.end ? F.date(rg.start) : F.date(rg.start) + ' – ' + F.date(rg.end);
  function renderGen() {
    const sec = $('#gen-sec'); if (!sec) return;
    if (!S.gen) { sec.innerHTML = ''; return; }
    const t = BS_T[LANG], dis = S.canWrite ? '' : ' disabled';
    const fld = k => '<div class="fld"><label for="bs-' + k + '">' + h(t[k]) + '</label><div class="amt"><span aria-hidden="true">$</span><input id="bs-' + k + '" data-bs="' + k + '" inputmode="decimal" placeholder="0.00"' + dis + '></div></div>';
    sec.innerHTML = '<article class="report" style="max-width:none;margin-top:0"><div class="rhead"><div><div class="eyebrow">' + h(t.eyebrow) + '</div><h2>' + h(genRange(S.gen)) + '</h2><p class="cover">' + h(t.asOfEnd(F.date(S.gen.end))) + '</p></div>' +
      '<div class="ract"><button class="btn" data-act="gen-copy">' + h(t.copy) + '</button><button class="btn primary" data-act="gen-pdf">' + h(t.pdf) + '</button><button class="btn ghost" data-act="gen-close">' + h(t.close) + '</button></div></div>' +
      '<div id="gen-stmts"></div><textarea id="gen-copybox" class="copybox" readonly hidden rows="8" aria-label="' + h(t.copy) + '"></textarea>' +
      '<details class="manage gen-inputs"' + (bsZero() ? ' open' : '') + '><summary>' + h(t.inputs) + '</summary><p class="hint" style="margin-top:8px">' + h(t.inputsNote) + '</p>' +
      '<div class="fields" style="margin-top:12px"><div class="fld"><label for="bs-asOf">' + h(t.asOf) + '</label><input type="date" id="bs-asOf" data-bs="asOf"' + dis + '></div>' + BS_KEYS.map(fld).join('') + '</div></details></article>';
    renderGenStmts(); syncBsInputs(true);
  }
  function renderGenStmts() {
    const el = $('#gen-stmts'); if (!el || !S.gen) return;
    const t = BS_T[LANG], m = genModel(S.gen), rows = genRows(m);
    const isH = m.a.days ? rowsHtml(rows.is, m.a.rev, true) + '<p class="hint" style="margin-top:8px">' + h(u().plDays(m.a.days, m.a.span)) + '</p>' : '<p class="hint">' + h(t.noEntries) + '</p>';
    const bsH = !rows.bs ? '<p class="hint">' + h(t.bsBefore(F.date(S.bs.asOf))) + '</p>'
      : (bsZero() ? '<p class="hint" style="margin-bottom:8px">' + h(t.bsUnset) + '</p>' : '') + rowsHtml(rows.bs, 0, false) + '<p class="hint" style="margin-top:8px">' + h(t.bsNote(F.date(S.bs.asOf), F.date(S.gen.end), F.acct(m.bs.since))) + '</p>';
    el.innerHTML = '<div class="gen-grid"><div><h3>' + h(t.is) + '</h3>' + isH + '</div><div><h3>' + h(t.bs) + '</h3>' + bsH + '</div></div>';
  }
  function syncBsInputs(force) {
    $$('[data-bs]').forEach(i => {
      if (!force && document.activeElement === i) return;
      const k = i.dataset.bs;
      i.value = k === 'asOf' ? S.bs.asOf : (S.bs[k] ? String(S.bs[k]) : '');
      const box = i.closest('.amt'); if (box) box.classList.remove('bad');
    });
  }
  function genText(sep) {
    const t = BS_T[LANG], rg = S.gen, m = genModel(rg), rows = genRows(m);
    const q = s => sep === ',' ? '"' + String(s).replace(/"/g, '""') + '"' : String(s);
    const amt = v => (Math.round(v * 100) / 100).toFixed(2);
    const line = x => x.k === 'sh' ? q(x.lab.toUpperCase()) : q((x.ind ? '  ' : '') + x.lab) + sep + amt(x.v);
    const out = [q('Café Quinteros (demo, fictional data)'), q(t.is + ': ' + genRange(rg))];
    if (m.a.days) rows.is.forEach(x => out.push(line(x))); else out.push(q(t.noEntries));
    out.push('', q(t.asOfEnd(F.date(rg.end))));
    if (rows.bs) rows.bs.forEach(x => out.push(line(x))); else out.push(q(t.bsBefore(F.date(S.bs.asOf))));
    return out.join('\n');
  }
  let pdfLib = null;
  function loadScript(src) { return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); }
  function getPdf() {
    if (!pdfLib) {
      pdfLib = loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js').then(() => { if (!window.jspdf || !window.jspdf.jsPDF) throw new Error('jspdf'); return window.jspdf.jsPDF; });
      pdfLib.catch(() => { pdfLib = null; });
    }
    return pdfLib;
  }
  async function genPdf() {
    if (!S.gen) return;
    const t = BS_T[LANG], L = u(), rg = S.gen, m = genModel(rg), rows = genRows(m);
    let JsPDF;
    try { JsPDF = await getPdf(); } catch (e) { toast(t.pdfFail); return; }
    const doc = new JsPDF({ unit: 'pt', format: 'letter' });
    const P = s => String(s == null ? '' : s).replace(/[\u00a0\u2009\u202f]/g, ' ').replace(/[\u2012\u2013\u2014\u2212]/g, '-').replace(/[\u2018\u2019]/g, "'");
    const W = 612, HPG = 792, M = 54, R2 = W - M, R1 = 452;
    const ink = [15, 32, 42], mut = [84, 103, 114], bad = [174, 51, 40], acc = [10, 102, 112];
    const col = c => doc.setTextColor(c[0], c[1], c[2]);
    let y = M;
    const need = n => { if (y + n > HPG - 60) { doc.addPage(); y = M; } };
    doc.setFont('helvetica', 'bold'); doc.setFontSize(9); col(acc); doc.text(P(t.eyebrow.toUpperCase() + ' · DEMO'), M, y); y += 22;
    doc.setFont('helvetica', 'normal'); doc.setFontSize(20); col(ink); doc.text(P(genRange(rg)), M, y); y += 17;
    doc.setFontSize(10); col(mut); doc.text(P(t.asOfEnd(F.date(rg.end))), M, y); y += 30;
    const section = title => { need(60); doc.setFont('helvetica', 'bold'); doc.setFontSize(13); col(ink); doc.text(P(title), M, y); y += 8; doc.setDrawColor(15, 32, 42); doc.setLineWidth(1); doc.line(M, y, R2, y); y += 16; };
    const note = s => { doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); col(mut); doc.splitTextToSize(P(s), R2 - M).forEach(l => { need(12); doc.text(l, M, y); y += 11; }); y += 6; };
    const table = (rs, rev, pct) => {
      doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); col(mut);
      doc.text(P(t.amount), pct ? R1 : R2 - 4, y, { align: 'right' });
      if (pct) doc.text(P(t.ofRev), R2 - 4, y, { align: 'right' });
      y += 14;
      rs.forEach(x => {
        need(18);
        if (x.k === 'sh') {
          doc.setFillColor(229, 236, 239); doc.rect(M, y - 11, R2 - M, 16, 'F');
          doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); col(mut); doc.text(P(x.lab.toUpperCase()), M + 4, y); y += 18; return;
        }
        if (x.k === 'key') { doc.setFillColor(214, 236, 238); doc.rect(M, y - 12, R2 - M, 18, 'F'); }
        if (x.k === 'sub') { doc.setDrawColor(209, 220, 225); doc.setLineWidth(0.6); doc.line(M, y - 11, R2, y - 11); }
        doc.setFont('helvetica', x.k === 'line' ? 'normal' : 'bold'); doc.setFontSize(10); col(ink);
        doc.text(P(x.lab), M + (x.ind ? 16 : 4), y);
        col(x.v < 0 ? bad : ink); doc.text(P(F.acct(x.v)), pct ? R1 : R2 - 4, y, { align: 'right' });
        if (pct) { doc.setFont('helvetica', 'normal'); col(mut); doc.text(rev > 0 ? P(F.pc(x.v / rev)) : '-', R2 - 4, y, { align: 'right' }); }
        y += x.k === 'line' ? 15 : 18;
      });
    };
    section(t.is);
    if (m.a.days) { table(rows.is, m.a.rev, true); y += 2; note(L.plDays(m.a.days, m.a.span)); } else note(t.noEntries);
    y += 16;
    section(t.bs + ' - ' + F.date(rg.end));
    if (!rows.bs) note(t.bsBefore(F.date(S.bs.asOf)));
    else { if (bsZero()) note(t.bsUnset); table(rows.bs, 0, false); y += 2; note(t.bsNote(F.date(S.bs.asOf), F.date(rg.end), F.acct(m.bs.since))); }
    const n = doc.getNumberOfPages();
    for (let i = 1; i <= n; i++) {
      doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(8); col(mut);
      doc.text(P('Café Quinteros · demo, fictional data · ' + t.generated(F.date(TODAY))), M, HPG - 30);
      doc.text(i + ' / ' + n, R2, HPG - 30, { align: 'right' });
    }
    try {
      await S.dl.save({ filename: t.file + rg.start + '_' + rg.end + '.pdf', data: doc.output('blob') });
      toast(u().fileSaved);
    } catch (e) { toast(t.pdfFail); }
  }
  document.addEventListener('change', ev => {
    const t = ev.target; if (!t.dataset || !t.dataset.bs) return;
    if (!S.canWrite) { toast(u().noWrite); syncBsInputs(true); return; }
    const k = t.dataset.bs;
    if (k === 'asOf') { if (!/^\d{4}-\d{2}-\d{2}$/.test(t.value)) return; S.bs.asOf = t.value; }
    else {
      const n = parseAmt(t.value), box = t.closest('.amt');
      if (Number.isNaN(n)) { if (box) box.classList.add('bad'); toast(u().invalid); return; }
      if (box) box.classList.remove('bad');
      S.bs[k] = n === null ? 0 : n;
    }
    saveBs(); renderGenStmts();
  });

  /* ---------- events ---------- */
  document.addEventListener('click', ev => {
    const t = ev.target.closest('[data-tab],[data-lang],[data-gran],[data-preset],[data-act]');
    if (!t) return;
    if (t.dataset.tab) { go(t.dataset.tab); return; }
    if (t.dataset.lang) {
      LANG = t.dataset.lang; lsSet('dpl.lang', LANG); F = I18N.makeF(LANG, () => S.cats);
      renderShell(); mountTab(); return;
    }
    if (t.dataset.gran) { S.gran = t.dataset.gran; mountTrends(); drawCharts(); return; }
    if (t.dataset.preset) {
      S.deb.preset = t.dataset.preset;
      if (S.deb.preset === 'custom') { const r = DPL.periodRange('month', S.deb.anchor); S.deb.from = r.start; S.deb.to = r.end > TODAY ? TODAY : r.end; $('#d-from').value = S.deb.from; $('#d-to').value = S.deb.to; }
      syncDebriefControls(); renderReport(); return;
    }
    const id = t.dataset.id;
    switch (t.dataset.act) {
      case 'reset-demo':
        if (!S.resetArmed) { S.resetArmed = true; renderBanners(); setTimeout(() => { if (S.resetArmed) { S.resetArmed = false; renderBanners(); } }, 4000); }
        else resetDemo();
        break;
      case 'e-prev': setDate(DPL.addDays(S.entry.date, -1)); break;
      case 'e-next': setDate(DPL.addDays(S.entry.date, 1)); break;
      case 'e-today': setDate(TODAY); break;
      case 'e-edit': setDate(t.dataset.date); try { $('#e-date').scrollIntoView({ block: 'center' }); } catch (e) { /* optional */ } break;
      case 'e-copy': copyLast(); break;
      case 'e-closed': onSave(true); break;
      case 'e-del': S.entry.confirmDel = true; renderActions(); break;
      case 'e-del-no': S.entry.confirmDel = false; renderActions(); break;
      case 'e-del-yes': onDelete(); break;
      case 'm-arch': { commitCats(S.cats.map(c => c.id === id ? Object.assign({}, c, { archived: !c.archived }) : c)); break; }
      case 'm-add': {
        const name = $('#m-name').value.trim(); if (!name) { $('#m-name').focus(); break; }
        const nid = 'c' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
        commitCats(S.cats.concat([{ id: nid, type: $('#m-type').value, en: name, es: name }])); break;
      }
      case 'd-prev': S.deb.anchor = DPL.stepAnchor(S.deb.preset, S.deb.anchor, -1); syncDebriefControls(); renderReport(); break;
      case 'd-next': S.deb.anchor = DPL.stepAnchor(S.deb.preset, S.deb.anchor, 1); syncDebriefControls(); renderReport(); break;
      case 'copy-debrief': copyDebrief(); break;
      case 'save-debrief': if (S.lastText && S.lastRange) saveFile('dynamic-pl-debrief-' + S.lastRange.start + (S.lastRange.end !== S.lastRange.start ? '_' + S.lastRange.end : '') + '.md', S.lastText, u().fileSaved); break;
      case 'gen': {
        S.gen = plCurrent(); renderGen();
        try { $('#gen-sec').scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) { /* optional */ }
        break;
      }
      case 'gen-close': S.gen = null; renderGen(); break;
      case 'gen-pdf': genPdf(); break;
      case 'gen-copy': {
        if (!S.gen) break;
        const txt = genText('\t');
        const manual = () => { const b = $('#gen-copybox'); if (b) { b.hidden = false; b.value = txt; b.focus(); b.select(); } toast(u().copyFail); };
        try { navigator.clipboard.writeText(txt).then(() => toast(u().copied), manual); } catch (e) { manual(); }
        break;
      }
      case 'export-csv': { const D = data(), cm = DPL.catMap(D.cats), ser = DPL.series(D.entries, cm, S.gran, TABLE_N[S.gran], TODAY); saveFile('cafe-quinteros-demo-pl-' + S.gran + '.csv', csvOf(ser, D.cats, S.gran), u().exported); break; }
      default: break;
    }
  });
  document.addEventListener('input', ev => {
    const t = ev.target;
    if (t.closest && (t.closest('#e-groups') || t.id === 'e-note')) {
      S.entry.dirty = true;
      const box = t.closest('.amt'); if (box) box.classList.remove('bad');
      updateSum();
    }
  });
  document.addEventListener('change', ev => {
    const t = ev.target;
    if (t.id === 'e-date') setDate(t.value);
    else if (t.id === 'd-anchor' && /^\d{4}-\d{2}-\d{2}$/.test(t.value)) { S.deb.anchor = t.value; renderReport(); }
    else if ((t.id === 'd-from' || t.id === 'd-to') && /^\d{4}-\d{2}-\d{2}$/.test(t.value)) { S.deb[t.id === 'd-from' ? 'from' : 'to'] = t.value; renderReport(); }
    else if (t.classList && t.classList.contains('mname')) {
      const val = t.value.trim(); if (!val) { renderManage(); return; }
      commitCats(S.cats.map(c => c.id === t.dataset.id ? Object.assign({}, c, { [LANG]: val }) : c));
    }
  });
  document.addEventListener('submit', ev => { if (ev.target.id === 'e-form') { ev.preventDefault(); onSave(false); } });
  window.addEventListener('hashchange', () => { const t = location.hash.slice(1); if (TABS.includes(t) && t !== S.tab) { S.tab = t; renderShell(); mountTab(); } });

  /* ---------- boot ---------- */
  (function boot() {
    const t = location.hash.slice(1); if (TABS.includes(t)) S.tab = t;
    rzW = document.documentElement.clientWidth;
    renderShell(); mountTab();
    initStore();
  })();
})();
