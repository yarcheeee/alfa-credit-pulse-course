// The network returns only product IDs and numeric limits. Descriptions and markup stay local.
const publicEndpoint =
  "https://api.github.com/repos/yarcheeee/alfa-credit-pulse-course/contents/dist/api/offers.json?ref=main";

export async function fetchOffers(catalog) {
  const onPages = location.hostname === "yarcheeee.github.io";
  const response = await fetch(onPages ? publicEndpoint : "./api/offers", {
    headers: {
      Accept: onPages ? "application/vnd.github.raw+json" : "application/json",
    },
    credentials: "omit",
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error("HTTP " + response.status);
  const items = await response.json();
  if (!Array.isArray(items)) throw new Error("Invalid list");
  const limits = new Map();
  for (const item of items) {
    const product = catalog.find((p) => p.id === item?.id);
    if (
      !product ||
      limits.has(product.id) ||
      !Number.isSafeInteger(item.limit) ||
      item.limit < product.min ||
      item.limit > 150000000
    )
      throw new Error("Invalid offer");
    limits.set(product.id, item.limit);
  }
  return limits;
}
