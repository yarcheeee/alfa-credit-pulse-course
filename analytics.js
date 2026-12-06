/* Overview analytics. All figures derive from entered company data or its applications. */
let overviewMonths = 6,
  overviewSeries = "all";
function financialRows() {
  return (currentOrg().financeHistory || [])
    .filter((d) => d.source !== "Анкета")
    .sort((a, b) => a.month.localeCompare(b.month));
}
function financialBase() {
  const rows = financialRows(),
    o = currentOrg(),
    d = rows.at(-1) || o;
  return {
    ...d,
    profit: d.revenue - d.expenses,
    rest: d.revenue - d.expenses - d.debt,
    label: rows.length
      ? new Date(d.month + "-02").toLocaleDateString("ru-RU", {
          month: "long",
          year: "numeric",
        })
      : "Средний месяц по анкете",
  };
}
function metricDelta(key) {
  const rows = financialRows(),
    a = rows.at(-1),
    b = rows.at(-2);
  if (!a || !b) return "Добавьте два соседних месяца для сравнения";
  const date = new Date(b.month + "-02");
  date.setMonth(date.getMonth() + 1);
  if (
    date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") !==
    a.month
  )
    return "Нет данных за предыдущий месяц";
  const val = (d) =>
    key === "profit"
      ? d.revenue - d.expenses
      : key === "rest"
        ? d.revenue - d.expenses - d.debt
        : d[key];
  const delta = val(a) - val(b);
  return `${delta > 0 ? "+" : ""}${rub(delta)} к предыдущему месяцу`;
}
function analyticsMonths() {
  return Array.from({ length: overviewMonths }, (_, i) => {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - overviewMonths + 1 + i);
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
  });
}
function seriesSvg(keys) {
  const months = analyticsMonths(),
    rows = financialRows();
  if (!rows.some((d) => months.includes(d.month)))
    return `<div class="analytics-empty-history">${icon("chart-no-axes-combined")}<h3>Здесь появится динамика бизнеса</h3><p>Помесячной истории пока нет. Добавьте месячные показатели: средние из анкеты не показывают изменения во времени.</p><button class="btn" onclick="addFinanceMonth()">Добавить первый месяц</button></div>`;
  const colors = {
      revenue: "#f2f1f2",
      expenses: "#777982",
      debt: "#f84b53",
      profit: "#c9a1ac",
      rest: "#f2f1f2",
    },
    names = {
      revenue: "Выручка",
      expenses: "Расходы",
      debt: "Кредитные платежи",
      profit: "Результат до кредитных платежей",
      rest: "Остаток после платежей",
    },
    value = (d, k) =>
      k === "profit"
        ? d.revenue - d.expenses
        : k === "rest"
          ? d.revenue - d.expenses - d.debt
          : d[k],
    values = months.flatMap((m) => {
      const d = rows.find((d) => d.month === m);
      return d ? keys.map((k) => value(d, k)) : [];
    }),
    hi = Math.max(1, ...values),
    lo = Math.min(0, ...values),
    pad = (hi - lo) * 0.12,
    top = hi + pad,
    bottom = lo < 0 ? lo - pad : 0,
    W = 900,
    H = 300,
    left = 85,
    right = 20,
    yt = 22,
    yb = 245,
    x = (i) => left + ((i + 0.5) * (W - left - right)) / months.length,
    y = (v) => yb - ((v - bottom) / (top - bottom)) * (yb - yt);
  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Показатели по месяцам. Точные значения доступны в таблице ниже.">`;
  for (let i = 0; i <= 4; i++) {
    const v = bottom + ((top - bottom) * i) / 4;
    svg += `<line x1="${left}" x2="${W - right}" y1="${y(v)}" y2="${y(v)}" stroke="#ffffff12"/><text x="${left - 12}" y="${y(v) + 4}" text-anchor="end" fill="#939399" font-size="11">${compactMoney(v)}</text>`;
  }
  svg += `<line x1="${left}" x2="${W - right}" y1="${y(0)}" y2="${y(0)}" stroke="#777"/>`;
  months.forEach((m, i) => {
    const d = rows.find((d) => d.month === m);
    svg += `<text x="${x(i)}" y="273" text-anchor="middle" fill="#aaa" font-size="12">${new Date(m + "-02").toLocaleDateString("ru-RU", { month: "short" })}</text>`;
    if (!d) {
      svg += `<text x="${x(i)}" y="${y(0) - 12}" text-anchor="middle" fill="#666">—</text>`;
      return;
    }
    keys.forEach((k, j) => {
      const v = value(d, k),
        bw = Math.min(
          28,
          (W - left - right) / months.length / (keys.length + 1),
        ),
        xx = x(i) + (j - (keys.length - 1) / 2) * bw;
      svg += `<rect x="${xx - bw * 0.4}" y="${Math.min(y(v), y(0))}" width="${bw * 0.8}" height="${Math.max(2, Math.abs(y(v) - y(0)))}" rx="3" fill="${colors[k]}"><title>${m} · ${names[k]}: ${rub(v)}</title></rect>`;
    });
  });
  return `<div class="analytics-legend">${keys.map((k) => `<span><i style="background:${colors[k]}"></i>${names[k]}</span>`).join("")}</div><div class="large-chart">${svg}</svg></div>${!values.length ? '<p class="chart-empty">Помесячной истории пока нет. Добавьте показатели за месяцы, чтобы увидеть динамику.</p>' : ""}`;
}
function financialTable() {
  const rows = financialRows().filter((d) =>
    analyticsMonths().includes(d.month),
  );
  return `<details class="analytics-table"><summary>Все значения в таблице · ${rows.length} мес.</summary><div class="tablewrap"><table><thead><tr><th>Месяц</th><th>Выручка</th><th>Расходы</th><th>До кредитов</th><th>Платежи</th><th>После платежей</th></tr></thead><tbody>${rows.map((d) => `<tr><td>${d.month}</td><td>${rub(d.revenue)}</td><td>${rub(d.expenses)}</td><td>${rub(d.revenue - d.expenses)}</td><td>${rub(d.debt)}</td><td>${rub(d.revenue - d.expenses - d.debt)}</td></tr>`).join("") || '<tr><td colspan="6">Добавьте месячные показатели</td></tr>'}</tbody></table></div></details>`;
}
function cashWaterfall() {
  const d = financialBase(),
    vals = [d.revenue, d.expenses, d.debt, d.rest],
    names = ["Выручка", "Расходы", "Кредиты", "Остаток"],
    starts = [0, d.profit, d.rest, 0],
    ends = [d.revenue, d.revenue, d.profit, d.rest],
    lo = Math.min(0, ...starts, ...ends),
    hi = Math.max(1, ...starts, ...ends),
    y = (v) => 225 - ((v - lo) / (hi - lo)) * 185;
  return `<svg viewBox="0 0 540 285" role="img" aria-label="Из выручки вычитаются расходы и кредитные платежи"><line x1="20" x2="520" y1="${y(0)}" y2="${y(0)}" stroke="#555"/>${vals.map((v, i) => `<g><rect x="${30 + i * 130}" y="${Math.min(y(starts[i]), y(ends[i]))}" width="85" height="${Math.max(2, Math.abs(y(starts[i]) - y(ends[i])))}" rx="5" fill="${["#eeeeef", "#777982", "#f84b53", v < 0 ? "#f84b53" : "#c9a1ac"][i]}"/><text x="${72 + i * 130}" y="${Math.min(y(starts[i]), y(ends[i])) - 11}" text-anchor="middle" fill="#eee" font-size="13">${compactMoney(v)}</text><text x="${72 + i * 130}" y="260" text-anchor="middle" fill="#aaa" font-size="12">${names[i]}</text></g>`).join("")}</svg>`;
}
function debtPanel() {
  const d = financialBase(),
    cover = d.debt > 0 ? d.profit / d.debt : null,
    share = d.revenue > 0 ? (d.debt / d.revenue) * 100 : null;
  return `<div class="debt-visual"><svg viewBox="0 0 200 130" role="img" aria-label="Доля кредитных платежей в выручке"><path d="M20 105 A80 80 0 0 1 180 105" fill="none" stroke="#38383d" stroke-width="14" pathLength="100"/><path d="M20 105 A80 80 0 0 1 180 105" fill="none" stroke="#f84b53" stroke-width="14" stroke-linecap="round" pathLength="100" stroke-dasharray="${bounded(share || 0, 0, 100)} 100"/><text x="100" y="90" text-anchor="middle" fill="#eee" font-size="30">${share === null ? "—" : share.toFixed(1) + "%"}</text><text x="100" y="117" text-anchor="middle" fill="#aaa" font-size="10">платежи / выручка</text></svg><div><b>${rub(d.debt)}</b><span>действующие платежи за месяц</span></div></div><div class="summary-row"><span>Покрытие платежей результатом</span><b>${cover === null ? "Нет платежей" : cover.toFixed(2) + "×"}</b></div><p class="analytics-note">${d.debt === 0 ? "По введенным данным действующих кредитных платежей нет." : cover < 1 ? "Результата до кредитов недостаточно для текущих платежей." : "Покрытие показывает отношение выручки за вычетом расходов к кредитным платежам."} Это расчет по вашим данным, не банковская оценка.</p>`;
}
function scenarioPanel() {
  const d = financialBase(),
    scenarios = [-30, -20, -10, 0, 10],
    values = scenarios.map(
      (s) => d.revenue * (1 + s / 100) - d.expenses - d.debt,
    ),
    max = Math.max(1, ...values.map(Math.abs));
  return `<div class="scenario-bars">${values.map((v, i) => `<div><span>${scenarios[i] > 0 ? "+" : ""}${scenarios[i]}%</span><div class="scenario-track"><i class="${v < 0 ? "loss" : ""}" style="width:${(Math.abs(v) / max) * 100}%"></i></div><b class="${v < 0 ? "negative" : ""}">${rub(v)}</b></div>`).join("")}</div><p class="analytics-note">Меняется только выручка; расходы и кредитные платежи постоянны. Показан остаток за месяц, а не прогноз.</p>`;
}
function liquidityPanel() {
  const o = currentOrg(),
    d = financialBase(),
    cash = o.cashBalance,
    runway =
      Number.isFinite(cash) && d.expenses + d.debt > 0
        ? cash / (d.expenses + d.debt)
        : null;
  return `<div class="liquidity-top"><div><span>Доступные деньги</span><strong>${Number.isFinite(cash) ? rub(cash) : "Не указаны"}</strong></div><button class="link" onclick="editLiquidity()">${Number.isFinite(cash) ? "Обновить" : "Указать остаток"} →</button></div><div class="liquidity-stats"><div><b>${runway === null ? "—" : runway.toFixed(1) + " мес."}</b><span>покрытие расходов и платежей без поступлений</span></div><div><b>${d.revenue > 0 ? Math.max(0, ((d.revenue - d.expenses - d.debt) / d.revenue) * 100).toFixed(1) + "%" : "—"}</b><span>снижение выручки до нулевого остатка${d.rest < 0 ? " · уже есть дефицит" : ""}</span></div></div><p class="analytics-note">${o.cashBalanceDate ? "Остаток введен " + new Date(o.cashBalanceDate).toLocaleDateString("ru-RU") + ". " : ""}Доступные деньги указываются отдельно от выручки. Расчет не учитывает сроки поступлений и платежей внутри месяца.</p>`;
}
function editLiquidity() {
  const o = currentOrg();
  modal(
    "Доступный денежный остаток",
    `<form onsubmit="event.preventDefault();const n=+this.elements.cash.value;if(Number.isFinite(n)&&n>=0){currentOrg().cashBalance=n;currentOrg().cashBalanceDate=Date.now();save();closeModal();refreshOverviewAnalytics()}"><p>Сколько денег сейчас доступно на счетах и в кассе. Не включайте неиспользованные кредитные лимиты.</p><div class="field"><label for="cash-balance">Остаток, ₽</label><input id="cash-balance" name="cash" type="number" min="0" step="0.01" required value="${o.cashBalance ?? ""}"></div><button class="btn primary">Сохранить</button></form>`,
  );
}
function applicationAnalytics() {
  const list = currentApps(),
    groups = [
      ["На рассмотрении", ["submitted", "review"], "#92939b"],
      ["Нужны сведения", ["needs_info"], "#c9a1ac"],
      ["Есть предложение", ["approved", "alternative"], "#eee"],
      ["Оформлены", ["signed", "funded"], "#f84b53"],
      ["Закрыты", ["withdrawn", "rejected"], "#505157"],
    ],
    max = Math.max(
      1,
      ...groups.map(
        ([, ss]) => list.filter((a) => ss.includes(a.status)).length,
      ),
    );
  return `<div class="application-analysis">${groups
    .map(([name, ss, c]) => {
      const xs = list.filter((a) => ss.includes(a.status));
      return `<div><span>${name}</span><div><i style="width:${(xs.length / max) * 100}%;background:${c}"></i></div><b>${xs.length}</b><small>${rub(xs.reduce((s, a) => s + a.amount, 0))}</small></div>`;
    })
    .join(
      "",
    )}</div><p class="analytics-note">Текущее распределение заявок за все время. Суммы отражают параметры заявок, а не остаток задолженности.</p>`;
}
function analyticsBody() {
  const d = financialBase(),
    margin = d.revenue > 0 ? (d.profit / d.revenue) * 100 : null;
  return `<div class="analytics-context"><span>${icon("calendar-days")} ${esc(d.label)}</span><span>Источник: ${financialRows().length ? "введенные месячные показатели" : "анкета компании"}</span></div><div class="useful-metrics">${[
    ["Выручка", rub(d.revenue), metricDelta("revenue")],
    [
      "Результат до кредитов",
      rub(d.profit),
      "Выручка минус расходы, включая налоги",
    ],
    [
      "Рентабельность по введенным данным",
      margin === null ? "—" : margin.toFixed(1) + "%",
      "Результат до кредитов / выручка",
    ],
    ["Остаток после платежей", rub(d.rest), metricDelta("rest")],
  ]
    .map(
      ([t, n, sub], i) =>
        `<section class="panel useful-metric"><span>${t}</span><b class="${(i === 1 && d.profit < 0) || (i === 3 && d.rest < 0) ? "negative" : ""}">${n}</b><small>${sub}</small></section>`,
    )
    .join(
      "",
    )}</div><section class="panel chart-panel"><div class="sectionhead"><div><h2>Выручка и расходы</h2><p>Как меняется масштаб бизнеса и его затраты</p></div><select aria-label="Показатели на графике" onchange="overviewSeries=this.value;refreshOverviewAnalytics()">${options(
    [
      ["all", "Все показатели"],
      ["revenue", "Выручка"],
      ["expenses", "Расходы"],
      ["debt", "Кредитные платежи"],
    ],
    overviewSeries,
  )}</select></div>${seriesSvg(overviewSeries === "all" ? ["revenue", "expenses", "debt"] : [overviewSeries])}${financialTable()}</section><div class="analytics-pair"><section class="panel chart-panel"><div class="sectionhead"><div><h2>От выручки к остатку</h2><p>${esc(d.label)}</p></div></div><div class="waterfall-chart">${cashWaterfall()}</div><p class="analytics-note">Расходы включают налоги и не включают кредитные платежи. Остаток — расчетный результат, не баланс счета.</p></section><section class="panel chart-panel"><div class="sectionhead"><div><h2>Кредитная нагрузка</h2><p>Действующие платежи в контексте бизнеса</p></div></div>${debtPanel()}</section></div><section class="panel chart-panel"><div class="sectionhead"><div><h2>Сколько остается у бизнеса</h2><p>Результат до кредитных платежей и после них по месяцам</p></div></div>${seriesSvg(["profit", "rest"])}<p class="analytics-note">Отрицательные значения видны ниже нуля. Пропуски означают отсутствие месячных данных.</p></section><div class="analytics-pair"><section class="panel chart-panel"><div class="sectionhead"><div><h2>Если выручка изменится</h2><p>Остаток после расходов и кредитов</p></div></div>${scenarioPanel()}</section><section class="panel chart-panel"><div class="sectionhead"><div><h2>Запас ликвидности</h2><p>На сколько хватит доступных денег</p></div></div>${liquidityPanel()}</section></div><div class="analytics-pair"><section class="panel chart-panel"><div class="sectionhead"><div><h2>Финансирование в работе</h2><p>${currentApps().length} заявок · за все время</p></div></div>${applicationAnalytics()}</section><section class="panel chart-panel"><div class="sectionhead"><div><h2>Следующие действия</h2><p>Что требует вашего внимания</p></div><select aria-label="Порядок заявок" onchange="dashboardSort=this.value;$('#dashboard-app-list').innerHTML=dashboardApps();lucide.createIcons()">${options(
    [
      ["newest", "Сначала новые"],
      ["amount", "По сумме"],
      ["action", "Требуют внимания"],
    ],
    dashboardSort,
  )}</select></div><div id="dashboard-app-list">${dashboardApps()}</div><button class="link" onclick="go('apps')">Все заявки →</button></section></div>`;
}
function overviewV5() {
  return (
    header(
      "Бизнес в цифрах",
      esc(currentOrg().name) + " · Финансы, устойчивость и финансирование",
      btn("Подобрать продукт", "go('products')", "primary", "plus"),
    ) +
    `<section class="business-banner" id="business-banner">${bannerHTML()}</section><div class="analytics-toolbar"><div><h2>Финансовая аналитика</h2><p>Динамика по месяцам и расчет нагрузки</p></div><div><select aria-label="Период графиков" onchange="overviewMonths=+this.value;refreshOverviewAnalytics()">${options(
      [
        ["3", "3 месяца"],
        ["6", "6 месяцев"],
        ["12", "12 месяцев"],
      ],
      overviewMonths,
    )}</select><button class="btn" onclick="addFinanceMonth()">${icon("plus")} Добавить месяц</button></div></div><div id="overview-analytics">${analyticsBody()}</div>`
  );
}
function refreshOverviewAnalytics() {
  const el = $("#overview-analytics");
  if (el) el.innerHTML = analyticsBody();
  lucide.createIcons();
}
const saveFinanceBeforeAnalytics = saveFinanceMonth;
saveFinanceMonth = (form) => {
  const o = currentOrg(),
    d = { month: form.elements.month.value, source: "Месячный отчет" };
  for (const k of ["revenue", "expenses", "debt"])
    d[k] = +form.elements[k].value;
  if (
    !/^\d{4}-\d{2}$/.test(d.month) ||
    d.month > monthKey() ||
    ["revenue", "expenses", "debt"].some(
      (k) => !Number.isFinite(d[k]) || d[k] < 0,
    )
  )
    return;
  o.financeHistory = (o.financeHistory || []).filter(
    (v) => v.month !== d.month,
  );
  o.financeHistory.push(d);
  o.financeHistory.sort((a, b) => a.month.localeCompare(b.month));
  save();
  closeModal();
  refreshOverviewAnalytics();
  toast("Аналитика обновлена");
};
overview = overviewV5;
render();
