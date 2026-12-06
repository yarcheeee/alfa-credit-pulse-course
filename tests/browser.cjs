const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { randomUUID } = require("node:crypto");
(async () => {
  const url = process.argv[2] || "http://127.0.0.1:8080/";
  const shotDir = process.env.SCREENSHOT_DIR;
  if (shotDir) fs.mkdirSync(shotDir, { recursive: true });
  const browser = await chromium.launch({
    channel: "chrome",
    args: ["--disable-gpu"],
  });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 940 },
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  page.setDefaultTimeout(7500);
  const checked = [],
    errors = [];
  let requests = 0;
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) => {
    if (
      r.url().includes("/api/offers") ||
      r.url().includes("contents/dist/api")
    )
      requests++;
  });
  const pwd = randomUUID(),
    email = "student@example.invalid",
    company = "ООО «Маяк»";
  async function snap(key) {
    if (!shotDir) return;
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);
    await page.screenshot({
      path: require("node:path").join(shotDir, key + ".png"),
      animations: "disabled",
    });
  }
  const fill = (id, v) => page.locator("#" + id).fill(v);
  const clickAction = (action) =>
    page
      .locator('[onclick="' + action + '"]')
      .filter({ visible: true })
      .first()
      .click();
  const nav = async (n) =>
    page
      .locator('[data-nav="' + n + '"]')
      .filter({ visible: true })
      .first()
      .click();
  try {
    await page.goto(url);
    await snap("entry");
    await page.setViewportSize({ width: 390, height: 844 });
    await snap("mobile");
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await page.setViewportSize({ width: 1440, height: 940 });
    await clickAction("enterChosen()");
    await snap("registration");
    await fill("authname", "Анна");
    await fill("authemail", email);
    await fill("authpassword", pwd);
    await page.locator("#authsubmit").click();
    await fill("ob-inn", "123");
    await fill("ob-name", company);
    await fill("ob-region", "Москва");
    await fill("ob-age", "28");
    await clickAction("onboardNext()");
    assert.match(await page.locator("#onboarderror").innerText(), /ИНН/);
    await snap("invalid");
    checked.push("invalid");
    await fill("ob-inn", "7700000000");
    await clickAction("onboardNext()");
    await page.locator("#ob-goal").selectOption("Закупка товара");
    await fill("ob-amount", "1000000");
    await fill("ob-months", "24");
    await clickAction("onboardNext()");
    for (const [id, v] of [
      ["revenue", "2400000"],
      ["expenses", "1750000"],
      ["debt", "40000"],
    ])
      await fill("ob-" + id, v);
    await clickAction("onboardNext()");
    await snap("onboard");
    await clickAction("onboardNext()");
    await page.locator("#product-working").waitFor();
    await page.locator(".modalshade").waitFor({ state: "hidden" });
    assert.equal(await page.locator(".credit-card").count(), 9);
    await snap("catalog");
    await page.locator('[data-product-filter="gap"]').click();
    assert.equal(await page.locator(".credit-card").count(), 1);
    await page.locator('[data-product-filter="all"]').click();
    await page
      .locator('[aria-label="Сортировка продуктов"]')
      .selectOption("name");
    assert.equal(await page.locator(".credit-card").count(), 9);
    assert.equal(requests, 1);
    await page.locator("#product-working .credit-summary").click();
    await fill("quote-amount-working", "1200000");
    await page
      .locator("#product-body-working .inline-calculator")
      .scrollIntoViewIfNeeded();
    await snap("quote");
    await clickAction("applyQuote('working')");
    await clickAction("nextStep()");
    await clickAction("nextStep()");
    assert.match(await page.locator("#formerror").innerText(), /выписку/);
    await page.getByText("Добавить образец выписки", { exact: true }).click();
    await clickAction("nextStep()");
    await page.locator(".content input[type=checkbox]").last().check();
    await clickAction("nextStep()");
    assert.equal(await page.evaluate(() => state.apps.length), 1);
    assert.equal(await page.evaluate(() => state.apps[0].amount), 1200000);
    await snap("application");
    checked.push("workflow");
    await page.reload();
    await nav("apps");
    assert.equal(await page.evaluate(() => state.apps[0].status), "submitted");
    await snap("apps");
    await nav("overview");
    await snap("overview");
    checked.push("restore");
    await page.setViewportSize({ width: 390, height: 844 });
    await snap("mobile-overview");
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await page.setViewportSize({ width: 1440, height: 940 });
    {
      await page.reload();
      const pat = /\/api\/offers(?:$|\.json)|\/contents\/dist\/api\/offers/;
      await page.route(pat, (route) =>
        route.fulfill({ status: 503, body: "Unavailable" }),
      );
      await nav("products");
      await page
        .getByRole("alert")
        .filter({ hasText: "Не удалось загрузить каталог" })
        .waitFor();
      await snap("error");
      await page.unroute(pat);
      await page.route(pat, (route) =>
        route.fulfill({ json: [{ id: "working", limit: -1 }] }),
      );
      await page.getByRole("button", { name: "Повторить" }).click();
      await page.getByRole("button", { name: "Повторить" }).waitFor();
      await page.unroute(pat);
      await page.route(pat, (route) =>
        route.fulfill({ json: [{ id: "working", limit: 1500000 }] }),
      );
      await page.getByRole("button", { name: "Повторить" }).click();
      await page.locator("#product-working").waitFor();
      assert.equal(await page.locator(".credit-card").count(), 1);
      await page.locator("#product-working .credit-summary").click();
      assert.equal(
        await page.locator("#quote-amount-working").getAttribute("max"),
        "1500000",
      );
      await page.unroute(pat);
      await page.route(pat, (route) => route.fulfill({ json: [] }));
      await page.reload();
      await nav("products");
      await page.getByText("Доступных предложений пока нет.").waitFor();
      checked.push("error/empty/retry/limit");
      await page.unroute(pat);
      await page.reload();
      await nav("products");
      await page.locator("#product-working").waitFor();
    }
    const bank = await page.context().newPage();
    await bank.goto(url);
    await bank.getByRole("button", { name: "Банк", exact: true }).click();
    await bank.getByRole("button", { name: "Продолжить" }).click();
    await bank.locator("#bank-id").fill("OP-COURSE");
    await bank.locator("#bank-password").fill(randomUUID());
    await bank.locator("form button").click();
    await bank.locator("#crm-results").waitFor();
    assert.match(await bank.locator("#crm-results").innerText(), /Маяк/);
    await bank.evaluate(() => document.fonts.ready);
    if (shotDir)
      await bank.screenshot({
        path: require("node:path").join(shotDir, "bank.png"),
      });
    checked.push("bank");
    const safe = await browser.newPage();
    await safe.goto(url);
    await safe.getByRole("button", { name: "Продолжить" }).click();
    await safe.locator("#authname").fill("<b>Анна</b>");
    await safe.locator("#authemail").fill("safe@example.invalid");
    await safe.locator("#authpassword").fill(randomUUID());
    await safe.locator("#authsubmit").click();
    const title = safe.locator(".onboarding-aside .eyebrow");
    assert.match(await title.innerText(), /<b>Анна<\/b>/);
    assert.equal(await title.locator("b").count(), 0);
    checked.push("literal text");
    assert.deepEqual(errors, []);
    console.log("PASS", checked);
  } catch (e) {
    console.error((await page.locator("body").innerText()).slice(-1800));
    throw e;
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
