import { createOfferFeed } from "./catalog.js";

// The hackathon screens use classic scripts and inline event handlers.
window.offerFeed = createOfferFeed(products, () => {
  if (document.querySelector("#product-list")) refreshCatalogue();
});
if (document.querySelector("#product-list")) refreshCatalogue();
