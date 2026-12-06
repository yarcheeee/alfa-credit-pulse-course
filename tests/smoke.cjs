const fs = require("node:fs"),
  vm = require("node:vm"),
  assert = require("node:assert/strict"),
  { webcrypto } = require("node:crypto");
const nodes = {};
const node = () => ({
  innerHTML: "",
  textContent: "",
  style: { setProperty() {} },
  focus() {},
  setAttribute() {},
  classList: { toggle() {}, remove() {}, add() {} },
  value: "",
  checked: false,
});
const storage = () => {
  const m = new Map();
  return {
    getItem: (k) => m.get(k) || null,
    setItem: (k, v) => m.set(k, v),
    removeItem: (k) => m.delete(k),
    key: (i) => [...m.keys()][i],
    get length() {
      return m.size;
    },
  };
};
const ctx = {
  console,
  Intl,
  Date,
  Math,
  JSON,
  Number,
  String,
  Array,
  Object,
  RegExp,
  Blob,
  URL,
  TextEncoder,
  crypto: webcrypto,
  queueMicrotask,
  setTimeout: (fn, ms) => {
    if (ms === 500) queueMicrotask(fn);
    return 0;
  },
  clearTimeout() {},
  localStorage: storage(),
  sessionStorage: storage(),
  matchMedia: () => ({ matches: false }),
  document: {
    body: { dataset: {} },
    querySelector: (s) => nodes[s] ?? (nodes[s] = node()),
    querySelectorAll: () => [],
    addEventListener() {},
  },
  window: {
    scrollTo() {},
    addEventListener() {},
    matchMedia() {
      return { matches: false };
    },
  },
  lucide: { createIcons() {} },
};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync("dist/storage.js", "utf8"), ctx);
vm.runInContext(fs.readFileSync("dist/app.js", "utf8"), ctx);
vm.runInContext(fs.readFileSync("dist/v3.js", "utf8"), ctx);
vm.runInContext(fs.readFileSync("dist/products.js", "utf8"), ctx);
vm.runInContext(fs.readFileSync("dist/v4.js", "utf8"), ctx);
vm.runInContext(fs.readFileSync("dist/analytics.js", "utf8"), ctx);
const run = (s) => vm.runInContext(s, ctx),
  set = (s, v) => {
    ctx.document.querySelector(s).value = v;
  };
(async () => {
  assert(nodes["#app"].innerHTML.includes("На какой вы стороне?"));
  run(
    "entryMode='client';currentAccount='qa@example.invalid';accountName='Анна';state=initial();state.role='client';normalizeState();render()",
  );
  run(
    "Object.assign(state.onboarding,{name:'ООО Север',inn:'7700000000',region:'Москва',age:28,legal:'ooo'});onboardNext()",
  );
  assert.equal(run("state.onboarding.step"), 1);
  run(
    "Object.assign(state.onboarding,{goal:'Закупка товара',amount:1000000,months:24});onboardNext()",
  );
  assert.equal(run("state.onboarding.step"), 2);
  run(
    "Object.assign(state.onboarding,{revenue:2400000,expenses:1750000,debt:40000});onboardNext();onboardNext()",
  );
  await new Promise((r) => setImmediate(r));
  assert.equal(run("state.organizations.length"), 1);
  assert(run("matchDone"));
  assert(nodes["#app"].innerHTML.includes("Предложения для вашего бизнеса"));
  for (const p of ["overview", "products", "apps"]) {
    run(`go('${p}')`);
    assert(nodes["#app"].innerHTML.length > 2000);
    for (const hidden of ["advisor", "simulator", "documents", "feed"])
      assert(!nodes["#app"].innerHTML.includes(`data-nav="${hidden}"`));
  }
  const q = "{amount:1000000,months:6,days:30,rate:.3,scheme:'bullet',fee:0}";
  assert.equal(
    run(`quoteMath(productById('alfastart'),${q}).interest`),
    540000,
  );
  assert.equal(run(`quoteMath(productById('alfastart'),${q}).last`), 1090000);
  assert(
    Math.abs(
      run(
        "quoteMath(productById('overdraft'),{amount:100000,months:1,days:30,rate:13,scheme:'bullet',fee:0}).interest",
      ) - 1068.493,
    ) < 0.01,
  );
  for (const scheme of ["annuity", "diff"]) {
    assert(
      Math.abs(
        run(
          `quoteMath(productById('working'),{amount:1000000,months:24,rate:23.5,scheme:'${scheme}',fee:0}).rows.reduce((s,r)=>s+r.principal,0)`,
        ) - 1000000,
      ) < 0.01,
    );
  }
  assert.equal(
    run(
      "quoteMath(productById('working'),{amount:120000,months:12,rate:0,scheme:'annuity',fee:0}).first",
    ),
    10000,
  );
  run("applyQuote('working')");
  assert.equal(run("step"), 1);
  assert.equal(run("state.draft.rate"), 23.5);
  run(
    "nextStep();sampleDoc('draft');nextStep();draftChange('consent',true);nextStep()",
  );
  assert.equal(run("state.apps[0].status"), "submitted");
  assert(!nodes["#app"].innerHTML.includes("animateCheck("));
  const prior = run("appCalculation(state.apps[0]).total");
  run("products[0].rate=99");
  assert.equal(run("appCalculation(state.apps[0]).total"), prior);
  run("products[0].rate=23.5");
  run("entryMode='bank';operatorSession=false");
  set("#bank-id", "ANALYST-7");
  set("#bank-password", "");
  run("submitBankLogin()");
  assert.equal(run("operatorSession"), false);
  set("#bank-password", "x");
  run("submitBankLogin()");
  assert(run("operatorSession"));
  assert(run("state.apps.length") > 0);
  assert(!nodes["#app"].innerHTML.includes("organizationPicker()"));
  run("assignApplication(state.apps[0].id)");
  assert.equal(run("state.apps[0].assignee"), "ANALYST-7");
  run("manualModal(state.apps[0].id)");
  set("#reason", "Подтвержден стабильный денежный поток");
  set("#manualdecision", "approved");
  run("manualDecide(state.apps[0].id)");
  assert.equal(run("state.apps[0].status"), "approved");
  run("go('bank');crmView='board';updateBankRows()");
  assert(nodes["#crm-results"].innerHTML.includes("crm-board"));
  run(
    "entryMode='client';state.role='client';state.organizations=[{id:'analytics',name:'Аналитика',monogram:'АН',inn:'7700000000',profile:'retail',revenue:1000000,expenses:700000,debt:100000,financeHistory:[]}];state.activeOrg='analytics'",
  );
  assert.equal(run("financialBase().rest"), 200000);
  assert(run('seriesSvg(["revenue"]).includes("Помесячной истории пока нет")'));
  run(
    "currentOrg().financeHistory=[{month:'2026-08',source:'Месячный отчет',revenue:800000,expenses:700000,debt:200000},{month:'2026-09',source:'Месячный отчет',revenue:1000000,expenses:600000,debt:100000}]",
  );
  assert.equal(run("financialBase().rest"), 300000);
  assert(run('metricDelta("rest").includes("400")'));
  run("currentOrg().cashBalance=700000");
  assert(run('liquidityPanel().includes("1.0 мес.")'));
  assert(!run('analyticsBody().includes("NaN")'));
  run(
    "currentOrg().financeHistory=[];currentOrg().revenue=0;currentOrg().expenses=0;currentOrg().debt=0",
  );
  assert(!run('analyticsBody().includes("NaN")'));
  assert(!run('analyticsBody().includes("Infinity")'));
  // Render independent visual fixtures. No authentication or customer storage is bypassed in the browser.
  if (process.env.RENDER_FIXTURES) {
    run(
      "entryMode='client';state.role='client';state.organizations=[{id:'qa',name:'ООО Север',monogram:'СВ',inn:'7700000000',profile:'retail',goal:'Закупка товара',revenue:2400000,expenses:1750000,debt:40000,age:28,amount:1000000,months:24,collateral:'no',financeHistory:[{month:monthKey(),revenue:2400000,expenses:1750000,debt:40000,source:'Анкета'}]}];state.activeOrg='qa';state.apps=[];state.onboardingComplete=true",
    );
    for (const p of ["overview", "products", "bank"]) {
      run(
        `entryMode='${p === "bank" ? "bank" : "client"}';page='${p}';render()`,
      );
      fs.writeFileSync(
        "dist/qa-" + p + ".html",
        (
          '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="style.css"></head><body>' +
          nodes["#app"].innerHTML +
          "</body></html>"
        ).replace(/[^\x00-\x7F]/g, (c) => "&#" + c.charCodeAt(0) + ";"),
      );
    }
  }
  console.log(
    "PASS: four-step matching, hidden navigation, 3 loan calculation schemes, zero rate, frozen product snapshot, application submission, bank arbitrary password and CRM assignment/decision/board.",
  );
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
