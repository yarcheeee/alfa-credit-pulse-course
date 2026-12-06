import { fetchOffers } from "./offers.js";

export function createOfferFeed(catalog, refresh) {
  let phase = "idle";
  let ids = new Set();
  let expiresAt = 0;

  async function load() {
    if (phase === "loading") return;
    phase = "loading";
    refresh();
    try {
      const limits = await fetchOffers(catalog);
      for (const product of catalog) {
        if (limits.has(product.id)) product.max = limits.get(product.id);
      }
      ids = new Set(limits.keys());
      expiresAt = Date.now() + 5 * 60 * 1000;
      phase = "ready";
    } catch {
      phase = "error";
    }
    refresh();
  }

  return {
    includes: (id) => ids.has(id),
    retry: load,
    statusMarkup() {
      if (phase === "idle" || (phase === "ready" && Date.now() >= expiresAt)) {
        queueMicrotask(() => {
          if (phase !== "loading" && Date.now() >= expiresAt) load();
        });
        return loading();
      }
      if (phase === "loading") return loading();
      if (phase === "error")
        return '<div class="panel empty" role="alert">Не удалось загрузить каталог. <button class="link" onclick="offerFeed.retry()">Повторить</button></div>';
      if (!ids.size)
        return '<div class="panel empty" role="status">Доступных предложений пока нет.</div>';
      return "";
    },
  };
}

function loading() {
  return '<div class="panel empty" role="status">Загружаем предложения…</div>';
}
