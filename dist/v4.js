/* Research-led iteration. Hidden v3 modules remain in source; no migration deletes user data. */
const V4_HIDDEN = ["advisor", "simulator", "documents", "feed"];
let productFilter = "all",
  productSort = "match",
  expandedProduct = null,
  compareIds = [],
  quoteStates = {},
  bannerIndex = 0,
  analyticsPeriod = 6,
  analyticsCategory = "all",
  dashboardSort = "newest",
  matchDone = false,
  crmView = "table",
  crmOwner = "all",
  crmProduct = "all",
  crmPeriod = "all",
  crmSelected = new Set(),
  operatorId = sessionStorage.getItem("alfa-operator-id") || "OP-2026";
const previousEffects = initEffects,
  previousShell = appShell,
  previousNextStep = nextStep,
  previousStart = start;
const productById = (id) => products.find((p) => p.id === id) || products[0];
const monthKey = () => new Date().toISOString().slice(0, 7);
function safeNum(n, fallback = 0) {
  return Number.isFinite(+n) ? +n : fallback;
}
function bounded(n, min, max) {
  return Math.max(min, Math.min(max, safeNum(n, min)));
}
function options(list, value) {
  return list
    .map(
      ([v, t]) =>
        `<option value="${esc(v)}" ${v === String(value) ? "selected" : ""}>${esc(t)}</option>`,
    )
    .join("");
}
function normalizeOnboard() {
  normalizeState();
  const o = state.onboarding;
  for (const [k, v] of Object.entries({
    legal: "ooo",
    region: "",
    frequency: "once",
    urgency: "month",
    collateral: "no",
    seasonality: "stable",
    late: false,
    amount: 1000000,
    months: 24,
  }))
    o[k] ??= v;
  return o;
}
function obField(label, key, type = "text", hint = "") {
  const o = normalizeOnboard();
  return `<div class="field"><label for="ob-${key}">${label}</label><input id="ob-${key}" type="${type}" value="${esc(o[key] ?? "")}" ${type === "number" ? 'min="0"' : ""} ${key === "inn" ? 'inputmode="numeric" maxlength="12"' : ""} oninput="state.onboarding.${key}=this.value;save()">${hint ? `<small>${hint}</small>` : ""}</div>`;
}
function obSelect(label, key, list) {
  const o = normalizeOnboard();
  return `<div class="field"><label for="ob-${key}">${label}</label><select id="ob-${key}" onchange="state.onboarding.${key}=this.value;save()">${options(list, o[key])}</select></div>`;
}
function onboardV4() {
  const o = normalizeOnboard(),
    steps = ["Компания", "Задача", "Финансы", "Проверка"];
  return `<main class="onboarding onboarding-v4"><header class="onboarding-header"><div class="auth-brand">ДЕМО<span></span></div><span>Подбор финансирования</span><button class="link" onclick="logout()">Выйти ${icon("log-out")}</button></header><div class="onboarding-grid"><aside class="onboarding-aside"><span class="eyebrow">${esc(accountName)}, начнем с главного</span><h1>Деньги под<br>задачу бизнеса.</h1><p>Ответьте на несколько вопросов. Сравним продукты по цели, сумме, сроку и доступному обеспечению.</p><div class="onboard-steps">${steps.map((t, i) => `<div class="${i === o.step ? "current" : i < o.step ? "finished" : ""}"><span>${i < o.step ? icon("check") : i + 1}</span><b>${t}</b></div>`).join("")}</div><p class="ob-save">${icon("bookmark")} Ответы сохраняются автоматически</p></aside><section class="onboarding-panel"><div class="onboarding-progress"><span style="width:${(o.step + 1) * 25}%"></span></div><span class="muted small">Шаг ${o.step + 1} из 4</span><h2>${["Расскажите о компании", "Для чего нужны деньги?", "Как устроены финансы", "Все верно?"][o.step]}</h2><p class="onboarding-description muted">${["Эти данные помогут проверить основные требования продукта.", "Для короткого кассового разрыва и большого проекта нужны разные инструменты.", "Укажите средние значения за последние 3 месяца. Можно уточнить их перед отправкой заявки.", "Подбор не отправляет заявку в банк. Сначала вы увидите условия и сможете их сравнить."][o.step]}</p>${
    o.step === 0
      ? `<div class="formgrid">${obSelect("Форма бизнеса", "legal", [
          ["ooo", "ООО / другое юрлицо"],
          ["ip", "ИП"],
        ])}${obField("ИНН", "inn", "text", "10 цифр для юрлица, 12 для ИП")}</div>${obField("Название компании", "name")}<div class="formgrid">${obField("Город ведения бизнеса", "region")}${obField("Срок работы, месяцев", "age", "number")}</div>${obSelect(
          "Основная деятельность",
          "profile",
          [
            ["retail", "Торговля"],
            ["production", "Производство"],
            ["services", "Услуги"],
          ],
        )}`
      : o.step === 1
        ? `${obSelect("Цель финансирования", "goal", [
            ["", "Выберите цель"],
            ["Закупка товара", "Закупить товар / сырье"],
            ["Закрытие кассового разрыва", "Закрыть кассовый разрыв"],
            ["Покупка оборудования", "Купить оборудование"],
            ["Покупка недвижимости", "Купить помещение"],
            ["Рефинансирование", "Рефинансировать кредит"],
            ["Развитие бизнеса", "Расширить бизнес"],
          ])}<div class="formgrid">${obField("Нужная сумма, ₽", "amount", "number")}${obField("Срок возврата, месяцев", "months", "number")}</div><div class="formgrid">${obSelect(
            "Как нужны деньги",
            "frequency",
            [
              ["once", "Одной суммой"],
              ["regular", "Периодически, частями"],
            ],
          )}${obSelect("Когда нужны деньги", "urgency", [
            ["week", "В ближайшую неделю"],
            ["month", "В течение месяца"],
            ["later", "Позже, сравниваю условия"],
          ])}</div>${obSelect("Готовы предоставить залог?", "collateral", [
            ["no", "Нет"],
            ["realty", "Есть недвижимость"],
            ["transport", "Есть транспорт / оборудование"],
            ["buying", "Покупаемая недвижимость"],
          ])}`
        : o.step === 2
          ? `<div class="formgrid">${obField("Выручка, ₽ / месяц", "revenue", "number")}${obField("Расходы, ₽ / месяц", "expenses", "number", "Включая налоги, без кредитных платежей")}${obField("Платежи по кредитам, ₽ / месяц", "debt", "number", "Укажите 0, если кредитов нет")}${obSelect(
              "Сезонность выручки",
              "seasonality",
              [
                ["stable", "Примерно одинаковая"],
                ["seasonal", "Заметно меняется по сезонам"],
              ],
            )}</div><label class="checkline"><input type="checkbox" ${o.late ? "checked" : ""} onchange="state.onboarding.late=this.checked;save()">Есть действующая просроченная задолженность</label><div class="notice">Финансовые показатели влияют на расчет платежной нагрузки. Банк проверит их отдельно при рассмотрении заявки.</div>`
          : `<div class="review-block"><div><b>${esc(o.name)}</b><span>${esc(o.inn)} · ${esc(o.region)} · ${o.age} мес. работы</span></div><button class="link" onclick="editOnboardStep(0)">Изменить</button></div><div class="review-block"><div><b>${esc(o.goal)}</b><span>${rub(+o.amount)} · ${o.months} мес. · ${o.frequency === "regular" ? "частями" : "одной суммой"}</span></div><button class="link" onclick="editOnboardStep(1)">Изменить</button></div><div class="review-block"><div><b>Финансовый портрет</b><span>Выручка ${rub(+o.revenue)}<br>Расходы ${rub(+o.expenses)} · Платежи ${rub(+o.debt)}</span></div><button class="link" onclick="editOnboardStep(2)">Изменить</button></div><p class="review-hint">В подборке покажем, почему продукт подходит и что еще нужно уточнить. Это предварительный подбор, а не одобрение.</p>`
  }<div id="onboarderror" class="error" role="alert"></div><div class="formactions">${o.step ? btn("Назад", "onboardBack()", "", "arrow-left") : "<span></span>"}${btn(o.step === 3 ? "Подобрать продукты" : "Продолжить", "onboardNext()", "primary", "arrow-right")}</div></section></div></main>`;
}
function editOnboardStep(i) {
  state.onboarding.step = i;
  save();
  render();
}
function onboardNextV4() {
  const o = normalizeOnboard();
  let error = "";
  if (o.step === 0) {
    if (!o.name.trim() || !o.region.trim())
      error = "Укажите название компании и город.";
    else if (!(o.legal === "ip" ? /^\d{12}$/ : /^\d{10}$/).test(o.inn.trim()))
      error = "Проверьте ИНН: 10 цифр для юрлица, 12 для ИП.";
    else if (o.age === "" || !Number.isFinite(+o.age) || +o.age < 0)
      error = "Укажите срок работы бизнеса, для нового — 0.";
  }
  if (
    o.step === 1 &&
    (!o.goal ||
      !Number.isFinite(+o.amount) ||
      +o.amount < 50000 ||
      +o.amount > 150000000 ||
      !Number.isInteger(+o.months) ||
      +o.months < 1 ||
      +o.months > 120)
  )
    error =
      "Выберите цель, сумму от 50 тыс. до 150 млн ₽ и срок от 1 до 120 месяцев.";
  if (
    o.step === 2 &&
    ["revenue", "expenses", "debt"].some(
      (k) => o[k] === "" || !Number.isFinite(+o[k]) || +o[k] < 0,
    )
  )
    error =
      "Заполните все финансовые показатели. Если платежей нет, укажите 0.";
  if (error) {
    setText("#onboarderror", error);
    return;
  }
  if (o.step < 3) {
    o.step++;
    save();
    render();
    return;
  }
  const org = {
    ...o,
    id: crypto.randomUUID(),
    name: o.name.trim(),
    inn: o.inn.trim(),
    monogram: monogram(o.name),
    revenue: +o.revenue,
    expenses: +o.expenses,
    debt: +o.debt,
    age: +o.age,
    amount: +o.amount,
    months: +o.months,
    financeHistory: [
      {
        month: monthKey(),
        revenue: +o.revenue,
        expenses: +o.expenses,
        debt: +o.debt,
        source: "Анкета",
      },
    ],
  };
  delete org.step;
  state.organizations.push(org);
  state.activeOrg = org.id;
  state.profile = org.profile;
  state.onboardingComplete = true;
  save();
  page = "products";
  render();
  runMatching();
}
async function runMatching() {
  if (processing) return;
  processing = true;
  modal(
    "Подбираем финансирование",
    `<div class="match-animation">${icon("scan-line")}<span></span></div><p id="match-stage" role="status">Сопоставляем цель и виды кредитования</p><div class="match-progress"><i id="match-progress"></i></div><p class="small muted">Компания ${esc(currentOrg().name)}</p>`,
  );
  const texts = [
    "Сопоставляем цель и виды кредитования",
    "Проверяем сумму, срок и обеспечение",
    "Рассчитываем платеж и объяснение подбора",
  ];
  for (let i = 0; i < texts.length; i++) {
    setText("#match-stage", texts[i]);
    $("#match-progress").style.width = ((i + 1) / 3) * 100 + "%";
    await new Promise((r) => setTimeout(r, 500));
  }
  processing = false;
  closeModal();
  matchDone = true;
  productFilter = "all";
  productSort = "match";
  expandedProduct = null;
  go("products");
}
function matchProduct(p, o = currentOrg()) {
  let score = 40,
    reasons = [],
    warnings = [];
  const goal = o.goal || "";
  if (/кассов/.test(goal) && p.kind === "overdraft") {
    score += 45;
    reasons.push("Короткий разрыв до поступления выручки");
  }
  if (o.frequency === "regular" && p.kind === "line") {
    score += 35;
    reasons.push("Лимит восстанавливается после погашения");
  }
  if (/оборуд|развит|рефинанс/i.test(goal) && p.kind === "loan") {
    score += 25;
    reasons.push("Подходит для единовременного вложения");
  }
  if (/товар/i.test(goal) && ["working", "line", "alfastart"].includes(p.id)) {
    score += 25;
    reasons.push("Для закупки товара и оборотных расходов");
  }
  if (/недвиж/.test(goal) && p.id === "mortgage") {
    score += 65;
    reasons.push("Покупаемое помещение становится залогом");
  }
  if (p.id === "mortgage" && !/недвиж/.test(goal)) score -= 50;
  if (p.secured && (o.collateral === "no" || !o.collateral)) {
    score -= 65;
    warnings.push("Нужно залоговое обеспечение");
  }
  if (o.collateral === "transport" && p.id === "lombard") {
    warnings.push("При залоге транспорта срок до 5 лет; базовая ставка 25,5%");
    score += 10;
  }
  if (p.minAge > safeNum(o.age)) {
    score -= 45;
    warnings.push(`Бизнес должен работать от ${p.minAge} месяцев`);
  }
  if (+o.amount > p.max) {
    score -= 40;
    warnings.push("Запрошенная сумма выше лимита продукта");
  }
  if (+o.amount < p.min) {
    score -= 25;
    warnings.push("Сумма ниже минимума продукта");
  }
  if (+o.months > p.maxMonths && p.kind !== "overdraft") {
    score -= 15;
    warnings.push("Нужно сократить срок или уточнить специальные условия");
  }
  if (o.late) {
    warnings.push("Текущая просрочка требует отдельного рассмотрения");
    score -= 15;
  }
  if (p.kind === "daily") score -= 15;
  if (!reasons.length)
    reasons.push(
      p.secured
        ? "Можно рассмотреть при наличии обеспечения"
        : "Один из вариантов финансирования бизнеса",
    );
  return { score, reasons, warnings };
}
function getQuote(id) {
  const p = productById(id),
    o = currentOrg();
  if (!quoteStates[id])
    quoteStates[id] = {
      amount: bounded(o.amount || 1000000, p.min, p.max),
      months: bounded(o.months || 24, p.minMonths, p.maxMonths),
      days: 30,
      rate: p.daily || p.rate,
      scheme: p.scheme,
      fee: 0,
      stress: 0,
    };
  return quoteStates[id];
}
function quoteMath(p, q) {
  let amount = +q.amount,
    months = +q.months,
    rate = +q.rate,
    interest = 0,
    rows = [],
    balance = amount;
  const daily = p.kind === "daily",
    over = p.kind === "overdraft";
  if (over) {
    interest = (((amount * rate) / 100) * +q.days) / 365;
    rows = [
      {
        n: +q.days,
        payment: amount + interest,
        interest,
        balance: 0,
        principal: amount,
      },
    ];
  } else if (q.scheme === "bullet" || daily) {
    for (let i = 0; i < months; i++) {
      const v = amount * (daily ? (rate / 100) * 30 : rate / 1200);
      interest += v;
      rows.push({
        n: i + 1,
        payment: v + (i === months - 1 ? amount : 0),
        interest: v,
        principal: i === months - 1 ? amount : 0,
        balance: i === months - 1 ? 0 : amount,
      });
    }
  } else {
    const pay = rate === 0 ? amount / months : payment(amount, months, rate);
    for (let i = 0; i < months; i++) {
      const iv = (balance * rate) / 1200,
        pr =
          q.scheme === "diff" ? amount / months : Math.min(balance, pay - iv);
      balance = Math.max(0, balance - pr);
      interest += iv;
      rows.push({
        n: i + 1,
        payment: pr + iv,
        interest: iv,
        principal: pr,
        balance,
      });
    }
  }
  return {
    interest,
    total: amount + interest + safeNum(q.fee),
    cost: interest + safeNum(q.fee),
    rows,
    first: rows[0]?.payment || 0,
    last: rows.at(-1)?.payment || 0,
    peak: Math.max(...rows.map((r) => r.payment)),
    monthly: over ? interest : rows[0]?.payment || 0,
  };
}
function rateText(p) {
  return p.rateLabel;
}
function catalogueList() {
  let list = products
    .filter((p) => !window.offerFeed || window.offerFeed.includes(p.id))
    .filter(
      (p) =>
        productFilter === "all" ||
        p.category === productFilter ||
        (productFilter === "unsecured" && !p.secured),
    );
  list.sort((a, b) =>
    productSort === "max"
      ? b.max - a.max
      : productSort === "name"
        ? a.name.localeCompare(b.name, "ru")
        : matchProduct(b).score - matchProduct(a).score,
  );
  return list;
}
function catalogV4() {
  return (
    header(
      matchDone ? "Предложения для вашего бизнеса" : "Кредиты для бизнеса",
      `${esc(currentOrg().name)} · ${matchDone ? "Подобраны по вашей анкете" : "Выберите продукт и рассчитайте условия"}`,
      btn("Уточнить подбор", "matchPreferences()", "", "sliders-horizontal"),
    ) +
    `<div class="catalog-toolbar"><div class="tabs">${[
      ["all", "Все продукты"],
      ["unsecured", "Без залога"],
      ["working", "На оборот"],
      ["gap", "Кассовый разрыв"],
      ["investment", "Инвестиции"],
    ]
      .map(
        ([v, t]) =>
          `<button data-product-filter="${v}" class="${productFilter === v ? "on" : ""}" onclick="setProductFilter('${v}')">${t}</button>`,
      )
      .join(
        "",
      )}</div><select aria-label="Сортировка продуктов" onchange="productSort=this.value;refreshCatalogue()">${options(
      [
        ["match", "По соответствию задаче"],
        ["max", "По максимальной сумме"],
        ["name", "По названию"],
      ],
      productSort,
    )}</select></div><div id="match-summary">${matchDone ? `<div class="match-summary">${icon("check-check")}<p>Учитываем цель, сумму, срок и залог. <b>Подбор не означает одобрение.</b> Под каждым продуктом видно, что подходит и что нужно уточнить.</p></div>` : ""}</div><div class="catalog-layout"><div id="product-list" class="vertical-products">${productListHTML()}</div><aside class="catalog-aside"><div class="catalog-guide"><span>Как выбрать</span><h3>Смотрите на<br>стоимость в рублях.</h3><p>Раскройте продукт, укажите сумму и срок. Проверьте платеж, проценты и расходы на дополнительные услуги.</p><button class="link" onclick="openAssistant();ask('Как выбрать кредит?')">Помочь с выбором ${icon("arrow-up-right")}</button></div><div class="compare-tray"><span>Сравнение продуктов</span><p id="compare-count">${compareIds.length} из 3 выбрано</p><button class="btn light" onclick="compareProducts()">Сравнить ${icon("columns-3")}</button></div><div class="source-date">Условия сверены 22.10.2026<br>Источник — страницы Альфа-Банка</div></aside></div><section class="special-products"><h3>Для специальных задач</h3>${alfaSpecial.map((p) => `<a href="https://alfabank.ru/sme/profits/${p.url}" target="_blank" rel="noopener"><b>${p.name} ${icon("arrow-up-right")}</b><span>${p.desc}</span></a>`).join("")}</section><!-- Legacy horizontal gallery retained in docs/archive; intentionally hidden for this iteration. -->`
  );
}
function productListHTML() {
  const status = window.offerFeed?.statusMarkup();
  if (status) return status;
  const list = catalogueList();
  return list.length
    ? list
        .map((p, i) => {
          const m = matchProduct(p),
            open = expandedProduct === p.id;
          return `<article class="credit-card ${i === 0 && productSort === "match" ? "first-match" : ""} ${open ? "expanded" : ""}" id="product-${p.id}"><button class="credit-summary" aria-expanded="${open}" aria-controls="product-body-${p.id}" onclick="toggleProduct('${p.id}')"><div class="credit-heading"><span class="credit-kicker">${i === 0 && productSort === "match" ? "Первым рассмотрите" : p.short}</span><h2>${p.name}</h2><p>${p.desc}</p></div><div class="credit-symbol">${icon(p.icon)}</div><div class="credit-facts"><div><b>${rateText(p)}</b><span>${p.kind === "daily" ? "Дневная ставка" : "Условия ставки внутри"}</span></div><div><b>до ${compactMoney(p.max)}</b><span>Максимальная сумма</span></div><div><b>${p.term}</b><span>${p.kind === "line" ? "Срок использования" : "Срок финансирования"}</span></div></div><span class="credit-expand">${open ? "Свернуть" : "Условия и расчет"} ${icon(open ? "chevron-up" : "chevron-down")}</span></button><div class="match-reason"><span>${icon("check")} ${esc(m.reasons[0])}</span>${m.warnings.length ? `<span class="needs-check">${icon("info")} ${esc(m.warnings[0])}</span>` : ""}<label><input type="checkbox" ${compareIds.includes(p.id) ? "checked" : ""} onchange="toggleCompare('${p.id}',this)"> Сравнить</label></div><div class="credit-body" id="product-body-${p.id}" ${open ? "" : "hidden"}>${open ? productBody(p) : ""}</div></article>`;
        })
        .join("")
    : '<div class="panel empty">Продуктов по этому фильтру нет</div>';
}
function refreshCatalogue() {
  const el = $("#product-list");
  if (el) el.innerHTML = productListHTML();
  document
    .querySelectorAll("[data-product-filter]")
    .forEach((b) =>
      b.classList.toggle("on", b.dataset.productFilter === productFilter),
    );
  lucide.createIcons();
  initEffects();
  if (expandedProduct) updateQuote(expandedProduct);
}
function setProductFilter(v) {
  productFilter = v;
  expandedProduct = null;
  refreshCatalogue();
}
function toggleProduct(id) {
  const old = expandedProduct;
  expandedProduct = old === id ? null : id;
  if (old) {
    const card = $("#product-" + old);
    if (card) {
      card.classList.remove("expanded");
      card.querySelector(".credit-body").hidden = true;
      card
        .querySelector(".credit-summary")
        .setAttribute("aria-expanded", "false");
      card.querySelector(".credit-expand").innerHTML =
        "Условия и расчет " + icon("chevron-down");
    }
  }
  if (expandedProduct) {
    const card = $("#product-" + id),
      body = $("#product-body-" + id);
    body.innerHTML = productBody(productById(id));
    body.hidden = false;
    card.classList.add("expanded");
    card.querySelector(".credit-summary").setAttribute("aria-expanded", "true");
    card.querySelector(".credit-expand").innerHTML =
      "Свернуть " + icon("chevron-up");
    updateQuote(id);
  }
  lucide.createIcons();
  initEffects();
}
function toggleCompare(id, input) {
  if (input.checked) {
    if (compareIds.length === 3) {
      input.checked = false;
      toast("Можно сравнить до трех продуктов");
      return;
    }
    compareIds.push(id);
  } else compareIds = compareIds.filter((p) => p !== id);
  setText("#compare-count", compareIds.length + " из 3 выбрано");
}
function productBody(p) {
  const q = getQuote(p.id),
    m = matchProduct(p);
  return `<div class="product-information"><ul>${p.features.map((t) => `<li>${esc(t)}</li>`).join("")}</ul><div><b>Ставки и дополнительные услуги</b><p>${p.discount}</p><a href="https://alfabank.ru/sme/profits/${p.source}" target="_blank" rel="noopener">Официальные условия ${icon("arrow-up-right")}</a></div></div>${m.warnings.length ? `<div class="eligibility-note">${m.warnings.map((w) => `<span>${icon("info")}${esc(w)}</span>`).join("")}</div>` : ""}<div class="inline-calculator"><section><h3>Рассчитайте под себя</h3><div class="field"><label for="quote-amount-${p.id}">${p.kind === "line" ? "Сумма одного транша" : "Сумма"}, ₽</label><input id="quote-amount-${p.id}" type="number" min="${p.min}" max="${p.max}" step="10000" value="${q.amount}" oninput="changeQuote('${p.id}','amount',this.value)"><input type="range" aria-label="Сумма ${p.name}" min="${p.min}" max="${p.max}" step="10000" value="${q.amount}" oninput="changeQuote('${p.id}','amount',this.value,this)"><small>От ${compactMoney(p.min)} до ${compactMoney(p.max)}</small></div><div class="formgrid"><div class="field"><label for="quote-term-${p.id}">${p.kind === "overdraft" ? "Дни использования" : "Срок, месяцев"}</label><input id="quote-term-${p.id}" type="number" min="${p.kind === "overdraft" ? 1 : p.minMonths}" max="${p.kind === "overdraft" ? 60 : p.maxMonths}" value="${p.kind === "overdraft" ? q.days : q.months}" oninput="changeQuote('${p.id}','${p.kind === "overdraft" ? "days" : "months"}',this.value)"></div><div class="field"><label for="quote-rate-${p.id}">Ставка для расчета, % ${p.daily ? "в день" : "годовых"}</label><input id="quote-rate-${p.id}" type="number" min="0" max="${p.daily ? 3 : 150}" step="${p.daily ? 0.01 : 0.1}" value="${q.rate}" oninput="changeQuote('${p.id}','rate',this.value)"></div></div>${
    p.kind === "loan" && p.id !== "lombard" && p.id !== "nonrev"
      ? `<div class="field"><label>График погашения</label><select onchange="changeQuote('${p.id}','scheme',this.value)">${options(
          [
            ["annuity", "Равные платежи"],
            ["diff", "Убывающие платежи"],
          ],
          q.scheme,
        )}</select></div>`
      : `<p class="calc-method">${p.kind === "overdraft" ? "Проценты за фактические дни. Долг погашается поступлениями на счет, максимум за 60 дней." : p.daily ? "Основной долг возвращается в конце. Расчетный месяц — 30 дней." : "Основной долг равными частями; точный график банк согласует отдельно."}</p>`
  }<details class="extra-costs"><summary>Учесть услуги и расходы</summary><div class="field"><label for="quote-fee-${p.id}">Стоимость услуг, ₽</label><input id="quote-fee-${p.id}" type="number" min="0" value="${q.fee}" oninput="changeQuote('${p.id}','fee',this.value)"><small>Введите стоимость из предложения банка. Скидку можно учесть в поле ставки.</small></div></details></section><section class="quote-results"><span id="quote-pay-label-${p.id}">Платеж</span><strong id="quote-pay-${p.id}"></strong><div class="summary-row"><span>Проценты за срок</span><b id="quote-interest-${p.id}"></b></div><div class="summary-row"><span>Проценты и услуги</span><b id="quote-cost-${p.id}"></b></div><div class="summary-row"><span>К возврату и оплате</span><b id="quote-total-${p.id}"></b></div><div id="quote-warning-${p.id}" class="quote-warning"></div><div class="quote-stress"><label>Если выручка снизится <b id="stress-val-${p.id}">${q.stress}%</b></label><input aria-label="Снижение выручки ${p.name}" type="range" min="-40" max="0" step="5" value="${q.stress}" oninput="changeQuote('${p.id}','stress',this.value,this)"><p id="quote-rest-${p.id}"></p></div><div id="quote-error-${p.id}" class="error" role="alert"></div><div class="quote-actions">${btn("Перейти к заявке", `applyQuote('${p.id}')`, "primary", "arrow-right")}<button class="link" onclick="showQuoteSchedule('${p.id}')">График платежей ${icon("calendar-days")}</button></div><small>Предварительный расчет. Ставку и график определит банк; стоимость услуг учтена только в введенном размере.</small></section></div>`;
}
function changeQuote(id, key, value, source) {
  const q = getQuote(id);
  q[key] = key === "scheme" ? value : safeNum(value);
  if (source?.type === "range") paintRange(source);
  if (key === "amount") {
    const n = $("#quote-amount-" + id);
    if (n && source) n.value = value;
    const range = $("#product-body-" + id)?.querySelector("input[type=range]");
    if (range) {
      range.value = value;
      paintRange(range);
    }
  }
  updateQuote(id);
}
function quoteError(p, q) {
  if (!Number.isFinite(q.amount) || q.amount < p.min || q.amount > p.max)
    return `Сумма должна быть от ${rub(p.min)} до ${rub(p.max)}.`;
  if (p.kind === "overdraft") {
    if (!Number.isInteger(+q.days) || q.days < 1 || q.days > 60)
      return "Укажите от 1 до 60 дней.";
  } else if (
    !Number.isInteger(+q.months) ||
    q.months < p.minMonths ||
    q.months > p.maxMonths
  )
    return `Срок от ${p.minMonths} до ${p.maxMonths} месяцев.`;
  if (
    !Number.isFinite(+q.rate) ||
    q.rate < 0 ||
    q.rate > (p.daily ? 3 : 150) ||
    q.fee < 0
  )
    return "Проверьте ставку и стоимость услуг.";
  return "";
}
function updateQuote(id) {
  const p = productById(id),
    q = getQuote(id),
    error = quoteError(p, q);
  setText("#quote-error-" + id, error);
  if (error) return;
  const v = quoteMath(p, q),
    o = currentOrg(),
    cash = o.revenue * (1 + q.stress / 100) - o.expenses - o.debt,
    rest = cash - v.peak;
  setText(
    "#quote-pay-label-" + id,
    p.kind === "overdraft"
      ? "Проценты за " + q.days + " дней"
      : q.scheme === "bullet"
        ? "Проценты в первый месяц"
        : q.scheme === "diff"
          ? "Первый платеж"
          : "Ежемесячный платеж",
  );
  setText(
    "#quote-pay-" + id,
    rub(p.kind === "overdraft" ? v.interest : v.first),
  );
  setText("#quote-interest-" + id, rub(v.interest));
  setText("#quote-cost-" + id, rub(v.cost));
  setText("#quote-total-" + id, rub(v.total));
  setText(
    "#quote-warning-" + id,
    q.scheme === "bullet" || p.kind === "overdraft"
      ? `В конце срока потребуется вернуть основной долг ${rub(q.amount)}. Максимальная выплата по расчету ${rub(v.peak)}.`
      : q.scheme === "diff"
        ? `Последний платеж ${rub(v.last)}. Платежи уменьшаются вместе с остатком долга.`
        : "Платеж рассчитан по аннуитетной схеме.",
  );
  setText("#stress-val-" + id, q.stress + "%");
  setText(
    "#quote-rest-" + id,
    (rest < 0 ? "Не хватает " : "Останется ") +
      rub(Math.abs(rest)) +
      " в месяце максимального платежа. Расходы считаем постоянными.",
  );
  $("#quote-rest-" + id)?.classList.toggle("negative", rest < 0);
}
function applyQuote(id, force = false) {
  const p = productById(id),
    q = getQuote(id),
    err = quoteError(p, q);
  if (err) {
    toast(err);
    return;
  }
  if (state.draft && !force) {
    modal(
      "Продолжить или заменить черновик?",
      `<p>У вас есть незавершенная заявка. Ее можно продолжить или заменить выбранным расчетом.</p>${btn("Продолжить", "closeModal();go('apply')", "", "arrow-right")}${btn("Заменить", `closeModal();applyQuote('${id}',true)`, "primary", "check")}`,
    );
    return;
  }
  previousStart(id, true);
  Object.assign(state.draft, {
    amount: q.amount,
    months:
      p.kind === "overdraft" ? Math.max(1, Math.ceil(q.days / 30)) : q.months,
    rate: q.rate,
    scheme: q.scheme,
    days: q.days,
    fee: q.fee,
    productSnapshot: { ...p },
    goal: currentOrg().goal || p.desc,
    late: !!currentOrg().late,
    legal: currentOrg().legal,
    region: currentOrg().region,
  });
  step = 1;
  state.draft.step = 1;
  save();
  render();
}
function showQuoteSchedule(id) {
  const p = productById(id),
    q = getQuote(id);
  if (quoteError(p, q)) {
    toast(quoteError(p, q));
    return;
  }
  scheduleModal(quoteMath(p, q), p.kind === "overdraft" ? "День" : "Месяц");
}
function scheduleModal(v, unit = "Месяц") {
  modal(
    "График платежей",
    `<p>Проценты ${rub(v.interest)}. Расходы на услуги, если указаны, оплачиваются отдельно.</p><div class="tablewrap"><table><thead><tr><th>${unit}</th><th>Платеж</th><th>Основной долг</th><th>Проценты</th><th>Остаток</th></tr></thead><tbody>${v.rows.map((r) => `<tr><td>${r.n}</td><td>${rub(r.payment)}</td><td>${rub(r.principal)}</td><td>${rub(r.interest)}</td><td>${rub(r.balance)}</td></tr>`).join("")}</tbody></table></div>`,
  );
}
function compareProducts() {
  if (compareIds.length < 2) {
    toast("Выберите хотя бы два продукта");
    return;
  }
  modal(
    "Сравнение условий",
    `<p>В таблице текущие расчеты каждого продукта. Суммы, сроки и схемы могут различаться — проверьте их перед сравнением стоимости.</p><div class="tablewrap"><table><thead><tr><th>Параметр</th>${compareIds.map((id) => `<th>${productById(id).name}</th>`).join("")}</tr></thead><tbody>${[
      ["Сумма", (p, q) => rub(q.amount)],
      [
        "Срок",
        (p, q) =>
          p.kind === "overdraft" ? q.days + " дней" : q.months + " мес.",
      ],
      ["Ставка", (p, q) => q.rate + "% " + (p.daily ? "в день" : "годовых")],
      ["Залог", (p) => (p.secured ? "Нужен" : "Не нужен")],
      ["Проценты", (p, q) => rub(quoteMath(p, q).interest)],
      ["Максимальный платеж", (p, q) => rub(quoteMath(p, q).peak)],
      ["Проценты + услуги", (p, q) => rub(quoteMath(p, q).cost)],
    ]
      .map(
        ([label, fn]) =>
          `<tr><td>${label}</td>${compareIds.map((id) => `<td>${fn(productById(id), getQuote(id))}</td>`).join("")}</tr>`,
      )
      .join("")}</tbody></table></div>`,
  );
}
function matchPreferences() {
  const o = currentOrg();
  modal(
    "Уточнить задачу",
    `<form onsubmit="event.preventDefault();saveMatchPreferences(this)"><div class="field"><label>Цель</label><select name="goal">${options(
      [
        ["Закупка товара", "Закупка товара"],
        ["Закрытие кассового разрыва", "Кассовый разрыв"],
        ["Покупка оборудования", "Оборудование"],
        ["Покупка недвижимости", "Недвижимость"],
        ["Развитие бизнеса", "Развитие"],
        ["Рефинансирование", "Рефинансирование"],
      ],
      o.goal,
    )}</select></div><div class="formgrid"><div class="field"><label>Сумма, ₽</label><input name="amount" type="number" min="50000" max="150000000" required value="${o.amount || 1000000}"></div><div class="field"><label>Срок, месяцев</label><input name="months" type="number" min="1" max="120" required value="${o.months || 24}"></div></div><div class="field"><label>Обеспечение</label><select name="collateral">${options(
      [
        ["no", "Без залога"],
        ["realty", "Недвижимость"],
        ["transport", "Транспорт / оборудование"],
        ["buying", "Покупаемая недвижимость"],
      ],
      o.collateral || "no",
    )}</select></div><div class="field"><label>Получение денег</label><select name="frequency">${options(
      [
        ["once", "Одной суммой"],
        ["regular", "Частями"],
      ],
      o.frequency || "once",
    )}</select></div><button class="btn primary full">Обновить подбор</button></form>`,
  );
}
function saveMatchPreferences(form) {
  const o = currentOrg();
  for (const k of ["goal", "amount", "months", "collateral", "frequency"])
    o[k] = ["amount", "months"].includes(k)
      ? +form.elements[k].value
      : form.elements[k].value;
  quoteStates = {};
  save();
  closeModal();
  runMatching();
}
function dashboardV4() {
  const o = currentOrg();
  return (
    header(
      "Бизнес в фокусе",
      esc(o.name) + " · Финансы и заявки",
      btn("Подобрать продукт", "go('products')", "primary", "plus"),
    ) +
    `<section class="business-banner" id="business-banner">${bannerHTML()}</section><div class="analytics-board"><section class="panel"><div class="sectionhead"><h2>Финансовый портрет</h2><button class="link" onclick="addFinanceMonth()">Добавить месяц +</button></div><div class="chart-tools"><select aria-label="Период аналитики" onchange="analyticsPeriod=+this.value;refreshAnalytics()">${options(
      [
        ["3", "3 месяца"],
        ["6", "6 месяцев"],
        ["12", "12 месяцев"],
      ],
      analyticsPeriod,
    )}</select><select aria-label="Категория показателей" onchange="analyticsCategory=this.value;refreshAnalytics()">${options(
      [
        ["all", "Все показатели"],
        ["revenue", "Выручка"],
        ["expenses", "Расходы"],
        ["debt", "Платежи по кредитам"],
      ],
      analyticsCategory,
    )}</select></div><div id="finance-chart">${financeChart()}</div></section><section class="panel money-structure"><h2>На что хватает выручки</h2><p class="muted small">Средний месяц · по данным анкеты</p>${[
      ["Операционные расходы", o.expenses, "#86878d"],
      ["Платежи по кредитам", o.debt, "#f34a4e"],
      ["Остаток после платежей", o.revenue - o.expenses - o.debt, "#ededee"],
    ]
      .map(
        ([t, n, c]) =>
          `<div class="structure-row"><span>${t}</span><b>${rub(n)}</b><div><i style="width:${bounded((n / Math.max(1, o.revenue)) * 100, 0, 100)}%;background:${c}"></i></div></div>`,
      )
      .join(
        "",
      )}<button class="link" onclick="matchPreferences()">Какой платеж выдержит бизнес? ${icon("arrow-up-right")}</button></section></div><section class="panel dashboard-apps"><div class="sectionhead"><h2>Заявки и следующие шаги</h2><select aria-label="Порядок заявок" onchange="dashboardSort=this.value;$('#dashboard-app-list').innerHTML=dashboardApps();lucide.createIcons()">${options(
      [
        ["newest", "Сначала новые"],
        ["amount", "По сумме"],
        ["action", "Требуют внимания"],
      ],
      dashboardSort,
    )}</select></div><div class="application-funnel">${[
      ["Отправлены", "submitted"],
      ["В работе", "review"],
      ["Нужны сведения", "needs_info"],
      ["Одобрены", "approved"],
    ]
      .map(
        ([t, s]) =>
          `<button onclick="go('apps')"><b>${currentApps().filter((a) => a.status === s).length}</b><span>${t}</span></button>`,
      )
      .join(
        "",
      )}</div><div id="dashboard-app-list">${dashboardApps()}</div></section>`
  );
}
function bannerHTML() {
  const banners = [
      [
        "Под оборот бизнеса",
        "Закупки повторяются. Лимит — тоже.",
        "Сравните кредитную линию и кредит одной суммой.",
        "working",
        "repeat-2",
      ],
      [
        "Платежи не ждут",
        "Выручка придет. Расчеты идут.",
        "Посмотрите овердрафт для короткого кассового разрыва.",
        "gap",
        "arrow-left-right",
      ],
      [
        "Следующий этап",
        "Дайте планам больше места.",
        "Оборудование и коммерческая недвижимость для развития.",
        "investment",
        "building-2",
      ],
    ],
    b = banners[bannerIndex];
  return `<div><span>${b[0]}</span><h2>${b[1]}</h2><p>${b[2]}</p><button class="link" onclick="productFilter='${b[3]}';go('products')">Посмотреть продукты ${icon("arrow-right")}</button></div><div class="banner-visual" aria-hidden="true">${animatedIcon(b[4])}</div><div class="banner-controls"><button class="iconbtn" aria-label="Предыдущий баннер" onclick="changeBanner(-1)">${icon("chevron-up")}</button><span>${bannerIndex + 1} / 3</span><button class="iconbtn" aria-label="Следующий баннер" onclick="changeBanner(1)">${icon("chevron-down")}</button></div>`;
}
function changeBanner(d) {
  bannerIndex = (bannerIndex + d + 3) % 3;
  $("#business-banner").innerHTML = bannerHTML();
  lucide.createIcons();
}
function financeChart() {
  const o = currentOrg(),
    data = o.financeHistory || [],
    keys =
      analyticsCategory === "all"
        ? ["revenue", "expenses", "debt"]
        : [analyticsCategory],
    labels = {
      revenue: "Выручка",
      expenses: "Расходы",
      debt: "Кредитные платежи",
    },
    colors = { revenue: "#eeeef0", expenses: "#86878d", debt: "#f34a4e" },
    months = Array.from({ length: analyticsPeriod }, (_, i) => {
      const d = new Date();
      d.setDate(1);
      d.setMonth(d.getMonth() - analyticsPeriod + 1 + i);
      return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
    }),
    max = Math.max(
      1,
      ...data
        .filter((d) => months.includes(d.month))
        .flatMap((d) => keys.map((k) => d[k])),
    );
  return `<div class="chart-legend">${keys.map((k) => `<span><i style="background:${colors[k]}"></i>${labels[k]}</span>`).join("")}</div><div class="finance-bars" role="img" aria-label="Помесячные показатели компании"><span class="chart-scale">${compactMoney(max)}</span>${months
    .map((month) => {
      const d = data.find((d) => d.month === month);
      return `<div class="bar-month"><div class="bar-cluster">${d ? keys.map((k) => `<div title="${month} · ${labels[k]}: ${rub(d[k])}" style="height:${Math.max(1, (d[k] / max) * 100)}%;background:${colors[k]}"><span>${compactMoney(d[k])}</span></div>`).join("") : '<span class="missing-bar">—</span>'}</div><small>${new Date(month + "-02").toLocaleDateString("ru-RU", { month: "short" })}</small></div>`;
    })
    .join(
      "",
    )}</div><p class="chart-caption">${data.length ? "Данные введены вами. Значения из анкеты — средние за 3 месяца." : "Добавьте месячные показатели, чтобы увидеть динамику."} Прочерк означает, что данных за месяц нет.</p><details class="chart-data"><summary>Таблица значений</summary><table><thead><tr><th>Месяц</th>${keys.map((k) => `<th>${labels[k]}</th>`).join("")}</tr></thead><tbody>${data
    .filter((d) => months.includes(d.month))
    .map(
      (d) =>
        `<tr><td>${d.month}${d.source === "Анкета" ? " · среднее" : ""}</td>${keys.map((k) => `<td>${rub(d[k])}</td>`).join("")}</tr>`,
    )
    .join("")}</tbody></table></details>`;
}
function refreshAnalytics() {
  $("#finance-chart").innerHTML = financeChart();
}
function addFinanceMonth() {
  modal(
    "Показатели за месяц",
    `<form onsubmit="event.preventDefault();saveFinanceMonth(this)"><div class="field"><label>Месяц</label><input name="month" type="month" required max="${monthKey()}" value="${monthKey()}"></div>${[
      ["revenue", "Выручка"],
      ["expenses", "Расходы без кредитных платежей"],
      ["debt", "Кредитные платежи"],
    ]
      .map(
        ([k, t]) =>
          `<div class="field"><label>${t}, ₽</label><input name="${k}" type="number" min="0" required></div>`,
      )
      .join(
        "",
      )}<p>Если месяц уже есть, его значения будут заменены.</p><button class="btn primary">Сохранить показатели</button></form>`,
  );
}
function saveFinanceMonth(form) {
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
  refreshAnalytics();
  toast("Показатели сохранены");
}
function dashboardApps() {
  let list = [...currentApps()];
  list.sort((a, b) =>
    dashboardSort === "amount"
      ? b.amount - a.amount
      : dashboardSort === "action"
        ? Number(b.status === "needs_info") - Number(a.status === "needs_info")
        : b.created - a.created,
  );
  return list.length
    ? list
        .slice(0, 3)
        .map(
          (a) =>
            `<button class="compact-application" onclick="go('detail','${a.id}')"><div><b>${productById(a.product).name}</b><p>${rub(a.amount)} · ${a.status === "needs_info" ? "Добавьте запрошенные сведения" : "Открыть детали и историю"}</p></div>${badge(a)}${icon("arrow-up-right")}</button>`,
        )
        .join("")
    : '<div class="zero-inline"><p>Выберите продукт и проверьте платеж.<br>После отправки здесь появится статус заявки.</p><button class="link" onclick="go(\'products\')">Подобрать продукт →</button></div>';
}
function crmList() {
  let list = state.apps.filter(
    (a) =>
      (operatorFilter === "all" || a.status === operatorFilter) &&
      (crmOwner === "all" ||
        (crmOwner === "mine" ? a.assignee === operatorId : !a.assignee)) &&
      (crmProduct === "all" || a.product === crmProduct) &&
      (crmPeriod === "all" || Date.now() - a.created < +crmPeriod * 86400000) &&
      `${a.id} ${a.company} ${a.inn}`
        .toLowerCase()
        .includes(bankQuery.toLowerCase()),
  );
  return list.sort((a, b) =>
    operatorSort === "amount"
      ? b.amount - a.amount
      : operatorSort === "newest"
        ? b.created - a.created
        : operatorSort === "priority"
          ? Number(b.status === "submitted") -
              Number(a.status === "submitted") || a.created - b.created
          : a.created - b.created,
  );
}
function queueV4() {
  return (
    header(
      "Рабочая очередь",
      `${state.apps.length} заявок · ${esc(operatorId)}`,
      btn("Обновить", "refreshQueue()", "", "refresh-cw"),
    ) +
    `<div class="crm-summary">${[
      ["Все", "all"],
      ["Новые", "submitted"],
      ["В работе", "review"],
      ["Ждем клиента", "needs_info"],
      ["Одобрены", "approved"],
    ]
      .map(
        ([t, v]) =>
          `<button data-filter="${v}" class="${operatorFilter === v ? "on" : ""}" onclick="operatorFilter='${v}';updateBankRows()">${t}<b>${v === "all" ? state.apps.length : state.apps.filter((a) => a.status === v).length}</b></button>`,
      )
      .join(
        "",
      )}</div><div class="crm-filters"><input aria-label="Поиск заявок" placeholder="Компания, ИНН, номер заявки" value="${esc(bankQuery)}" oninput="bankQuery=this.value;updateBankRows()"><select aria-label="Ответственный" onchange="crmOwner=this.value;updateBankRows()">${options(
      [
        ["all", "Все ответственные"],
        ["mine", "Мои заявки"],
        ["free", "Без ответственного"],
      ],
      crmOwner,
    )}</select><select aria-label="Продукт" onchange="crmProduct=this.value;updateBankRows()">${options([["all", "Все продукты"], ...products.map((p) => [p.id, p.name])], crmProduct)}</select><select aria-label="Период заявок" onchange="crmPeriod=this.value;updateBankRows()">${options(
      [
        ["all", "За все время"],
        ["1", "За сутки"],
        ["7", "За неделю"],
        ["30", "За месяц"],
      ],
      crmPeriod,
    )}</select><select aria-label="Сортировка очереди" onchange="operatorSort=this.value;updateBankRows()">${options(
      [
        ["oldest", "Сначала ранние"],
        ["newest", "Сначала новые"],
        ["amount", "Сумма по убыванию"],
        ["priority", "Сначала новые заявки"],
      ],
      operatorSort,
    )}</select></div><div class="crm-actions"><div class="tabs"><button onclick="crmView='table';updateBankRows()">Таблица</button><button onclick="crmView='board';updateBankRows()">Доска</button></div><button class="link" onclick="assignSelected()">Взять выбранные в работу</button><span id="crm-result-count"></span></div><div id="crm-results">${crmResults()}</div>`
  );
}
function crmResults() {
  const list = crmList();
  if (!list.length)
    return '<section class="panel empty"><h3>Заявок по этим условиям нет</h3><p>Новые заявки появятся после отправки клиентом. Попробуйте изменить фильтры.</p></section>';
  if (crmView === "board")
    return `<div class="crm-board">${[
      ["Новые", "submitted"],
      ["В работе", "review"],
      ["Ждем клиента", "needs_info"],
      ["Решения", "done"],
    ]
      .map(
        ([t, s]) =>
          `<section><h3>${t}</h3>${list
            .filter((a) =>
              s === "done"
                ? !["submitted", "review", "needs_info"].includes(a.status)
                : a.status === s,
            )
            .map(
              (a) =>
                `<button class="crm-card" onclick="go('detail','${a.id}')"><b>${esc(a.company)}</b><span>${rub(a.amount)}</span><small>${productById(a.product).name}</small>${badge(a)}<small>${esc(a.assignee || "Без ответственного")}</small></button>`,
            )
            .join("")}</section>`,
      )
      .join("")}</div>`;
  return `<section class="panel tablewrap crm-table"><table><thead><tr><th></th><th>Компания / заявка</th><th>Продукт / сумма</th><th>Этап</th><th>Ответственный</th><th>В очереди</th><th>Следующее действие</th></tr></thead><tbody>${list.map((a) => `<tr><td><input type="checkbox" aria-label="Выбрать ${a.id}" ${crmSelected.has(a.id) ? "checked" : ""} onchange="this.checked?crmSelected.add('${a.id}'):crmSelected.delete('${a.id}')"></td><td><button class="link" onclick="go('detail','${a.id}')"><b>${esc(a.company)}</b></button><small>${esc(a.inn)} · ${a.id}</small></td><td><b>${rub(a.amount)}</b><small>${productById(a.product).name}</small></td><td>${badge(a)}</td><td>${esc(a.assignee || "Не назначен")}</td><td>${Math.max(0, Math.floor((Date.now() - a.created) / 3600000))} ч</td><td><button class="link" onclick="go('detail','${a.id}')">${a.status === "submitted" ? "Разобрать заявку" : a.status === "needs_info" ? "Проверить дополнения" : "Открыть карточку"} →</button></td></tr>`).join("")}</tbody></table></section>`;
}
function updateCrm() {
  const el = $("#crm-results");
  if (el) el.innerHTML = crmResults();
  setText("#crm-result-count", "Найдено: " + crmList().length);
  document
    .querySelectorAll("[data-filter]")
    .forEach((b) =>
      b.classList.toggle("on", b.dataset.filter === operatorFilter),
    );
  lucide.createIcons();
}
function assignV4(id) {
  const a = state.apps.find((a) => a.id === id);
  if (!a) return;
  a.assignee = operatorId;
  if (a.status === "submitted") a.status = "review";
  event(a, "Ответственный: " + operatorId);
  render();
}
function assignSelected() {
  for (const a of state.apps.filter(
    (a) => crmSelected.has(a.id) && ["submitted", "review"].includes(a.status),
  )) {
    a.assignee = operatorId;
    if (a.status === "submitted") a.status = "review";
    event(a, "Назначена аналитику " + operatorId);
  }
  crmSelected.clear();
  updateCrm();
  toast("Ответственный назначен");
}
function appQuote(a) {
  const p = a.productSnapshot || productById(a.product);
  return {
    p,
    q: {
      amount: a.amount,
      months: a.months,
      days: a.days || 30,
      rate: a.rate ?? p.daily ?? p.rate,
      scheme: a.scheme || p.scheme,
      fee: a.fee || 0,
      stress: 0,
    },
  };
}
function appCalculation(a) {
  const { p, q } = appQuote(a);
  return quoteMath(p, q);
}
function riskV4(a) {
  const p = productById(a.product),
    v = appCalculation(a),
    pay = v.peak,
    cash = a.revenue - a.expenses,
    load = (pay + a.debt) / Math.max(1, cash),
    score = Math.max(
      0,
      Math.min(
        100,
        Math.round(
          92 -
            (load > 0.7 ? 35 : load > 0.4 ? 18 : 4) -
            (a.late ? 40 : 0) -
            (a.age < p.minAge ? 20 : 0),
        ),
      ),
    ),
    alt = Math.min(
      p.max,
      Math.floor(Math.max(0, cash * 0.4 - a.debt) / (pay / a.amount) / 10000) *
        10000,
    );
  return {
    pay,
    cash,
    load,
    score,
    alt,
    result:
      a.late || cash <= 0
        ? "rejected"
        : a.age < p.minAge
          ? "review"
          : load > 0.6 || a.amount > p.max
            ? alt < p.min
              ? "rejected"
              : "alternative"
            : "approved",
  };
}
function operatorDetailV4() {
  const a = state.apps.find((a) => a.id === selected);
  if (!a) return queueV4();
  const r = risk(a),
    v = appCalculation(a);
  return (
    header(
      esc(a.company),
      `${a.id} · ${productById(a.product).name}`,
      btn("К очереди", "go('bank')", "", "arrow-left"),
    ) +
    `<div class="operator-grid"><section class="panel"><div class="sectionhead"><h2>Досье заявки</h2>${badge(a)}</div><div class="operator-facts">${[
      ["Сумма", rub(a.amount)],
      ["ИНН", a.inn],
      ["Цель", a.goal],
      ["Возраст бизнеса", a.age + " мес."],
      ["Выручка / месяц", rub(a.revenue)],
      ["Расходы / месяц", rub(a.expenses)],
      ["Действующие платежи", rub(a.debt)],
      ["Ответственный", a.assignee || "Не назначен"],
    ]
      .map(([t, n]) => `<div><span>${t}</span><b>${esc(n)}</b></div>`)
      .join(
        "",
      )}</div><h3>Документы · ${a.docs.length}</h3>${a.docs.map((d) => `<p class="audit-line">${icon("file-text")} ${esc(d.name)}</p>`).join("") || "<p>Вложения отсутствуют</p>"}<h3>Контроль рассмотрения</h3>${[
      ["numbers", "Показатели сверены с выпиской"],
      ["debt", "Действующие обязательства уточнены"],
      ["collateral", "Обеспечение / поручительство проверено"],
    ]
      .map(
        ([k, t]) =>
          `<label class="checkline"><input type="checkbox" ${a.checks?.[k] ? "checked" : ""} onchange="saveCheck('${a.id}','${k}',this.checked)">${t}</label>`,
      )
      .join(
        "",
      )}<details><summary>История · ${a.history.length}</summary>${a.history.map((h) => `<p class="audit-line">${esc(h.text)}<small>${esc(h.at)}</small></p>`).join("")}</details></section><section class="panel operator-decision"><span class="badge">Помощник аналитика</span><h2>Кратко о заявке</h2><p>На ${esc(a.goal.toLowerCase())} запрошено ${rub(a.amount)}. Свободный поток до кредитов — ${rub(r.cash)} в месяц.</p><div class="summary-row"><span>Максимальный платеж</span><b>${rub(v.peak)}</b></div><div class="summary-row"><span>Проценты и услуги</span><b>${rub(v.cost)}</b></div><div class="summary-row"><span>Остаток в месяц пика</span><b>${rub(r.cash - a.debt - v.peak)}</b></div><p class="decision-note">${a.late ? "Указана просрочка. Уточните сумму, срок и погашение." : r.load > 0.6 ? "Пиковая нагрузка выше 60% свободного потока. Проверьте источник погашения и меньшую сумму." : "Проверьте соответствие выручки выписке и требования продукта."}</p><small class="muted">Основание: анкета клиента и расчет выбранного продукта. Сводка не заменяет решение аналитика.</small><div class="operator-actions">${btn("Взять в работу", `assignApplication('${a.id}')`, "light", "user-check")}${!["funded", "withdrawn", "signed"].includes(a.status) ? btn("Запросить сведения", `requestInfo('${a.id}')`, "", "file-plus") + btn("Принять решение", `manualModal('${a.id}')`, "primary", "check") : ""}${btn("График платежей", `schedule('${a.id}')`, "", "calendar-days")}</div><h3>Внутренняя заметка</h3><textarea id="crm-note" rows="3" placeholder="Что выяснить до решения">${esc(a.internalNote || "")}</textarea><button class="link" onclick="saveCrmNote('${a.id}')">Сохранить заметку</button></section></div>`
  );
}
function saveCheck(id, k, v) {
  const a = state.apps.find((a) => a.id === id);
  a.checks ??= {};
  a.checks[k] = v;
  event(a, "Контроль " + k + ": " + (v ? "проверено" : "проверка снята"));
}
function saveCrmNote(id) {
  const a = state.apps.find((a) => a.id === id);
  a.internalNote = $("#crm-note").value.trim();
  save();
  toast("Заметка сохранена");
}
const oldApplicationForm = applicationForm,
  oldApplications = applications,
  oldDetail = detail;
function applicationV4() {
  const a = state.draft;
  if (!a) return catalogV4();
  const v = appCalculation(a),
    { p, q } = appQuote(a);
  let html = oldApplicationForm();
  const startAt = html.indexOf("<aside>"),
    endAt = html.indexOf("</aside>", startAt);
  if (startAt >= 0)
    html =
      html.slice(0, startAt) +
      `<aside><section class="panel"><span class="muted">Выбранные условия</span><h2>${rub(a.amount)}</h2><div class="summary-row"><span>Ставка расчета</span><b>${q.rate}% ${p.daily ? "в день" : "годовых"}</b></div><div class="summary-row"><span>Максимальный платеж</span><b>${rub(v.peak)}</b></div><div class="summary-row"><span>Проценты + услуги</span><b>${rub(v.cost)}</b></div><div class="summary-row"><span>Всего</span><b>${rub(v.total)}</b></div><p class="small muted">${p.kind === "overdraft" ? "Возврат долга через " + q.days + " дней" : p.daily ? "Основной долг возвращается в конце транша" : "Срок " + q.months + " месяцев"}. Расчет предварительный, условия подтверждает банк.</p><button class="link" onclick="scheduleModal(appCalculation(state.draft))">Посмотреть график</button><button class="link" onclick="go('products')">Вернуться к продуктам</button></section></aside>` +
      html.slice(endAt + 8);
  return html;
}
function nextStepV4() {
  const a = state.draft;
  if (step === 2 && !a.docs.length) {
    setText(
      "#formerror",
      "Приложите выписку, чтобы банк мог проверить показатели.",
    );
    return;
  }
  if (step === 3) {
    if (!a.consent) {
      setText(
        "#formerror",
        "Подтвердите данные и согласие на рассмотрение заявки.",
      );
      return;
    }
    const obj = JSON.parse(JSON.stringify(a));
    obj.id = "AK-" + crypto.randomUUID().slice(0, 8).toUpperCase();
    obj.status = "submitted";
    obj.created = Date.now();
    obj.history = [];
    state.apps.unshift(obj);
    state.draft = null;
    event(obj, "Заявка отправлена клиентом");
    go("detail", obj.id);
    toast("Заявка отправлена на рассмотрение");
    return;
  }
  previousNextStep();
}
function clientDetailV4() {
  const a = state.apps.find((a) => a.id === selected);
  if (!a || a.organizationId !== state.activeOrg) return applications();
  const v = appCalculation(a),
    { p, q } = appQuote(a);
  return (
    header(p.name, a.id + " · " + esc(a.company), badge(a)) +
    `<div class="grid twocol"><section class="panel"><h2>${statuses[a.status][0]}</h2><p>${esc(a.comment || a.manualReason || { submitted: "Заявка в очереди банка. Следите за статусом здесь.", review: "Аналитик рассматривает сведения и документы.", approved: "Проверьте предложенные условия перед подтверждением.", needs_info: "Добавьте сведения, которые запросил банк.", alternative: "Банк предлагает скорректировать сумму финансирования.", signed: "Условия подтверждены.", funded: "График доступен в карточке.", withdrawn: "Рассмотрение остановлено.", rejected: "Ознакомьтесь с основанием решения." }[a.status])}</p>${a.status === "needs_info" ? uploadUI(a.id) + btn("Отправить дополнение", `resubmit('${a.id}')`, "primary", "send") : ""}${a.status === "approved" ? btn("Посмотреть условия", `contract('${a.id}')`, "primary", "file-check") : ""}${a.status === "alternative" ? `<p>Предложение: ${rub(a.offerAmount || risk(a).alt)}</p>` + btn("Принять условия", `acceptOffer('${a.id}')`, "primary", "check") : ""}${a.status === "signed" ? btn("Подтвердить получение", `fund('${a.id}')`, "light", "wallet") : ""}<h3 class="history-title">История заявки</h3>${a.history.map((h) => `<p class="audit-line">${esc(h.text)}<small>${esc(h.at)}</small></p>`).join("")}${!["signed", "funded", "withdrawn", "rejected"].includes(a.status) ? btn("Отозвать заявку", `withdraw('${a.id}')`, "", "x") : ""}</section><aside class="panel"><h2>${rub(a.amount)}</h2>${[
      ["Ставка расчета", q.rate + "% " + (p.daily ? "в день" : "годовых")],
      ["Срок", p.kind === "overdraft" ? q.days + " дней" : q.months + " мес."],
      ["Максимальный платеж", rub(v.peak)],
      ["Проценты + услуги", rub(v.cost)],
      ["Всего к возврату", rub(v.total)],
    ]
      .map(
        ([k, n]) =>
          `<div class="summary-row"><span>${k}</span><b>${n}</b></div>`,
      )
      .join(
        "",
      )}<button class="link" onclick="schedule('${a.id}')">График платежей →</button><p class="small muted">${p.daily ? "Проценты ежемесячно, основной долг в конце. " : ""}Окончательные условия фиксируются банком.</p>${btn("Задать вопрос", "openAssistant()", "", "message-circle")}</aside></div>`
  );
}
function contractV4(id) {
  const a = state.apps.find((a) => a.id === id),
    v = appCalculation(a),
    { p, q } = appQuote(a);
  modal(
    "Условия финансирования",
    `<p>${esc(a.company)} · ${p.name}</p><div class="summary-row"><span>Сумма</span><b>${rub(a.amount)}</b></div><div class="summary-row"><span>Ставка</span><b>${q.rate}% ${p.daily ? "в день" : "годовых"}</b></div><div class="summary-row"><span>Всего с указанными услугами</span><b>${rub(v.total)}</b></div><p>Проверьте сумму, график и дополнительные расходы перед подтверждением.</p><label class="checkline"><input id="signagree" type="checkbox">Я ознакомился с условиями</label>${btn("Подтвердить условия", `sign('${id}')`, "primary", "check")}`,
  );
}
function shellV4() {
  let html = previousShell();
  for (const p of V4_HIDDEN)
    html = html.replace(
      new RegExp('<button[^>]*data-nav="' + p + '"[\\s\\S]*?<\\/button>', "g"),
      "",
    );
  html = html.replace(
    /<button class="iconbtn notifications"[\s\S]*?<\/button>/g,
    "",
  );
  return html.replaceAll(
    "OP-2026 · Рабочее место",
    esc(operatorId) + " · Рабочее место",
  );
}
function bankLoginV4() {
  const id = $("#bank-id").value.trim(),
    pw = $("#bank-password").value;
  if (!id || !pw) {
    setText("#bank-error", "Заполните корпоративный ID и пароль.");
    return;
  }
  operatorId = id;
  sessionStorage.setItem("alfa-operator-id", id);
  operatorSession = true;
  sessionStorage.setItem("alfa-operator-session", "OP-2026");
  loadOperatorState();
  page = "bank";
  render();
}
// v3 gallery and hidden routes stay in source for restoration. Current navigation excludes them.
onboardingScreen = onboardV4;
onboardNext = onboardNextV4;
catalog = catalogV4;
overview = dashboardV4;
appShell = shellV4;
bankQueue = queueV4;
updateBankRows = updateCrm;
operatorDetail = operatorDetailV4;
assignApplication = assignV4;
submitBankLogin = bankLoginV4;
risk = riskV4;
applicationForm = applicationV4;
nextStep = nextStepV4;
detail = clientDetailV4;
contract = contractV4;
schedule = (id) => {
  const a = state.apps.find((a) => a.id === id);
  scheduleModal(
    appCalculation(a),
    a.product === "overdraft" ? "День" : "Месяц",
  );
};
applications = () =>
  oldApplications().replaceAll("Новая заявка", "Подобрать продукт");
initEffects = () => {
  previousEffects();
  if (page === "products" && expandedProduct) updateQuote(expandedProduct);
};
const oldSwitchOrg = switchOrg;
switchOrg = (id) => {
  quoteStates = {};
  matchDone = false;
  expandedProduct = null;
  compareIds = [];
  if ($("#assistant-root")) $("#assistant-root").innerHTML = "";
  oldSwitchOrg(id);
};
render();
prevStep = () => {
  if (step <= 1) {
    go("products");
    return;
  }
  step--;
  state.draft.step = step;
  save();
  render();
};
start = (id, force = false) => {
  if (state.draft?.product === id && !force) {
    step = Math.max(1, state.draft.step || 1);
    state.draft.step = step;
    save();
    go("apply");
  } else {
    expandedProduct = id;
    go("products");
  }
};
requestInfo = (id) =>
  modal(
    "Запросить сведения",
    `<div class="field"><label>Шаблон запроса</label><select onchange="$('#requesttext').value=this.value"><option>Добавьте выписку за последние 6 месяцев.</option><option>Уточните действующие кредиты: остаток долга и ежемесячный платеж.</option><option>Приложите сведения о предполагаемом залоге и праве собственности.</option><option>Уточните источник погашения основного долга в конце срока.</option></select></div><div class="field"><label>Сообщение клиенту</label><textarea id="requesttext" rows="4">Добавьте выписку за последние 6 месяцев.</textarea></div>${btn("Отправить запрос", `sendRequest('${id}')`, "primary", "send")}`,
  );
operatorProfile = () =>
  modal(
    "Рабочее место",
    `<p>Кредитный аналитик · ${esc(operatorId)}</p>${btn("Завершить смену", "logout()", "", "log-out")}`,
  );
