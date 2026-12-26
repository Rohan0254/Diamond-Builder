/*
 * Runs inside the Customize preview iframe (inlined by app/routes/storefront-preview.js).
 * Reproduces what dr-builder.liquid + the theme give the storefront scripts, then loads the
 * unmodified theme-extension assets. Storage, cart and navigation are sandboxed.
 */
(function () {
  var opts = window.__WSC_PREVIEW_BOOT__;
  var bridge = null;
  try {
    bridge = window.parent !== window && window.parent[opts.bridgeKey];
  } catch {
    /* framed by another origin */
  }
  if (!bridge || !bridge.config) {
    document.body.textContent = "Open this preview from the app's Customize page.";
    return;
  }

  var cfg = JSON.parse(JSON.stringify(bridge.config));
  var params = new URLSearchParams(window.location.search);
  var view = params.get("view") || "natural";
  var isRing = view === "ring";
  var store = bridge.store;
  var realFetch = window.fetch.bind(window);

  // Shopper state lives in the parent pane, so it survives iframe reloads but never touches real storage.
  Object.defineProperty(window, "localStorage", {
    configurable: true,
    value: {
      getItem: function (key) {
        return Object.prototype.hasOwnProperty.call(store, key) ? store[key] : null;
      },
      setItem: function (key, value) {
        store[key] = String(value);
      },
      removeItem: function (key) {
        delete store[key];
      },
    },
  });

  // Links that leave the preview (cart, contact, other theme pages) do nothing.
  if (window.navigation) {
    window.navigation.addEventListener("navigate", function (e) {
      var url = new URL(e.destination.url);
      if (url.origin === window.location.origin && url.pathname === window.location.pathname) return;
      if (e.cancelable) e.preventDefault();
    });
  }

  function jsonResponse(data, status) {
    return new Response(JSON.stringify(data), {
      status: status || 200,
      headers: { "Content-Type": "application/json" },
    });
  }

  /** First real stone across the store's visible categories, or null when there is no inventory. */
  function firstStone() {
    if (!bridge.firstStone) {
      var enabled = cfg.setting.enabledCategories || {};
      var keys = Object.keys(cfg.setting.pages).filter(function (key) {
        return key !== "detail" && enabled[key] !== false;
      });
      bridge.firstStone = keys.reduce(function (chain, key) {
        return chain.then(function (found) {
          if (found) return found;
          var query = new URLSearchParams({ shop: cfg.shop, type: key, limit: "1" });
          return realFetch("/api/diamonds?" + query)
            .then(function (r) {
              return r.json();
            })
            .then(function (data) {
              return (data.diamonds && data.diamonds[0]) || null;
            });
        });
      }, Promise.resolve(null)).catch(function () {
        bridge.firstStone = null;
        return null;
      });
    }
    return bridge.firstStone;
  }

  var NON_FILTER_PARAMS = ["shop", "type", "includeFacets", "facets", "limit", "page", "sort"];

  function fetchDiamonds(url, init) {
    var id = url.searchParams.get("id");
    var sample = bridge.sampleStones.find(function (stone) {
      return stone.id === id;
    });
    if (sample) return Promise.resolve(jsonResponse({ ok: true, diamond: sample }));

    return realFetch(url.pathname + url.search, init).then(function (res) {
      if (!res.ok || id || url.searchParams.get("mode")) return res;
      return res.json().then(function (data) {
        // Keep category links inside the preview.
        if (data.storefrontMeta) delete data.storefrontMeta.pages;
        var filtered = Array.from(url.searchParams.keys()).some(function (key) {
          return NON_FILTER_PARAMS.indexOf(key) === -1;
        });
        if (data.totalCount || filtered || data.disabled) return jsonResponse(data);
        return firstStone().then(function (stone) {
          if (!stone) {
            data.diamonds = bridge.sampleStones;
            data.totalCount = bridge.sampleStones.length;
          }
          return jsonResponse(data);
        });
      });
    });
  }

  window.fetch = function (input, init) {
    var url = new URL(typeof input === "string" ? input : input.url, window.location.origin);
    if (url.pathname === "/api/diamonds") return fetchDiamonds(url, init);
    if (url.pathname === "/cart.json" || url.pathname === "/cart.js") {
      return Promise.resolve(jsonResponse({ items: [], item_count: 0 }));
    }
    return Promise.resolve(jsonResponse({ ok: false, message: "Unavailable in preview" }, 404));
  };

  /** Same landmarks as a Dawn product template, which byor-strip.js attaches to. */
  function renderRingProduct(product) {
    var main = document.getElementById("MainContent");
    main.innerHTML =
      '<div class="page-width"><div class="product">' +
      '<div class="product__media-wrapper"><div class="product__media"><img alt=""></div></div>' +
      '<div class="product__info-wrapper"><div class="product__title"><h1></h1></div><div class="price"></div>' +
      '<form action="/cart/add" method="post" data-type="add-to-cart-form"><input type="hidden" name="id">' +
      '<button type="submit" name="add" class="product-form__submit">Add to cart</button></form></div></div></div>';
    main.querySelector("img").src = product.image || "";
    main.querySelector("h1").textContent = product.title;
    main.querySelector('input[name="id"]').value = product.selectedVariantId;
    main.querySelector(".price").textContent = new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: cfg.currency,
    }).format((product.variants[0] || {}).price || 0);
  }

  function loadScript(name) {
    return new Promise(function (resolve, reject) {
      var el = document.createElement("script");
      el.src = opts.assetPath + name;
      el.onload = resolve;
      el.onerror = reject;
      document.body.appendChild(el);
    });
  }

  /** After a reload caused by a settings change, return to the same tab and scroll position. */
  function restorePosition() {
    var last = bridge.position;
    var tab = bridge.tab;
    var sameUrl = last && last.href === window.location.href;
    var y = sameUrl ? last.y : 0;
    var deadline = Date.now() + 4000;
    (function attempt() {
      if (tab) {
        var btn = document.querySelector('[data-wsc-pdp-tab="' + CSS.escape(tab) + '"]');
        if (btn) {
          btn.click();
          tab = "";
        }
      }
      if (y && document.documentElement.scrollHeight >= y + window.innerHeight) {
        window.scrollTo(0, y);
        y = 0;
      }
      if ((tab || y) && Date.now() < deadline) setTimeout(attempt, 80);
    })();
  }

  document.addEventListener(
    "click",
    function (e) {
      var tabBtn = e.target.closest && e.target.closest("[data-wsc-pdp-tab]");
      if (tabBtn) bridge.tab = tabBtn.getAttribute("data-wsc-pdp-tab");
    },
    true,
  );
  window.addEventListener("pagehide", function () {
    bridge.position = { href: window.location.href, y: window.scrollY };
  });

  function prepare() {
    if (view === "detail" && !params.get("pid")) {
      return firstStone().then(function (stone) {
        params.set("pid", (stone || bridge.sampleStones[0]).id);
        window.history.replaceState(null, "", window.location.pathname + "?" + params);
      });
    }
    if (isRing && params.get("review") === "1" && !store.wsc_byor_diamond) {
      return firstStone().then(function (stone) {
        store.wsc_byor_diamond = JSON.stringify(stone || bridge.sampleStones[0]);
      });
    }
    return Promise.resolve();
  }

  prepare()
    .then(function () {
      cfg.template = isRing ? "product" : "page";
      cfg.pageId = isRing ? "" : view;
      cfg.collectionId = "";
      if (isRing) renderRingProduct(cfg.product);
      else delete cfg.product;
      window.__WSC_DR_CONFIG__ = cfg;
      // Same files, same order as dr-builder.liquid.
      return (isRing ? opts.scripts.slice(0, 1) : opts.scripts).reduce(function (chain, name) {
        return chain.then(function () {
          return loadScript(name);
        });
      }, Promise.resolve());
    })
    .then(restorePosition)
    .catch(function (err) {
      console.error("[storefront-preview]", err);
      document.getElementById("MainContent").textContent = "The preview could not load. Reload the page to try again.";
    });
})();
