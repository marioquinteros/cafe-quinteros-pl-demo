/* Demo profile for the Café Quinteros Dynamic P&L mock-up.
   EVERYTHING here is fictional. Figures are modeled on typical US independent coffee shops
   (about $60k a month in sales, roughly 32% cost of goods, mid-30s labor, single-digit net margin).
   Nothing in this file comes from the real business. */
window.DPL_VERSION = 'demo-v1';

window.DPL_PROFILE = {
  cats: [
    { id: 'rev_bev', type: 'revenue', en: 'Espresso & coffee drinks', es: 'Café y bebidas de espresso' },
    { id: 'rev_food', type: 'revenue', en: 'Food & pastries', es: 'Comida y repostería' },
    { id: 'rev_retail', type: 'revenue', en: 'Retail beans & merchandise', es: 'Café en grano y mercancía' },
    { id: 'rev_catering', type: 'revenue', en: 'Catering & wholesale', es: 'Catering y venta al mayoreo' },
    { id: 'cogs_bev', type: 'cogs', en: 'Coffee, milk & syrups', es: 'Café, leche y jarabes' },
    { id: 'cogs_food', type: 'cogs', en: 'Food & bakery purchases', es: 'Compras de comida y panadería' },
    { id: 'cogs_retail', type: 'cogs', en: 'Retail & wholesale goods', es: 'Productos de venta y mayoreo' },
    { id: 'cogs_pack', type: 'cogs', en: 'Cups, lids & packaging', es: 'Vasos, tapas y empaques' },
    { id: 'ox_payroll', type: 'opex', en: 'Payroll & payroll taxes', es: 'Nómina e impuestos de nómina' },
    { id: 'ox_rent', type: 'opex', en: 'Rent', es: 'Alquiler' },
    { id: 'ox_util', type: 'opex', en: 'Utilities', es: 'Servicios públicos' },
    { id: 'ox_card', type: 'opex', en: 'Card processing fees', es: 'Comisiones de tarjetas' },
    { id: 'ox_mkt', type: 'opex', en: 'Marketing', es: 'Mercadeo' },
    { id: 'ox_ins', type: 'opex', en: 'Insurance', es: 'Seguros' },
    { id: 'ox_soft', type: 'opex', en: 'POS & software', es: 'Punto de venta y software' },
    { id: 'ox_rep', type: 'opex', en: 'Repairs & maintenance', es: 'Reparaciones y mantenimiento' },
    { id: 'ox_other', type: 'opex', en: 'Other expenses', es: 'Otros gastos' }
  ],
  i18n: {
    en: {
      ui: {
        tagline: 'Daily profit and loss, trends, projections and profit share',
        demoBanner: 'Interactive demo with fictional data modeled on a US coffee shop. Try anything: your changes stay in this browser only.',
        resetDemo: 'Reset demo data', resetConfirm: 'Click again to reset', resetDone: 'Demo data restored',
        demoTag: 'Demo',
        footer: 'Demo with fictional data. Not real Café Quinteros figures. Edits are saved in your browser only and are never uploaded.'
      }
    },
    es: {
      ui: {
        tagline: 'Pérdidas y ganancias diarias, tendencias, proyecciones y reparto de utilidades',
        demoBanner: 'Demo interactiva con datos ficticios basados en una cafetería de EE. UU. Pruebe lo que quiera: sus cambios se quedan solo en este navegador.',
        resetDemo: 'Restablecer datos de demo', resetConfirm: 'Haga clic de nuevo para restablecer', resetDone: 'Datos de demo restaurados',
        demoTag: 'Demo',
        footer: 'Demo con datos ficticios. No son cifras reales de Café Quinteros. Los cambios se guardan solo en su navegador y nunca se envían.'
      }
    }
  }
};

window.DEMO = (function () {
  'use strict';
  const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const rnd = s => { let t = (hash(s) + 0x6D2B79F5) | 0; t = Math.imul(t ^ t >>> 15, 1 | t); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const r2 = x => Math.round(x * 100) / 100;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const WK = [1.18, 0.86, 0.88, 0.94, 1.0, 1.1, 1.27];            // Sun..Sat traffic
  const SEASON = [0.93, 0.94, 1.0, 1.02, 1.04, 1.05, 1.03, 1.02, 1.01, 1.03, 1.06, 1.10]; // Jan..Dec
  const NOTES = ['Farmers market pop-up', 'Oat milk delivery delayed', 'Local 5K morning rush', 'New seasonal menu launch', 'Rainy day, slow walk-ins', 'Office catering order', 'Espresso machine serviced'];

  function makeEntries(today, n, H) {
    const out = {}, anchor = H.parseISO('2026-01-01');
    for (let i = n - 1; i >= 0; i--) {
      const date = H.addDays(today, -i), w = H.dow(date), m = +date.slice(5, 7);
      const closed = date.slice(5) === '12-25' || date.slice(5) === '01-01';
      if (!closed && rnd(date + 'skip') < 0.015) continue;               // a few days nobody logged
      const v = {};
      if (closed) {
        ['rev_bev', 'rev_food', 'rev_retail', 'rev_catering', 'cogs_bev', 'cogs_food', 'cogs_retail', 'cogs_pack', 'ox_payroll', 'ox_rent', 'ox_util', 'ox_card', 'ox_mkt', 'ox_ins', 'ox_soft', 'ox_rep', 'ox_other'].forEach(k => { v[k] = 0; });
        v.ox_rent = 215; v.ox_ins = 21.5; v.ox_soft = 11.5;
        out[date] = { date, ref: 'CQ-' + date, v, note: 'Closed for the holiday', at: date + 'T20:00:00.000Z' };
        continue;
      }
      const t = (H.parseISO(date) - anchor) / 86400000;
      const f = clamp(1 + 0.0003 * t, 0.9, 1.14) * SEASON[m - 1] * (WK[w] / 1.033) * (0.9 + rnd(date + 'n') * 0.2);
      const base = 1930 * f;
      const bev = base * 0.66 * (0.96 + rnd(date + 'b') * 0.08);
      const food = base * 0.22 * (0.9 + rnd(date + 'f') * 0.2);
      const retail = base * 0.08 * (0.8 + rnd(date + 'r') * 0.4);
      const cat = (w >= 1 && w <= 5) ? (rnd(date + 'c') < 0.6 ? base * 0.07 * (0.5 + rnd(date + 'cc')) : 0) : (rnd(date + 'c') < 0.25 ? base * 0.05 : 0);
      const milkSpike = i < 21 ? 0.035 : 0;                               // recent dairy cost bump
      const rev = bev + food + retail + cat;
      v.rev_bev = r2(bev); v.rev_food = r2(food); v.rev_retail = r2(retail); v.rev_catering = r2(cat);
      v.cogs_bev = r2(bev * (0.225 + rnd(date + 'cb') * 0.02 + milkSpike));
      v.cogs_food = r2(food * (0.35 + rnd(date + 'cf') * 0.04));
      v.cogs_retail = r2((retail + cat) * (0.5 + rnd(date + 'cr') * 0.04));
      v.cogs_pack = r2((bev + food) * (0.03 + rnd(date + 'cp') * 0.004));
      v.ox_payroll = r2(765 + (w === 0 || w === 5 || w === 6 ? 90 : 0) + rnd(date + 'p') * 30);
      v.ox_rent = 215;
      v.ox_util = r2(50 + rnd(date + 'u') * 14);
      v.ox_card = r2(rev * 0.029);
      v.ox_mkt = r2((34 + rnd(date + 'm') * 22) * (m >= 11 ? 1.4 : 1));
      v.ox_ins = 21.5;
      v.ox_soft = 11.5;
      v.ox_rep = r2(rnd(date + 'x') < 0.12 ? 60 + rnd(date + 'xx') * 140 : 8 + rnd(date + 'xy') * 10);
      v.ox_other = r2(32 + rnd(date + 'o') * 24);
      out[date] = { date, ref: 'CQ-' + date, v, note: rnd(date + 'note') < 0.03 ? NOTES[Math.floor(rnd(date + 'nn') * NOTES.length)] : '', at: date + 'T20:00:00.000Z' };
    }
    return out;
  }

  const profitShare = () => ({
    pct: 8,
    employees: [
      { id: 'demo1', name: 'Maya R.', eligible: true },
      { id: 'demo2', name: 'Diego M.', eligible: true },
      { id: 'demo3', name: 'Priya S.', eligible: true },
      { id: 'demo4', name: 'Jordan T.', eligible: true },
      { id: 'demo5', name: 'Sofia L.', eligible: true },
      { id: 'demo6', name: 'Ethan K. (new hire)', eligible: false }
    ]
  });

  const balance = yearStart => ({ asOf: yearStart, cash: 21500, inventory: 5800, fixed: 74000, other: 2400, ap: 7900, loans: 52000, capital: 38000 });

  return { makeEntries, profitShare, balance };
})();
