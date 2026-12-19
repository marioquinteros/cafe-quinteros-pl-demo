/* Dynamic P&L: English / Spanish copy. Text functions take (params, F, X):
   F = locale formatters, X = report context ({vs, pace, period}). */
const I18N = (function () {
  'use strict';

  const en = {
    ui: {
      tagline: 'Daily profit and loss, trends and projections',
      tabDashboard: 'Dashboard', tabEntry: 'Daily entry', tabTrends: 'Trends', tabDebrief: 'Debrief',
      language: 'Language',
      revenue: 'Revenue', cogs: 'Cost of goods sold', opex: 'Operating expenses', gp: 'Gross profit', net: 'Net profit', costs: 'Total costs',
      gm: 'Gross margin', nm: 'Net margin', totalRev: 'Total revenue', totalCogs: 'Total cost of goods', totalOpex: 'Total operating expenses',
      revChange: 'Revenue vs prior period', noData: 'No data', example: 'Example data',
      goEntry: 'Go to Daily entry',
      readOnlyBanner: 'You can view this page but not change entries.',
      loading: 'Loading your entries',
      plTitle: 'Profit & loss', plUtil: 'COGS utilization rate', plUtilNote: 'Cost of goods sold as a percentage of sales', plRange: 'Date range', plMtd: 'MTD', plD7: '7 days', plD30: '30 days', plLastM: 'Last month', plQtd: 'QTD', plYtd: 'YTD', plCustom: 'Custom', plQtdT: 'Quarter to date', plYtdT: 'Year to date', plProfit: 'Net profit', plLoss: 'Net loss', plLegInc: 'Revenue & gross profit', plLegCost: 'Costs', plOfRev: 'of revenue', plEmpty: 'No entries in this date range. Pick another range, or add entries in the Entry tab.', plDays: (n, m) => n + ' of ' + m + ' days with entries', plTable: 'Profit and loss values for the selected range', mtd: 'Month to date', mtdNote: 'Changes compare with the same days of last month.',
      noEntriesMonth: 'No entries yet this month.',
      projections: 'Projections',
      projNote: 'Based on your last 8 weeks of entries, adjusted for the day of the week.',
      monthEnd: 'Month end', quarterEnd: 'Quarter end', yearEnd: 'Year end',
      projNet: 'Projected net profit', projRev: 'Projected revenue', range: 'Typical range', recorded: 'Recorded so far', daysLeft: n => n === 1 ? '1 day left' : n + ' days left',
      periodDone: 'Period complete', lowConf: 'Few entries so far. Treat this as a rough estimate.', noProj: 'Not enough recent entries to project.',
      last30: 'Last 30 days', last30Note: 'Daily revenue and costs, with net profit as the line.',
      signals: 'Signals this month', openDebrief: 'Open the full debrief', noSignals: 'Nothing notable yet. Keep recording each day.',
      sevBad: 'Alert', sevWarn: 'Watch', sevGood: 'Good', sevInfo: 'Note',
      legendRev: 'Revenue', legendCost: 'Costs', legendNet: 'Net profit',
      inProgress: 'in progress', daysRecorded: n => n === 1 ? '1 day recorded' : n + ' days recorded',
      date: 'Date', today: 'Today', prevDay: 'Previous day', nextDay: 'Next day',
      newDay: 'New day', savedDay: 'Saved entry',
      amountHint: 'Leave blank for zero',
      subtotal: 'Subtotal', dayNet: 'Net profit for the day',
      note: 'Note', notePh: 'Optional: what happened today',
      save: 'Save day', saved: 'Saved', saving: 'Saving', del: 'Delete day', delConfirm: 'Delete this day?', delYes: 'Yes, delete', cancel: 'Cancel',
      copyPrev: 'Copy last entry', copyPrevNone: 'No earlier entry to copy.', markClosed: 'Mark day closed',
      closedHint: 'Saves every line as zero so averages and projections know the business was closed.',
      invalid: 'Check the highlighted amounts.', saveFail: 'Could not save. Try again in a moment.', noWrite: 'You can view this page but not change entries.',
      recent: 'Recent entries', edit: 'Edit', noRecent: 'No entries yet. Your first saved day will appear here.',
      manage: 'Manage line items', manageNote: 'Add the lines your business tracks. Archived lines stay in past reports.',
      lineName: 'Name', lineType: 'Type', addLine: 'Add line', archive: 'Archive', restore: 'Restore', archived: 'Archived',
      typeRevenue: 'Revenue', typeCogs: 'Cost of goods', typeOpex: 'Operating expense',
      gran: { day: 'Day', week: 'Week', month: 'Month', quarter: 'Quarter', year: 'Year' },
      granLong: { day: 'Daily', week: 'Weekly', month: 'Monthly', quarter: 'Quarterly', year: 'Annual' },
      view: 'View by', statement: 'Profit and loss statement', exportCsv: 'Export CSV', exported: 'File ready', exportFail: 'Could not create the file.',
      statementNote: 'Newest period on the right. Figures in parentheses are negative.',
      presetDay: 'Day', presetWeek: 'Week', presetMonth: 'Month', presetCustom: 'Custom range',
      from: 'From', to: 'To', anchor: 'Date in period', prev: 'Previous', next: 'Next',
      compared: 'Compared with', coverage: (a, b) => 'Data coverage: ' + a + ' of ' + b + ' days recorded',
      coverageNone: 'Data coverage: no days recorded',
      eyebrow: { day: 'Daily debrief', week: 'Weekly debrief', month: 'Monthly debrief', custom: 'Custom debrief' },
      keyNumbers: 'Key numbers', thisPeriod: 'This period', change: 'Change', perDayNote: 'The periods have different numbers of recorded days, so figures are compared per recorded day.',
      happened: 'What happened', outlook: 'Outlook', recs: 'Recommendations',
      copyDebrief: 'Copy debrief', copied: 'Copied', copyFail: 'Copy is blocked here. Select the text below and copy it.', saveFile: 'Save as file', fileSaved: 'Saved',
      emptyDebrief: 'No entries in this period.', emptyDebriefHint: 'Pick another period, or record days under Daily entry.',
      projClose: (rev, net, lo, hi) => 'At the current pace this period closes with revenue of ' + rev + ' and net profit of ' + net + ' (typical range ' + lo + ' to ' + hi + ').',
      lowConfShort: 'Based on few entries.',
      daysShort: 'days', pts: 'pts', perDay: 'per recorded day', discarded: 'Unsaved changes were discarded.',
      toastOk: 'Done'
    },
    prevName: { sameWeekday: 'Same weekday, last week', prevWeek: 'Last week', prevMonth: 'Last month', prevPeriod: 'Previous period' },
    vs: { sameWeekday: 'compared with the same weekday last week', prevWeek: 'compared with last week', prevMonth: 'compared with last month', prevPeriod: 'compared with the previous period' },
    periodName: { day: 'day', week: 'week', month: 'month', custom: 'period' },
    cap: s => s.charAt(0).toUpperCase() + s.slice(1),
    head: (h, F, X) => {
      const lead = h.kind === 'profit'
        ? 'Profitable ' + X.period + ': net profit of ' + F.m(h.net) + ' (' + F.pc(h.nm) + ' margin)'
        : 'Loss-making ' + X.period + ': net loss of ' + F.m(Math.abs(h.net)) + ' (' + F.pc(h.nm) + ' margin)';
      if (!h.hasPrev) return lead + '.';
      if (h.pace) return lead + ', averaging ' + F.m(h.perDay) + ' a day against ' + F.m(h.prevPerDay) + ' a day in the comparison period.';
      if (h.kind === 'profit') return lead + ', ' + (h.delta >= 0 ? 'up ' : 'down ') + F.m(Math.abs(h.delta)) + ' ' + X.vs + '.';
      return lead + ', ' + (h.delta >= 0 ? 'an improvement' : 'a deterioration') + ' of ' + F.m(Math.abs(h.delta)) + ' ' + X.vs + '.';
    },
    f: {
      revUp: (p, F, X) => 'Revenue is up ' + F.pc(p.pct) + ' ' + X.vs + (X.pace ? ', measured per recorded day' : '') + '.',
      revDown: (p, F, X) => 'Revenue is down ' + F.pc(p.pct) + ' ' + X.vs + (X.pace ? ', measured per recorded day' : '') + '.',
      revFlat: (p, F, X) => 'Revenue is steady (' + F.pcs(p.pct) + ') ' + X.vs + '.',
      gmDown: (p, F) => 'Gross margin slipped from ' + F.pc(p.from) + ' to ' + F.pc(p.to) + ': cost of goods is growing faster than sales.',
      gmUp: (p, F) => 'Gross margin improved from ' + F.pc(p.from) + ' to ' + F.pc(p.to) + ': each dollar of sales keeps more after direct costs.',
      costUp: (p, F) => F.cat(p.id) + ' is the biggest cost increase: up ' + F.pc(p.pct) + ' per day (from ' + F.m(p.prevPD) + ' to ' + F.m(p.curPD) + ' a day).',
      costNew: (p, F) => F.cat(p.id) + ' is a new cost this period and already makes up ' + F.pc(p.share) + ' of all costs.',
      costDown: (p, F) => F.cat(p.id) + ' came down ' + F.pc(p.pct) + ' per day, a saving of about ' + F.m(p.saving) + ' over the period.',
      structure: (p, F) => 'Cost of goods takes ' + F.pc(p.cogsPct) + ' of revenue and operating expenses take ' + F.pc(p.opexPct) + ', leaving a net margin of ' + F.pc(p.nm) + '.',
      lossDays: (p) => p.n + ' of ' + p.of + ' recorded days closed at a loss.',
      noLoss: () => 'Every recorded day closed with a profit.',
      dow: (p, F) => F.dowCap(p.best.w) + ' is the strongest day (average net ' + F.m(p.best.avg) + ') and ' + F.dow(p.worst.w) + ' the weakest (' + F.m(p.worst.avg) + ').',
      momentumUp: (p, F) => 'Momentum is building: average daily net profit rose from ' + F.m(p.h1) + ' in the first half to ' + F.m(p.h2) + ' in the second.',
      momentumDown: (p, F) => 'Momentum is fading: average daily net profit fell from ' + F.m(p.h1) + ' in the first half to ' + F.m(p.h2) + ' in the second.',
      volatile: (p, F) => 'Revenue swings a lot from day to day, with a variation of ' + F.pc(p.cv) + ' around the average.',
      coverage: (p) => 'Only ' + p.rec + ' of ' + p.expected + ' days have entries, so totals understate the period. If some days were closed, enter them as zero.',
      beAbove: (p, F) => 'Daily break-even is about ' + F.m(p.be) + ' in revenue. You averaged ' + F.m(p.avg) + ', a cushion of ' + F.pc(p.cushion) + '.',
      beBelow: (p, F) => 'Daily break-even is about ' + F.m(p.be) + ' in revenue, but you averaged ' + F.m(p.avg) + ', which is ' + F.m(p.gap) + ' short each day.',
      costConc: (p, F) => F.cat(p.id) + ' alone is ' + F.pc(p.share) + ' of total costs.'
    },
    r: {
      recCoverage: (p, F) => 'Fill the gaps in your data' + (p.missing.length ? ' (' + p.missing.map(d => F.date(d, { month: 'short', day: 'numeric' })).join(', ') + (p.count > p.missing.length ? ' and ' + (p.count - p.missing.length) + ' more' : '') + ')' : '') + '. Missing days distort every average and projection. Enter closed days as zero.',
      recBreakEven: (p, F) => 'Close the break-even gap of ' + F.m(p.gap) + ' a day: lift sales by that amount, or cut about ' + F.m(p.costCut) + ' from daily operating costs, and check it weekly until it holds.',
      recCogs: (p, F) => 'Review ' + F.cat(p.id) + ': it grew ' + F.pc(p.pct) + ' per day. Compare supplier prices, check waste and portion control, and revisit selling prices. One point of margin is worth about ' + F.m(p.onePt) + ' on this revenue.',
      recOpex: (p, F) => 'Put a ceiling on ' + F.cat(p.id) + ': it rose ' + F.pc(p.pct) + ' per day, about ' + F.m(p.extra) + ' more over the period than at the previous pace. Ask what it buys, then renegotiate or defer what is not driving sales.',
      recPrice: (p, F) => 'Margins are slipping without a single cost to blame, so revisit pricing and product mix. One point of margin is worth about ' + F.m(p.onePt) + ' on this revenue.',
      recRevDown: () => 'Revenue is slipping. Put the one or two offers that sold best earlier front and center, then review pricing and promotions for two weeks.',
      recRevDownDow: (p, F) => 'Revenue is slipping and ' + F.dow(p.worst) + ' is the weakest day. Run a targeted promotion or event that day for two weeks and compare the result.',
      recMomentum: () => 'Find out what changed between the first and second half of the period (pricing, supply, season, staffing) and decide on one corrective action this week.',
      recLoss: (p) => 'Compare the ' + p.n + ' loss-making days with the profitable ones: staffing hours, purchases and sales by day. Then align labor and ordering to expected demand.',
      recDow: (p, F) => 'Plan staff, stock and promotions around the weekly pattern: lean into ' + F.dow(p.best) + ', and either trim cost or test an offer on ' + F.dow(p.worst) + '.',
      recConc: (p, F) => F.cat(p.id) + ' is the largest lever on profit. Get two competing quotes or renegotiate terms before the next billing cycle.',
      recSmooth: () => 'Smooth the swings with pre-orders, subscriptions or recurring contracts, and keep a cash cushion for the slowest days.',
      recTarget: (p, F) => 'Set a daily revenue target of ' + F.m(p.target) + ' (10% above break-even) and review it every week.',
      recProtect: () => 'Protect what is working. Write down what drove this result so you can repeat it next period.'
    }
  };

  const es = {
    ui: {
      tagline: 'Pérdidas y ganancias diarias, tendencias y proyecciones',
      tabDashboard: 'Panel', tabEntry: 'Registro diario', tabTrends: 'Tendencias', tabDebrief: 'Informe',
      language: 'Idioma',
      revenue: 'Ingresos', cogs: 'Costo de ventas', opex: 'Gastos operativos', gp: 'Utilidad bruta', net: 'Utilidad neta', costs: 'Costos totales',
      gm: 'Margen bruto', nm: 'Margen neto', totalRev: 'Total de ingresos', totalCogs: 'Total costo de ventas', totalOpex: 'Total gastos operativos',
      revChange: 'Ingresos vs período anterior', noData: 'Sin datos', example: 'Datos de ejemplo',
      goEntry: 'Ir a Registro diario',
      readOnlyBanner: 'Puedes ver esta página, pero no modificar los registros.',
      loading: 'Cargando tus registros',
      plTitle: 'Pérdidas y ganancias', plUtil: 'Tasa de utilización de COGS', plUtilNote: 'Costo de ventas como porcentaje de las ventas', plRange: 'Rango de fechas', plMtd: 'Mes', plD7: '7 días', plD30: '30 días', plLastM: 'Mes pasado', plQtd: 'Trimestre', plYtd: 'Año', plCustom: 'Personalizado', plQtdT: 'Trimestre en curso', plYtdT: 'Año en curso', plProfit: 'Utilidad neta', plLoss: 'Pérdida neta', plLegInc: 'Ingresos y utilidad bruta', plLegCost: 'Costos', plOfRev: 'de los ingresos', plEmpty: 'No hay registros en este rango de fechas. Elige otro rango o agrega registros en la pestaña de captura.', plDays: (n, m) => n + ' de ' + m + ' días con registros', plTable: 'Valores de pérdidas y ganancias del rango seleccionado', mtd: 'Mes en curso', mtdNote: 'Los cambios se comparan con los mismos días del mes pasado.',
      noEntriesMonth: 'Aún no hay registros este mes.',
      projections: 'Proyecciones',
      projNote: 'Basado en tus últimas 8 semanas de registros, ajustado por día de la semana.',
      monthEnd: 'Cierre del mes', quarterEnd: 'Cierre del trimestre', yearEnd: 'Cierre del año',
      projNet: 'Utilidad neta proyectada', projRev: 'Ingresos proyectados', range: 'Rango típico', recorded: 'Registrado hasta ahora', daysLeft: n => n === 1 ? 'Queda 1 día' : 'Quedan ' + n + ' días',
      periodDone: 'Período completo', lowConf: 'Hay pocos registros todavía. Tómalo como una estimación aproximada.', noProj: 'No hay suficientes registros recientes para proyectar.',
      last30: 'Últimos 30 días', last30Note: 'Ingresos y costos diarios, con la utilidad neta como línea.',
      signals: 'Señales del mes', openDebrief: 'Abrir el informe completo', noSignals: 'Nada notable por ahora. Sigue registrando cada día.',
      sevBad: 'Alerta', sevWarn: 'Atención', sevGood: 'Bien', sevInfo: 'Nota',
      legendRev: 'Ingresos', legendCost: 'Costos', legendNet: 'Utilidad neta',
      inProgress: 'en curso', daysRecorded: n => n === 1 ? '1 día registrado' : n + ' días registrados',
      date: 'Fecha', today: 'Hoy', prevDay: 'Día anterior', nextDay: 'Día siguiente',
      newDay: 'Día nuevo', savedDay: 'Registro guardado',
      amountHint: 'Déjalo vacío para cero',
      subtotal: 'Subtotal', dayNet: 'Utilidad neta del día',
      note: 'Nota', notePh: 'Opcional: qué pasó hoy',
      save: 'Guardar día', saved: 'Guardado', saving: 'Guardando', del: 'Eliminar día', delConfirm: '¿Eliminar este día?', delYes: 'Sí, eliminar', cancel: 'Cancelar',
      copyPrev: 'Copiar último registro', copyPrevNone: 'No hay un registro anterior para copiar.', markClosed: 'Marcar día cerrado',
      closedHint: 'Guarda todas las líneas en cero para que los promedios y proyecciones sepan que el negocio estuvo cerrado.',
      invalid: 'Revisa los montos resaltados.', saveFail: 'No se pudo guardar. Inténtalo de nuevo en un momento.', noWrite: 'Puedes ver esta página, pero no modificar los registros.',
      recent: 'Registros recientes', edit: 'Editar', noRecent: 'Aún no hay registros. Tu primer día guardado aparecerá aquí.',
      manage: 'Administrar conceptos', manageNote: 'Agrega las líneas que tu negocio controla. Las líneas archivadas se conservan en los informes anteriores.',
      lineName: 'Nombre', lineType: 'Tipo', addLine: 'Agregar línea', archive: 'Archivar', restore: 'Restaurar', archived: 'Archivada',
      typeRevenue: 'Ingreso', typeCogs: 'Costo de ventas', typeOpex: 'Gasto operativo',
      gran: { day: 'Día', week: 'Semana', month: 'Mes', quarter: 'Trimestre', year: 'Año' },
      granLong: { day: 'Diario', week: 'Semanal', month: 'Mensual', quarter: 'Trimestral', year: 'Anual' },
      view: 'Ver por', statement: 'Estado de pérdidas y ganancias', exportCsv: 'Exportar CSV', exported: 'Archivo listo', exportFail: 'No se pudo crear el archivo.',
      statementNote: 'El período más reciente está a la derecha. Las cifras entre paréntesis son negativas.',
      presetDay: 'Día', presetWeek: 'Semana', presetMonth: 'Mes', presetCustom: 'Rango personalizado',
      from: 'Desde', to: 'Hasta', anchor: 'Fecha dentro del período', prev: 'Anterior', next: 'Siguiente',
      compared: 'Comparado con', coverage: (a, b) => 'Cobertura de datos: ' + a + ' de ' + b + ' días registrados',
      coverageNone: 'Cobertura de datos: ningún día registrado',
      eyebrow: { day: 'Informe diario', week: 'Informe semanal', month: 'Informe mensual', custom: 'Informe personalizado' },
      keyNumbers: 'Cifras clave', thisPeriod: 'Este período', change: 'Cambio', perDayNote: 'Los períodos tienen distinto número de días registrados, así que las cifras se comparan por día registrado.',
      happened: 'Qué pasó', outlook: 'Perspectiva', recs: 'Recomendaciones',
      copyDebrief: 'Copiar informe', copied: 'Copiado', copyFail: 'Aquí está bloqueado copiar. Selecciona el texto de abajo y cópialo.', saveFile: 'Guardar como archivo', fileSaved: 'Guardado',
      emptyDebrief: 'No hay registros en este período.', emptyDebriefHint: 'Elige otro período o registra días en Registro diario.',
      projClose: (rev, net, lo, hi) => 'Al ritmo actual, este período cierra con ingresos de ' + rev + ' y utilidad neta de ' + net + ' (rango típico de ' + lo + ' a ' + hi + ').',
      lowConfShort: 'Basado en pocos registros.',
      daysShort: 'días', pts: 'pp', perDay: 'por día registrado', discarded: 'Se descartaron los cambios sin guardar.',
      toastOk: 'Listo'
    },
    prevName: { sameWeekday: 'Mismo día, semana pasada', prevWeek: 'Semana pasada', prevMonth: 'Mes pasado', prevPeriod: 'Período anterior' },
    vs: { sameWeekday: 'frente al mismo día de la semana pasada', prevWeek: 'frente a la semana pasada', prevMonth: 'frente al mes pasado', prevPeriod: 'frente al período anterior' },
    periodName: { day: 'día', week: 'semana', month: 'mes', custom: 'período' },
    cap: s => s.charAt(0).toUpperCase() + s.slice(1),
    head: (h, F, X) => {
      const lead = h.kind === 'profit'
        ? X.cap(X.period) + ' rentable: utilidad neta de ' + F.m(h.net) + ' (margen de ' + F.pc(h.nm) + ')'
        : X.cap(X.period) + ' con pérdidas: pérdida neta de ' + F.m(Math.abs(h.net)) + ' (margen de ' + F.pc(h.nm) + ')';
      if (!h.hasPrev) return lead + '.';
      if (h.pace) return lead + ', con un promedio de ' + F.m(h.perDay) + ' al día frente a ' + F.m(h.prevPerDay) + ' al día en el período de comparación.';
      if (h.kind === 'profit') return lead + ', ' + (h.delta >= 0 ? 'con un aumento de ' : 'con una baja de ') + F.m(Math.abs(h.delta)) + ' ' + X.vs + '.';
      return lead + ', ' + (h.delta >= 0 ? 'una mejora de ' : 'un deterioro de ') + F.m(Math.abs(h.delta)) + ' ' + X.vs + '.';
    },
    f: {
      revUp: (p, F, X) => 'Los ingresos subieron ' + F.pc(p.pct) + ' ' + X.vs + (X.pace ? ', medido por día registrado' : '') + '.',
      revDown: (p, F, X) => 'Los ingresos bajaron ' + F.pc(p.pct) + ' ' + X.vs + (X.pace ? ', medido por día registrado' : '') + '.',
      revFlat: (p, F, X) => 'Los ingresos se mantienen estables (' + F.pcs(p.pct) + ') ' + X.vs + '.',
      gmDown: (p, F) => 'El margen bruto bajó de ' + F.pc(p.from) + ' a ' + F.pc(p.to) + ': el costo de ventas crece más rápido que las ventas.',
      gmUp: (p, F) => 'El margen bruto mejoró de ' + F.pc(p.from) + ' a ' + F.pc(p.to) + ': cada dólar vendido deja más después de los costos directos.',
      costUp: (p, F) => F.cat(p.id) + ' es el mayor aumento de costos: subió ' + F.pc(p.pct) + ' por día (de ' + F.m(p.prevPD) + ' a ' + F.m(p.curPD) + ' al día).',
      costNew: (p, F) => F.cat(p.id) + ' es un costo nuevo en este período y ya representa ' + F.pc(p.share) + ' de todos los costos.',
      costDown: (p, F) => F.cat(p.id) + ' bajó ' + F.pc(p.pct) + ' por día, un ahorro de unos ' + F.m(p.saving) + ' en el período.',
      structure: (p, F) => 'El costo de ventas consume ' + F.pc(p.cogsPct) + ' de los ingresos y los gastos operativos ' + F.pc(p.opexPct) + ', lo que deja un margen neto de ' + F.pc(p.nm) + '.',
      lossDays: (p) => p.n + ' de ' + p.of + ' días registrados cerraron con pérdida.',
      noLoss: () => 'Todos los días registrados cerraron con ganancia.',
      dow: (p, F) => 'El ' + F.dow(p.best.w) + ' es el día más fuerte (utilidad neta promedio de ' + F.m(p.best.avg) + ') y el ' + F.dow(p.worst.w) + ' el más débil (' + F.m(p.worst.avg) + ').',
      momentumUp: (p, F) => 'Hay impulso: la utilidad neta diaria promedio subió de ' + F.m(p.h1) + ' en la primera mitad a ' + F.m(p.h2) + ' en la segunda.',
      momentumDown: (p, F) => 'El impulso se debilita: la utilidad neta diaria promedio bajó de ' + F.m(p.h1) + ' en la primera mitad a ' + F.m(p.h2) + ' en la segunda.',
      volatile: (p, F) => 'Los ingresos varían mucho de un día a otro, con una variación de ' + F.pc(p.cv) + ' alrededor del promedio.',
      coverage: (p) => 'Solo ' + p.rec + ' de ' + p.expected + ' días tienen registros, por lo que los totales subestiman el período. Si algún día estuvo cerrado, regístralo en cero.',
      beAbove: (p, F) => 'El punto de equilibrio diario ronda ' + F.m(p.be) + ' en ingresos. Promediaste ' + F.m(p.avg) + ', un margen de seguridad de ' + F.pc(p.cushion) + '.',
      beBelow: (p, F) => 'El punto de equilibrio diario ronda ' + F.m(p.be) + ' en ingresos, pero promediaste ' + F.m(p.avg) + ': faltan ' + F.m(p.gap) + ' por día.',
      costConc: (p, F) => F.cat(p.id) + ' por sí solo representa ' + F.pc(p.share) + ' de los costos totales.'
    },
    r: {
      recCoverage: (p, F) => 'Completa los datos faltantes' + (p.missing.length ? ' (' + p.missing.map(d => F.date(d, { month: 'short', day: 'numeric' })).join(', ') + (p.count > p.missing.length ? ' y ' + (p.count - p.missing.length) + ' más' : '') + ')' : '') + '. Los días sin registro distorsionan todos los promedios y proyecciones. Registra los días cerrados en cero.',
      recBreakEven: (p, F) => 'Cierra la brecha de equilibrio de ' + F.m(p.gap) + ' al día: aumenta las ventas en ese monto, o reduce unos ' + F.m(p.costCut) + ' de los gastos operativos diarios, y revísalo cada semana hasta que se sostenga.',
      recCogs: (p, F) => 'Revisa ' + F.cat(p.id) + ': creció ' + F.pc(p.pct) + ' por día. Compara precios de proveedores, controla desperdicios y porciones, y revisa los precios de venta. Un punto de margen vale unos ' + F.m(p.onePt) + ' con estos ingresos.',
      recOpex: (p, F) => 'Ponle un tope a ' + F.cat(p.id) + ': subió ' + F.pc(p.pct) + ' por día, unos ' + F.m(p.extra) + ' más en el período que al ritmo anterior. Pregunta qué aporta y renegocia o pospón lo que no impulsa las ventas.',
      recPrice: (p, F) => 'Los márgenes bajan sin un costo único que lo explique, así que revisa precios y mezcla de productos. Un punto de margen vale unos ' + F.m(p.onePt) + ' con estos ingresos.',
      recRevDown: () => 'Los ingresos van a la baja. Pon al frente las una o dos ofertas que mejor vendieron antes y revisa precios y promociones durante dos semanas.',
      recRevDownDow: (p, F) => 'Los ingresos van a la baja y el ' + F.dow(p.worst) + ' es el día más débil. Haz una promoción o evento dirigido ese día durante dos semanas y compara el resultado.',
      recMomentum: () => 'Identifica qué cambió entre la primera y la segunda mitad del período (precios, suministro, temporada, personal) y decide una acción correctiva esta semana.',
      recLoss: (p) => 'Compara los ' + p.n + ' días con pérdida con los rentables: horas de personal, compras y ventas por día. Luego ajusta personal y pedidos a la demanda esperada.',
      recDow: (p, F) => 'Organiza personal, inventario y promociones según el patrón semanal: aprovecha el ' + F.dow(p.best) + ' y reduce costos o prueba una oferta el ' + F.dow(p.worst) + '.',
      recConc: (p, F) => F.cat(p.id) + ' es la palanca más grande sobre la utilidad. Pide dos cotizaciones o renegocia condiciones antes del próximo ciclo de pago.',
      recSmooth: () => 'Suaviza las variaciones con pedidos anticipados, suscripciones o contratos recurrentes, y mantén un colchón de efectivo para los días más lentos.',
      recTarget: (p, F) => 'Fija una meta diaria de ingresos de ' + F.m(p.target) + ' (10% sobre el punto de equilibrio) y revísala cada semana.',
      recProtect: () => 'Protege lo que funciona. Anota qué impulsó este resultado para repetirlo en el próximo período.'
    }
  };

  if (typeof DPL_PROFILE !== 'undefined' && DPL_PROFILE && DPL_PROFILE.i18n) {
    [['en', en], ['es', es]].forEach(pair => {
      const o = DPL_PROFILE.i18n[pair[0]];
      if (o) ['ui', 'f', 'r'].forEach(k => { if (o[k]) Object.assign(pair[1][k], o[k]); });
    });
  }

  const T = { en, es };
  const localeOf = lang => lang === 'es' ? 'es-US' : 'en-US';

  /* locale formatters; getCats supplies line-item names */
  function makeF(lang, getCats) {
    const loc = localeOf(lang);
    const cur = o => new Intl.NumberFormat(loc, Object.assign({ style: 'currency', currency: 'USD' }, o));
    const nf0 = cur({ maximumFractionDigits: 0 });
    const nf2 = cur({ minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const nfK = new Intl.NumberFormat(loc, { maximumFractionDigits: 1 });
    const pf = new Intl.NumberFormat(loc, { style: 'percent', maximumFractionDigits: 1 });
    const pfs = new Intl.NumberFormat(loc, { style: 'percent', maximumFractionDigits: 1, signDisplay: 'exceptZero' });
    const nd = new Intl.NumberFormat(loc, { maximumFractionDigits: 1, signDisplay: 'exceptZero' });
    const dt = o => new Intl.DateTimeFormat(loc, Object.assign({ timeZone: 'UTC' }, o));
    const fix = x => (Object.is(x, -0) || (isFinite(x) && Math.abs(x) < 0.005)) ? 0 : x;
    const F = {
      loc,
      m: x => { x = fix(x); return Math.abs(x) >= 100 ? nf0.format(x) : nf2.format(x); },
      m0: x => nf0.format(fix(x)),
      m2: x => nf2.format(fix(x)),
      acct: x => { x = fix(x); return x < 0 ? '(' + nf0.format(-x) + ')' : nf0.format(x); },
      compact: x => { x = fix(x); const a = Math.abs(x), sg = x < 0 ? '-' : ''; return sg + '$' + (a >= 1e6 ? nfK.format(a / 1e6) + 'M' : a >= 1e3 ? nfK.format(a / 1e3) + 'k' : nfK.format(a)); },
      pc: x => pf.format(x === null || x === undefined || !isFinite(x) ? 0 : x),
      pcs: x => pfs.format(x === null || x === undefined || !isFinite(x) ? 0 : x),
      pts: x => nd.format(x) + ' ' + T[lang].ui.pts,
      date: (iso, o) => dt(o || { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(DPL.parseISO(iso))),
      dow: w => dt({ weekday: 'long' }).format(new Date(Date.UTC(2023, 0, 1 + w))),
      dowShort: w => dt({ weekday: 'short' }).format(new Date(Date.UTC(2023, 0, 1 + w))),
      cat: id => { const c = (getCats() || []).find(x => x.id === id); return c ? (c[lang] || c.en || c.name || id) : id; }
    };
    F.dowCap = w => T.en.cap(F.dow(w));
    return F;
  }

  /* context for report text */
  function ctx(lang, R) {
    const t = T[lang];
    const kind = R.preset === 'day' || R.preset === 'week' || R.preset === 'month' ? R.preset : 'custom';
    return { vs: t.vs[R.prevRange.kind], prev: t.prevName[R.prevRange.kind], pace: R.pace, period: t.periodName[kind], cap: t.cap, kind };
  }

  function findingText(lang, f, F, X) { return T[lang].f[f.key](f.p, F, X); }
  function recText(lang, r, F, X) { return T[lang].r[r.key](r.p, F, X); }
  function outlookText(lang, R, F) { const u = T[lang].ui, p = R.proj; return u.projClose(F.m0(p.total.rev), F.m0(p.total.net), F.m0(p.rangeNet[0]), F.m0(p.rangeNet[1])); }
  function headText(lang, R, F, X) { return T[lang].head(R.head, F, X); }

  /* plain-text export of a debrief (Markdown) */
  function reportToText(lang, R, F, title, rangeLabel) {
    const t = T[lang], u = t.ui, X = ctx(lang, R);
    const L = [];
    L.push('# ' + title);
    L.push(rangeLabel);
    L.push('');
    if (!R.cur.days) { L.push(u.emptyDebrief); return L.join('\n'); }
    L.push(u.coverage(R.cur.days, R.expected));
    L.push('');
    L.push(headText(lang, R, F, X));
    L.push('');
    L.push('## ' + u.keyNumbers);
    const rows = [['rev', u.revenue], ['cogs', u.cogs], ['gp', u.gp], ['opex', u.opex], ['net', u.net]];
    rows.forEach(r => {
      const c = R.cmp[r[0]];
      L.push('- ' + r[1] + ': ' + F.m0(c.cur) + (c.prev === null ? '' : ' (' + X.prev + ': ' + F.m0(c.prev) + (c.pct === null ? '' : ', ' + F.pcs(c.pct)) + ')'));
    });
    L.push('- ' + u.gm + ': ' + F.pc(R.cur.gm) + '; ' + u.nm + ': ' + F.pc(R.cur.nm));
    if (R.pace) L.push('(' + u.perDayNote + ')');
    L.push('');
    L.push('## ' + u.happened);
    R.findings.forEach(f => L.push('- ' + findingText(lang, f, F, X)));
    if (R.proj) {
      L.push('');
      L.push('## ' + u.outlook);
      L.push(outlookText(lang, R, F));
    }
    L.push('');
    L.push('## ' + u.recs);
    R.recs.forEach((r, i) => L.push((i + 1) + '. ' + recText(lang, r, F, X)));
    return L.join('\n');
  }

  return { T, makeF, localeOf, ctx, findingText, recText, headText, outlookText, reportToText };
})();
if (typeof module !== 'undefined') module.exports = I18N;
