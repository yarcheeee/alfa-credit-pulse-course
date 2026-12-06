const $ = (s) => document.querySelector(s),
  esc = (s) =>
    String(s ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
const icon = (n) => `<i data-lucide="${n}"></i>`,
  rub = (n) => Math.round(n).toLocaleString("ru-RU") + " ₽",
  num = (n) => Math.round(n).toLocaleString("ru-RU");
const products = [
  {
    id: "working",
    name: "Оборотный кредит",
    rate: 24,
    desc: "Закупка товара, сезонные расходы и развитие бизнеса.",
    icon: "package",
    max: 5000000,
  },
  {
    id: "equipment",
    name: "На оборудование",
    rate: 21,
    desc: "Новая техника, станки и расширение производства.",
    icon: "factory",
    max: 10000000,
  },
  {
    id: "overdraft",
    name: "Овердрафт",
    rate: 26,
    desc: "Короткий кассовый разрыв до поступления выручки.",
    icon: "arrow-left-right",
    max: 1000000,
  },
];
const statuses = {
  draft: ["Черновик", "gray"],
  submitted: ["На проверке", "gray"],
  review: ["Ручной анализ", "amber"],
  needs_info: ["Нужны документы", "amber"],
  approved: ["Одобрено", ""],
  alternative: ["Другие условия", "amber"],
  rejected: ["Отказ", "red"],
  signed: ["Договор подписан", ""],
  funded: ["Кредит выдан", ""],
  withdrawn: ["Отозвана", "gray"],
};
const initial = () => ({
  role: "client",
  profile: "retail",
  apps: [],
  draft: null,
  organizations: [],
  drafts: {},
  activeOrg: null,
  collapsed: false,
  onboardingComplete: false,
});
let currentAccount = null,
  accountName = "";
try {
  currentAccount = sessionStorage.getItem("alfa-demo-session-v2");
  accountName =
    (JSON.parse(localStorage.getItem("alfa-demo-accounts-v2")) || []).find(
      (a) => a.email === currentAccount,
    )?.name || "";
  if (!accountName) currentAccount = null;
} catch {}
let state;
try {
  state = currentAccount
    ? JSON.parse(
        localStorage.getItem("alfa-demo-state-v2:" + currentAccount),
      ) || initial()
    : initial();
} catch {
  state = initial();
}
let page = "overview",
  selected = null,
  step = 0,
  appFilter = "all",
  bankQuery = "",
  sim = { amount: 1800000, months: 24, shock: 0 },
  chat = [];
function save() {
  if (state.organizations) {
    state.drafts[state.activeOrg] = state.draft;
    const org = state.organizations.find((o) => o.id === state.activeOrg);
    if (org) org.profile = state.profile;
  }
  try {
    currentAccount &&
      localStorage.setItem(
        "alfa-demo-state-v2:" + currentAccount,
        JSON.stringify(state),
      );
  } catch {
    toast("Не удалось сохранить данные в браузере");
  }
}
function payment(amount, months, rate = 24) {
  let r = rate / 1200;
  return (amount * r) / (1 - Math.pow(1 + r, -months));
}
function risk(a) {
  const p = products.find((p) => p.id === a.product),
    pay = payment(a.amount, a.months, p.rate),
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
            (a.age < 12 ? 20 : 0),
        ),
      ),
    );
  return {
    pay,
    cash,
    load,
    score,
    result:
      a.late || cash <= 0
        ? "rejected"
        : score < 50
          ? "review"
          : load > 0.6 || a.amount > p.max
            ? Math.floor(
                Math.max(0, cash * 0.4 - a.debt) /
                  payment(1, a.months, p.rate) /
                  10000,
              ) *
                10000 <
              100000
              ? "rejected"
              : "alternative"
            : "approved",
    alt: Math.min(
      p.max,
      Math.floor(
        Math.max(0, cash * 0.4 - a.debt) / payment(1, a.months, p.rate) / 10000,
      ) * 10000,
    ),
  };
}
function badge(a) {
  let s = statuses[a.status];
  return `<span class="badge ${s[1]}">${s[0]}</span>`;
}
function event(a, text) {
  a.history.push({
    text,
    at: new Date().toLocaleString("ru-RU", {
      day: "numeric",
      month: "long",
      hour: "2-digit",
      minute: "2-digit",
    }),
  });
  save();
}
function toast(t) {
  $("#toast").textContent = t;
  $("#toast").style.display = "block";
  clearTimeout(window.tt);
  window.tt = setTimeout(() => ($("#toast").style.display = "none"), 3500);
}
function go(p, id) {
  if (processing) return;
  page = p;
  selected = id || null;
  render();
  window.scrollTo(0, 0);
}
function btn(text, action, cls = "", ic = "arrow-up-right") {
  return `<button class="btn ${cls}" onclick="${action}">${text}${ic ? icon(ic) : ""}</button>`;
}
function header(title, sub, action = "") {
  return `<div class="heading"><div><h1>${title}</h1><p>${sub}</p></div>${action}</div>`;
}
const navs = [
  ["overview", "layout-dashboard", "Обзор"],
  ["products", "shapes", "Финансирование"],
  ["apps", "layers-2", "Мои заявки"],
  ["simulator", "chart-no-axes-combined", "Сценарии бизнеса"],
  ["documents", "files", "Документы"],
  ["feed", "radio", "Для вашего бизнеса"],
];
function render() {
  normalizeState();
  if (!currentAccount) {
    $("#app").innerHTML = authScreen();
    lucide.createIcons();
    return;
  }
  if (!state.onboardingComplete || !state.organizations.length) {
    $("#app").innerHTML = onboardingScreen();
    lucide.createIcons();
    return;
  }
  let bank = state.role === "bank",
    org = currentOrg(),
    nav = bank
      ? [
          ["bank", "columns-3", "Очередь заявок"],
          ["overview", "layout-dashboard", "Обзор компании"],
          ["documents", "files", "Документы"],
        ]
      : navs;
  $("#app").innerHTML =
    `<div class="layout ${state.collapsed ? "collapsed" : ""}"><aside class="sidebar"><div class="brandrow"><button class="brand" onclick="go('overview')" aria-label="На главную">ДЕМО<span class="brand-dot"></span></button><button class="collapsebtn" aria-label="${state.collapsed ? "Развернуть" : "Свернуть"} меню" title="${state.collapsed ? "Развернуть" : "Свернуть"} меню" onclick="toggleSidebar()">${icon(state.collapsed ? "panel-left-open" : "panel-left-close")}</button></div><button class="company" onclick="organizationPicker()" title="Сменить организацию"><div class="org-monogram">${esc(org.monogram)}</div><div class="company-copy"><b>${esc(org.name)}</b><span>${{ retail: "Торговля", production: "Производство", services: "Услуги" }[state.profile]} ${icon("chevrons-up-down")}</span></div></button><nav class="nav">${nav.map(([p, i, t]) => `<button title="${t}" class="${page === p ? "active" : ""}" onclick="go('${p}')">${icon(i)}<span class="navtext">${t}</span>${p === "apps" ? `<span class="count">${currentApps().length}</span>` : ""}</button>`).join("")}</nav><div class="sidebarfoot"><button class="sidebar-help" onclick="openAssistant()" title="Помощь">${icon("message-circle")}<span>Есть вопрос?</span>${icon("arrow-up-right")}</button><button class="sidebar-settings" onclick="settingsModal()" title="Настройки">${icon("sliders-horizontal")}<span>Настройки</span></button></div></aside><button class="mobilebackdrop" aria-label="Закрыть меню" onclick="$('.sidebar').classList.remove('open');this.classList.remove('visible')"></button><main class="main"><header class="topbar"><div class="row"><button class="iconbtn mobilemenu" aria-label="Меню" onclick="$('.sidebar').classList.toggle('open');$('.mobilebackdrop').classList.toggle('visible')">${icon("menu")}</button><span class="breadcrumb">${bank ? "Рабочее место банка" : "Ваш бизнес. Ваши правила."}</span></div><div class="topright"><div class="role"><button class="${!bank ? "selected" : ""}" onclick="setRole('client')">Клиент</button><button class="${bank ? "selected" : ""}" onclick="setRole('bank')">Банк</button></div><button class="iconbtn notifications" aria-label="Уведомления" onclick="go('feed')">${icon("bell")}${currentApps().some((a) => ["needs_info", "approved", "alternative"].includes(a.status)) ? "<span></span>" : ""}</button><button class="avatar" aria-label="Настройки профиля" onclick="settingsModal()">${bank ? "АК" : "ЯК"}</button></div></header><div class="content">${({ overview, products: catalog, apps: applications, apply: applicationForm, detail, simulator, documents, feed, bank: bankQueue }[page] || overview)()}<footer class="footer"><span>Демо · АльфаХак 2026</span><button onclick="aboutDemo()">О прототипе ${icon("arrow-up-right")}</button></footer></div></main></div><button class="floathelp" title="Помощник" onclick="openAssistant()">${icon("message-circle")}<span>Поможем разобраться</span></button>`;
  lucide.createIcons();
}
function setRole(role) {
  chat = [];
  state.role = role;
  appFilter = "all";
  save();
  go(role === "bank" ? "bank" : "overview");
}
function overview() {
  let org = currentOrg(),
    apps = currentApps(),
    active = apps.filter(
      (a) => !["funded", "rejected", "withdrawn"].includes(a.status),
    ),
    cash = org.revenue - org.expenses;
  return (
    header(
      "Деньги для<br>больших планов.",
      esc(org.name) + " · Все важное о вашем бизнесе",
      btn("Новая заявка", "go('products')", "primary", "plus"),
    ) +
    `<div class="overview-top"><section class="panel hero"><div class="hero-copy"><span class="hero-tag">Финансирование бизнеса ${icon("arrow-up-right")}</span><h2>Пора<br>на новый<br>уровень.</h2><p>От идеи до денег на счете.<br>С понятным платежом на каждом шаге.</p>${btn("Подобрать кредит", "go('products')", "light", "arrow-right")}</div><div class="hero-art" aria-hidden="true"><div class="glass-orbit orbit-one"></div><div class="glass-orbit orbit-two"></div><div class="glass-credit"><div class="credit-top">ДЕМО <span>● ●</span></div><div class="credit-chip">${icon("nfc")}</div><div class="credit-arrow">↗</div><div class="credit-bottom">Больше возможностей<span>•••• 2026</span></div></div><div class="floating-ball ball-one"></div><div class="floating-ball ball-two"></div></div></section><section class="panel cash-card"><div class="row between"><span>Свободный поток</span>${icon("move-up-right")}</div><div><div class="cash-number">${compactMoney(cash)}</div><p>в месяц до кредитных платежей</p></div><div class="cash-bottom"><div class="cash-bars" aria-hidden="true">${[30, 46, 40, 58, 65, 57, 77, 89, 100, 92, 112, 126].map((h, i) => `<i style="--bar:${h}px;--i:${i}"></i>`).join("")}</div><div class="cash-caption">${cash > 0 ? "Есть пространство для роста" : "Проверьте доходы и расходы"}<button class="round-arrow" aria-label="Открыть симулятор" onclick="go('simulator')">${icon("arrow-up-right")}</button></div></div></section></div><div class="grid metricgrid"><section class="panel metric"><div class="row between"><span>Выручка за месяц</span>${icon("chart-no-axes-column-increasing")}</div><div class="value">${compactMoney(org.revenue)}</div><p class="muted">По данным компании</p></section><section class="panel metric"><div class="row between"><span>Текущие платежи</span>${icon("calendar-days")}</div><div class="value">${compactMoney(org.debt)}</div><p class="muted">${cash > 0 ? ((org.debt / cash) * 100).toFixed(1) + "% свободного потока" : "Без оценки нагрузки"}</p></section><section class="panel metric metric-action"><div class="row between"><span>Проверим запас прочности?</span>${icon("waves")}</div><h3>А если выручка<br>упадет на 20%?</h3><button class="link" onclick="sim.shock=-20;go('simulator')">Рассчитать сценарий ${icon("arrow-up-right")}</button></section></div><div class="grid dashboard"><section class="panel applications-panel"><div class="sectionhead"><h2>В работе <span class="section-count">${active.length}</span></h2><button class="link" onclick="go('apps')">Все заявки ${icon("arrow-up-right")}</button></div>${active.length ? active.slice(0, 3).map(appCard).join("") : `<div class="empty"><div class="empty-symbol">${icon("layers-2")}</div><h3>Пока без заявок</h3><p>Когда появится задача для бизнеса,<br>подберем подходящее финансирование.</p>${btn("Выбрать кредит", "go('products')", "primary")}</div>`}</section><section class="panel focus-panel"><div class="sectionhead"><h2>Ваш следующий шаг</h2>${icon("corner-right-down")}</div>${newsItems(true)}</section></div>`
  );
}
function appCard(a) {
  return `<div class="application"><div class="app-icon">${icon(products.find((p) => p.id === a.product).icon)}</div><div class="appbody"><div class="row between"><b>${products.find((p) => p.id === a.product).name}</b>${badge(a)}</div><p class="small muted" style="margin-top:7px">${a.id} · ${rub(a.amount)} · ${a.months} мес.</p><div class="progress">${Array.from({ length: 5 }, (_, i) => `<i class="${i < ({ draft: 1, submitted: 2, needs_info: 2, review: 3, approved: 4, alternative: 4, signed: 4, funded: 5 }[a.status] || 1) ? "done" : ""}"></i>`).join("")}</div></div><button class="iconbtn" aria-label="Открыть заявку" onclick="go('detail','${a.id}')">${icon("arrow-up-right")}</button></div>${a.status === "needs_info" ? `<div class="notice warn" style="margin-top:0">${icon("info")} ${esc(a.comment)} <button class="link gold" style="margin-top:8px" onclick="go('detail','${a.id}')">Добавить документы →</button></div>` : ""}`;
}
function catalog() {
  return (
    header(
      "Какой у вас план?",
      "Сначала цель бизнеса. Затем подходящий продукт и понятные условия.",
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
      )}</div><div class="grid threecol">${products.map((p, i) => `<section class="panel product ${i === (state.profile === "production" ? 1 : 0) ? "recommend" : ""}"><div class="row between"><div class="app-icon">${icon(p.icon)}</div>${i === (state.profile === "production" ? 1 : 0) ? '<span class="badge">Под вашу задачу</span>' : ""}</div><h2>${p.name}</h2><p>${p.desc}</p><div class="rate">${p.rate}% <span class="small muted">годовых</span></div><div class="small muted">До ${rub(p.max)} · ${p.id === "overdraft" ? "3–12" : "6–60"} месяцев</div>${btn("Рассчитать и оформить", `start('${p.id}')`, i === 0 ? "light" : "")}</section>`).join("")}</div><div class="notice">Расчет предварительный. Итоговые условия зависят от рассмотрения заявки. Комиссии и дополнительные услуги в расчет не включены.</div><section class="panel"><div class="row between"><div><h2>Не уверены, какой платеж потянет бизнес?</h2><p class="muted" style="margin-top:9px">Проверьте снижение выручки и сравните сроки без отправки заявки.</p></div>${btn("Проверить сценарий", "go('simulator')")}</div></section>`
  );
}
function start(product, force = false) {
  if (state.draft && state.draft.product !== product && !force) {
    modal(
      "Заменить черновик?",
      `<p>У вас уже есть незавершенная заявка на другой продукт. Можно продолжить ее или создать новый черновик.</p><div class="scenario">${btn("Продолжить черновик", "closeModal();go('apply')", "", "arrow-right")}${btn("Создать новый", `closeModal();start('${product}',true)`, "primary", "plus")}</div>`,
    );
    return;
  }
  if (state.draft && state.draft.product === product && !force) {
    step = state.draft.step || 0;
  } else {
    state.draft = {
      product,
      organizationId: state.activeOrg,
      amount: 1800000,
      months: 24,
      revenue: currentOrg().revenue,
      expenses: currentOrg().expenses,
      debt: currentOrg().debt,
      company: currentOrg().name,
      inn: currentOrg().inn,
      goal:
        currentOrg().goal === "Пока изучаю возможности"
          ? ""
          : currentOrg().goal || "",
      age: currentOrg().age,
      late: false,
      docs: [],
      consent: false,
      step: 0,
    };
    if (product === "overdraft") {
      state.draft.amount = 500000;
      state.draft.months = 6;
    }
    step = 0;
  }
  save();
  go("apply");
}
function draftChange(k, v) {
  state.draft[k] = v;
  save();
}
function field(label, key, type = "text") {
  return `<div class="field"><label for="${key}">${label}</label><input id="${key}" type="${type}" ${type === "number" ? 'min="0"' : ""} value="${esc(state.draft[key])}" oninput="draftChange('${key}',${type === "number" ? "Number(this.value)" : "this.value"})"></div>`;
}
function applicationForm() {
  if (!state.draft) return catalog();
  let a = state.draft,
    p = products.find((p) => p.id === a.product),
    r = risk(a);
  return (
    header(
      "Все начинается с заявки.",
      `${p.name} · Черновик сохраняется автоматически`,
    ) +
    `<div class="stepper">${["Параметры", "О компании", "Документы", "Проверка"].map((t, i) => `<div class="step ${i <= step ? "on" : ""}"><span>0${i + 1}</span>${t}</div>`).join("")}</div><div class="grid twocol"><section class="panel"><h2 style="margin-bottom:25px">${["На что нужны деньги?", "Познакомимся с бизнесом", "Все документы в одном месте", "Проверьте заявку"][step]}</h2>${
      step === 0
        ? `${field("Цель финансирования", "goal")}<div class="field"><label>Сумма</label><div class="rangeval" id="amountval">${rub(a.amount)}</div><input aria-label="Сумма кредита" type="range" min="100000" max="${p.max}" step="50000" value="${a.amount}" oninput="draftChange('amount',+this.value);$('#amountval').textContent=rub(+this.value);updateEstimate()"><div class="rangelabels"><span>100 тыс. ₽</span><span>${rub(p.max)}</span></div></div><div class="field"><label>Срок</label><div class="rangeval" id="monthval">${a.months} месяцев</div><input aria-label="Срок кредита" type="range" min="${p.id === "overdraft" ? 3 : 6}" max="${p.id === "overdraft" ? 12 : 60}" step="1" value="${a.months}" oninput="draftChange('months',+this.value);$('#monthval').textContent=this.value+' месяцев';updateEstimate()"></div>`
        : step === 1
          ? `${field("Название компании", "company")}${field("ИНН (10 или 12 цифр)", "inn")}<div class="grid financefields" style="grid-template-columns:1fr 1fr">${field("Выручка в месяц, ₽", "revenue", "number")}${field("Расходы в месяц, ₽", "expenses", "number")}${field("Текущие кредитные платежи, ₽/мес.", "debt", "number")}${field("Возраст бизнеса, месяцев", "age", "number")}</div><label class="checkline"><input type="checkbox" ${a.late ? "checked" : ""} onchange="draftChange('late',this.checked)">Есть просроченная задолженность</label>`
          : step === 2
            ? `${uploadUI("draft")}<div class="notice">Приложите выписку за последние 6 месяцев. Проверьте, что документ относится к выбранной компании.</div>`
            : `${[
                ["Компания", a.company],
                ["ИНН", a.inn],
                ["Цель", a.goal],
                ["Сумма", rub(a.amount)],
                ["Срок", a.months + " мес."],
                ["Документы", a.docs.length + " шт."],
              ]
                .map(
                  ([k, v]) =>
                    `<div class="summary-row"><span class="muted">${k}</span><b>${esc(v)}</b></div>`,
                )
                .join(
                  "",
                )}<label class="checkline"><input type="checkbox" ${a.consent ? "checked" : ""} onchange="draftChange('consent',this.checked)">Подтверждаю корректность данных и согласие на рассмотрение заявки.</label>`
    }<div id="formerror" class="error" role="alert"></div><div class="formactions">${btn(step ? "Назад" : "Сохранить и выйти", step ? "prevStep()" : "go('apps')", "", "arrow-left")}${btn(step === 3 ? "Отправить заявку" : "Продолжить", "nextStep()", "primary", step === 3 ? "send" : "arrow-right")}</div></section><aside><section class="panel"><div class="tiny muted">Ваш расчет</div><div class="bigresult" id="estimate">${rub(r.pay)}</div><p class="muted small">ежемесячно · аннуитетный платеж</p><div class="summary-row"><span class="muted">Ставка</span><b>${p.rate}% годовых</b></div><div class="summary-row"><span class="muted">Переплата</span><b id="overpay">${rub(r.pay * a.months - a.amount)}</b></div><div class="summary-row"><span class="muted">Всего к возврату</span><b id="totalpay">${rub(r.pay * a.months)}</b></div><div class="notice">Расчет предварительный. Решение появится после отправки и проверки заявки.</div><button class="link" onclick="openAssistant()">Объяснить условия простыми словами ${icon("arrow-right")}</button></section><p class="small muted" style="padding:18px 6px">${icon("shield-check")} Данные компании сохраняются в вашем кабинете.</p></aside></div>`
  );
}
function updateEstimate() {
  let a = state.draft,
    p = products.find((p) => p.id === a.product),
    v = payment(a.amount, a.months, p.rate);
  $("#estimate").textContent = rub(v);
  $("#overpay").textContent = rub(v * a.months - a.amount);
  $("#totalpay").textContent = rub(v * a.months);
}
function prevStep() {
  step--;
  state.draft.step = step;
  save();
  render();
}
function nextStep() {
  let a = state.draft,
    err = "";
  if (step === 0 && !a.goal.trim()) err = "Укажите цель финансирования.";
  if (
    step === 1 &&
    (![a.revenue, a.expenses, a.debt, a.age].every(Number.isFinite) ||
      !a.company.trim() ||
      !/^\d{10}(\d{2})?$/.test(a.inn) ||
      a.revenue <= 0 ||
      a.expenses < 0 ||
      a.debt < 0 ||
      a.age < 1)
  )
    err =
      "Проверьте название, ИНН и финансовые показатели. Выручка и возраст бизнеса должны быть больше нуля.";
  if (step === 2 && !a.docs.length)
    err = "Прикрепите файл или добавьте демонстрационный документ.";
  if (step === 3 && !a.consent)
    err = "Подтвердите данные и согласие на демонстрационные проверки.";
  if (err) {
    $("#formerror").textContent = err;
    return;
  }
  if (step < 3) {
    step++;
    a.step = step;
    save();
    render();
  } else {
    let obj = JSON.parse(JSON.stringify(a));
    obj.id = "AK-" + crypto.randomUUID().slice(0, 8).toUpperCase();
    obj.status = "submitted";
    obj.created = Date.now();
    obj.history = [];
    state.apps.unshift(obj);
    state.draft = null;
    event(obj, "Заявка отправлена клиентом");
    go("detail", obj.id);
    toast("Заявка отправлена. Запустите проверку или откройте кабинет банка.");
  }
}
function uploadUI(id) {
  let a = id === "draft" ? state.draft : state.apps.find((a) => a.id === id);
  return `<div class="dropzone">${icon("upload-cloud")}<h3 style="margin-top:12px">Добавьте документы бизнеса</h3><p>PDF, JPG, PNG · до 10 МБ на файл</p><label class="btn">Выбрать файл<input type="file" accept=".pdf,.jpg,.jpeg,.png" hidden onchange="attach('${id}',this.files[0])"></label><button class="link" style="margin:15px auto 0" onclick="sampleDoc('${id}')">Добавить образец выписки</button></div>${a.docs.map((d, i) => `<div class="document">${icon("file-check-2")}<div class="body"><b class="small">${esc(d.name)}</b><p class="small muted">${d.size ? Math.ceil(d.size / 1024) + " КБ · " : ""}Добавлен${d.type === "sample" ? " · Образец" : ""}</p></div><button class="iconbtn" title="Удалить документ" onclick="removeDoc('${id}',${i})">${icon("x")}</button></div>`).join("")}`;
}
function attach(id, file) {
  if (!file) return;
  if (file.size > 10 * 1024 * 1024 || !/\.(pdf|jpe?g|png)$/i.test(file.name)) {
    toast("Выберите PDF, JPG или PNG до 10 МБ");
    return;
  }
  let a = id === "draft" ? state.draft : state.apps.find((a) => a.id === id);
  a.docs.push({ name: file.name, size: file.size, type: "local" });
  save();
  render();
  toast("Документ добавлен к заявке.");
}
function sampleDoc(id) {
  let a = id === "draft" ? state.draft : state.apps.find((a) => a.id === id);
  a.docs.push({
    name: "Выписка за 6 месяцев · образец " + (a.docs.length + 1) + ".pdf",
    size: 0,
    type: "sample",
  });
  save();
  render();
  toast("Выписка добавлена");
}
function removeDoc(id, i) {
  let a = id === "draft" ? state.draft : state.apps.find((a) => a.id === id);
  a.docs.splice(i, 1);
  save();
  render();
}
function applications() {
  let list = currentApps().filter(
    (a) =>
      appFilter === "all" ||
      (appFilter === "active"
        ? !["funded", "rejected", "withdrawn"].includes(a.status)
        : ["funded", "rejected", "withdrawn"].includes(a.status)),
  );
  return (
    header(
      "Мои заявки",
      "Весь путь финансирования. С контекстом на каждом шаге.",
      btn("Новая заявка", "go('products')", "primary", "plus"),
    ) +
    `<div class="tabs">${[
      ["all", "Все"],
      ["active", "В работе"],
      ["done", "Завершенные"],
    ]
      .map(
        ([k, t]) =>
          `<button class="${appFilter === k ? "on" : ""}" onclick="filterApplications('${k}',this)">${t}</button>`,
      )
      .join(
        "",
      )}</div>${state.draft ? `<section class="panel" style="margin-bottom:20px"><div class="row between"><div><span class="badge gray">Черновик</span><h3 style="margin-top:12px">${products.find((p) => p.id === state.draft.product).name} · ${rub(state.draft.amount)}</h3></div>${btn("Продолжить", `start('${state.draft.product}')`)}</div></section>` : ""}<section class="panel">${list.length ? list.map(appCard).join("") : '<div class="empty"><h2>Пока здесь пусто</h2><p>В этом разделе появятся ваши заявки.</p></div>'}</section>`
  );
}
function processApp(id) {
  let a = state.apps.find((a) => a.id === id);
  if (!a || !["submitted", "review"].includes(a.status)) return;
  let r = risk(a);
  a.risk = r;
  a.status = r.result;
  if (a.status === "alternative") a.offerAmount = r.alt;
  event(
    a,
    "По сведениям анкеты, кредитная история: " +
      (a.late ? "есть просрочка" : "просрочек нет"),
  );
  event(a, `Скоринг ${r.score}/100; правила решения: ${statuses[a.status][0]}`);
  render();
  toast("Проверки завершены. Решение сохранено.");
}
function detail() {
  let a = state.apps.find((a) => a.id === selected);
  if (!a || (state.role !== "bank" && a.organizationId !== state.activeOrg))
    return applications();
  let p = products.find((p) => p.id === a.product),
    r = risk(a),
    bank = state.role === "bank";
  return (
    header(`${p.name}`, `${a.id} · ${esc(a.company)}`, badge(a)) +
    `<div class="grid twocol"><div><section class="panel"><div class="row between"><h2>${{ needs_info: "Один документ — и продолжим", submitted: "Заявка принята", approved: "Можно переходить к договору", alternative: "Нашли более комфортный вариант", rejected: "Сейчас не готовы одобрить", review: "Заявка требует внимания эксперта", funded: "Финансирование у вас", signed: "Договор подписан", withdrawn: "Заявка отозвана" }[a.status]}</h2>${icon("route")}</div><p class="muted" style="margin:14px 0">${{ needs_info: esc(a.comment), submitted: "Следующий этап — проверка сведений о бизнесе и оценка риска.", approved: "Проверьте параметры и подтвердите согласие с условиями.", alternative: "Текущий платеж слишком велик для свободного потока или превышен лимит продукта. Предлагаем снизить сумму.", rejected: a.manualReason ? esc(a.manualReason) : a.late ? "Причина решения: текущая просроченная задолженность. После ее погашения можно подать новую заявку." : r.cash <= 0 ? "Причина решения: расходы не оставляют положительного денежного потока." : "Причина решения: безопасная сумма ниже минимального лимита продукта. Снизьте действующую нагрузку или пересмотрите расходы.", review: "Автоматической оценки недостаточно. Сотрудник банка рассмотрит заявку вручную.", funded: "Финансирование оформлено. График платежей доступен в кабинете.", signed: "Договор подписан. Осталось подтвердить получение средств.", withdrawn: "Обработка остановлена по вашему запросу." }[a.status]}</p>${a.status === "submitted" ? btn("Проверить заявку", `animateCheck('${a.id}')`, "primary", "play") : ""}${a.status === "needs_info" ? uploadUI(a.id) + btn("Отправить дополнение", `resubmit('${a.id}')`, "primary", "send") : ""}${a.status === "approved" ? `<div class="notice">Одобрено ${rub(a.amount)} на ${a.months} мес. Ставка ${p.rate}%. Платеж ${rub(r.pay)}.</div>${btn("Посмотреть и подписать договор", `contract('${a.id}')`, "primary", "pen-line")}` : ""}${a.status === "alternative" ? `<div class="grid offercompare" style="grid-template-columns:1fr 1fr;margin:20px 0"><div class="panel"><span class="small muted">Запрошено</span><h2 style="margin:10px 0">${rub(a.amount)}</h2><p class="small">${rub(r.pay)} / мес.</p></div><div class="panel" style="border-color:#777"><span class="small green">Предложение банка</span><h2 style="margin:10px 0">${rub(a.offerAmount || r.alt)}</h2><p class="small">${rub(payment(a.offerAmount || r.alt, a.months, p.rate))} / мес.</p></div></div>${btn("Принять новые условия", `acceptOffer('${a.id}')`, "light", "check")}` : ""}${a.status === "signed" ? btn("Получить средства", `fund('${a.id}')`, "light", "wallet") : ""}${a.status === "funded" ? btn("График платежей", `schedule('${a.id}')`, "light", "calendar-days") : ""}${a.status === "rejected" ? btn("Создать новую заявку", `start('${a.product}')`, "", "plus") : ""}${a.status === "review" && !bank ? btn("Уточнить статус", "openAssistant();ask('Что дальше с заявкой?')", "", "message-circle") : ""}</section>${bank ? bankActions(a) : ""}<section class="panel" style="margin-top:20px"><h2>История заявки</h2><div class="timeline">${a.history.map((h) => `<div class="timeline-item"><span class="timeline-icon">${icon("check")}</span><div><b class="small">${esc(h.text)}</b><p>${esc(h.at)}</p></div></div>`).join("")}</div></section></div><aside><section class="panel"><div class="tiny muted">Параметры кредита</div><div class="bigresult">${rub(a.amount)}</div>${[
      ["Цель", a.goal],
      ["Срок", a.months + " месяцев"],
      ["Ставка", p.rate + "%"],
      ["Платеж в месяц", rub(r.pay)],
      ["Документов", a.docs.length],
    ]
      .map(
        ([k, v]) =>
          `<div class="summary-row"><span class="muted">${k}</span><b>${esc(v)}</b></div>`,
      )
      .join(
        "",
      )}<button class="link" style="margin-top:20px" onclick="downloadApp('${a.id}')">${icon("download")} Скачать данные заявки</button></section><section class="panel" style="margin-top:20px"><h3>Почему такое решение?</h3><p class="small muted" style="margin:12px 0">${a.risk ? "Результат оценки заявки. Скоринг и финальное решение — разные этапы." : "После проверки здесь появятся факторы решения."}</p>${a.risk ? `<div class="healthscore" style="font-size:38px;margin:20px 0">${a.risk.score}<span> / 100</span></div><div class="health-row"><span>Свободный поток</span><b>${rub(r.cash)}</b></div><div class="health-row"><span>Нагрузка с кредитом</span><b>${(r.load * 100).toFixed(1)}%</b></div><div class="health-row"><span>Просрочки</span><b>${a.late ? "Есть" : "Нет"}</b></div><button class="link" style="margin-top:16px" onclick="rulesModal()">Как считается оценка ${icon("arrow-right")}</button>` : ""}</section>${!["funded", "signed", "withdrawn", "rejected"].includes(a.status) ? `<button class="link" style="margin:20px 5px" onclick="withdraw('${a.id}')">Отозвать заявку</button>` : ""}</aside></div>`
  );
}
function resubmit(id) {
  let a = state.apps.find((a) => a.id === id);
  if (!a || a.status !== "needs_info") return;
  if (a.docs.length <= (a.requestedDocCount ?? 1)) {
    toast("Добавьте запрошенный документ к исходному комплекту");
    return;
  }
  a.status = "submitted";
  event(a, "Клиент добавил документы. Заявка возвращена на проверку");
  render();
}
function acceptOffer(id) {
  let a = state.apps.find((a) => a.id === id);
  if (!a || a.status !== "alternative") return;
  a.originalAmount = a.amount;
  a.amount = a.offerAmount || risk(a).alt;
  a.status = "approved";
  event(a, "Клиент принял альтернативную сумму " + rub(a.amount));
  render();
}
function fund(id) {
  let a = state.apps.find((a) => a.id === id);
  if (!a || a.status !== "signed") return;
  a.status = "funded";
  event(a, "Выдача на расчетный счет");
  render();
  modal(
    "Планы стали ближе.",
    `<div class="success-mark">${icon("check")}</div><p>Выдача ${rub(a.amount)} завершена. Весь график платежей уже в кабинете.</p>${btn("Посмотреть график", `closeModal();schedule('${a.id}')`, "primary", "calendar-days")}`,
  );
}
function withdraw(id) {
  modal(
    "Отозвать заявку?",
    `<p>Проверка будет остановлена. История сохранится в кабинете.</p>${btn("Да, отозвать", `confirmWithdraw('${id}')`, "primary", "x")}`,
  );
}
function confirmWithdraw(id) {
  let a = state.apps.find((a) => a.id === id);
  if (!a || ["signed", "funded", "withdrawn", "rejected"].includes(a.status))
    return;
  a.status = "withdrawn";
  event(a, "Заявка отозвана клиентом");
  closeModal();
  render();
}
function modal(title, html) {
  $("#modal").innerHTML =
    `<div class="modalshade" onclick="if(event.target===this)closeModal()"><section class="modalbox" role="dialog" aria-modal="true" aria-label="${esc(title)}"><button class="iconbtn modalclose" aria-label="Закрыть" onclick="closeModal()">${icon("x")}</button><h2>${title}</h2>${html}</section></div>`;
  lucide.createIcons();
  setTimeout(() => $("#modal button")?.focus(), 0);
}
function closeModal() {
  if (processing) return;
  $("#modal").innerHTML = "";
}
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !processing) closeModal();
});
function contract(id) {
  let a = state.apps.find((a) => a.id === id),
    p = products.find((p) => p.id === a.product),
    v = payment(a.amount, a.months, p.rate);
  modal(
    "Ваш договор",
    `<span class="badge amber">Подписание в кабинете</span><p style="margin-top:20px">Заемщик ${esc(a.company)}. Сумма ${rub(a.amount)}, срок ${a.months} месяцев, ставка ${p.rate}% годовых. Платеж ${rub(v)}, общая сумма ${rub(v * a.months)}. Без дополнительных комиссий в демомодели.</p><p>Этот образец не является юридическим договором. Подписание и выдача не имеют юридических последствий.</p><label class="checkline"><input id="signagree" type="checkbox">Я ознакомился с условиями</label><div style="margin-top:20px">${btn("Подписать внутри кабинета", `sign('${id}')`, "primary", "pen-line")}</div>`,
  );
}
function sign(id) {
  if (state.apps.find((a) => a.id === id)?.status !== "approved") return;
  if (!$("#signagree").checked) {
    toast("Сначала подтвердите ознакомление с условиями");
    return;
  }
  let a = state.apps.find((a) => a.id === id);
  a.status = "signed";
  event(a, "Клиент подтвердил условия. Договор подписан (демо)");
  closeModal();
  render();
}
function schedule(id) {
  let a = state.apps.find((a) => a.id === id),
    rate = products.find((p) => p.id === a.product).rate,
    v = payment(a.amount, a.months, rate),
    balance = a.amount;
  let rows = Array.from({ length: a.months }, (_, i) => {
    let interest = (balance * rate) / 1200,
      principal = Math.min(balance, v - interest);
    balance -= principal;
    return `<tr><td>${i + 1}</td><td>${rub(v)}</td><td>${rub(interest)}</td><td>${rub(Math.max(0, balance))}</td></tr>`;
  }).join("");
  modal(
    "График платежей",
    `<p>Равные ежемесячные платежи. Первый платеж через месяц после демонстрационной выдачи.</p><div class="tablewrap"><table><thead><tr><th>Месяц</th><th>Платеж</th><th>Проценты</th><th>Остаток</th></tr></thead><tbody>${rows}</tbody></table></div>`,
  );
}
function downloadApp(id) {
  let a = state.apps.find((a) => a.id === id);
  download(a.id + ".json", JSON.stringify(a, null, 2), "application/json");
}
function download(name, data, type = "text/plain") {
  let u = URL.createObjectURL(new Blob([data], { type })),
    a = document.createElement("a");
  a.href = u;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(u), 1000);
}
function bankQueue() {
  let list = state.apps.filter(
    (a) =>
      (appFilter === "all" || a.status === appFilter) &&
      `${a.id} ${a.company}`.toLowerCase().includes(bankQuery.toLowerCase()),
  );
  return (
    header(
      "Кредитный конвейер",
      "Единая очередь. Прозрачные проверки. Решение с объяснением.",
    ) +
    `<div class="grid threecol" style="margin-bottom:25px">${[
      [
        "Заявок в очереди",
        state.apps.filter((a) =>
          ["submitted", "review", "needs_info"].includes(a.status),
        ).length,
      ],
      [
        "Требуют решения",
        state.apps.filter((a) => ["submitted", "review"].includes(a.status))
          .length,
      ],
      ["Выдано в демо", state.apps.filter((a) => a.status === "funded").length],
    ]
      .map(
        ([k, v]) =>
          `<div class="panel metric"><span class="muted small">${k}</span><div class="value">${v.toString().padStart(2, "0")}</div></div>`,
      )
      .join(
        "",
      )}</div><div class="row between" style="margin-bottom:20px;flex-wrap:wrap"><div class="tabs" style="margin:0">${[
      ["all", "Все"],
      ["submitted", "Новые"],
      ["review", "Ручной анализ"],
      ["needs_info", "Уточнение"],
    ]
      .map(
        ([v, t]) =>
          `<button class="${appFilter === v ? "on" : ""}" onclick="appFilter='${v}';render()">${t}</button>`,
      )
      .join(
        "",
      )}</div><input class="filter" placeholder="Номер заявки или компания" aria-label="Поиск заявок" value="${esc(bankQuery)}" oninput="filterBank(this.value)"></div><div class="panel tablewrap"><table><thead><tr><th>Заявка / компания</th><th>Продукт</th><th>Сумма</th><th>Статус</th><th>Скоринг</th><th></th></tr></thead><tbody id="bankrows">${list.map((a) => `<tr data-id="${a.id}" onclick="go('detail','${a.id}')"><td><b>${a.id}</b><p class="muted" style="margin-top:6px">${esc(a.company)}</p></td><td>${products.find((p) => p.id === a.product).name}</td><td>${rub(a.amount)}</td><td>${badge(a)}</td><td>${a.risk ? a.risk.score + "/100" : "Ожидает"}</td><td><button class="iconbtn" aria-label="Открыть заявку">${icon("arrow-up-right")}</button></td></tr>`).join("")}</tbody></table>${list.length ? "" : '<div class="empty">Нет заявок по выбранным фильтрам</div>'}</div><section class="panel" style="margin-top:20px"><h3>Сценарии рассмотрения</h3><p class="small muted" style="margin-top:10px">Добавьте синтетическую заявку, откройте ее и запустите проверку.</p><div class="scenario">${[
      ["good", "Одобрение"],
      ["alt", "Другие условия"],
      ["manual", "Ручной анализ"],
      ["bad", "Отказ"],
    ]
      .map(([k, t]) => btn(t, `seed('${k}')`, "", "plus"))
      .join("")}</div></section>`
  );
}
function seed(kind) {
  let a = {
    id: "AK-" + crypto.randomUUID().slice(0, 8).toUpperCase(),
    product: "working",
    amount: 1800000,
    months: 24,
    revenue: 2400000,
    expenses: 1750000,
    debt: 40000,
    company:
      "ООО «Сценарий " +
      { good: "Рост", alt: "Сезон", manual: "Старт", bad: "Долг" }[kind] +
      "»",
    inn: "7700000000",
    goal: "Развитие бизнеса",
    age: 28,
    late: false,
    status: "submitted",
    docs: [{ name: "Синтетическая выписка", type: "sample", size: 0 }],
    history: [],
    created: Date.now(),
  };
  if (kind === "alt") {
    a.expenses = 2220000;
  }
  if (kind === "manual") {
    a.expenses = 2220000;
    a.age = 5;
  }
  if (kind === "bad") a.late = true;
  a.organizationId = state.activeOrg;
  state.apps.unshift(a);
  event(a, "Заявка создана");
  go("detail", a.id);
}
function bankActions(a) {
  if (!["submitted", "review", "needs_info"].includes(a.status)) return "";
  return `<section class="panel" style="margin-top:20px;border-color:#777"><div class="tiny gold">Рабочее место банка</div><h2 style="margin-top:15px">Проверки и решение</h2><p class="small muted" style="margin:15px 0">Демоинтеграции ФНС и БКИ. Скоринг рассчитывается по данным заявки. Ручное решение требует обоснования.</p><div class="scenario">${a.status !== "needs_info" ? btn("Автопроверка", `animateCheck('${a.id}')`, "light", "play") : ""}${btn("Запросить сведения", `requestInfo('${a.id}')`, "", "file-question")}${a.status === "review" ? btn("Ручное решение", `manualModal('${a.id}')`, "", "clipboard-check") : ""}</div><button class="link" onclick="rulesModal()">Посмотреть правила демомодели ${icon("arrow-right")}</button></section>`;
}
function requestInfo(id) {
  modal(
    "Запросить сведения",
    `<div class="field"><label>Что нужно уточнить?</label><textarea id="requesttext" rows="4">Добавьте выписку за последние 6 месяцев.</textarea></div>${btn("Отправить запрос клиенту", `sendRequest('${id}')`, "primary", "send")}`,
  );
}
function sendRequest(id) {
  let text = $("#requesttext").value.trim();
  if (!text) {
    toast("Напишите, какие сведения нужны");
    return;
  }
  let a = state.apps.find((a) => a.id === id);
  a.status = "needs_info";
  a.requestedDocCount = a.docs.length;
  a.comment = text;
  event(a, "Банк запросил уточнение: " + text);
  closeModal();
  render();
}
function manualModal(id) {
  modal(
    "Ручное решение",
    `<div class="field"><label>Решение</label><select id="manualdecision"><option value="approved">Одобрить</option><option value="rejected">Отказать</option><option value="alternative">Предложить другую сумму</option></select></div><div class="field"><label>Обоснование</label><textarea id="reason" rows="4" placeholder="На основании каких факторов принято решение?"></textarea></div>${btn("Зафиксировать решение", `manualDecide('${id}')`, "primary", "check")}`,
  );
}
function manualDecide(id) {
  let reason = $("#reason").value.trim();
  if (reason.length < 10) {
    toast("Добавьте обоснование, не менее 10 символов");
    return;
  }
  let a = state.apps.find((a) => a.id === id);
  if ($("#manualdecision").value === "alternative" && risk(a).alt < 100000) {
    toast(
      "Посильная сумма ниже минимума. Выберите отказ или обоснованное ручное одобрение.",
    );
    return;
  }
  a.status = $("#manualdecision").value;
  a.manualReason = reason;
  a.risk = risk(a);
  if (a.status === "alternative") a.offerAmount = a.risk.alt;
  event(a, "Ручное решение: " + statuses[a.status][0] + ". " + reason);
  closeModal();
  render();
}
function chart(shock) {
  let points = [610, 660, 620, 700, 680, 730],
    base = points.map((v, i) => `${45 + i * 100},${160 - v / 8}`).join(" "),
    stress = points
      .map((v, i) => `${45 + i * 100},${160 - (v - 125 + shock * 18) / 8}`)
      .join(" ");
  return `<svg class="chart" viewBox="0 0 590 185" aria-label="Демонстрационный прогноз денежного потока, тысяч рублей" role="img"><line x1="40" y1="30" x2="555" y2="30"/><line x1="40" y1="80" x2="555" y2="80"/><line x1="40" y1="130" x2="555" y2="130"/><text x="0" y="34">1000</text><text x="7" y="84">600</text><text x="7" y="134">200</text><polyline points="${base}" stroke="#b8d7aa"/><polyline points="${stress}" stroke="#e7c994" stroke-dasharray="5 7"/>${["Окт", "Ноя", "Дек", "Янв", "Фев", "Мар"].map((m, i) => `<text x="${35 + i * 100}" y="180">${m}</text>`).join("")}</svg>`;
}
function simulator() {
  let pay = payment(sim.amount, sim.months),
    cash = currentOrg().revenue * (1 + sim.shock / 100) - currentOrg().expenses,
    rest = cash - currentOrg().debt - pay,
    load = (pay + currentOrg().debt) / Math.max(1, cash);
  return (
    header(
      "Давайте посчитаем.",
      "Симулятор покажет, что будет с бизнесом после нового кредита.",
    ) +
    `<div class="grid twocol"><section class="panel"><div class="row between"><h2>Сценарий финансирования</h2><span class="badge gray">What if</span></div><div class="field" style="margin-top:28px"><label>Сколько нужно бизнесу</label><div class="rangeval">${rub(sim.amount)}</div><input aria-label="Сумма в симуляторе" type="range" min="100000" max="5000000" step="50000" value="${sim.amount}" onchange="sim.amount=+this.value;render()" oninput="this.previousElementSibling.textContent=rub(+this.value)"><div class="rangelabels"><span>100 тыс.</span><span>5 млн</span></div></div><div class="field"><label>Срок кредита</label><div class="tabs">${[12, 24, 36, 48, 60].map((n) => `<button class="${sim.months === n ? "on" : ""}" onclick="sim.months=${n};render()">${n} мес.</button>`).join("")}</div></div><div class="field"><label>Что, если выручка изменится?</label><div class="rangeval ${sim.shock < 0 ? "gold" : "green"}">${sim.shock > 0 ? "+" : ""}${sim.shock}%</div><input aria-label="Изменение выручки" type="range" min="-40" max="30" step="5" value="${sim.shock}" onchange="sim.shock=+this.value;render()" oninput="this.previousElementSibling.textContent=this.value+'%'"><div class="rangelabels"><span>−40%</span><span>Без изменений</span><span>+30%</span></div></div><div class="notice ${rest < 0 ? "warn" : ""}">${rest < 0 ? "Возникает кассовый разрыв. Снизьте сумму, увеличьте срок или пересмотрите расходы." : load > 0.5 ? "Запас прочности снижается. Сравните более длинный срок." : "При этих вводных бизнес сохраняет положительный денежный поток после платежей."}</div><p class="small muted">Расходы фиксированы: ${rub(currentOrg().expenses)}/мес., действующие платежи: ${rub(currentOrg().debt)}. Прогноз не учитывает налоги сверх указанных расходов, сезонность и инфляцию. Ставка 24%.</p></section><div><section class="panel"><span class="tiny muted">Остаток после всех платежей</span><div class="bigresult ${rest < 0 ? "red" : "green"}">${rub(rest)}</div><p class="small muted">в месяц при выбранном сценарии</p><div class="summary-row"><span>Новый платеж</span><b>${rub(pay)}</b></div><div class="summary-row"><span>Свободный поток до платежей</span><b>${rub(cash)}</b></div><div class="summary-row"><span>Доля платежей в потоке</span><b>${cash > 0 ? (load * 100).toFixed(1) + "%" : "Поток отрицательный"}</b></div><div class="summary-row"><span>Переплата за весь срок</span><b>${rub(pay * sim.months - sim.amount)}</b></div><div style="margin-top:22px">${btn("Оформить с этими параметрами", "startFromSim()", "primary", "arrow-right")}</div></section><section class="panel" style="margin-top:20px"><h3>Как срок меняет платеж</h3>${[12, 24, 36, 48].map((m) => `<div class="summary-row"><span class="muted">${m} месяцев</span><b>${rub(payment(sim.amount, m))}</b></div>`).join("")}<p class="small muted" style="margin-top:15px">Длиннее срок — ниже платеж, но выше общая переплата.</p></section></div></div>`
  );
}
function startFromSim(force = false) {
  if (state.draft && !force) {
    modal(
      "Обновить черновик?",
      `<p>Параметры текущего черновика будут заменены расчетом из симулятора.</p>${btn("Применить расчет", "closeModal();startFromSim(true)", "primary", "check")}`,
    );
    return;
  }
  start("working", true);
  state.draft.amount = sim.amount;
  state.draft.months = sim.months;
  state.draft.goal = "Финансирование развития бизнеса";
  save();
  render();
}
function documents() {
  if (
    !(state.role === "bank" ? state.apps : currentApps()).some(
      (a) => a.docs.length,
    )
  )
    return (
      header(
        "Все документы. Здесь.",
        "Документы появятся после создания первой заявки.",
      ) +
      `<section class="panel empty"><div class="empty-symbol">${icon("files")}</div><h2>Пока ни одного файла</h2><p>Добавляйте документы при оформлении кредита.<br>Они будут собраны здесь, по заявкам.</p>${btn("Перейти к финансированию", "go('products')", "primary")}</section>`
    );
  return (
    header(
      "Все документы. Здесь.",
      "Комплект каждой заявки, собранный в одном месте.",
    ) +
    `<div class="grid">${(state.role === "bank" ? state.apps : currentApps()).map((a) => `<section class="panel"><div class="sectionhead"><h3>${a.id} · ${esc(a.company)}</h3><button class="link" onclick="go('detail','${a.id}')">К заявке ${icon("arrow-right")}</button></div>${a.docs.length ? a.docs.map((d) => `<div class="document">${icon("file-text")}<div class="body"><b>${esc(d.name)}</b><p class="small muted">${d.type === "sample" ? "Образец выписки" : "Метаданные локального файла. Содержимое не хранится."}</p></div>${d.type === "sample" ? `<button class="iconbtn" title="Скачать текстовый демообразец" onclick="download('demo-document.txt','СИНТЕТИЧЕСКИЙ ОБРАЗЕЦ. Не банковский документ.\\nООО Форма. Выручка за месяц: 2400000 руб. Расходы: 1750000 руб.')">${icon("download")}</button>` : ""}</div>`).join("") : '<p class="muted">Документы еще не добавлены.</p>'}${["signed", "funded"].includes(a.status) ? `<div class="document">${icon("file-check-2")}<div class="body">Кредитный договор <span class="badge">Подписан</span></div><button class="link" onclick="downloadApp('${a.id}')">Скачать условия</button></div>` : ""}</section>`).join("")}</div>`
  );
}
function newsItems(short = false) {
  let need = currentApps().find((a) => a.status === "needs_info"),
    done = currentApps().find((a) => a.status === "approved"),
    items = [];
  if (need)
    items.push([
      "file-clock",
      "Заявке нужен один документ",
      need.comment,
      `go('detail','${need.id}')`,
      "Дополнить заявку",
    ]);
  if (done)
    items.push([
      "badge-check",
      "Условия уже одобрены",
      `Для ${done.id} доступен договор. Можно продолжить без визита в офис.`,
      `go('detail','${done.id}')`,
      "Посмотреть условия",
    ]);
  items.push([
    state.profile === "production" ? "factory" : "package",
    state.profile === "production"
      ? "Оборудование без перегрузки"
      : "Сезон закупок ближе, чем кажется",
    state.profile === "production"
      ? "Сравните стоимость финансирования и ежемесячную нагрузку до расширения производства."
      : "Подготовьте оборотные средства к пику спроса и проверьте запас прочности.",
    "go('products')",
    "Подобрать продукт",
  ]);
  items.push([
    "chart-no-axes-combined",
    "Падение выручки не должно удивить",
    "Проверьте сценарий −20% и узнайте, сколько денег останется после платежей.",
    "sim.shock=-20;go('simulator')",
    "Проверить сценарий",
  ]);
  return items
    .slice(0, short ? 3 : 10)
    .map(
      ([ic, t, d, a, b]) =>
        `<article class="news"><div class="news-icon">${icon(ic)}</div><div><h3 style="font-size:13px">${t}</h3><p>${esc(d)}</p><button class="link" onclick="${a}">${b} ${icon("arrow-right")}</button></div></article>`,
    )
    .join("");
}
function feed() {
  return (
    header(
      "В фокусе вашего бизнеса.",
      "Лента меняется вместе с профилем компании и состоянием заявок.",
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
      )}</div><div class="grid twocol"><section class="panel">${newsItems()}</section><section class="panel" style="align-self:start"><h3>Почему вы это видите</h3><p class="muted small" style="margin:15px 0">Подсказки подобраны по отрасли и состоянию ваших заявок. Это демонстрационная редакционная лента, а не текущие новости или персональный финансовый совет.</p><div class="summary-row"><span>Профиль</span><b>${{ retail: "Торговля", production: "Производство", services: "Услуги" }[state.profile]}</b></div><div class="summary-row"><span>Заявки</span><b>${currentApps().length}</b></div></section></div>`
  );
}
function openAssistant() {
  if (!chat.length)
    chat = [
      {
        t: "Привет! Помогу разобраться с заявкой, документами и платежами. Я сценарный помощник прототипа, без подключения к LLM.",
        user: false,
      },
    ];
  modal(
    "Разобраться вместе",
    `<div id="chatlog">${chat.map((m) => `<div class="chatmsg ${m.user ? "user" : ""}">${esc(m.t)}</div>`).join("")}</div><div class="chips">${["Что дальше с заявкой?", "Как уменьшить платеж?", "Какие документы нужны?", "Почему отказ?"].map((t) => `<button onclick="ask('${t}')">${t}</button>`).join("")}</div><form onsubmit="event.preventDefault();ask($('#chatinput').value)"><div class="row"><input id="chatinput" placeholder="Спросите о кредите" aria-label="Сообщение помощнику"><button class="iconbtn" type="submit" aria-label="Отправить">${icon("send")}</button></div></form>`,
  );
}
function ask(q) {
  if (!q.trim()) return;
  let a = currentApps()[0],
    ans = /документ/i.test(q)
      ? "Для демозаявки нужны данные компании и выписка. Можно добавить синтетический образец. Если банк запросил уточнение, откройте карточку заявки и отправьте дополнение."
      : /платеж|платёж|уменьш/i.test(q)
        ? "Уменьшение суммы или увеличение срока снизит ежемесячный платеж. Но длинный срок увеличит переплату. Сравните варианты в «Сценариях бизнеса»."
        : /отказ|решени/i.test(q)
          ? "В демомодели отказ вызывают текущая просрочка или неположительный свободный денежный поток. Большая нагрузка может привести к альтернативным условиям или ручному анализу. Объяснение доступно в карточке заявки."
          : /заявк|дальше|статус/i.test(q)
            ? a
              ? `Последняя заявка ${a.id}: ${statuses[a.status][0]}. ${a.status === "needs_info" ? "Нужно добавить запрошенный документ и отправить дополнение." : a.status === "approved" ? "Откройте условия и подпишите договор." : "Откройте карточку заявки, там доступен следующий шаг."}`
              : "Создайте заявку в разделе «Финансирование»."
            : "Я пока отвечаю по сценариям: статус заявки, документы, расчет платежа и причины решения. Выберите вопрос выше или откройте карточку заявки.";
  chat.push({ t: q, user: true }, { t: ans, user: false });
  openAssistant();
}
function healthModal() {
  modal(
    "Что означает финансовый пульс",
    `<p>84/100 — фиксированный демонстрационный индекс компании, не прогноз одобрения кредита.</p><div class="summary-row"><span>Платежная дисциплина</span><b>35 / 40</b></div><div class="summary-row"><span>Динамика выручки</span><b>27 / 30</b></div><div class="summary-row"><span>Ликвидность</span><b>22 / 30</b></div><p style="margin-top:20px">Скоринг отдельной заявки рассчитывается независимо, на основе ее параметров. Финансовый пульс помогает заметить изменения бизнеса, а не обещает выдачу.</p>`,
  );
}
function rulesModal() {
  modal(
    "Прозрачная демомодель",
    `<p>Базовый балл 92. Нагрузка = (новый платеж + действующие платежи) / (выручка − расходы).</p><div class="summary-row"><span>Нагрузка выше 70%</span><b>−35 баллов</b></div><div class="summary-row"><span>От 40 до 70%</span><b>−18 баллов</b></div><div class="summary-row"><span>До 40%</span><b>−4 балла</b></div><div class="summary-row"><span>Просрочка / бизнес моложе года</span><b>−40 / −20</b></div><p style="margin-top:20px">Правила решения по приоритету: просрочка или поток ≤ 0 → отказ; балл < 50 → ручной анализ; нагрузка > 60% или сумма сверх лимита → другие условия; иначе → одобрение.</p><p>Альтернативная сумма рассчитывается под платежи не более 40% свободного потока, Если посильная сумма ниже 100 000 ₽, заявка не одобряется. Модель учебная, не валидирована и не применяется к реальным заемщикам.</p>`,
  );
}
function resetConfirm() {
  modal(
    "Начать демо заново?",
    `<p>Все созданные в этом браузере заявки, черновик и решения будут удалены. Кабинет снова начнется с анкеты о бизнесе. Учетная запись сохранится.</p>${btn("Сбросить и начать", "resetDemo()", "primary", "rotate-ccw")}`,
  );
}

function normalizeState() {
  state.organizations ??= [];
  state.drafts ??= {};
  state.apps ??= [];
  state.activeOrg ??= state.organizations[0]?.id || null;
  state.collapsed ??= false;
  if (
    state.activeOrg &&
    !state.organizations.some((o) => o.id === state.activeOrg)
  )
    state.activeOrg = state.organizations[0]?.id || null;
  state.onboarding ??= {
    step: 0,
    name: "",
    inn: "",
    profile: "retail",
    revenue: "",
    expenses: "",
    debt: "",
    age: "",
    goal: "",
    amount: 1000000,
    months: 24,
  };
}
function currentOrg() {
  return (
    state.organizations.find((o) => o.id === state.activeOrg) || {
      name: "Новая компания",
      monogram: "+",
      revenue: 0,
      expenses: 0,
      debt: 0,
      age: 1,
      profile: "retail",
      inn: "",
    }
  );
}
function currentApps() {
  return state.apps.filter((a) => a.organizationId === state.activeOrg);
}
function compactMoney(n) {
  let abs = Math.abs(n);
  return abs >= 1000000
    ? (n / 1000000).toLocaleString("ru-RU", { maximumFractionDigits: 2 }) +
        " млн ₽"
    : abs >= 1000
      ? (n / 1000).toLocaleString("ru-RU", { maximumFractionDigits: 1 }) +
        " тыс. ₽"
      : rub(n);
}
function toggleSidebar() {
  state.collapsed = !state.collapsed;
  save();
  if (
    window.matchMedia &&
    window.matchMedia("(min-width:751px) and (max-width:1000px)").matches
  ) {
    $(".sidebar").classList.toggle("expanded", !state.collapsed);
  }
  $(".layout").classList.toggle("collapsed", state.collapsed);
  const b = $(".collapsebtn");
  b.innerHTML = icon(state.collapsed ? "panel-left-open" : "panel-left-close");
  b.setAttribute(
    "aria-label",
    state.collapsed ? "Развернуть меню" : "Свернуть меню",
  );
  lucide.createIcons();
}
function setIndustry(value) {
  state.profile = value;
  currentOrg().profile = value;
  save();
  render();
}
function organizationPicker() {
  modal(
    "Ваши компании",
    `<p>Переключайтесь между организациями. У каждой свои заявки, показатели и черновик.</p><div class="org-list">${state.organizations.map((o) => `<button class="org-option ${o.id === state.activeOrg ? "chosen" : ""}" onclick="switchOrg('${o.id}')"><span class="org-monogram">${esc(o.monogram)}</span><span class="org-option-copy"><b>${esc(o.name)}</b><small>ИНН ${esc(o.inn)}</small></span>${icon(o.id === state.activeOrg ? "check" : "arrow-up-right")}</button>`).join("")}</div><button class="add-org" onclick="newOrgModal()">${icon("plus")} Добавить организацию</button>`,
  );
}
function switchOrg(id) {
  if (!state.organizations.some((o) => o.id === id)) return;
  state.drafts[state.activeOrg] = state.draft;
  state.activeOrg = id;
  state.draft = state.drafts[id] || null;
  state.profile = currentOrg().profile;
  appFilter = "all";
  chat = [];
  save();
  closeModal();
  go(state.role === "bank" ? "bank" : "overview");
  toast("Вы в кабинете " + currentOrg().name);
}
function newOrgModal() {
  modal(
    "Еще один бизнес?",
    `<p>Добавьте компанию и ее показатели. Начнете с чистого кабинета.</p><form onsubmit="event.preventDefault();createOrg()"><div class="field"><label for="orgname">Название организации</label><input id="orgname" required maxlength="80" placeholder="ООО «Название»"></div><div class="field"><label for="orginn">ИНН</label><input id="orginn" inputmode="numeric" required pattern="[0-9]{10}([0-9]{2})?" maxlength="12" placeholder="10 или 12 цифр"></div><div class="field"><label for="orgprofile">Чем занимается компания</label><select id="orgprofile"><option value="retail">Торговля</option><option value="production">Производство</option><option value="services">Услуги</option></select></div><div class="formgrid">${[
      ["orgrevenue", "Выручка в месяц, ₽"],
      ["orgexpenses", "Расходы в месяц, ₽"],
      ["orgdebt", "Платежи по кредитам, ₽"],
      ["orgage", "Возраст бизнеса, мес."],
    ]
      .map(
        ([id, t]) =>
          `<div class="field"><label for="${id}">${t}</label><input id="${id}" required type="number" min="${id === "orgage" ? 1 : 0}" step="1" placeholder="${id === "orgage" ? "12" : "0"}"></div>`,
      )
      .join(
        "",
      )}</div><div id="orgerror" class="error" role="alert"></div><button class="btn primary full" type="submit">Создать кабинет ${icon("arrow-right")}</button></form>`,
  );
}
function monogram(name) {
  return (
    name
      .replace(/^(ООО|ИП|АО|ПАО)\s*/i, "")
      .replace(/[«»"']/g, "")
      .trim()
      .slice(0, 1)
      .toUpperCase() || "К"
  );
}
function createOrg() {
  let name = $("#orgname").value.trim(),
    inn = $("#orginn").value.trim(),
    revenue = +$("#orgrevenue").value,
    expenses = +$("#orgexpenses").value,
    debt = +$("#orgdebt").value,
    age = +$("#orgage").value;
  if (
    !name ||
    !/^\d{10}(\d{2})?$/.test(inn) ||
    [revenue, expenses, debt, age].some((n) => !Number.isFinite(n) || n < 0) ||
    age < 1
  ) {
    $("#orgerror").textContent = "Проверьте название, ИНН и показатели.";
    return;
  }
  if (state.organizations.some((o) => o.inn === inn)) {
    $("#orgerror").textContent =
      "Компания с таким ИНН уже есть в вашем кабинете.";
    return;
  }
  const o = {
    id: crypto.randomUUID(),
    name,
    inn,
    revenue,
    expenses,
    debt,
    age,
    profile: $("#orgprofile").value,
    monogram: monogram(name),
  };
  state.organizations.push(o);
  switchOrg(o.id);
  toast("Организация добавлена");
}
function settingsModal() {
  modal(
    "Ваш кабинет",
    `<div class="profile-header"><div class="org-monogram">${esc((accountName || "Я").slice(0, 1).toUpperCase())}</div><div><h3>${esc(accountName || "Предприниматель")}</h3><p>${esc(currentAccount || "")}</p></div></div><div class="settings-list"><button onclick="organizationPicker()">${icon("building-2")} Организации ${icon("arrow-right")}</button><button onclick="editFinancials()">${icon("sliders-horizontal")} Показатели бизнеса ${icon("arrow-right")}</button><button onclick="logout()">${icon("log-out")} Выйти из кабинета ${icon("arrow-right")}</button></div>`,
  );
}
function editFinancials() {
  let o = currentOrg();
  modal(
    "Показатели бизнеса",
    `<p>Изменения обновят обзор и симулятор. Уже отправленные заявки сохранят исходные данные.</p><form onsubmit="event.preventDefault();saveFinancials()">${[
      ["revenue", "Выручка за месяц"],
      ["expenses", "Расходы за месяц"],
      ["debt", "Текущие кредитные платежи"],
    ]
      .map(
        ([k, t]) =>
          `<div class="field"><label for="edit-${k}">${t}, ₽</label><input id="edit-${k}" type="number" min="0" required value="${o[k]}"></div>`,
      )
      .join(
        "",
      )}<button class="btn primary full">Сохранить ${icon("check")}</button></form>`,
  );
}
function saveFinancials() {
  let o = currentOrg();
  for (const k of ["revenue", "expenses", "debt"]) {
    if ($("#edit-" + k).value === "") {
      toast("Заполните все показатели");
      return;
    }
    let n = +$("#edit-" + k).value;
    if (!Number.isFinite(n) || n < 0) {
      toast("Введите неотрицательные значения");
      return;
    }
  }
  for (const k of ["revenue", "expenses", "debt"])
    o[k] = +$("#edit-" + k).value;
  save();
  closeModal();
  render();
  toast("Показатели обновлены");
}
function aboutDemo() {
  modal(
    "О прототипе",
    `<p>Кредитный кабинет для АльфаХак. Можно пройти путь от регистрации до результата заявки с двух сторон: клиента и банка.</p><p>Это локальная демонстрация. Данные и учетные записи хранятся в этом браузере. Проверки, подпись и выдача — имитация, деньги не переводятся. Используйте тестовые данные и отдельный пароль.</p><p>Помощник работает по сценариям. Загрузка файлов сохраняет только их название и размер.</p><button class="link" onclick="resetConfirm()">Начать кабинет заново ${icon("rotate-ccw")}</button>`,
  );
}
function resetDemo() {
  let displayName = state.displayName;
  state = initial();
  state.displayName = displayName;
  save();
  closeModal();
  page = "overview";
  render();
}
function filterBank(q) {
  bankQuery = q;
  document.querySelectorAll("#bankrows tr").forEach((tr) => {
    tr.hidden = !tr.textContent.toLowerCase().includes(q.toLowerCase());
  });
}
let processing = false;
async function animateCheck(id) {
  if (processing) return;
  let a = state.apps.find((a) => a.id === id);
  if (!a || !["submitted", "review"].includes(a.status)) return;
  processing = true;
  const steps = [
    "Проверяем комплект заявки",
    "Сверяем данные компании",
    "Оцениваем кредитную нагрузку",
    "Формируем решение",
  ];
  for (let i = 0; i < steps.length; i++) {
    modal(
      "Собираем картину.",
      `<div class="process-orb">${icon("scan-line")}</div><p class="process-label" role="status">${steps[i]}</p><div class="process-track"><span style="width:${(i + 1) * 25}%"></span></div><div class="process-steps">${steps.map((t, j) => `<div class="${j <= i ? "complete" : ""}">${icon(j < i ? "check" : "circle")}<span>${t}</span></div>`).join("")}</div><p class="process-note">Проверка заявки</p>`,
    );
    $(".modalclose").hidden = true;
    await new Promise((r) => setTimeout(r, 500));
  }
  processing = false;
  closeModal();
  processApp(id);
}

let authMode = "register",
  authBusy = false;
function readAccounts() {
  try {
    return JSON.parse(localStorage.getItem("alfa-demo-accounts-v2")) || [];
  } catch {
    return [];
  }
}
function persistAccounts(accounts) {
  localStorage.setItem("alfa-demo-accounts-v2", JSON.stringify(accounts));
}
async function passwordDigest(password, salt) {
  let bytes = new TextEncoder().encode(salt + password);
  let hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
function authScreen() {
  return `<main class="auth-layout"><section class="auth-story"><div class="auth-brand">ДЕМО<span></span></div><div class="auth-story-body"><span class="glass-tag">Бизнес начинается с вас ${icon("arrow-up-right")}</span><h1>Ваши планы.<br>Наш следующий<br>шаг.</h1><p>Финансирование, в котором<br>понятно, что будет дальше.</p><div class="auth-sculpture" aria-hidden="true"><div class="sculpture-ring ring-a"></div><div class="sculpture-ring ring-b"></div><div class="sculpture-arrow">↗</div><span class="sculpture-caption">От идеи<br>к возможностям.</span></div></div><div class="auth-story-foot"><span>Кредитный кабинет бизнеса</span><span>01 — ∞</span></div></section><section class="auth-form-side"><div class="auth-top"><span>Начните с чистого листа.</span><button class="link" onclick="backToEntrance()">${icon("arrow-left")} Другой кабинет</button></div><div class="auth-form-wrap"><div class="auth-tabs"><button class="${authMode === "register" ? "on" : ""}" onclick="switchAuth('register')">Регистрация</button><button class="${authMode === "login" ? "on" : ""}" onclick="switchAuth('login')">Вход</button></div><h2>${authMode === "register" ? "Давайте<br>знакомиться." : "С возвращением."}</h2><p class="auth-desc">${authMode === "register" ? "Создайте кабинет. Расскажите о бизнесе.<br>Выберите, что будет дальше." : "Войдите в свой кабинет и продолжите<br>с того места, где остановились."}</p><form onsubmit="event.preventDefault();submitAuth()">${authMode === "register" ? `<div class="field"><label for="authname">Как к вам обращаться</label><input id="authname" required autocomplete="given-name" maxlength="50" placeholder="Ваше имя"></div>` : ""}<div class="field"><label for="authemail">Электронная почта</label><input id="authemail" type="email" required autocomplete="username" maxlength="120" placeholder="name@company.ru"></div><div class="field"><label for="authpassword">Пароль</label><div class="password-field"><input id="authpassword" type="password" required minlength="8" maxlength="128" autocomplete="${authMode === "register" ? "new-password" : "current-password"}" placeholder="Не менее 8 символов"><button type="button" class="password-eye" aria-label="Показать пароль" onclick="togglePassword(this)">${icon("eye")}</button></div></div><div id="autherror" class="error" role="alert"></div><button id="authsubmit" type="submit" class="btn primary full">${authMode === "register" ? "Создать кабинет" : "Войти"}${icon("arrow-right")}</button></form>${authMode === "login" ? `<button class="link" onclick="modal('Не получается войти?', '<p>Проверьте почту и пароль. Убедитесь, что используете почту, указанную при регистрации.</p>')">Помощь со входом ${icon("arrow-up-right")}</button>` : ""}</div><div class="auth-bottom">Без визита в офис. Все шаги в одном кабинете.</div></section></main>`;
}
function togglePassword(button) {
  let input = $("#authpassword"),
    show = input.type === "password";
  input.type = show ? "text" : "password";
  button.innerHTML = icon(show ? "eye-off" : "eye");
  button.setAttribute("aria-label", show ? "Скрыть пароль" : "Показать пароль");
  lucide.createIcons();
}
async function submitAuth() {
  if (authBusy) return;
  let email = $("#authemail").value.trim().toLowerCase(),
    password = $("#authpassword").value,
    name = authMode === "register" ? $("#authname").value.trim() : "";
  const error = (t) => ($("#autherror").textContent = t);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    return error("Введите корректную почту.");
  if (password.length < 8)
    return error("В пароле должно быть не менее 8 символов.");
  if (authMode === "register" && !name) return error("Введите имя.");
  let accounts = readAccounts(),
    record = accounts.find((a) => a.email === email);
  if (authMode === "register" && record)
    return error("Такой аккаунт уже есть. Переключитесь на вход.");
  if (authMode === "login" && !record)
    return error("Аккаунт не найден. Сначала зарегистрируйтесь.");
  authBusy = true;
  $("#authsubmit").disabled = true;
  try {
    if (authMode === "register") {
      let salt = crypto.randomUUID();
      record = {
        email,
        name,
        salt,
        digest: await passwordDigest(password, salt),
      };
      accounts.push(record);
      persistAccounts(accounts);
      state = initial();
      state.displayName = name;
    } else {
      if ((await passwordDigest(password, record.salt)) !== record.digest) {
        error("Почта или пароль не совпадают.");
        return;
      }
      try {
        state =
          JSON.parse(localStorage.getItem("alfa-demo-state-v2:" + email)) ||
          initial();
      } catch {
        state = initial();
      }
    }
    currentAccount = email;
    accountName = record.name;
    sessionStorage.setItem("alfa-demo-session-v2", email);
    normalizeState();
    save();
    page = "overview";
    render();
  } catch (e) {
    error(
      "Не удалось сохранить аккаунт. Разрешите локальное хранение данных и попробуйте снова.",
    );
  } finally {
    authBusy = false;
    if ($("#authsubmit")) $("#authsubmit").disabled = false;
  }
}
function logout() {
  save();
  sessionStorage.removeItem("alfa-demo-session-v2");
  currentAccount = null;
  accountName = "";
  state = initial();
  authMode = "login";
  chat = [];
  closeModal();
  render();
}
function onboardField(label, key, placeholder, type = "text") {
  let o = state.onboarding;
  return `<div class="field"><label for="on-${key}">${label}</label><input id="on-${key}" type="${type}" ${type === "number" ? 'min="0" step="1"' : ""} value="${esc(o[key])}" placeholder="${placeholder}" ${key === "inn" ? 'inputmode="numeric" maxlength="12"' : 'maxlength="100"'} oninput="state.onboarding['${key}']=${type === "number" ? "this.value" : "this.value"};save()"></div>`;
}
function onboardingScreen() {
  let o = state.onboarding;
  return `<main class="onboarding"><header class="onboarding-header"><div class="auth-brand">ДЕМО<span></span></div><span>${esc(accountName)}, настроим ваш кабинет</span><button class="link" onclick="logout()">Выйти ${icon("log-out")}</button></header><div class="onboarding-grid"><aside class="onboarding-aside"><span class="eyebrow">Займет пару минут</span><h1>Сначала<br>о вашем<br>бизнесе.</h1><p>Чтобы показывать подходящие продукты и считать платежи на ваших данных.</p><div class="onboard-steps">${["Ваша компания", "Финансовый портрет", "Планы на будущее"].map((t, i) => `<div class="${i === o.step ? "current" : i < o.step ? "finished" : ""}"><span>${i < o.step ? icon("check") : "0" + (i + 1)}</span><b>${t}</b></div>`).join("")}</div><div class="onboard-note">${icon("bookmark")}Можно прерваться.<br>Мы сохраним ваши ответы.</div></aside><section class="onboarding-panel"><div class="onboarding-progress"><span style="width:${((o.step + 1) / 3) * 100}%"></span></div><div class="row between"><span class="muted">Шаг ${o.step + 1} из 3</span>${icon(["building-2", "chart-no-axes-combined", "move-up-right"][o.step])}</div><h2>${["Что за компания?", "Как идут дела?", "Что у вас в планах?"][o.step]}</h2><p class="muted onboarding-description">${["Добавьте первую организацию. Другие компании сможете подключить позже.", "Укажите среднемесячные показатели. На их основе будем считать нагрузку и запас денег.", "Это поможет подобрать продукт. Заявка пока не создается."][o.step]}</p>${
    o.step === 0
      ? `${onboardField("Название организации", "name", "ООО «Название»")}${onboardField("ИНН", "inn", "10 или 12 цифр")}<div class="field"><label>Чем занимается бизнес</label><div class="industry-options">${[
          ["retail", "store", "Торговля"],
          ["production", "factory", "Производство"],
          ["services", "briefcase-business", "Услуги"],
        ]
          .map(
            ([v, ic, t]) =>
              `<button class="${o.profile === v ? "selected" : ""}" onclick="selectOnboard('profile','${v}',this)">${icon(ic)}<span>${t}</span>${icon(o.profile === v ? "circle-check" : "circle")}</button>`,
          )
          .join("")}</div></div>`
      : o.step === 1
        ? `<div class="formgrid">${onboardField("Выручка, ₽ / месяц", "revenue", "Например, 2 000 000", "number")}${onboardField("Расходы, ₽ / месяц", "expenses", "Например, 1 400 000", "number")}${onboardField("Кредитные платежи, ₽ / месяц", "debt", "0, если кредитов нет", "number")}${onboardField("Возраст бизнеса, месяцев", "age", "Например, 24", "number")}</div><div class="notice">Укажите расходы без кредитных платежей, чтобы не посчитать их дважды.</div>`
        : `<div class="goal-options">${[
            ["Закупка товара", "package"],
            ["Покупка оборудования", "factory"],
            ["Закрытие кассового разрыва", "arrow-left-right"],
            ["Пока изучаю возможности", "compass"],
          ]
            .map(
              ([t, ic]) =>
                `<button class="${o.goal === t ? "selected" : ""}" onclick="selectOnboard('goal','${t}',this)">${icon(ic)}<span>${t}</span>${icon(o.goal === t ? "circle-check" : "circle")}</button>`,
            )
            .join(
              "",
            )}</div><div class="onboard-summary"><span>Ваш кабинет</span><h3>${esc(o.name)}</h3><p>${{ retail: "Торговля", production: "Производство", services: "Услуги" }[o.profile]} · ${rub(+o.revenue)} выручки в месяц</p></div>`
  }<div id="onboarderror" class="error" role="alert"></div><div class="formactions">${o.step ? btn("Назад", "onboardBack()", "", "arrow-left") : "<span></span>"}${btn(o.step === 2 ? "Открыть мой кабинет" : "Продолжить", "onboardNext()", "primary", "arrow-right")}</div></section></div></main>`;
}
function onboardBack() {
  state.onboarding.step--;
  save();
  render();
}
function onboardNext() {
  let o = state.onboarding,
    err = "";
  if (
    o.step === 0 &&
    (!o.name.trim() || !/^\d{10}(\d{2})?$/.test(o.inn.trim()))
  )
    err = "Укажите название и ИНН из 10 или 12 цифр.";
  if (
    o.step === 1 &&
    (["revenue", "expenses", "debt", "age"].some(
      (k) => o[k] === "" || !Number.isFinite(+o[k]) || +o[k] < 0,
    ) ||
      +o.age < 1)
  )
    err =
      "Заполните все показатели. Если кредитов нет, укажите 0. Возраст бизнеса — от 1 месяца.";
  if (o.step === 2 && !o.goal)
    err = "Выберите цель или вариант «Пока изучаю возможности».";
  if (err) {
    $("#onboarderror").textContent = err;
    return;
  }
  if (o.step < 2) {
    o.step++;
    save();
    render();
    window.scrollTo(0, 0);
  } else {
    let org = {
      id: crypto.randomUUID(),
      name: o.name.trim(),
      inn: o.inn.trim(),
      monogram: monogram(o.name),
      profile: o.profile,
      revenue: +o.revenue,
      expenses: +o.expenses,
      debt: +o.debt,
      age: +o.age,
      goal: o.goal,
    };
    state.organizations.push(org);
    state.activeOrg = org.id;
    state.profile = org.profile;
    state.onboardingComplete = true;
    save();
    go("overview");
    openMatchPreview();
  }
}

document.addEventListener("pointerdown", (event) => {
  const button = event.target.closest?.(".btn");
  if (
    !button ||
    button.disabled ||
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
  )
    return;
  const bounds = button.getBoundingClientRect(),
    size = Math.max(bounds.width, bounds.height),
    r = document.createElement("span");
  r.className = "ripple";
  r.style.width = r.style.height = size + "px";
  r.style.left = event.clientX - bounds.left - size / 2 + "px";
  r.style.top = event.clientY - bounds.top - size / 2 + "px";
  button.appendChild(r);
  setTimeout(() => r.remove(), 650);
});
document.addEventListener("keydown", (event) => {
  if (event.key !== "Tab") return;
  const box = $(".modalbox");
  if (!box) return;
  const list = Array.from(
    box.querySelectorAll(
      "button:not([disabled]):not([hidden]),input:not([hidden]),select,textarea,a[href]",
    ),
  );
  if (!list.length) return;
  const first = list[0],
    last = list[list.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
});

const legacySave = save;
