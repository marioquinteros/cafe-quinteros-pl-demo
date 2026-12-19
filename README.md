# Café Quinteros | Dynamic P&L (interactive demo)

A shareable, bilingual (English / Español) mock-up of the Café Quinteros Dynamic P&L.

**All data in this repository is fictional.** It is modeled on a typical US independent coffee shop
(roughly $60k a month in sales, about 32% cost of goods, mid-30s labor, single-digit net margin).
No real Café Quinteros figures, logos or records are included.

## What you can try

- **Dashboard**: month-to-date KPIs, profit and loss bar chart with date ranges, a generator for P&L and balance sheet statements, projections and signals
- **Daily entry**: add, edit, copy or delete any day, mark days closed, manage line items
- **Trends**: day / week / month / quarter / year charts and statements, CSV export
- **Profit share**: distance to break-even, a profit-share pool and an employee roster
- **Debrief**: plain-language reports with findings and recommendations
- **EN / ES** toggle in the top right

Edits are stored in the visitor's browser only (`localStorage`). Nothing is sent to a server.
Use **Reset demo data** in the banner to restore the original dataset.

## Run locally

It is a static site with no build step.

```bash
npx serve .
```

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Page shell |
| `styles.css` | Styles |
| `demo-data.js` | Fictional categories, seed data generator, copy overrides |
| `logic.js` | Dates, aggregation, projections, debrief engine |
| `i18n.js` | English / Spanish copy and number/date formatting |
| `app.js` | Interface |
