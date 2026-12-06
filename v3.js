let entryMode = sessionStorage.getItem("alfa-entry-mode") || null,
  entryChoice = "client",
  operatorSession =
    sessionStorage.getItem("alfa-operator-session") === "OP-2026",
  assistantOpen = false,
  operatorFilter = "all",
  operatorSort = "oldest",
  ticketSelected = null;
const originalClientDetail = detail,
  originalClientOverview = overview,
  originalSave = legacySave;
function setText(selector, value) {
  const el = $(selector);
  if (el && el.textContent !== String(value)) el.textContent = value;
}
function safeJSON(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}
function readAllApplications() {
  const result = new Map();
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key.startsWith("alfa-demo-state-v2:")) continue;
    const d = safeJSON(key, {});
    for (const app of d.apps || [])
      result.set(app.id, {
        ...app,
        ownerAccount: key.slice("alfa-demo-state-v2:".length),
      });
  }
  return [...result.values()];
}
function loadOperatorState() {
  state = {
    ...initial(),
    role: "bank",
    onboardingComplete: true,
    apps: readAllApplications(),
    collapsed: safeJSON("alfa-bank-collapsed", false),
  };
  normalizeState();
}
function save() {
  try {
    if (entryMode === "bank" && operatorSession) {
      const grouped = new Map();
      for (const a of state.apps) {
        if (!a.ownerAccount) continue;
        if (!grouped.has(a.ownerAccount)) grouped.set(a.ownerAccount, []);
        grouped.get(a.ownerAccount).push(a);
      }
      for (const [owner, apps] of grouped) {
        const key = "alfa-demo-state-v2:" + owner,
          d = safeJSON(key, initial());
        const updates = new Map(
          apps.map(({ ownerAccount, ...app }) => [app.id, app]),
        );
        d.apps = (d.apps || []).map((a) => updates.get(a.id) || a);
        localStorage.setItem(key, JSON.stringify(d));
      }
      localStorage.setItem(
        "alfa-bank-collapsed",
        JSON.stringify(state.collapsed),
      );
      return;
    }
    originalSave();
  } catch {
    toast("Не удалось сохранить изменения");
  }
}
function entrance() {
  return `<main class="entrance"><div class="entrance-wordmark">ДЕМО<span></span></div><section class="entrance-center"><span class="entrance-eyebrow">Кредитный кабинет</span><h1>На какой вы стороне?</h1><div class="entry-switch" data-choice="${entryChoice}" role="group" aria-label="Выбор кабинета"><span class="entry-thumb"></span><button class="${entryChoice === "client" ? "chosen" : ""}" aria-pressed="${entryChoice === "client"}" onclick="selectEntry('client',this)">${animatedIcon("briefcase-business")}Клиент</button><button class="${entryChoice === "bank" ? "chosen" : ""}" aria-pressed="${entryChoice === "bank"}" onclick="selectEntry('bank',this)">${animatedIcon("columns-3")}Банк</button></div><p id="entry-description">${entryChoice === "client" ? "Найти финансирование для своего бизнеса." : "Рассмотреть заявки и помочь бизнесу расти."}</p>${btn("Продолжить", "enterChosen()", "light", "arrow-right")}</section><span class="entrance-bottom">Один процесс. Два кабинета.</span></main>`;
}
function selectEntry(value, button) {
  entryChoice = value;
  $(".entry-switch").dataset.choice = value;
  for (const b of $(".entry-switch").querySelectorAll("button")) {
    b.classList.toggle("chosen", b === button);
    b.setAttribute("aria-pressed", b === button ? "true" : "false");
  }
  setText(
    "#entry-description",
    value === "client"
      ? "Найти финансирование для своего бизнеса."
      : "Рассмотреть заявки и помочь бизнесу расти.",
  );
}
function enterChosen() {
  entryMode = entryChoice;
  sessionStorage.setItem("alfa-entry-mode", entryMode);
  if (entryMode === "bank") {
    if (operatorSession) loadOperatorState();
    page = "bank";
  } else {
    if (currentAccount)
      state = safeJSON("alfa-demo-state-v2:" + currentAccount, initial());
    state.role = "client";
    page = "overview";
  }
  render();
}
function backToEntrance() {
  assistantOpen = false;
  closeAssistant();
  entryMode = null;
  sessionStorage.removeItem("alfa-entry-mode");
  render();
}
function bankLogin() {
  return `<main class="auth-layout bank-auth"><section class="auth-story"><div class="auth-brand">ДЕМО<span></span></div><div class="auth-story-body"><span class="glass-tag">Рабочее место банка ${icon("shield-check")}</span><h1>Видеть главное.<br>Решать быстрее.</h1><p>Заявки, документы и контекст клиента.<br>Все, что нужно для следующего решения.</p><div class="bank-auth-art" aria-hidden="true"><span>01</span><i></i><span>02</span><i></i><span>03</span></div></div></section><section class="auth-form-side"><div class="auth-top"><button class="link" onclick="backToEntrance()">${icon("arrow-left")} Другой кабинет</button></div><div class="auth-form-wrap"><span class="eyebrow muted">Для сотрудников банка</span><h2>Вход в систему.</h2><p class="auth-desc">Используйте корпоративный ID и пароль,<br>полученные от администратора.</p><form onsubmit="event.preventDefault();submitBankLogin()"><div class="field"><label for="bank-id">Корпоративный ID</label><input id="bank-id" autocomplete="username" required placeholder="Например, OP-2026"></div><div class="field"><label for="bank-password">Пароль</label><input id="bank-password" type="password" autocomplete="current-password" required placeholder="Ваш пароль"></div><div id="bank-error" role="alert" class="error"></div><button class="btn primary full">Войти в рабочее место ${icon("arrow-right")}</button></form></div></section></main>`;
}
function submitBankLogin() {
  if (
    $("#bank-id").value.trim().toUpperCase() !== "OP-2026" ||
    $("#bank-password").value !== "Alfa2026!"
  ) {
    setText("#bank-error", "Проверьте корпоративный ID и пароль.");
    return;
  }
  operatorSession = true;
  sessionStorage.setItem("alfa-operator-session", "OP-2026");
  loadOperatorState();
  page = "bank";
  render();
}
function logout() {
  if (entryMode === "bank") {
    save();
    operatorSession = false;
    sessionStorage.removeItem("alfa-operator-session");
  } else {
    save();
    sessionStorage.removeItem("alfa-demo-session-v2");
    currentAccount = null;
    accountName = "";
    state = initial();
    authMode = "login";
  }
  chat = [];
  closeAssistant();
  if ($("#assistant-root")) $("#assistant-root").innerHTML = "";
  shownReplies.clear();
  closeModal();
  backToEntrance();
}
function render() {
  normalizeState();
  let html;
  if (!entryMode) html = entrance();
  else if (entryMode === "bank" && !operatorSession) html = bankLogin();
  else if (entryMode === "client" && !currentAccount) html = authScreen();
  else if (
    entryMode === "client" &&
    (!state.onboardingComplete || !state.organizations.length)
  )
    html = onboardingScreen();
  else html = appShell();
  $("#app").innerHTML = html;
  document.body.dataset.page = !entryMode
    ? "entrance"
    : entryMode === "bank" && !operatorSession
      ? "bank-login"
      : entryMode === "client" && !currentAccount
        ? "auth"
        : entryMode === "client" && !state.onboardingComplete
          ? "onboard"
          : page;
  lucide.createIcons();
  initEffects();
  if (page === "simulator" && $("#sim-result")) updateSimulation();
}
function appShell() {
  const bank = entryMode === "bank",
    org = currentOrg();
  state.role = bank ? "bank" : "client";
  const navigation = bank
    ? [
        ["bank", "columns-3", "Очередь заявок"],
        ["tickets", "message-circle", "Обращения"],
        ["bank-history", "history", "История решений"],
      ]
    : [
        ...navs.slice(0, 3),
        ["advisor", "scan-line", "План финансирования"],
        ...navs.slice(3),
      ];
  return `<div class="layout ${state.collapsed ? "collapsed" : ""} ${bank ? "bank-layout" : ""}"><aside class="sidebar"><div class="brandrow"><button class="brand" onclick="go('${bank ? "bank" : "overview"}')">ДЕМО<span class="brand-dot"></span></button><button class="collapsebtn" aria-label="Свернуть меню" onclick="toggleSidebar()">${icon("panel-left-close")}</button></div>${bank ? `<div class="operator-identity"><div class="org-monogram">АК</div><div class="company-copy"><b>Кредитный аналитик</b><span>OP-2026 · Рабочее место</span></div></div>` : `<button class="company" onclick="organizationPicker()" title="Сменить организацию"><div class="org-monogram">${esc(org.monogram)}</div><div class="company-copy"><b>${esc(org.name)}</b><span>${{ retail: "Торговля", production: "Производство", services: "Услуги" }[state.profile]} ${icon("chevrons-up-down")}</span></div></button>`}<nav class="nav">${navigation.map(([p, i, t]) => `<button title="${t}" data-nav="${p}" class="${page === p ? "active" : ""}" onclick="go('${p}')">${animatedIcon(i)}<span class="navtext">${t}</span>${p === "apps" ? `<span class="count">${currentApps().length}</span>` : ""}</button>`).join("")}</nav><div class="sidebarfoot">${bank ? "" : `<button class="sidebar-help" onclick="openAssistant()">${animatedIcon("message-circle")}<span>Помощник</span></button>`}<button class="sidebar-settings" onclick="${bank ? "logout()" : "settingsModal()"}">${icon(bank ? "log-out" : "sliders-horizontal")}<span>${bank ? "Выйти" : "Настройки"}</span></button></div></aside><button class="mobilebackdrop" aria-label="Закрыть меню" onclick="$('.sidebar').classList.remove('open');this.classList.remove('visible')"></button><main class="main"><header class="topbar"><div class="row"><button class="iconbtn mobilemenu" aria-label="Меню" onclick="$('.sidebar').classList.toggle('open');$('.mobilebackdrop').classList.toggle('visible')">${icon("menu")}</button><span class="breadcrumb">${bank ? "Заявка. Контекст. Решение." : "Ваш бизнес. Ваши правила."}</span></div><div class="topright">${bank ? '<span class="operator-presence"><i></i> На линии</span>' : `<button class="iconbtn notifications" aria-label="Уведомления" onclick="go('feed')">${animatedIcon("radio")}</button>`}<button class="avatar" aria-label="Профиль" onclick="${bank ? "operatorProfile()" : "settingsModal()"}">${bank ? "АК" : esc((accountName || "Я").slice(0, 1).toUpperCase())}</button></div></header><div class="content view-${page}">${page === "detail" ? (bank ? operatorDetail() : detail()) : ({ overview, products: catalog, apps: applications, apply: applicationForm, simulator, documents, feed, advisor, bank: bankQueue, tickets: ticketQueue, "bank-history": bankHistory }[page] || overview)()}</div></main></div>${bank ? "" : `<button class="floathelp" onclick="openAssistant()">${animatedIcon("message-circle")}<span>Поможем разобраться</span></button>`}`;
}
function go(p, id) {
  if (processing) return;
  page = p;
  selected = id || null;
  render();
  window.scrollTo(0, 0);
}
function setRole(role) {
  entryChoice = role;
  backToEntrance();
}
function selectOnboard(key, value, button) {
  state.onboarding[key] = value;
  save();
  const list = button.parentElement;
  list.querySelectorAll("button").forEach((b) => {
    b.classList.toggle("selected", b === button);
    const last = b.querySelector("svg:last-child");
    if (last) last.outerHTML = icon(b === button ? "circle-check" : "circle");
  });
  lucide.createIcons();
}
function switchAuth(mode) {
  const email = $("#authemail")?.value || "",
    password = $("#authpassword")?.value || "",
    name = $("#authname")?.value || "";
  authMode = mode;
  const doc = new DOMParser().parseFromString(authScreen(), "text/html");
  $(".auth-form-wrap").innerHTML =
    doc.querySelector(".auth-form-wrap").innerHTML;
  $("#authemail").value = email;
  $("#authpassword").value = password;
  if ($("#authname")) $("#authname").value = name;
  lucide.createIcons();
}
function setIndustry(value, button) {
  state.profile = value;
  currentOrg().profile = value;
  save();
  if (page === "products") {
    document
      .querySelectorAll(".tabs button")
      .forEach((b) => b.classList.toggle("on", b === button));
    $("#product-cards").innerHTML = productCards();
    lucide.createIcons();
    initEffects();
  } else if (page === "feed") {
    document
      .querySelectorAll(".tabs button")
      .forEach((b) => b.classList.toggle("on", b === button));
    $("#news-list").innerHTML = newsItems();
    lucide.createIcons();
  }
}
function filterApplications(value, button) {
  appFilter = value;
  const doc = new DOMParser().parseFromString(applications(), "text/html");
  const content = $(".content");
  content.innerHTML = doc.body.innerHTML;
  lucide.createIcons();
  initEffects();
}
function operatorProfile() {
  modal(
    "Рабочее место",
    `<p>Кредитный аналитик · OP-2026</p><p>Доступны все заявки клиентов, запросы документов и обращения в поддержку.</p>${btn("Завершить смену", "logout()", "", "log-out")}`,
  );
}
function overview() {
  const org = currentOrg(),
    active = currentApps().filter(
      (a) => !["funded", "withdrawn", "rejected"].includes(a.status),
    ),
    cash = org.revenue - org.expenses;
  return (
    header(
      `Здравствуйте, ${esc(accountName || "предприниматель")}.`,
      `${esc(org.name)} · Бизнес под контролем`,
      btn("Новая заявка", "go('products')", "primary", "plus"),
    ) +
    `<div class="overview-board"><div class="overview-top"><section class="panel hero tilt-card"><div class="hero-copy"><span class="hero-tag">Финансирование под вашу задачу ${icon("arrow-up-right")}</span><h2>У планов есть<br>продолжение.</h2><p>Найдем сумму и платеж,<br>с которыми бизнесу комфортно.</p>${btn("Собрать мой план", "go('advisor')", "light", "arrow-right")}</div><div class="hero-art" aria-hidden="true"><div class="glass-orbit orbit-one"></div><div class="glass-credit"><div class="credit-top">ДЕМО <span>● ●</span></div><div class="credit-chip">${icon("nfc")}</div><div class="credit-arrow">↗</div><div class="credit-bottom">Больше возможностей<span>•••• 2026</span></div></div><div class="floating-ball ball-one"></div></div></section><section class="panel cash-card tilt-card"><div class="row between"><span>Свободный поток</span>${icon("move-up-right")}</div><div><div class="cash-number">${compactMoney(cash)}</div><p>в месяц до кредитных платежей</p></div><div class="cash-caption"><span>${cash > 0 ? "Есть пространство для роста" : "Проверьте доходы и расходы"}</span><button class="round-arrow" aria-label="Открыть симулятор" onclick="go('simulator')">${icon("arrow-up-right")}</button></div></section></div><div class="grid metricgrid"><section class="panel metric tilt-card"><span>Выручка за месяц</span><div class="value">${compactMoney(org.revenue)}</div></section><section class="panel metric tilt-card"><span>Текущие платежи</span><div class="value">${compactMoney(org.debt)}</div></section><button class="panel metric metric-action tilt-card" onclick="sim.shock=-20;go('simulator')"><div class="row between"><span>Проверить устойчивость</span>${animatedIcon("chart-no-axes-combined")}</div><h3>А если выручка −20%?</h3></button></div><div class="grid dashboard"><section class="panel applications-panel"><div class="sectionhead"><h2>В работе <span class="section-count">${active.length}</span></h2><button class="link" onclick="go('apps')">Все заявки ${icon("arrow-up-right")}</button></div>${active.length ? `<button class="compact-application" onclick="go('detail','${active[0].id}')"><div><b>${products.find((p) => p.id === active[0].product).name}</b><p>${rub(active[0].amount)} · ${active[0].months} мес.</p></div>${badge(active[0])}${icon("arrow-up-right")}</button>` : `<div class="zero-inline"><p>Первая заявка — первый шаг<br>к вашему следующему плану.</p><button class="round-arrow" aria-label="Создать первую заявку" onclick="go('products')">${icon("plus")}</button></div>`}</section><section class="panel focus-panel tilt-card"><div class="sectionhead"><h2>Рекомендуем</h2>${icon("scan-line")}</div><p>${active.some((a) => a.status === "needs_info") ? "Банк ждет документ. Дополните заявку, чтобы продолжить рассмотрение." : "Проверьте, какой платеж выдержит бизнес, и сравните три варианта финансирования."}</p><button class="link" onclick="${active.some((a) => a.status === "needs_info") ? `go('detail','${active.find((a) => a.status === "needs_info").id}')` : "go('advisor')"}">Перейти к следующему шагу ${icon("arrow-right")}</button></section></div></div>`
  );
}
function productCards() {
  return products
    .map((p) => {
      const recommended = p.id === recommendedProduct();
      return `<section class="panel product tilt-card ${recommended ? "recommend" : ""}"><div class="row between">${animatedIcon(p.icon)}${recommended ? '<span class="badge">Под вашу задачу</span>' : ""}</div><h2>${p.name}</h2><p>${p.desc}</p><div class="rate">${p.rate}%<span>годовых</span></div><div class="small muted">До ${rub(p.max)} · ${p.id === "overdraft" ? "3–12" : "6–60"} месяцев</div>${btn("Рассчитать и оформить", `start('${p.id}')`, recommended ? "light" : "")}</section>`;
    })
    .join("");
}
function recommendedProduct() {
  const goal = currentOrg().goal || "";
  return /оборудован/i.test(goal) || state.profile === "production"
    ? "equipment"
    : /кассов/i.test(goal)
      ? "overdraft"
      : "working";
}
function catalog() {
  return (
    header(
      "Какой у вас план?",
      "Выберите финансирование или начните с персонального расчета.",
      btn("Подобрать для меня", "go('advisor')", "light", "scan-line"),
    ) +
    `<div class="tabs">${[
      ["retail", "Торговля"],
      ["production", "Производство"],
      ["services", "Услуги"],
    ]
      .map(
        ([v, t]) =>
          `<button class="${state.profile === v ? "on" : ""}" onclick="setIndustry('${v}',this)">${t}</button>`,
      )
      .join(
        "",
      )}</div><div id="product-cards" class="grid threecol">${productCards()}</div><p class="product-footnote">Итоговые условия определяются после рассмотрения. Предварительный расчет без дополнительных услуг.</p>`
  );
}
function simulator() {
  return (
    header(
      "Цифры вместо догадок.",
      "Меняйте сценарий. Сразу видите, что остается у бизнеса.",
    ) +
    `<div class="sim-grid"><section class="panel sim-controls tilt-card"><div class="row between"><h2>Ваш сценарий</h2>${animatedIcon("chart-no-axes-combined")}</div><div class="field"><label for="sim-amount">Сколько нужно бизнесу</label><div class="rangeval" id="sim-amount-label">${rub(sim.amount)}</div><input id="sim-amount" aria-label="Сумма в симуляторе" type="range" min="100000" max="5000000" step="50000" value="${sim.amount}" oninput="changeSimulation('amount',+this.value,this)"><div class="rangelabels"><span>100 тыс.</span><span>5 млн</span></div></div><div class="field"><label>Срок кредита</label><div class="tabs sim-months">${[12, 24, 36, 48, 60].map((n) => `<button data-months="${n}" class="${sim.months === n ? "on" : ""}" onclick="changeSimulation('months',${n},this)">${n} мес.</button>`).join("")}</div></div><div class="field"><label for="sim-shock">Изменение выручки</label><div class="rangeval" id="sim-shock-label">${sim.shock}%</div><input id="sim-shock" aria-label="Изменение выручки" type="range" min="-40" max="30" step="5" value="${sim.shock}" oninput="changeSimulation('shock',+this.value,this)"><div class="rangelabels"><span>−40%</span><span>+30%</span></div></div><p class="sim-assumption">Расходы ${rub(currentOrg().expenses)} и действующие платежи ${rub(currentOrg().debt)} в месяц. Ставка 24%.</p></section><section id="sim-result" class="panel sim-result tilt-card"><div class="row between"><span>Остаток после всех платежей</span><span id="sim-state" class="badge">Запас есть</span></div><div class="bigresult" id="sim-rest"></div><span class="small muted">в месяц при выбранной выручке</span><div class="cash-waterfall" aria-label="Структура выручки"><i id="water-expense" title="Расходы"></i><i id="water-debt" title="Кредитные платежи"></i><i id="water-rest" title="Остаток"></i></div><div class="water-legend"><span>Расходы</span><span>Платежи</span><span>Остаток</span></div><div class="summary-row"><span>Новый платеж</span><b id="sim-pay"></b></div><div class="summary-row"><span>Нагрузка на свободный поток</span><b id="sim-load"></b></div><div class="summary-row"><span>Переплата за весь срок</span><b id="sim-overpay"></b></div><p id="sim-hint" class="sim-hint" aria-live="polite"></p><div class="sim-actions">${btn("Оформить с этими условиями", "startFromSim()", "primary", "arrow-right")}<button class="link" onclick="compareTerms()">Сравнить сроки ${icon("columns-3")}</button></div></section></div>`
  );
}
function changeSimulation(key, value, source) {
  sim[key] = value;
  if (key === "months")
    document
      .querySelectorAll(".sim-months button")
      .forEach((b) => b.classList.toggle("on", +b.dataset.months === value));
  if (source?.type === "range") paintRange(source);
  updateSimulation();
}
function simulationValues() {
  const o = currentOrg(),
    pay = payment(sim.amount, sim.months),
    revenue = o.revenue * (1 + sim.shock / 100),
    cash = revenue - o.expenses,
    rest = cash - o.debt - pay;
  return {
    pay,
    revenue,
    cash,
    rest,
    load: cash > 0 ? (pay + o.debt) / cash : Infinity,
  };
}
function updateSimulation() {
  const r = simulationValues();
  setText("#sim-amount-label", rub(sim.amount));
  setText("#sim-shock-label", (sim.shock > 0 ? "+" : "") + sim.shock + "%");
  setText("#sim-rest", rub(r.rest));
  $("#sim-rest")?.classList.toggle("negative", r.rest < 0);
  setText("#sim-pay", rub(r.pay));
  setText(
    "#sim-load",
    isFinite(r.load) ? (r.load * 100).toFixed(1) + "%" : "Поток отрицательный",
  );
  setText("#sim-overpay", rub(r.pay * sim.months - sim.amount));
  setText(
    "#sim-state",
    r.rest < 0
      ? "Кассовый разрыв"
      : r.load > 0.5
        ? "Запас снижается"
        : "Запас есть",
  );
  setText(
    "#sim-hint",
    r.rest < 0
      ? "При таком сценарии денег не хватает. Уменьшите сумму или пересмотрите расходы."
      : r.load > 0.5
        ? "Больше половины свободного потока уходит на платежи. Сравните меньшую сумму."
        : "Бизнес сохраняет положительный денежный поток после всех платежей.",
  );
  const total = Math.max(
    1,
    r.revenue,
    currentOrg().expenses + currentOrg().debt + r.pay,
  );
  for (const [k, v] of [
    ["expense", currentOrg().expenses],
    ["debt", currentOrg().debt + r.pay],
    ["rest", Math.max(0, r.rest)],
  ]) {
    const el = $("#water-" + k);
    if (el) el.style.width = Math.max(0, (v / total) * 100) + "%";
  }
  document
    .querySelectorAll(".sim-controls input[type=range]")
    .forEach(paintRange);
}
function paintRange(input) {
  input.style.setProperty(
    "--range-progress",
    ((+input.value - +input.min) / (+input.max - +input.min)) * 100 + "%",
  );
}
function compareTerms() {
  modal(
    "Как меняется платеж",
    `<p>Сумма ${rub(sim.amount)}, ставка 24%. Чем длиннее срок, тем меньше платеж и больше переплата.</p><div class="term-options">${[12, 24, 36, 48, 60].map((m) => `<button onclick="sim.months=${m};closeModal();document.querySelectorAll('.sim-months button').forEach(b=>b.classList.toggle('on',+b.dataset.months===${m}));updateSimulation()"><b>${m} мес.</b><span>${rub(payment(sim.amount, m))} / мес.</span><small>Переплата ${rub(payment(sim.amount, m) * m - sim.amount)}</small>${icon("arrow-right")}</button>`).join("")}</div>`,
  );
}
let planAmount = 1000000,
  planMonths = 24;
function planOptions() {
  const o = currentOrg(),
    id = recommendedProduct(),
    p = products.find((p) => p.id === id),
    months = id === "overdraft" ? Math.min(12, planMonths) : planMonths,
    cash = o.revenue - o.expenses,
    budget = Math.max(0, cash * 0.4 - o.debt),
    safe = Math.min(
      p.max,
      Math.floor(budget / payment(1, months, p.rate) / 10000) * 10000,
    );
  return {
    p,
    months,
    cash,
    budget,
    safe,
    amount: Math.min(planAmount, p.max),
    ready: Math.round(
      ([
        o.name,
        o.inn,
        o.revenue > 0,
        o.age >= 12,
        currentApps().some((a) => a.docs.length),
      ].filter(Boolean).length /
        5) *
        100,
    ),
  };
}
function advisor() {
  const a = planOptions();
  return (
    header(
      "Ваш план финансирования.",
      "От цели бизнеса до понятной суммы. Без заявки и обязательств.",
    ) +
    `<div class="advisor-grid"><section class="panel plan-controls tilt-card"><div class="row between"><span class="badge">Подбор по вашему бизнесу</span>${animatedIcon("scan-line")}</div><h2>Сколько нужно<br>для следующего шага?</h2><div class="field"><label for="plan-amount">Планируемая сумма</label><div class="rangeval" id="plan-label">${rub(planAmount)}</div><input id="plan-amount" type="range" min="100000" max="5000000" step="50000" value="${planAmount}" oninput="planAmount=+this.value;paintRange(this);updatePlan()"></div><div class="plan-readiness"><span>Готовность данных</span><b>${a.ready}%</b><div><i style="width:${a.ready}%"></i></div><p>${a.ready === 100 ? "Основные сведения собраны. Можно перейти к заявке." : "Проверьте сведения о бизнесе и подготовьте выписку перед подачей."}</p></div><button class="link" onclick="openAssistant();ask('Как подготовить заявку?')">Помочь с подготовкой ${icon("arrow-right")}</button></section><section class="panel plan-offer tilt-card"><div class="row between"><span>Под вашу цель</span>${icon(a.p.icon)}</div><h2>${a.p.name}</h2><p>${esc(currentOrg().goal || "Финансирование текущих задач бизнеса")}</p><div class="plan-payment"><b id="plan-payment"></b><span>ежемесячно · ${a.months} мес. · ${a.p.rate}%</span></div><div class="summary-row"><span>Комфортный платеж до</span><b>${rub(a.budget)}</b></div><div class="summary-row"><span>Ориентир по сумме</span><b>${a.safe >= 100000 ? "до " + rub(a.safe) : "Нужно снизить нагрузку"}</b></div><p id="plan-explanation" class="plan-explanation"></p><div class="plan-actions">${btn("Перейти к заявке", "applyPlan()", "primary", "arrow-right")}<button class="link" onclick="sim.amount=planAmount;sim.months=${a.months};go('simulator')">Проверить стресс-сценарий ${icon("arrow-up-right")}</button></div><small class="muted">Ориентир: платежи до 40% свободного потока. Это расчет нагрузки, не решение банка.</small></section></div>`
  );
}
function updatePlan() {
  if (!$("#plan-payment")) return;
  const a = planOptions(),
    p = payment(a.amount, a.months, a.p.rate);
  setText("#plan-label", rub(planAmount));
  setText("#plan-payment", rub(p));
  setText(
    "#plan-explanation",
    a.safe < 100000
      ? "При текущих показателях свободного потока недостаточно для комфортного платежа. Начните с пересмотра расходов."
      : p > a.budget
        ? `Платеж выше комфортного ориентира на ${rub(p - a.budget)}. Попробуйте сумму до ${rub(a.safe)}.`
        : `После текущих и новых платежей останется ${rub(a.cash - currentOrg().debt - p)}. Продукт выбран по цели и отрасли компании.`,
  );
  $("#plan-payment").classList.toggle("negative", p > a.budget);
}
function applyPlan() {
  const a = planOptions();
  if (state.draft) {
    modal(
      "Уже есть черновик",
      `<p>Продолжить существующую заявку или заменить ее новым планом?</p>${btn("Продолжить", "closeModal();go('apply')", "", "arrow-right")}${btn("Заменить", "state.draft=null;save();closeModal();applyPlan()", "primary", "check")}`,
    );
    return;
  }
  start(a.p.id);
  state.draft.amount = a.amount;
  state.draft.months = a.months;
  save();
  render();
}
function openMatchPreview() {
  const a = planOptions();
  modal(
    "Первый ориентир готов.",
    `<p>По вашей цели и отрасли подходит <b>${a.p.name.toLowerCase()}</b>. Сравните платеж и запас денег до оформления заявки.</p><div class="match-preview"><span>Комфортный платеж до</span><h2>${rub(a.budget)}</h2><p>В месяц, по указанным вами показателям</p></div>${btn("Посмотреть мой план", "closeModal();go('advisor')", "primary", "arrow-right")}<button class="link" style="margin:20px" onclick="closeModal()">Пока в кабинет</button>`,
  );
}
function animatedIcon(name) {
  const paths =
    name === "radio"
      ? '<path class="wave" d="M5 19a10 10 0 0 1 0-14M19 5a10 10 0 0 1 0 14"/><path class="wave inner" d="M8 16a6 6 0 0 1 0-8M16 8a6 6 0 0 1 0 8"/><circle cx="12" cy="12" r="2"/>'
      : name.includes("layers")
        ? '<path d="m3 7 9-5 9 5-9 5Z"/><path class="layer" d="m3 12 9 5 9-5"/><path class="layer bottom" d="m3 17 9 5 9-5"/>'
        : name.includes("chart")
          ? '<path d="M3 3v18h18"/><path class="draw" d="m6 15 5-5 4 3 6-8"/>'
          : name === "message-circle"
            ? '<path d="M21 11a9 9 0 0 1-9 9H3l1-5A9 9 0 1 1 21 11Z"/><circle class="dot-one" cx="8" cy="11" r=".6"/><circle class="dot-two" cx="12" cy="11" r=".6"/><circle class="dot-three" cx="16" cy="11" r=".6"/>'
            : name === "scan-line"
              ? '<path d="M3 8V3h5m8 0h5v5M3 16v5h5m8 0h5v-5"/><path class="scanner" d="M6 12h12"/>'
              : name === "columns-3"
                ? '<rect x="3" y="3" width="18" height="18" rx="3"/><path class="layer" d="M9 7v10M15 7v10"/>'
                : name === "history"
                  ? '<path d="M3 10a9 9 0 1 1 1 7M3 4v6h6"/><path class="draw" d="M12 7v5l3 2"/>'
                  : name === "files"
                    ? '<path d="M8 3h9l4 4v13H8Z"/><path class="layer" d="M4 7H2v15h13"/><path class="draw" d="M11 11h7m-7 4h5"/>'
                    : name === "layout-dashboard"
                      ? '<rect x="3" y="3" width="7" height="7" rx="2"/><rect class="tile" x="14" y="3" width="7" height="12" rx="2"/><rect class="tile" x="3" y="14" width="7" height="7" rx="2"/><path d="M14 20h7"/>'
                      : name === "shapes"
                        ? '<circle class="tile" cx="17" cy="6" r="3"/><path class="draw" d="m3 11 5-8 5 8ZM12 14h9v7h-9Z"/>'
                        : '<rect x="3" y="7" width="18" height="14" rx="3"/><path class="layer" d="M8 7V3h8v4M3 12h18"/><path d="M10 12v3h4v-3"/>';
  return `<svg class="motion-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
}
function initEffects() {
  document.querySelectorAll("input[type=range]").forEach(paintRange);
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  document.querySelectorAll(".tilt-card").forEach((card) => {
    card.onpointermove = (e) => {
      if (e.pointerType === "touch") return;
      const r = card.getBoundingClientRect(),
        x = (e.clientX - r.left) / r.width - 0.5,
        y = (e.clientY - r.top) / r.height - 0.5;
      card.style.setProperty("--rx", -y * 3 + "deg");
      card.style.setProperty("--ry", x * 3 + "deg");
      card.style.setProperty("--mx", (x + 0.5) * 100 + "%");
      card.style.setProperty("--my", (y + 0.5) * 100 + "%");
    };
    card.onpointerleave = () => {
      card.style.setProperty("--rx", "0deg");
      card.style.setProperty("--ry", "0deg");
    };
  });
  if (page === "advisor") updatePlan();
}
function bankRows() {
  let list = state.apps.filter(
    (a) =>
      (operatorFilter === "all" || a.status === operatorFilter) &&
      `${a.id} ${a.company} ${a.inn}`
        .toLowerCase()
        .includes(bankQuery.toLowerCase()),
  );
  if (operatorSort === "oldest") list.reverse();
  return list.length
    ? list
        .map(
          (a) =>
            `<tr><td><button class="link" onclick="go('detail','${a.id}')"><b>${esc(a.company)}</b></button><p class="muted small">${a.id} · ${esc(a.inn || "")}</p></td><td>${rub(a.amount)}<p class="muted small">${a.months} мес.</p></td><td>${badge(a)}</td><td>${a.assignee || "Не назначен"}</td><td>${a.risk ? a.risk.score + "/100" : "—"}</td><td><button class="iconbtn" aria-label="Открыть заявку ${a.id}" onclick="go('detail','${a.id}')">${icon("arrow-up-right")}</button></td></tr>`,
        )
        .join("")
    : '<tr><td colspan="6"><div class="empty"><h3>Очередь свободна</h3><p>Заявки появятся здесь после отправки клиентами.</p></div></td></tr>';
}
function bankQueue() {
  return (
    header(
      "Заявки под контролем.",
      "Общий поток обращений. Приоритет — следующему действию.",
      btn("Обновить", "refreshQueue()", "", "refresh-cw"),
    ) +
    `<div class="bank-metrics">${[
      ["Новые", "submitted"],
      ["На рассмотрении", "review"],
      ["Ждем клиента", "needs_info"],
      ["Одобрено", "approved"],
    ]
      .map(
        ([t, s]) =>
          `<button class="panel" onclick="operatorFilter='${s}';updateBankRows()"><span>${t}</span><b>${state.apps.filter((a) => a.status === s).length}</b></button>`,
      )
      .join("")}</div><div class="queue-tools"><div class="tabs">${[
      ["all", "Все"],
      ["submitted", "Новые"],
      ["review", "Рассмотрение"],
      ["needs_info", "Уточнения"],
    ]
      .map(
        ([v, t]) =>
          `<button data-filter="${v}" class="${operatorFilter === v ? "on" : ""}" onclick="operatorFilter='${v}';updateBankRows()">${t}</button>`,
      )
      .join(
        "",
      )}</div><input placeholder="Компания, ИНН или номер" aria-label="Поиск заявок" oninput="bankQuery=this.value;updateBankRows()" value="${esc(bankQuery)}"><select aria-label="Порядок заявок" onchange="operatorSort=this.value;updateBankRows()"><option value="oldest">Сначала ранние</option><option value="newest">Сначала новые</option></select></div><section class="panel tablewrap"><table><thead><tr><th>Компания / заявка</th><th>Сумма</th><th>Этап</th><th>Ответственный</th><th>Оценка</th><th></th></tr></thead><tbody id="bankrows">${bankRows()}</tbody></table></section>`
  );
}
function updateBankRows() {
  const rows = $("#bankrows");
  if (rows) rows.innerHTML = bankRows();
  document
    .querySelectorAll("[data-filter]")
    .forEach((b) =>
      b.classList.toggle("on", b.dataset.filter === operatorFilter),
    );
  lucide.createIcons();
}
function refreshQueue() {
  state.apps = readAllApplications();
  render();
  toast("Очередь обновлена");
}
function operatorDetail() {
  const a = state.apps.find((a) => a.id === selected);
  if (!a) return bankQueue();
  const r = risk(a),
    p = products.find((p) => p.id === a.product);
  return (
    header(
      esc(a.company),
      a.id + " · " + p.name,
      btn("К очереди", "go('bank')", "", "arrow-left"),
    ) +
    `<div class="operator-grid"><section class="panel"><div class="row between"><h2>Контекст заявки</h2>${badge(a)}</div><div class="bigresult">${rub(a.amount)}</div><p>${esc(a.goal)} · ${a.months} мес. · ${p.rate}%</p><div class="operator-facts">${[
      ["ИНН", a.inn],
      ["Выручка", rub(a.revenue)],
      ["Расходы", rub(a.expenses)],
      ["Текущие платежи", rub(a.debt)],
      ["Возраст бизнеса", a.age + " мес."],
      ["Просрочка", a.late ? "Есть" : "Нет"],
    ]
      .map(([k, v]) => `<div><span>${k}</span><b>${esc(v)}</b></div>`)
      .join(
        "",
      )}</div><h3>Документы · ${a.docs.length}</h3><div class="operator-docs">${a.docs.map((d) => `<div>${icon("file-text")}<span>${esc(d.name)}<small>${d.size ? Math.ceil(d.size / 1024) + " КБ" : ""}</small></span></div>`).join("") || '<p class="muted">Документы не приложены</p>'}</div><details><summary>История действий · ${a.history.length}</summary>${a.history.map((h) => `<p class="audit-line">${esc(h.text)}<small>${esc(h.at)}</small></p>`).join("")}</details></section><section class="panel operator-decision"><span class="badge">Автосводка по анкете</span><h2>Что важно сейчас</h2><p>Свободный поток ${rub(r.cash)}. С новым кредитом платеж составит ${rub(r.pay)} в месяц.</p><div class="summary-row"><span>Нагрузка</span><b>${isFinite(r.load) ? (r.load * 100).toFixed(1) + "%" : "Нет свободного потока"}</b></div><div class="summary-row"><span>Документы</span><b>${a.docs.length ? "Приложены" : "Нужна выписка"}</b></div><div class="summary-row"><span>Ответственный</span><b>${a.assignee || "Не назначен"}</b></div><p class="decision-note">${a.late ? "Есть просрочка — уточните ее состояние." : r.load > 0.5 ? "Высокая нагрузка. Рассмотрите меньшую сумму." : "Проверьте показатели и выписку перед решением."}</p><div class="operator-actions">${!a.assignee ? btn("Взять в работу", `assignApplication('${a.id}')`, "light", "check") : ""}${["submitted", "review"].includes(a.status) ? btn("Выполнить оценку", `animateCheck('${a.id}')`, "", "scan-line") : ""}${!["funded", "withdrawn", "signed"].includes(a.status) ? btn("Запросить сведения", `requestInfo('${a.id}')`, "", "file-plus") + btn("Принять решение", `manualModal('${a.id}')`, "primary", "arrow-right") : ""}</div></section></div>`
  );
}
function assignApplication(id) {
  const a = state.apps.find((a) => a.id === id);
  a.assignee = "OP-2026";
  if (a.status === "submitted") a.status = "review";
  event(a, "Заявка назначена аналитику OP-2026");
  render();
}
function bankHistory() {
  const list = state.apps.filter((a) =>
    [
      "approved",
      "alternative",
      "rejected",
      "signed",
      "funded",
      "withdrawn",
    ].includes(a.status),
  );
  return (
    header(
      "История решений.",
      "Результат, основание и хронология рассмотрения.",
    ) +
    `<section class="panel">${list.map((a) => `<button class="compact-application" onclick="go('detail','${a.id}')"><div><b>${esc(a.company)}</b><p>${a.id} · ${rub(a.amount)}</p></div>${badge(a)}${icon("arrow-up-right")}</button>`).join("") || '<div class="empty">Принятых решений пока нет</div>'}</section>`
  );
}
function tickets() {
  return safeJSON("alfa-support-v3", []);
}
function ticketQueue() {
  return (
    header(
      "Обращения клиентов.",
      "Вопрос, контекст заявки и ответ — в одном месте.",
    ) +
    `<section class="panel">${
      tickets()
        .map(
          (t) =>
            `<article class="ticket"><div class="row between"><h3>${esc(t.company)}</h3><span class="badge">${t.answer ? "Отвечено" : "Ждет ответа"}</span></div><p>${esc(t.question)}</p><small>${esc(t.id)} · ${esc(t.at)}</small>${t.answer ? `<p class="ticket-answer">${esc(t.answer)}</p>` : `<form onsubmit="event.preventDefault();replyTicket('${t.id}',this)"><input required minlength="3" name="reply" placeholder="Ответ клиенту" aria-label="Ответ клиенту ${t.id}"><button class="btn light">Отправить</button></form>`}</article>`,
        )
        .join("") || '<div class="empty">Новых обращений нет</div>'
    }</section>`
  );
}
function replyTicket(id, form) {
  const all = tickets(),
    t = all.find((t) => t.id === id);
  t.answer = form.elements.reply.value.trim();
  t.answeredAt = Date.now();
  localStorage.setItem("alfa-support-v3", JSON.stringify(all));
  form.outerHTML = `<p class="ticket-answer">${esc(t.answer)}</p>`;
  toast("Ответ сохранен для клиента");
}
function openAssistant() {
  if (entryMode !== "client") return;
  let host = $("#assistant-root");
  if (!host) {
    host = document.createElement("div");
    host.id = "assistant-root";
    document.body.append(host);
  }
  if (!host.innerHTML)
    host.innerHTML = `<aside class="assistant-drawer" role="dialog" aria-label="Помощник"><header><div><b>Иришка</b><small>Помогу с финансированием</small></div><button class="iconbtn" aria-label="Закрыть помощника" onclick="closeAssistant()">${icon("x")}</button></header><div class="assistant-messages" id="assistant-messages"><div class="chatmsg">Привет! Помогу разобраться в заявке, документах и платеже. С чего начнем?</div></div><div class="assistant-chips"><button onclick="ask('Что дальше с заявкой?')">Статус заявки</button><button onclick="ask('Как уменьшить платеж?')">Уменьшить платеж</button><button onclick="ask('Какие документы нужны?')">Документы</button></div><form class="assistant-input" onsubmit="event.preventDefault();ask(this.elements.question.value);this.reset()"><input name="question" required placeholder="Ваш вопрос" aria-label="Вопрос помощнику"><button class="iconbtn" aria-label="Отправить вопрос">${icon("arrow-up")}</button></form><button class="operator-call" onclick="callOperator()">${icon("headphones")} Позвать оператора</button></aside>`;
  assistantOpen = true;
  host.classList.add("open");
  lucide.createIcons();
  syncSupportReplies();
}
function closeAssistant() {
  assistantOpen = false;
  $("#assistant-root")?.classList.remove("open");
}
function appendChat(text, user = false) {
  const list = $("#assistant-messages");
  if (!list) return;
  const el = document.createElement("div");
  el.className = "chatmsg" + (user ? " user" : "");
  el.textContent = text;
  list.append(el);
  list.scrollTo({ top: list.scrollHeight, behavior: "smooth" });
  return el;
}
function ask(q) {
  q = q.trim();
  if (!q) return;
  openAssistant();
  chat.push({ t: q, user: true });
  appendChat(q, true);
  const pending = appendChat("Иришка печатает…");
  pending.classList.add("typing");
  setTimeout(() => {
    const a = currentApps()[0];
    let answer = /документ|подготов/i.test(q)
      ? "Подготовьте выписку за последние 6 месяцев и проверьте ИНН, выручку и действующие платежи. Если банк запросил уточнение, добавьте документ в карточке заявки."
      : /платеж|платёж|уменьш/i.test(q)
        ? "Меньшая сумма снизит платеж. Увеличение срока тоже поможет, но повысит переплату. Раскройте продукт в разделе финансирования: внутри можно менять срок, сумму и проверять падение выручки."
        : /заявк|статус|дальше/i.test(q)
          ? a
            ? `Заявка ${a.id}: ${statuses[a.status][0]}. ${a.status === "needs_info" ? a.comment : "Следующий доступный шаг указан в карточке заявки."}`
            : "Заявок пока нет. Начните с подбора продукта: он покажет платеж и запас денег."
          : /отказ|решени/i.test(q)
            ? "Причина решения находится в карточке заявки. При высокой нагрузке можно рассмотреть меньшую сумму. Если нужны пояснения, передам вопрос оператору."
            : "Могу помочь с документами, статусом заявки и расчетом платежа. Если вопрос выходит за эти темы, нажмите «Позвать оператора».";
    pending.textContent = answer;
    pending.classList.remove("typing");
    if (/кассов|оборот|оборудован|продукт/i.test(q)) {
      const p = products.find((p) => p.id === recommendedProduct());
      pending.insertAdjacentHTML(
        "beforeend",
        `<div class="chat-product"><small>Продукт банка</small><b>${p.name}</b><p>${p.desc}</p><button class="link" onclick="closeAssistant();go('products')">Сравнить условия →</button></div>`,
      );
    }
    chat.push({ t: answer, user: false });
    $("#assistant-messages")?.scrollTo({ top: 99999, behavior: "smooth" });
  }, 500);
}
function callOperator() {
  openAssistant();
  const all = tickets(),
    existing = all.find((t) => t.owner === currentAccount && !t.answer);
  if (existing) {
    appendChat(
      "Обращение " + existing.id + " уже в очереди. Ответ появится здесь.",
    );
    return;
  }
  const question =
    [...chat].reverse().find((m) => m.user)?.t ||
    "Нужна помощь с финансированием";
  const t = {
    id: "SUP-" + Date.now().toString().slice(-6),
    owner: currentAccount,
    company: currentOrg().name,
    question,
    at: new Date().toLocaleString("ru-RU"),
  };
  all.push(t);
  localStorage.setItem("alfa-support-v3", JSON.stringify(all));
  appendChat(
    "Обращение " +
      t.id +
      " передано в очередь. Оператор увидит ваш вопрос и ответит здесь.",
  );
}
const shownReplies = new Set();
function syncSupportReplies() {
  for (const t of tickets().filter(
    (t) => t.owner === currentAccount && t.answer,
  )) {
    if (!shownReplies.has(t.id)) {
      appendChat("Оператор · " + t.id + "\n" + t.answer);
      shownReplies.add(t.id);
    }
  }
}
function feed() {
  return (
    header("Для вашего бизнеса.", "Подсказки по отрасли и текущим заявкам.") +
    `<div class="tabs">${[
      ["retail", "Торговля"],
      ["production", "Производство"],
      ["services", "Услуги"],
    ]
      .map(
        ([v, t]) =>
          `<button class="${state.profile === v ? "on" : ""}" onclick="setIndustry('${v}',this)">${t}</button>`,
      )
      .join(
        "",
      )}</div><section id="news-list" class="panel">${newsItems()}</section>`
  );
}
window.addEventListener("storage", (e) => {
  if (e.key === "alfa-support-v3" && assistantOpen) syncSupportReplies();
  if (
    entryMode === "bank" &&
    operatorSession &&
    e.key?.startsWith("alfa-demo-state-v2:")
  ) {
    state.apps = readAllApplications();
    if (page === "bank") updateBankRows();
  } else if (
    entryMode === "client" &&
    e.key === "alfa-demo-state-v2:" + currentAccount
  ) {
    const next = safeJSON(e.key, state);
    state.apps = next.apps;
    toast("Статус заявки обновлен. Откройте ее карточку.");
  }
});
if (entryMode === "bank" && operatorSession) {
  loadOperatorState();
  page = "bank";
}
normalizeState();
render();
