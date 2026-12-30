(function () {
  var cfg = window.__WSC_DR_CONFIG__;
  var Filters = window.WscDiamondFilters;
  if (!cfg || !Filters || !cfg.pageType) return;

  var LIST_STATE_PREFIX = "wsc_byor_list_";
  var WISHLIST_KEY = "wsc_byor_wishlist";
  var COMPARE_KEY = "wsc_byor_compare";
  var RECENT_DIAMONDS_KEY = "wsc_byor_recent_diamonds_v1";
  var activeController = null;
  var root = null;
  var lastData = null;
  var loadingMore = false;
  var loadMoreObserver = null;
  var active3DCleanup = null;
  var facetsByCategory = {};
  var detailHost = null;

  function getCustomization() {
    if (
      window.WscByor &&
      typeof window.WscByor.getCustomization === "function"
    ) {
      return window.WscByor.getCustomization() || {};
    }
    return (cfg.setting && cfg.setting.customization) || {};
  }

  var cu = getCustomization();
  var pageCatMeta =
    Filters.CATEGORY_CONFIGS[cfg.pageType] || Filters.CATEGORY_CONFIGS.natural;
  var uiState = {
    layout: cu.filterLayout === "side" ? "side" : "upper",
    expandedAccordions: new Set(),
    closedSections: new Set(),
    colourMode: pageCatMeta.defaultColourMode || "white",
    mobileOpen: false,
    upperMoreOpen: false,
    totalCount: null,
    facets: null,
    pdpTab: "hd",
    hand: {
      mode: "model",
      carat: null,
      diamondId: null,
      skinTone: 0,
      ringSize: 6.0,
      ringFocus: false,
    },
  };

  var defaultState = {
    pageType: cfg.pageType,
    viewMode: "grid",
    search: "",
    shape: "",
    cut: "",
    polish: "",
    symmetry: "",
    fluorescence: "",
    color: "",
    gemType: "",
    intensity: "",
    treatment: "",
    clarity: "",
    certificate: "",
    minCarat: "",
    maxCarat: "",
    minPrice: "",
    maxPrice: "",
    minTable: "",
    maxTable: "",
    minDepth: "",
    maxDepth: "",
    minLwRatio: "",
    maxLwRatio: "",
    quickShip: "",
    sort: "price_asc",
    page: 1,
    limit: 12,
  };

  function readStorage(key, fallback) {
    try {
      var raw = window.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function writeStorage(key, val) {
    try {
      window.localStorage.setItem(key, JSON.stringify(val));
    } catch {
      /* ignore storage errors */
    }
  }

  function readCachedListState(typeKey) {
    var key = typeKey || cfg.pageType;
    var parsed = readStorage(LIST_STATE_PREFIX + key, null);
    return parsed
      ? Object.assign({}, defaultState, parsed, { pageType: key })
      : Object.assign({}, defaultState, { pageType: key });
  }

  function saveCachedListState(next) {
    // Infinite scroll always restarts from the first batch, so never persist a deep page.
    writeStorage(
      LIST_STATE_PREFIX + (next.pageType || cfg.pageType),
      Object.assign({}, next, { page: 1 }),
    );
  }

  function getWishlistSet() {
    var arr = readStorage(WISHLIST_KEY, []);
    return new Set(Array.isArray(arr) ? arr.map(String) : []);
  }

  function toggleWishlistId(id) {
    var set = getWishlistSet();
    var sid = String(id);
    var added = false;
    if (set.has(sid)) {
      set.delete(sid);
    } else {
      set.add(sid);
      added = true;
    }
    writeStorage(WISHLIST_KEY, Array.from(set));
    showToast(added ? "Saved to wishlist" : "Removed from wishlist");
    return added;
  }

  function getCompareList() {
    var arr = readStorage(COMPARE_KEY, []);
    return Array.isArray(arr) ? arr : [];
  }

  function isInCompare(id) {
    var sid = String(id);
    return getCompareList().some(function (item) {
      return String(item.id) === sid;
    });
  }

  function toggleCompareStone(stone) {
    if (!stone || !stone.id) return false;
    var list = getCompareList();
    var sid = String(stone.id);
    var idx = list.findIndex(function (item) {
      return String(item.id) === sid;
    });
    if (idx !== -1) {
      list.splice(idx, 1);
      writeStorage(COMPARE_KEY, list);
      showToast("Removed from compare list");
      return false;
    }
    if (list.length >= 4) {
      showToast("Compare up to 4 diamonds at once");
      return true;
    }
    list.push({
      id: stone.id,
      title: stone.title,
      shape: stone.shape,
      carats: stone.carats,
      color: stone.color || stone.colore || "",
      intensity: stone.intensity || "",
      colorShade: stone.colorShade || "",
      gemType: stone.gemType || "",
      treatment: stone.treatment || "",
      clarity: stone.clarity,
      cut: stone.cut,
      polish: stone.polish || stone.pol || "",
      symmetry: stone.symmetry || stone.symm || "",
      fluorescence: stone.fluorescence || stone.flo || "",
      table: stone.table,
      depth: stone.depth,
      lwRatio: stone.lwRatio,
      measurement: stone.measurement,
      girdle: stone.girdle,
      culet: stone.culet,
      price: stone.price,
      certificate: stone.certificate,
      reportNo: stone.reportNo || stone.ReportNo || "",
      image: stone.image,
      pdf: stone.pdf,
      video: stone.video,
      category: stone.category,
      stockId: stone.stockId,
    });
    writeStorage(COMPARE_KEY, list);
    showToast("Added to compare list");
    return true;
  }

  var state = readCachedListState();

  function ensureMountRoot() {
    var existing = document.getElementById("diamond-builder-root");
    if (existing) {
      existing.classList.add("wsc-builder-mount");
      return existing;
    }

    var legacyFrame = document.querySelector(
      'iframe[src*="/embed/diamonds"], iframe[src*="diamonds"], iframe[src*="embed/"]',
    );
    var node = document.createElement("div");
    node.id = "diamond-builder-root";
    node.className = "wsc-builder-mount";
    node.setAttribute("data-wsc-page", cfg.pageType);

    if (legacyFrame && legacyFrame.parentNode) {
      legacyFrame.parentNode.replaceChild(node, legacyFrame);
      return node;
    }

    var contentBox =
      document.querySelector("main .rte") ||
      document.querySelector("#MainContent .rte") ||
      document.querySelector("main .page-content") ||
      document.querySelector("main .page-width") ||
      document.querySelector("main") ||
      document.body;

    if (!contentBox) return null;
    if (contentBox.classList && contentBox.classList.contains("rte")) {
      contentBox.innerHTML = "";
    }
    contentBox.appendChild(node);
    return node;
  }

  root = ensureMountRoot();
  if (!root) return;

  // Hide the Shopify page's own title (e.g. "Natural Diamonds"): the builder renders its own heading.
  function hideThemePageHeading() {
    var scope =
      document.querySelector("main") ||
      document.getElementById("MainContent") ||
      document.body;
    var heads = scope.querySelectorAll("h1, .main-page-title, .page-title");
    for (var i = 0; i < heads.length; i += 1) {
      var el = heads[i];
      if (root.contains(el)) continue;
      if (el.compareDocumentPosition(root) & Node.DOCUMENT_POSITION_FOLLOWING) {
        el.classList.add("wsc-theme-heading-hidden");
        return;
      }
    }
  }
  hideThemePageHeading();

  if (window.WscByor && typeof window.WscByor.applyThemeTokens === "function") {
    window.WscByor.applyThemeTokens(root, cu);
    window.WscByor.applyThemeTokens(document.documentElement, cu);
  }

  // Sort options for the results toolbar. `value` is the /api/diamonds `sort` param.
  var SORT_OPTIONS = [
    { value: "price_asc", label: "Price: Low to High", group: "Price" },
    { value: "price_desc", label: "Price: High to Low", group: "Price" },
    { value: "carat_desc", label: "Carat: High to Low", group: "Carat" },
    { value: "carat_asc", label: "Carat: Low to High", group: "Carat" },
    { value: "newest", label: "Newest", group: "Other" },
  ];
  var SORT_CHECK_SVG =
    '<svg class="wsc-sort-check" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><polyline points="5 12 10 17 19 7"/></svg>';

  function buildSortDropdownHtml(current) {
    var active =
      SORT_OPTIONS.filter(function (o) {
        return o.value === current;
      })[0] || SORT_OPTIONS[0];
    var lastGroup = "";
    var items = SORT_OPTIONS.map(function (o) {
      var sep =
        lastGroup && o.group !== lastGroup
          ? '<li class="wsc-sort-sep" role="separator"></li>'
          : "";
      lastGroup = o.group;
      var on = o.value === active.value;
      return (
        sep +
        '<li role="option" tabindex="-1" class="wsc-sort-opt' +
        (on ? " is-selected" : "") +
        '" data-wsc-sort="' +
        esc(o.value) +
        '" aria-selected="' +
        (on ? "true" : "false") +
        '">' +
        "<span>" +
        esc(o.label) +
        "</span>" +
        (on ? SORT_CHECK_SVG : "") +
        "</li>"
      );
    }).join("");
    return (
      '<div class="wsc-sort-dd">' +
      '<button type="button" class="wsc-sort-trigger" aria-haspopup="listbox" aria-expanded="false">' +
      '<svg class="wsc-sort-ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4"/></svg>' +
      '<span class="wsc-sort-label">Sort by</span>' +
      '<span class="wsc-sort-value">' +
      esc(active.label) +
      "</span>" +
      '<svg class="wsc-sort-chev" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>' +
      "</button>" +
      '<ul class="wsc-sort-menu" role="listbox" aria-label="Sort diamonds">' +
      '<li class="wsc-sort-head" role="presentation"><span>Sort by</span>' +
      '<button type="button" class="wsc-sort-close" data-wsc-sort-close="1" aria-label="Close sort options">' +
      '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="6" y1="6" x2="18" y2="18"/><line x1="18" y1="6" x2="6" y2="18"/></svg>' +
      "</button></li>" +
      items +
      "</ul>" +
      "</div>"
    );
  }

  var sortOutsideBound = false;

  function closeSortDropdowns(except) {
    document.querySelectorAll(".wsc-sort-dd.is-open").forEach(function (dd) {
      if (dd === except) return;
      dd.classList.remove("is-open");
      var t = dd.querySelector(".wsc-sort-trigger");
      if (t) t.setAttribute("aria-expanded", "false");
    });
  }

  function wireSortDropdown(root, onPick) {
    var dd = root.querySelector(".wsc-sort-dd");
    if (!dd) return;
    var trigger = dd.querySelector(".wsc-sort-trigger");
    var opts = Array.prototype.slice.call(dd.querySelectorAll(".wsc-sort-opt"));
    var setOpen = function (open, focusSelected) {
      closeSortDropdowns(dd);
      dd.classList.toggle("is-open", open);
      trigger.setAttribute("aria-expanded", open ? "true" : "false");
      if (open && focusSelected) {
        var sel = dd.querySelector(".wsc-sort-opt.is-selected") || opts[0];
        if (sel) sel.focus();
      }
    };
    var pick = function (opt) {
      setOpen(false);
      trigger.focus();
      onPick(opt.getAttribute("data-wsc-sort"));
    };
    trigger.addEventListener("click", function () {
      setOpen(!dd.classList.contains("is-open"), false);
    });
    var closeBtn = dd.querySelector("[data-wsc-sort-close]");
    if (closeBtn) {
      closeBtn.addEventListener("click", function () {
        setOpen(false);
        trigger.focus();
      });
    }
    trigger.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        setOpen(true, true);
      }
    });
    opts.forEach(function (opt, i) {
      opt.addEventListener("click", function () {
        pick(opt);
      });
      opt.addEventListener("keydown", function (e) {
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          var next =
            opts[
              (i + (e.key === "ArrowDown" ? 1 : opts.length - 1)) % opts.length
            ];
          next.focus();
        } else if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          pick(opt);
        } else if (e.key === "Escape" || e.key === "Tab") {
          setOpen(false);
          if (e.key === "Escape") trigger.focus();
        }
      });
    });
    if (!sortOutsideBound) {
      sortOutsideBound = true;
      document.addEventListener("click", function (e) {
        // Outside the dropdown, or on its phone backdrop (the .wsc-sort-dd::before overlay).
        var hit = e.target.closest ? e.target.closest(".wsc-sort-dd") : null;
        if (!hit || e.target === hit) closeSortDropdowns(null);
      });
      document.addEventListener("keydown", function (e) {
        if (e.key === "Escape") closeSortDropdowns(null);
      });
    }
  }

  function esc(str) {
    return Filters.esc(str);
  }

  function formatMoney(amount) {
    if (window.WscByor && typeof window.WscByor.formatMoney === "function") {
      return window.WscByor.formatMoney(amount);
    }
    var num = Math.round((Number(amount || 0) + Number.EPSILON) * 100) / 100;
    var hasCents = Math.abs(num - Math.round(num)) > 0.001;
    try {
      return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: cfg.currency || "USD",
        minimumFractionDigits: hasCents ? 2 : 0,
        maximumFractionDigits: hasCents ? 2 : 0,
      }).format(num);
    } catch {
      return (
        "$" +
        (hasCents ? num.toFixed(2) : String(Math.round(num))).replace(
          /\B(?=(\d{3})+(?!\d))/g,
          ",",
        )
      );
    }
  }

  function showToast(msg, tone) {
    var wrap = document.querySelector(".wsc-toast-wrap");
    if (!wrap) {
      wrap = document.createElement("div");
      wrap.className = "wsc-toast-wrap";
      document.body.appendChild(wrap);
    }
    var item = document.createElement("div");
    item.className = "wsc-toast" + (tone === "error" ? " wsc-toast--error" : "");
    if (tone === "error") item.setAttribute("role", "alert");
    item.innerHTML = '<span class="wsc-toast-dot" aria-hidden="true">&#8203;</span><span>' + esc(msg) + "</span>";
    wrap.appendChild(item);
    window.requestAnimationFrame(function () {
      item.classList.add("is-visible");
    });
    window.setTimeout(function () {
      item.classList.remove("is-visible");
      window.setTimeout(function () {
        if (item.parentNode) item.remove();
      }, 250);
    }, tone === "error" ? 3600 : 2400);
  }

  function runDirectAddToCart(btn, stone, opts) {
    if (!btn || !stone || !window.WscByor || typeof window.WscByor.addLooseDiamond !== "function") {
      return;
    }
    if (btn.getAttribute("data-wsc-cart-busy") === "1") return;

    var options = opts || {};
    var origHtml = btn.innerHTML;
    var labelEl = btn.querySelector("span:not(.wsc-btn-pill-text)");
    var origLabel = labelEl ? labelEl.textContent : "";
    var statusEl = options.statusEl || null;

    btn.disabled = true;
    btn.setAttribute("data-wsc-cart-busy", "1");
    btn.setAttribute("aria-busy", "true");
    btn.classList.remove("is-cart-success", "is-cart-error");
    btn.classList.add("is-cart-loading");
    if (options.loadingLabel) {
      if (labelEl) labelEl.textContent = options.loadingLabel;
      else btn.textContent = options.loadingLabel;
    }
    if (statusEl) {
      statusEl.innerHTML = "";
    }

    function restoreButton(delayMs) {
      window.setTimeout(function () {
        btn.classList.remove("is-cart-loading", "is-cart-success", "is-cart-error");
        btn.removeAttribute("data-wsc-cart-busy");
        btn.removeAttribute("aria-busy");
        btn.disabled = false;
        if (options.loadingLabel) {
          btn.innerHTML = origHtml;
          var restoredLabel = btn.querySelector("span:not(.wsc-btn-pill-text)");
          if (restoredLabel && origLabel) restoredLabel.textContent = origLabel;
        }
      }, delayMs);
    }

    Promise.resolve()
      .then(function () {
        return window.WscByor.addLooseDiamond(stone, {
          silentError: true,
          delayRedirect: true,
        });
      })
      .then(function (res) {
        btn.classList.remove("is-cart-loading");
        btn.removeAttribute("aria-busy");
        if (res && res.ok === false) {
          var errMsg = res.error || "Could not add diamond to cart. Please try again.";
          btn.classList.add("is-cart-error");
          if (options.errorLabel) {
            if (labelEl) labelEl.textContent = options.errorLabel;
            else btn.textContent = options.errorLabel;
          }
          if (statusEl) {
            statusEl.innerHTML = '<div class="wsc-cart-inline-err" role="alert">' + esc(errMsg) + "</div>";
          }
          showToast(errMsg, "error");
          restoreButton(2200);
          return;
        }
        var alreadyInCart = Boolean(res && res.alreadyInCart);
        btn.classList.add("is-cart-success");
        if (options.successLabel) {
          var okText = alreadyInCart ? "In Cart" : options.successLabel;
          if (labelEl) labelEl.textContent = okText;
          else btn.textContent = okText;
        }
        showToast(alreadyInCart ? "Already in cart — opening cart…" : "Added to cart", "success");
        restoreButton(1800);
      })
      .catch(function (err) {
        var errMsg = (err && err.message) || "Could not add diamond to cart. Please try again.";
        btn.classList.remove("is-cart-loading");
        btn.removeAttribute("aria-busy");
        btn.classList.add("is-cart-error");
        if (statusEl) {
          statusEl.innerHTML = '<div class="wsc-cart-inline-err" role="alert">' + esc(errMsg) + "</div>";
        }
        showToast(errMsg, "error");
        restoreButton(2200);
      });
  }

  function detailUrlFor(id, fromType) {
    var base = (cfg.pages && cfg.pages.detail) || "";
    if (!base) return "";
    var sep = base.indexOf("?") === -1 ? "?" : "&";
    var url = base + sep + "pid=" + encodeURIComponent(id);
    if (fromType && fromType !== "detail") {
      url += "&from=" + encodeURIComponent(fromType);
    }
    return url;
  }

  function goToDiamondDetail(diamond) {
    if (!diamond || !diamond.id) return;
    if (
      window.WscByor &&
      typeof window.WscByor.savePreviewDiamond === "function"
    ) {
      window.WscByor.savePreviewDiamond(diamond);
    }
    var url = detailUrlFor(diamond.id, cfg.pageType);
    if (url) {
      window.location.href = url;
    } else if (window.WscByor) {
      window.WscByor.chooseDiamond(diamond);
    }
  }

  function getSelectedDiamondId() {
    var st =
      window.WscByor && window.WscByor.getState
        ? window.WscByor.getState()
        : null;
    return st && st.diamond ? String(st.diamond.id || "") : "";
  }

  // Placeholder for stones without a photo: the same shape icon used in the shape filter.
  function shapePlaceholderSvg(shape, svgClass) {
    return Filters.getShapeSvg(
      shape || "Round",
      0,
      "wsc-diamond-svg " + (svgClass || "wsc-diamond-svg--card"),
    );
  }

  function renderStoneVisual(diamond, imgClass, svgClass) {
    var svg =
      '<div class="wsc-card-svg">' +
      shapePlaceholderSvg(diamond.shape, svgClass) +
      "</div>";
    if (!diamond.image) return svg;
    return (
      '<img class="' +
      imgClass +
      '" src="' +
      esc(diamond.image) +
      '" alt="' +
      esc(diamond.title || "Diamond") +
      '" loading="lazy" data-wsc-fallback-shape="' +
      esc(diamond.shape || "Round") +
      '" data-wsc-fallback-cls="' +
      esc(svgClass || "wsc-diamond-svg--card") +
      '">'
    );
  }

  function wireImageFallbacks(container) {
    container
      .querySelectorAll("img[data-wsc-fallback-shape]")
      .forEach(function (img) {
        img.addEventListener("error", function () {
          var shape = img.getAttribute("data-wsc-fallback-shape") || "Round";
          var cls =
            img.getAttribute("data-wsc-fallback-cls") ||
            "wsc-diamond-svg--card";
          var wrap = document.createElement("div");
          wrap.className = "wsc-card-svg";
          wrap.innerHTML = shapePlaceholderSvg(shape, cls);
          if (img.parentNode) img.parentNode.replaceChild(wrap, img);
        });
      });
  }

  function resolveBackUrl() {
    var params = new URLSearchParams(window.location.search);
    var rawFrom = (params.get("from") || "").trim();
    var from =
      rawFrom.toLowerCase() === "naturalcolored"
        ? "naturalColored"
        : rawFrom.toLowerCase();
    var pages = cfg.pages || {};
    var enabled = cfg.enabledCategories || {};
    if (from && pages[from] && enabled[from] !== false) {
      return { key: from, url: pages[from] };
    }
    var order = ["natural", "lab", "gemstones", "colored", "naturalColored"];
    for (var i = 0; i < order.length; i += 1) {
      if (enabled[order[i]] !== false && pages[order[i]]) {
        return { key: order[i], url: pages[order[i]] };
      }
    }
    return { key: "natural", url: "#" };
  }

  var ICON_SHIELD =
    '<svg class="wsc-ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/></svg>';
  var ICON_COMPARE =
    '<svg class="wsc-ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 3.5a1 1 0 1 0 2 0a1 1 0 1 0 -2 0 M12 4.5V20 M8.5 20H15.5 M4.5 7H19.5 M4.5 7V10 M19.5 7V10 M3 10H6L8 12.5L4.5 17L1 12.5Z M18 10H21L23 12.5L19.5 17L16 12.5Z"/></svg>';
  var ICON_PLUS =
    '<svg class="wsc-ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9.5" cy="14.5" r="5.2"/><path d="M7.5 9.3 9.5 5.5l2 3.8"/><path d="M18.5 3.5v5M16 6h5"/></svg>';
  var ICON_CART =
    '<svg class="wsc-ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8.5" cy="19.5" r="1.2"/><circle cx="15" cy="19.5" r="1.2"/><path d="M2.5 5.5H5l1.8 9.2a1 1 0 0 0 1 .8h7.4a1 1 0 0 0 1-.8l1-4.7H6"/><path d="M18.5 3.5v5M16 6h5"/></svg>';
  var ICON_EYE =
    '<svg class="wsc-ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>';
  var ICON_DIAMOND =
    '<svg class="wsc-ico-xs" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h12l4 6-10 13L2 9z"/><path d="M2 9h20"/></svg>';
  var ICON_BAG =
    '<svg class="wsc-ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>';
  var ICON_AWARD =
    '<svg class="wsc-ico-xs" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="6"/><path d="M15.477 12.89L17 22l-5-3-5 3 1.523-9.11"/></svg>';

  function iconHeart(filled) {
    return (
      '<svg class="wsc-ico-sm" viewBox="0 0 24 24" fill="' +
      (filled ? "currentColor" : "none") +
      '" stroke="currentColor" stroke-width="1.65"><path stroke-linecap="round" stroke-linejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"/></svg>'
    );
  }

  function closeModalOverlay(id) {
    var el = document.getElementById(id);
    if (el) el.remove();
  }

  function openCompareDrawer() {
    if (!cu.showCompareOnCards) return;
    closeModalOverlay("wsc-compare-drawer");
    var items = getCompareList();
    var backdrop = document.createElement("div");
    backdrop.id = "wsc-compare-drawer";
    backdrop.className = "wsc-drawer-backdrop";
    if (window.WscByor && window.WscByor.applyThemeTokens) {
      window.WscByor.applyThemeTokens(backdrop, cu);
    }

    var cardsHtml = !items.length
      ? '<div class="wsc-drawer-empty">' +
        "<p><strong>No diamonds in compare list</strong></p>" +
        "<p>Click the scale icon on any diamond card to compare up to 4 stones side by side.</p>" +
        "</div>"
      : '<div class="wsc-compare-grid">' +
        items
          .map(function (d) {
            return (
              '<div class="wsc-compare-card">' +
              '<div class="wsc-compare-top">' +
              '<div class="wsc-compare-thumb">' +
              renderStoneVisual(d, "wsc-compare-img", "wsc-diamond-svg--sm") +
              "</div>" +
              '<button type="button" class="wsc-compare-rm" data-wsc-cmp-rm="' +
              esc(d.id) +
              '">Remove</button>' +
              "</div>" +
              '<h4 class="wsc-compare-title">' +
              esc(d.title || "Diamond") +
              "</h4>" +
              '<div class="wsc-compare-price">' +
              esc(formatMoney(d.price)) +
              "</div>" +
              '<div class="wsc-compare-specs">' +
              "<div><span>Color / Clarity</span><strong>" +
              esc((d.color || d.colore || "—") + " / " + (d.clarity || "—")) +
              "</strong></div>" +
              (d.gemType
                ? "<div><span>Gem Type</span><strong>" +
                  esc(d.gemType) +
                  "</strong></div>"
                : "") +
              (d.intensity
                ? "<div><span>Intensity</span><strong>" +
                  esc(d.intensity) +
                  "</strong></div>"
                : "") +
              "<div><span>Cut / Polish</span><strong>" +
              esc((d.cut || "—") + " / " + (d.polish || d.pol || "—")) +
              "</strong></div>" +
              "<div><span>Table / Depth</span><strong>" +
              esc(
                (d.table ? d.table + "%" : "—") +
                  " / " +
                  (d.depth ? d.depth + "%" : "—"),
              ) +
              "</strong></div>" +
              "<div><span>L/W Ratio</span><strong>" +
              esc(d.lwRatio || "—") +
              "</strong></div>" +
              "<div><span>Certificate</span><strong>" +
              esc(
                [d.certificate, d.reportNo || d.ReportNo]
                  .filter(Boolean)
                  .join(" ") || "—",
              ) +
              "</strong></div></div>" +
              '<div class="wsc-compare-actions">' +
              '<button type="button" class="wsc-btn-outline-sm" data-wsc-cmp-view="' +
              esc(d.id) +
              '">View Details</button>' +
              '<button type="button" class="wsc-btn-primary-sm" data-wsc-cmp-pick="' +
              esc(d.id) +
              '">Select Stone</button>' +
              "</div></div>"
            );
          })
          .join("") +
        "</div>";

    backdrop.innerHTML =
      '<div class="wsc-drawer" role="dialog" aria-modal="true" aria-label="Compare Diamonds">' +
      '<div class="wsc-drawer-head">' +
      "<div><h3>Compare Diamonds (" +
      items.length +
      "/4)</h3><p>Side-by-side certified specifications</p></div>" +
      '<button type="button" class="wsc-drawer-close" aria-label="Close">&times;</button>' +
      "</div>" +
      '<div class="wsc-drawer-body">' +
      cardsHtml +
      "</div></div>";

    backdrop.addEventListener("click", function (e) {
      if (e.target === backdrop || e.target.closest(".wsc-drawer-close")) {
        closeModalOverlay("wsc-compare-drawer");
      }
    });

    backdrop.querySelectorAll("[data-wsc-cmp-rm]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.getAttribute("data-wsc-cmp-rm");
        toggleCompareStone({ id: id });
        openCompareDrawer();
        refreshCurrentSurface();
      });
    });

    var byCmpId = new Map(
      items.map(function (it) {
        return [String(it.id), it];
      }),
    );

    backdrop.querySelectorAll("[data-wsc-cmp-view]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var stone = byCmpId.get(String(btn.getAttribute("data-wsc-cmp-view")));
        if (stone) {
          closeModalOverlay("wsc-compare-drawer");
          goToDiamondDetail(stone);
        }
      });
    });

    backdrop.querySelectorAll("[data-wsc-cmp-pick]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var stone = byCmpId.get(String(btn.getAttribute("data-wsc-cmp-pick")));
        if (stone && window.WscByor) {
          closeModalOverlay("wsc-compare-drawer");
          window.WscByor.chooseDiamond(stone);
        }
      });
    });

    document.body.appendChild(backdrop);
    wireImageFallbacks(backdrop);
  }

  function openCertModal(diamond) {
    closeModalOverlay("wsc-cert-modal");
    var certLabel = diamond.certificate || "Laboratory";
    var certNum =
      diamond.reportNo ||
      diamond.ReportNo ||
      diamond.stockId ||
      "Pending Verification";
    var backdrop = document.createElement("div");
    backdrop.id = "wsc-cert-modal";
    backdrop.className = "wsc-popup-backdrop";
    if (window.WscByor && window.WscByor.applyThemeTokens) {
      window.WscByor.applyThemeTokens(backdrop, cu);
    }

    backdrop.innerHTML =
      '<div class="wsc-popup wsc-cert-modal-box" role="dialog" aria-modal="true" aria-label="Laboratory Certificate">' +
      '<div class="wsc-cert-modal-head">' +
      '<div class="wsc-cert-modal-brand">' +
      '<span class="wsc-cert-monogram">' +
      esc(certLabel.slice(0, 4)) +
      "</span>" +
      "<div><h3>" +
      esc(certLabel) +
      " Diamond Grading Report</h3><p>Digital Verification Preview</p></div>" +
      "</div>" +
      '<button type="button" class="wsc-popup-close" aria-label="Close">&times;</button>' +
      "</div>" +
      '<div class="wsc-cert-dossier">' +
      '<div class="wsc-cert-dossier-top">' +
      '<div><div class="wsc-cert-num">' +
      esc([diamond.certificate, certNum].filter(Boolean).join(" ")) +
      "</div></div>" +
      '<span class="wsc-cert-verified">VERIFIED</span>' +
      "</div>" +
      '<div class="wsc-cert-grid">' +
      "<div><span>Shape</span><strong>" +
      esc(diamond.shape || "—") +
      "</strong></div>" +
      "<div><span>Measurements</span><strong>" +
      esc(diamond.measurement || "—") +
      "</strong></div>" +
      "<div><span>Carat Weight</span><strong>" +
      esc(diamond.carats != null ? diamond.carats + " ct" : "—") +
      "</strong></div>" +
      "<div><span>Color Grade</span><strong>" +
      esc(diamond.color || diamond.colore || "—") +
      "</strong></div>" +
      "<div><span>Clarity Grade</span><strong>" +
      esc(diamond.clarity || "—") +
      "</strong></div>" +
      "<div><span>Cut Grade</span><strong>" +
      esc(diamond.cut || "—") +
      "</strong></div>" +
      "<div><span>Polish / Symmetry</span><strong>" +
      esc(
        [diamond.polish || diamond.pol, diamond.symmetry || diamond.symm]
          .filter(Boolean)
          .join(" / ") || "—",
      ) +
      "</strong></div>" +
      "<div><span>Table / Depth</span><strong>" +
      esc(
        [
          diamond.table ? diamond.table + "%" : "",
          diamond.depth ? diamond.depth + "%" : "",
        ]
          .filter(Boolean)
          .join(" / ") || "—",
      ) +
      "</strong></div>" +
      "</div>" +
      '<div class="wsc-cert-foot">' +
      "<span>Laser inscribed reference: <strong>" +
      esc(certNum) +
      "</strong></span>" +
      (diamond.pdf
        ? '<a class="wsc-btn-primary-sm" href="' +
          esc(diamond.pdf) +
          '" target="_blank" rel="noopener noreferrer">Open Official PDF ↗</a>'
        : "") +
      "</div></div></div>";

    backdrop.addEventListener("click", function (e) {
      if (e.target === backdrop || e.target.closest(".wsc-popup-close")) {
        closeModalOverlay("wsc-cert-modal");
      }
    });
    document.body.appendChild(backdrop);
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function getStone3DPalette(diamond) {
    var col = String(
      diamond.color || diamond.colore || diamond.gemType || "",
    ).toLowerCase();
    var cat = String(diamond.category || "").toLowerCase();
    var combined = col + " " + cat;
    if (/pink|rose|ruby|red|garnet/.test(combined)) {
      return {
        r: 248,
        g: 186,
        b: 206,
        deepR: 138,
        deepG: 32,
        deepB: 68,
        isColored: true,
      };
    }
    if (/blue|sapphire|aqua/.test(combined)) {
      return {
        r: 175,
        g: 215,
        b: 252,
        deepR: 26,
        deepG: 72,
        deepB: 152,
        isColored: true,
      };
    }
    if (/green|emerald/.test(combined) && !/cut/.test(col)) {
      if (/emerald|green/.test(col) || /gemstone/.test(cat)) {
        return {
          r: 156,
          g: 232,
          b: 190,
          deepR: 14,
          deepG: 104,
          deepB: 62,
          isColored: true,
        };
      }
    }
    if (/yellow|canary|citrine|gold/.test(combined)) {
      return {
        r: 254,
        g: 236,
        b: 142,
        deepR: 172,
        deepG: 120,
        deepB: 14,
        isColored: true,
      };
    }
    if (/purple|violet|amethyst/.test(combined)) {
      return {
        r: 216,
        g: 184,
        b: 250,
        deepR: 92,
        deepG: 42,
        deepB: 148,
        isColored: true,
      };
    }
    if (/brown|champagne|cognac/.test(combined)) {
      return {
        r: 224,
        g: 194,
        b: 168,
        deepR: 110,
        deepG: 68,
        deepB: 42,
        isColored: true,
      };
    }
    if (/black/.test(col)) {
      return {
        r: 72,
        g: 78,
        b: 92,
        deepR: 12,
        deepG: 14,
        deepB: 20,
        isColored: true,
      };
    }
    return {
      r: 242,
      g: 246,
      b: 255,
      deepR: 22,
      deepG: 28,
      deepB: 42,
      isColored: false,
    };
  }

  function getShape3DPolar(shape, theta) {
    var s = String(shape || "ROUND")
      .trim()
      .toUpperCase();
    var c = Math.cos(theta);
    var sn = Math.sin(theta);
    if (s === "OVAL") {
      return { x: c * 0.84, z: sn * 1.16 };
    }
    if (s === "MARQUISE") {
      var mScale = Math.pow(Math.abs(sn), 0.72);
      var xSign = c >= 0 ? 1 : -1;
      return {
        x: xSign * Math.pow(Math.abs(c), 1.35) * 0.66,
        z: sn * (1.28 - 0.1 * mScale),
      };
    }
    if (s === "PEAR") {
      var taper = sn < 0 ? 1.0 - 0.52 * Math.pow(-sn, 1.35) : 1.0 + 0.08 * sn;
      return { x: c * 0.86 * taper, z: sn * 1.18 - 0.06 };
    }
    if (s === "HEART") {
      var ht = theta + Math.PI / 2;
      var hx = 16 * Math.pow(Math.sin(ht), 3);
      var hz = -(
        13 * Math.cos(ht) -
        5 * Math.cos(2 * ht) -
        2 * Math.cos(3 * ht) -
        Math.cos(4 * ht)
      );
      return { x: hx / 16.5, z: (hz + 2.2) / 16.5 };
    }
    if (
      s === "PRINCESS" ||
      s === "CUSHION" ||
      s === "RADIANT" ||
      s === "EMERALD" ||
      s === "ASSCHER"
    ) {
      var ax = 1.0;
      var az =
        s === "EMERALD"
          ? 1.28
          : s === "RADIANT"
            ? 1.2
            : s === "CUSHION"
              ? 1.06
              : 1.0;
      var pExp = s === "CUSHION" ? 3.2 : 8.0;
      var denom =
        Math.pow(
          Math.pow(Math.abs(c), pExp) + Math.pow(Math.abs(sn), pExp),
          1 / pExp,
        ) || 1;
      var px = (c / denom) * ax * 0.88;
      var pz = (sn / denom) * az * 0.88;
      if (s === "EMERALD" || s === "ASSCHER" || s === "RADIANT") {
        var cornerCut = s === "RADIANT" ? 1.36 : 1.32;
        var manh = Math.abs(px / ax) + Math.abs(pz / az);
        if (manh > cornerCut) {
          var shrink = cornerCut / manh;
          px *= shrink;
          pz *= shrink;
        }
      }
      return { x: px, z: pz };
    }
    return { x: c, z: sn };
  }

  function buildDiamond3DMesh(shape, dimsData) {
    var s = String(shape || "ROUND")
      .trim()
      .toUpperCase();
    var isStep = s === "EMERALD" || s === "ASSCHER";
    var isSquare =
      s === "PRINCESS" || s === "CUSHION" || s === "RADIANT" || isStep;
    var segs = isSquare ? 24 : 28;
    var tableScale =
      dimsData && dimsData.tablePctNum
        ? Math.max(0.42, Math.min(0.76, dimsData.tablePctNum / 100))
        : isStep
          ? 0.62
          : 0.56;
    var depthRatio =
      dimsData && dimsData.depthPctNum
        ? Math.max(0.45, Math.min(0.82, dimsData.depthPctNum / 100))
        : 0.605;
    var crownH = 0.24 * (depthRatio / 0.605);
    var girdleHalf = 0.032;
    var pavDepth = 0.64 * (depthRatio / 0.605);

    var verts = [];
    var faces = [];

    function addV(x, y, z) {
      verts.push([x, y, z]);
      return verts.length - 1;
    }

    var tableCenter = addV(0, crownH, 0);
    var culet = addV(0, -pavDepth, 0);

    var tableRing = [];
    var crownMidRing = [];
    var girdleTopRing = [];
    var girdleBotRing = [];
    var pavMidRing = [];

    for (var i = 0; i < segs; i++) {
      var th = (i / segs) * Math.PI * 2;
      var thMid = ((i + 0.5) / segs) * Math.PI * 2;
      var pG = getShape3DPolar(s, th);
      var pM = getShape3DPolar(s, thMid);

      tableRing.push(addV(pG.x * tableScale, crownH, pG.z * tableScale));
      crownMidRing.push(
        addV(
          pM.x * (tableScale + 0.24),
          crownH * 0.52,
          pM.z * (tableScale + 0.24),
        ),
      );
      girdleTopRing.push(addV(pG.x, girdleHalf, pG.z));
      girdleBotRing.push(addV(pG.x, -girdleHalf, pG.z));
      pavMidRing.push(addV(pM.x * 0.56, -pavDepth * 0.52, pM.z * 0.56));
    }

    for (var k = 0; k < segs; k++) {
      var nxt = (k + 1) % segs;
      faces.push({
        idx: [tableCenter, tableRing[k], tableRing[nxt]],
        zone: "table",
      });
      if (isStep) {
        faces.push({
          idx: [
            tableRing[k],
            girdleTopRing[k],
            girdleTopRing[nxt],
            tableRing[nxt],
          ],
          zone: "crown",
        });
      } else {
        faces.push({
          idx: [tableRing[k], crownMidRing[k], tableRing[nxt]],
          zone: "crown",
        });
        faces.push({
          idx: [tableRing[k], girdleTopRing[k], crownMidRing[k]],
          zone: "crown",
        });
        faces.push({
          idx: [tableRing[nxt], crownMidRing[k], girdleTopRing[nxt]],
          zone: "crown",
        });
        faces.push({
          idx: [girdleTopRing[k], girdleTopRing[nxt], crownMidRing[k]],
          zone: "crown",
        });
      }
      faces.push({
        idx: [
          girdleTopRing[k],
          girdleBotRing[k],
          girdleBotRing[nxt],
          girdleTopRing[nxt],
        ],
        zone: "girdle",
      });
      if (isStep) {
        faces.push({
          idx: [
            girdleBotRing[k],
            pavMidRing[k],
            pavMidRing[nxt],
            girdleBotRing[nxt],
          ],
          zone: "pavilion",
        });
        faces.push({
          idx: [pavMidRing[k], culet, pavMidRing[nxt]],
          zone: "pavilion",
        });
      } else {
        faces.push({
          idx: [girdleBotRing[k], pavMidRing[k], girdleBotRing[nxt]],
          zone: "pavilion",
        });
        faces.push({
          idx: [girdleBotRing[k], culet, pavMidRing[k]],
          zone: "pavilion",
        });
        faces.push({
          idx: [girdleBotRing[nxt], pavMidRing[k], culet],
          zone: "pavilion",
        });
      }
    }

    return { verts: verts, faces: faces };
  }

  function renderDiamond3DFrame(
    canvas,
    mesh,
    palette,
    yawDeg,
    pitchDeg,
    zoom,
    lightMode,
    opts,
  ) {
    if (!canvas) return;
    var isDims = !!(opts && opts.dimensionsMode);
    var isTrans = !!(opts && opts.transparentBg);
    var rect = canvas.getBoundingClientRect();
    var cssW = Math.max(
      isTrans ? 64 : 240,
      rect.width || (isTrans ? 120 : 400),
    );
    var cssH = Math.max(
      isTrans ? 64 : 240,
      rect.height || (isTrans ? 120 : 400),
    );
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    if (
      canvas.width !== Math.round(cssW * dpr) ||
      canvas.height !== Math.round(cssH * dpr)
    ) {
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
    }

    var ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);

    var isLoupe = !isDims && lightMode === "loupe";
    var isFire = !isDims && lightMode === "fire";

    if (isTrans) {
      // Transparent background for live On-Hand stone compositing
    } else if (isDims) {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, cssW, cssH);
    } else if (isLoupe) {
      var bgGrad = ctx.createRadialGradient(
        cssW * 0.5,
        cssH * 0.45,
        20,
        cssW * 0.5,
        cssH * 0.5,
        cssW * 0.65,
      );
      bgGrad.addColorStop(0, "#1e293b");
      bgGrad.addColorStop(1, "#090d16");
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, cssW, cssH);
    } else {
      var radBg = ctx.createRadialGradient(
        cssW * 0.5,
        cssH * 0.48,
        20,
        cssW * 0.5,
        cssH * 0.5,
        cssW * 0.62,
      );
      radBg.addColorStop(0, "#ffffff");
      radBg.addColorStop(1, "#f1f5f9");
      ctx.fillStyle = radBg;
      ctx.fillRect(0, 0, cssW, cssH);
    }

    var yaw = (yawDeg * Math.PI) / 180;
    var pitch = (pitchDeg * Math.PI) / 180;
    var cy = Math.cos(yaw);
    var sy = Math.sin(yaw);
    var cp = Math.cos(pitch);
    var sp = Math.sin(pitch);

    var scale =
      Math.min(cssW, cssH) * (isTrans ? 0.44 : isDims ? 0.25 : 0.3) * zoom;
    var cx = cssW * 0.5;
    var cyScreen = cssH * (isTrans ? 0.5 : isDims ? 0.5 : 0.51);
    var camDist = 4.6;

    var projected = mesh.verts.map(function (v) {
      var x1 = v[0] * cy - v[2] * sy;
      var z1 = v[0] * sy + v[2] * cy;
      var y1 = v[1];
      var y2 = y1 * cp - z1 * sp;
      var z2 = y1 * sp + z1 * cp;
      var persp = camDist / (camDist - z2);
      return {
        x: x1,
        y: y2,
        z: z2,
        sx: cx + x1 * scale * persp,
        sy: cyScreen - y2 * scale * persp,
      };
    });

    var L1 = [-0.42, 0.78, 0.46];
    var L2 = [0.62, 0.35, 0.7];
    var L3 = [-0.2, -0.6, 0.75];

    var polyList = [];
    for (var f = 0; f < mesh.faces.length; f++) {
      var face = mesh.faces[f];
      var p0 = projected[face.idx[0]];
      var p1 = projected[face.idx[1]];
      var p2 = projected[face.idx[2]];

      var ux = p1.x - p0.x;
      var uy = p1.y - p0.y;
      var uz = p1.z - p0.z;
      var vx = p2.x - p0.x;
      var vy = p2.y - p0.y;
      var vz = p2.z - p0.z;

      var nx = uy * vz - uz * vy;
      var ny = uz * vx - ux * vz;
      var nz = ux * vy - uy * vx;
      var nLen = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      nx /= nLen;
      ny /= nLen;
      nz /= nLen;

      var avgZ = 0;
      for (var vi = 0; vi < face.idx.length; vi++) {
        avgZ += projected[face.idx[vi]].z;
      }
      avgZ /= face.idx.length;

      polyList.push({
        pts: face.idx.map(function (id) {
          return projected[id];
        }),
        zone: face.zone,
        nx: nx,
        ny: ny,
        nz: nz,
        avgZ: avgZ,
        faceIdx: f,
      });
    }

    polyList.sort(function (a, b) {
      return a.avgZ - b.avgZ;
    });

    function drawPoly(poly, isBack) {
      ctx.beginPath();
      ctx.moveTo(poly.pts[0].sx, poly.pts[0].sy);
      for (var i = 1; i < poly.pts.length; i++) {
        ctx.lineTo(poly.pts[i].sx, poly.pts[i].sy);
      }
      ctx.closePath();

      var nx = isBack ? -poly.nx : poly.nx;
      var ny = isBack ? -poly.ny : poly.ny;
      var nz = isBack ? -poly.nz : poly.nz;

      var d1 = Math.max(0, nx * L1[0] + ny * L1[1] + nz * L1[2]);
      var d2 = Math.max(0, nx * L2[0] + ny * L2[1] + nz * L2[2]);
      var d3 = Math.max(0, nx * L3[0] + ny * L3[1] + nz * L3[2]);

      var spec = Math.pow(d1, 14) * 0.95 + Math.pow(d2, 18) * 0.85;
      var contrastWave = Math.sin(poly.faceIdx * 2.1 + yaw * 2.2) * 0.5 + 0.5;

      var r, g, b, alpha;
      if (isTrans) {
        if (isBack) {
          var facetWave = Math.sin(poly.faceIdx * 2.45 + 0.6) * 0.5 + 0.5;
          var isBright = facetWave > 0.48 || d1 > 0.72 || d2 > 0.76;
          var tirT = isBright
            ? 0.88 + 0.12 * facetWave
            : 0.06 + 0.14 * facetWave;
          r = Math.round(lerp(palette.deepR, palette.r, tirT));
          g = Math.round(lerp(palette.deepG, palette.g, tirT));
          b = Math.round(lerp(palette.deepB, palette.b, tirT));
          if (!palette.isColored && isBright && poly.faceIdx % 5 === 0) {
            r = Math.min(255, r + 14);
            b = Math.min(255, b + 24);
          } else if (
            !palette.isColored &&
            !isBright &&
            poly.faceIdx % 7 === 0
          ) {
            r = Math.min(255, r + 38);
            g = Math.min(255, g + 16);
          }
          alpha = poly.zone === "table" ? 0.25 : 0.96;
        } else {
          var crownBright = Math.min(
            1,
            0.25 + d1 * 0.55 + d2 * 0.35 + spec * 0.8,
          );
          if (poly.zone === "table") {
            r = 255;
            g = 255;
            b = 255;
            alpha = 0.07 + spec * 0.22;
          } else if (poly.zone === "girdle") {
            r = Math.round(lerp(palette.deepR, 255, 0.75));
            g = Math.round(lerp(palette.deepG, 255, 0.75));
            b = Math.round(lerp(palette.deepB, 255, 0.78));
            alpha = 0.86;
          } else {
            var cWave = Math.sin(poly.faceIdx * 1.9 + 0.4) * 0.5 + 0.5;
            var cFactor =
              cWave > 0.52
                ? Math.min(1, crownBright + 0.25)
                : crownBright * 0.32;
            r = Math.min(255, Math.round(lerp(palette.deepR, 255, cFactor)));
            g = Math.min(255, Math.round(lerp(palette.deepG, 255, cFactor)));
            b = Math.min(255, Math.round(lerp(palette.deepB, 255, cFactor)));
            alpha = cWave > 0.52 ? 0.52 + spec * 0.35 : 0.22;
          }
        }
        ctx.fillStyle =
          "rgba(" + r + "," + g + "," + b + "," + alpha.toFixed(3) + ")";
        ctx.fill();
        ctx.strokeStyle =
          poly.zone === "girdle"
            ? "rgba(71, 85, 105, 0.45)"
            : "rgba(255, 255, 255, " + (isBack ? "0.14" : "0.24") + ")";
        ctx.lineWidth = poly.zone === "girdle" ? 0.85 : 0.45;
        ctx.stroke();
        return;
      }
      if (isBack) {
        var tir = 0.25 + 0.75 * Math.pow(contrastWave, 1.4);
        if (d1 > 0.78 || d2 > 0.82) tir = 1.0;
        r = Math.round(lerp(palette.deepR, palette.r, tir));
        g = Math.round(lerp(palette.deepG, palette.g, tir));
        b = Math.round(lerp(palette.deepB, palette.b, tir));
        var fireStrength = isFire ? 0.55 : 0.26;
        if (!palette.isColored && (d2 > 0.64 || d3 > 0.68)) {
          var huePhase = (poly.faceIdx * 1.7 + yaw * 3) % 3;
          if (huePhase < 1) {
            r = Math.min(255, r + 34 * fireStrength);
            b = Math.min(255, b + 65 * fireStrength);
          } else if (huePhase < 2) {
            r = Math.min(255, r + 62 * fireStrength);
            g = Math.min(255, g + 26 * fireStrength);
          } else {
            g = Math.min(255, g + 42 * fireStrength);
            b = Math.min(255, b + 65 * fireStrength);
          }
        }
        alpha = poly.zone === "table" ? 0.72 : 0.92;
      } else {
        var shade = 0.35 + d1 * 0.45 + d2 * 0.28 + d3 * 0.14;
        if (poly.zone === "table") shade = 0.72 + spec * 0.4;
        if (poly.zone === "girdle") shade = 0.55 + d1 * 0.4;
        shade = Math.min(1.08, shade);
        r = Math.min(
          255,
          Math.round(
            lerp(palette.deepR, palette.r, Math.min(1, shade)) + spec * 80,
          ),
        );
        g = Math.min(
          255,
          Math.round(
            lerp(palette.deepG, palette.g, Math.min(1, shade)) + spec * 80,
          ),
        );
        b = Math.min(
          255,
          Math.round(
            lerp(palette.deepB, palette.b, Math.min(1, shade)) + spec * 85,
          ),
        );
        alpha =
          poly.zone === "table"
            ? 0.28 + spec * 0.36
            : poly.zone === "girdle"
              ? 0.78
              : 0.44 + spec * 0.42;
      }

      ctx.fillStyle =
        "rgba(" + r + "," + g + "," + b + "," + alpha.toFixed(3) + ")";
      ctx.fill();
      ctx.strokeStyle = isLoupe
        ? "rgba(255,255,255," + (isBack ? "0.18" : "0.42") + ")"
        : "rgba(148,163,184," + (isBack ? "0.22" : "0.46") + ")";
      ctx.lineWidth = isBack ? 0.6 : 0.85;
      ctx.stroke();
    }

    for (var bIdx = 0; bIdx < polyList.length; bIdx++) {
      if (polyList[bIdx].nz < 0) drawPoly(polyList[bIdx], true);
    }
    for (var fIdx = 0; fIdx < polyList.length; fIdx++) {
      if (polyList[fIdx].nz >= 0) drawPoly(polyList[fIdx], false);
    }
  }

  var HAND_SHAPE_RATIOS = {
    ROUND: { wFactor: 1.0, aspect: 1.0 },
    PRINCESS: { wFactor: 0.9, aspect: 1.0 },
    ASSCHER: { wFactor: 0.88, aspect: 1.0 },
    CUSHION: { wFactor: 0.92, aspect: 1.08 },
    OVAL: { wFactor: 0.85, aspect: 1.38 },
    EMERALD: { wFactor: 0.82, aspect: 1.35 },
    RADIANT: { wFactor: 0.85, aspect: 1.25 },
    PEAR: { wFactor: 0.84, aspect: 1.48 },
    MARQUISE: { wFactor: 0.76, aspect: 1.8 },
    HEART: { wFactor: 0.96, aspect: 0.94 },
  };

  function getHandDiamondMm(shape, carat) {
    var c = Math.max(0.2, Math.min(6.0, Number(carat) || 1));
    var key = String(shape || "ROUND")
      .trim()
      .toUpperCase();
    var spec = HAND_SHAPE_RATIOS[key] || HAND_SHAPE_RATIOS.ROUND;
    var baseRoundMm = 6.5 * Math.cbrt(c);
    var widthMm = baseRoundMm * spec.wFactor;
    var lengthMm = widthMm * spec.aspect;
    return {
      widthMm: widthMm,
      lengthMm: lengthMm,
      label: widthMm.toFixed(1) + " × " + lengthMm.toFixed(1) + " mm",
    };
  }

  var HAND_SKIN_VERSION = "?v=20261208d";
  var HAND_SKIN_KEYFRAMES = [
    { pos: 0, file: "detail-onhand-model-fair.png" },
    { pos: 22, file: "detail-onhand-model-light.png" },
    { pos: 45, file: "detail-onhand-model.png" },
    { pos: 72, file: "detail-onhand-model-tan.png" },
    { pos: 100, file: "detail-onhand-model-deep.png" },
  ];

  function resolveHandSkinUrl(file, fallback) {
    var base = resolveExtAssetUrl(file);
    if (base) return base + HAND_SKIN_VERSION;
    if (file === "detail-onhand-model.png" && cfg.modelHandUrl)
      return cfg.modelHandUrl;
    return fallback || "";
  }

  var handSkinPreloaded = false;
  function preloadHandSkinKeyframes() {
    if (
      handSkinPreloaded ||
      typeof window === "undefined" ||
      typeof window.Image !== "function"
    )
      return;
    handSkinPreloaded = true;
    HAND_SKIN_KEYFRAMES.forEach(function (kf) {
      var u = resolveHandSkinUrl(kf.file, "");
      if (u) {
        var img = new window.Image();
        img.src = u;
      }
    });
  }

  function getHandSkinBlend(toneVal) {
    var parsed = Number(toneVal);
    var t = Math.max(0, Math.min(100, Number.isFinite(parsed) ? parsed : 0));
    var fallback =
      cfg.modelHandUrl || resolveHandSkinUrl("detail-onhand-model.png", "");
    var s0 = HAND_SKIN_KEYFRAMES[0];
    var s1 = HAND_SKIN_KEYFRAMES[HAND_SKIN_KEYFRAMES.length - 1];
    for (var i = 0; i < HAND_SKIN_KEYFRAMES.length - 1; i++) {
      if (
        t >= HAND_SKIN_KEYFRAMES[i].pos &&
        t <= HAND_SKIN_KEYFRAMES[i + 1].pos
      ) {
        s0 = HAND_SKIN_KEYFRAMES[i];
        s1 = HAND_SKIN_KEYFRAMES[i + 1];
        break;
      }
    }
    var span = Math.max(1, s1.pos - s0.pos);
    var topOpacity = Math.max(0, Math.min(1, (t - s0.pos) / span));
    var baseSrc = resolveHandSkinUrl(s0.file, fallback);
    var topSrc = resolveHandSkinUrl(s1.file, fallback);
    return { baseSrc: baseSrc, topSrc: topSrc, topOpacity: topOpacity };
  }

  function getSolitaireBandSvg() {
    return (
      '<svg class="wsc-hand-band-svg" viewBox="0 0 100 24" fill="none" aria-hidden="true">' +
      "<defs>" +
      '<linearGradient id="wscBandWrap" x1="0%" y1="0%" x2="100%" y2="0%">' +
      '<stop offset="0%" stop-color="#334155"/>' +
      '<stop offset="5%" stop-color="#64748b"/>' +
      '<stop offset="12%" stop-color="#cbd5e1"/>' +
      '<stop offset="21%" stop-color="#f8fafc"/>' +
      '<stop offset="28%" stop-color="#94a3b8"/>' +
      '<stop offset="38%" stop-color="#e2e8f0"/>' +
      '<stop offset="50%" stop-color="#ffffff"/>' +
      '<stop offset="62%" stop-color="#e2e8f0"/>' +
      '<stop offset="72%" stop-color="#94a3b8"/>' +
      '<stop offset="79%" stop-color="#f8fafc"/>' +
      '<stop offset="88%" stop-color="#cbd5e1"/>' +
      '<stop offset="95%" stop-color="#64748b"/>' +
      '<stop offset="100%" stop-color="#334155"/>' +
      "</linearGradient>" +
      '<linearGradient id="wscBandBevel" x1="0%" y1="0%" x2="0%" y2="100%">' +
      '<stop offset="0%" stop-color="#475569" stop-opacity="0.58"/>' +
      '<stop offset="14%" stop-color="#cbd5e1" stop-opacity="0.28"/>' +
      '<stop offset="32%" stop-color="#ffffff" stop-opacity="0.96"/>' +
      '<stop offset="48%" stop-color="#f1f5f9" stop-opacity="0.72"/>' +
      '<stop offset="64%" stop-color="#64748b" stop-opacity="0.52"/>' +
      '<stop offset="80%" stop-color="#e2e8f0" stop-opacity="0.45"/>' +
      '<stop offset="94%" stop-color="#1e293b" stop-opacity="0.82"/>' +
      '<stop offset="100%" stop-color="#0f172a" stop-opacity="0.9"/>' +
      "</linearGradient>" +
      '<linearGradient id="wscBandShine" x1="0%" y1="0%" x2="100%" y2="0%">' +
      '<stop offset="0%" stop-color="#ffffff" stop-opacity="0"/>' +
      '<stop offset="18%" stop-color="#ffffff" stop-opacity="0.85"/>' +
      '<stop offset="32%" stop-color="#ffffff" stop-opacity="0.35"/>' +
      '<stop offset="50%" stop-color="#ffffff" stop-opacity="0.98"/>' +
      '<stop offset="68%" stop-color="#ffffff" stop-opacity="0.35"/>' +
      '<stop offset="82%" stop-color="#ffffff" stop-opacity="0.85"/>' +
      '<stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>' +
      "</linearGradient>" +
      "</defs>" +
      '<path d="M 1.5 13.5 C 2.2 8.8, 16 6.8, 50 6.8 C 84 6.8, 97.8 8.8, 98.5 13.5 C 99 16.4, 97.2 19.4, 94.5 20.2 C 92.4 17.5, 80 15.6, 50 15.6 C 20 15.6, 7.6 17.5, 5.5 20.2 C 2.8 19.4, 1 16.4, 1.5 13.5 Z" fill="url(#wscBandWrap)"/>' +
      '<path d="M 1.5 13.5 C 2.2 8.8, 16 6.8, 50 6.8 C 84 6.8, 97.8 8.8, 98.5 13.5 C 99 16.4, 97.2 19.4, 94.5 20.2 C 92.4 17.5, 80 15.6, 50 15.6 C 20 15.6, 7.6 17.5, 5.5 20.2 C 2.8 19.4, 1 16.4, 1.5 13.5 Z" fill="url(#wscBandBevel)"/>' +
      '<path d="M 6 11.4 C 18 8.5, 82 8.5, 94 11.4" stroke="url(#wscBandShine)" stroke-width="1.4" stroke-linecap="round"/>' +
      '<path d="M 12 13.7 C 24 11.6, 76 11.6, 88 13.7" stroke="#ffffff" stroke-opacity="0.5" stroke-width="0.6" stroke-linecap="round"/>' +
      '<path d="M 5.5 17.6 C 18 14.9, 82 14.9, 94.5 17.6" stroke="#0f172a" stroke-opacity="0.48" stroke-width="0.75" stroke-linecap="round"/>' +
      "</svg>"
    );
  }

  function getRingProngsSvg(shape) {
    var s = String(shape || "ROUND")
      .trim()
      .toUpperCase();
    var isCorner4 =
      s === "PRINCESS" ||
      s === "EMERALD" ||
      s === "RADIANT" ||
      s === "CUSHION" ||
      s === "ASSCHER";
    var pts = isCorner4
      ? [
          [16, 14],
          [84, 14],
          [84, 86],
          [16, 86],
        ]
      : s === "PEAR"
        ? [
            [50, 6],
            [86, 48],
            [76, 86],
            [24, 86],
            [14, 48],
          ]
        : s === "HEART"
          ? [
              [22, 26],
              [78, 26],
              [50, 91],
            ]
          : s === "MARQUISE"
            ? [
                [50, 5],
                [82, 36],
                [82, 64],
                [50, 95],
                [18, 64],
                [18, 36],
              ]
            : [
                [20, 20],
                [80, 20],
                [80, 80],
                [20, 80],
              ];
    var claws = pts
      .map(function (pt) {
        var ang = (Math.atan2(50 - pt[1], 50 - pt[0]) * 180) / Math.PI;
        return (
          '<g transform="translate(' +
          pt[0] +
          "," +
          pt[1] +
          ") rotate(" +
          ang.toFixed(1) +
          ')">' +
          '<ellipse cx="0.6" cy="0" rx="3.9" ry="2.6" fill="url(#wscProngGrad)" stroke="rgba(15,23,42,0.55)" stroke-width="0.6"/>' +
          '<circle cx="-0.4" cy="-0.5" r="0.95" fill="#ffffff" fill-opacity="0.92"/>' +
          "</g>"
        );
      })
      .join("");
    return (
      '<svg class="wsc-hand-prongs-svg" viewBox="0 0 100 100" fill="none" aria-hidden="true">' +
      "<defs>" +
      '<radialGradient id="wscProngGrad" cx="35%" cy="28%" r="72%">' +
      '<stop offset="0%" stop-color="#ffffff"/>' +
      '<stop offset="48%" stop-color="#e2e8f0"/>' +
      '<stop offset="100%" stop-color="#334155"/>' +
      "</radialGradient>" +
      "</defs>" +
      claws +
      "</svg>"
    );
  }

  function getHandCanvasDims(stageEl, ringSize, userScale, mode) {
    var w = stageEl ? stageEl.clientWidth : 340;
    if (!w || w < 120) w = 340;
    var fingerWidthRatio = 0.077;
    var fingerWidthPx = w * fingerWidthRatio;
    var outerFingerMm =
      14.8 + (Math.max(4, Math.min(11, Number(ringSize) || 6)) - 4) * 0.85;
    var pxPerMm = fingerWidthPx / outerFingerMm;
    if (mode === "yours") {
      pxPerMm = pxPerMm * (Number(userScale) || 1);
      fingerWidthPx = outerFingerMm * pxPerMm;
    }
    return { fingerWidthPx: fingerWidthPx, pxPerMm: pxPerMm };
  }

  function resolveExtAssetUrl(filename) {
    var el = document.querySelector(
      'script[src*="diamond-view.js"], script[src*="byor-strip.js"], link[href*="dr-builder.css"]',
    );
    var raw = el ? el.getAttribute("src") || el.getAttribute("href") || "" : "";
    var base = raw.replace(/[^/?#]+(\?.*)?$/, "");
    return base ? base + filename : "";
  }

  function getHandBandHtml() {
    return getSolitaireBandSvg();
  }

  function getHandDiamondVisualHtml() {
    return '<canvas class="wsc-hand-diamond-canvas" data-wsc-hand-live-stone></canvas>';
  }

  function renderOnHandStageHtml(diamond) {
    var actualCarat = Math.max(0.2, Math.min(6.0, Number(diamond.carats) || 1));
    if (uiState.hand.diamondId !== diamond.id) {
      uiState.hand.diamondId = diamond.id;
      uiState.hand.carat = actualCarat;
    }
    var hs = uiState.hand;
    var activeCarat = hs.carat != null ? hs.carat : actualCarat;
    var minC = 0.2;
    var maxC = 6.0;
    var sliderPct = Math.max(
      0,
      Math.min(100, ((activeCarat - minC) / (maxC - minC)) * 100),
    );

    var ringOverlayHtml =
      '<div class="wsc-hand-ring-anchor" id="wsc-hand-anchor" style="left:41.15%;top:35.0%;transform:translate(-50%,-50%) rotate(-2.8deg);">' +
      '<div class="wsc-hand-band">' +
      getHandBandHtml() +
      "</div>" +
      '<div class="wsc-hand-focus-ring" style="top:48%;left:50%;"></div>' +
      '<div class="wsc-hand-basket" style="top:48%;left:50%;"></div>' +
      '<div class="wsc-hand-stone" style="top:48%;left:50%;">' +
      getHandDiamondVisualHtml() +
      getRingProngsSvg(diamond.shape) +
      "</div>" +
      "</div>";

    var skinBlend = getHandSkinBlend(hs.skinTone);
    var viewportBodyHtml =
      '<div class="wsc-hand-canvas' +
      (hs.ringFocus ? " is-ring-focus" : "") +
      '" data-wsc-hand-canvas>' +
      (skinBlend.baseSrc
        ? '<img class="wsc-hand-photo wsc-hand-photo--base" data-wsc-hand-base src="' +
          esc(skinBlend.baseSrc) +
          '" alt="Model hand preview" draggable="false" />' +
          '<img class="wsc-hand-photo wsc-hand-photo--blend" data-wsc-hand-blend src="' +
          esc(skinBlend.topSrc) +
          '" alt="" draggable="false" style="opacity:' +
          skinBlend.topOpacity.toFixed(3) +
          ';" />'
        : '<div class="wsc-hand-fallback-bg"></div>') +
      ringOverlayHtml +
      "</div>";

    var skinControlHtml =
      '<div class="wsc-hand-tone-pill wsc-hand-glass">' +
      '<span class="wsc-hand-tone-label">Skin Tone</span>' +
      '<input class="wsc-hand-tone-slider" data-wsc-skin-slider type="range" min="0" max="100" step="1" value="' +
      hs.skinTone +
      '" aria-label="Skin Tone" />' +
      "</div>";

    var rulerTicksHtml = "";
    for (var ti = 0; ti < 31; ti++) {
      rulerTicksHtml +=
        '<span class="wsc-hand-ruler-tick' +
        (ti % 5 === 0 ? " is-major" : "") +
        '" aria-hidden="true"></span>';
    }

    return (
      '<div class="wsc-pdp-stage wsc-pdp-stage--hand" data-wsc-hand-root>' +
      '<div class="wsc-hand-viewport">' +
      skinControlHtml +
      viewportBodyHtml +
      '<button type="button" class="wsc-hand-expand-btn wsc-hand-glass' +
      (hs.ringFocus ? " is-active" : "") +
      '" data-wsc-hand-expand title="' +
      (hs.ringFocus ? "Zoom out to full hand" : "Zoom in on ring") +
      '" aria-label="' +
      (hs.ringFocus ? "Zoom out to full hand" : "Zoom in on ring") +
      '" aria-pressed="' +
      (hs.ringFocus ? "true" : "false") +
      '">' +
      (hs.ringFocus
        ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" width="17" height="17"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="8" y1="11" x2="14" y2="11"/></svg>'
        : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" width="17" height="17"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="11" y1="8" x2="11" y2="14"/><line x1="8" y1="11" x2="14" y2="11"/></svg>') +
      "</button>" +
      '<div class="wsc-hand-carat-pill wsc-hand-glass">' +
      '<span class="wsc-hand-carat-readout" data-wsc-carat-label>' +
      activeCarat.toFixed(2) +
      " ct</span>" +
      '<span class="wsc-hand-carat-divider" aria-hidden="true"></span>' +
      '<span class="wsc-hand-carat-bound">0.2</span>' +
      '<div class="wsc-hand-ruler-track" data-wsc-carat-ruler role="slider" tabindex="0" aria-label="Carat Size" aria-valuemin="0.2" aria-valuemax="6.0" aria-valuenow="' +
      activeCarat.toFixed(2) +
      '">' +
      rulerTicksHtml +
      '<span class="wsc-hand-ruler-thumb" data-wsc-carat-thumb aria-hidden="true" style="left:' +
      sliderPct.toFixed(2) +
      '%;"></span>' +
      "</div>" +
      '<span class="wsc-hand-carat-bound">6.0</span>' +
      "</div>" +
      "</div>" +
      "</div>"
    );
  }

  function wireOnHandStage(diamond, scopeEl) {
    var rootEl = (scopeEl || document).querySelector("[data-wsc-hand-root]");
    if (!rootEl) return;

    var actualCarat = Math.max(0.2, Math.min(6.0, Number(diamond.carats) || 1));
    var hs = uiState.hand;
    var minC = 0.2;
    var maxC = 6.0;

    var liveDims = {
      tablePctNum:
        diamond.table != null && diamond.table !== ""
          ? Number(diamond.table)
          : null,
      depthPctNum:
        diamond.depth != null && diamond.depth !== ""
          ? Number(diamond.depth)
          : null,
    };
    var liveMesh = buildDiamond3DMesh(diamond.shape, liveDims);
    var livePalette = getStone3DPalette(diamond);

    function syncVisualSizes() {
      var canvasEl = rootEl.querySelector("[data-wsc-hand-canvas]");
      var anchor = rootEl.querySelector(".wsc-hand-ring-anchor");
      if (!canvasEl || !anchor) return;
      var activeCarat = hs.carat != null ? hs.carat : actualCarat;
      var dims = getHandCanvasDims(canvasEl, hs.ringSize, 1, "model");
      var mm = getHandDiamondMm(diamond.shape, activeCarat);
      var stoneW = Math.max(8, mm.widthMm * dims.pxPerMm);
      var stoneH = Math.max(8, mm.lengthMm * dims.pxPerMm);
      var bandEl = anchor.querySelector(".wsc-hand-band");
      var stoneEl = anchor.querySelector(".wsc-hand-stone");
      var basketEl = anchor.querySelector(".wsc-hand-basket");
      var focusEl = anchor.querySelector(".wsc-hand-focus-ring");
      if (bandEl) {
        bandEl.style.width =
          Math.max(24, dims.fingerWidthPx * 1.07).toFixed(1) + "px";
      }
      if (basketEl) {
        basketEl.style.width = (stoneW * 0.86).toFixed(1) + "px";
        basketEl.style.height = (stoneH * 0.86).toFixed(1) + "px";
      }
      if (stoneEl) {
        stoneEl.style.width = stoneW.toFixed(1) + "px";
        stoneEl.style.height = stoneH.toFixed(1) + "px";
      }
      var liveCanvas = anchor.querySelector("[data-wsc-hand-live-stone]");
      if (liveCanvas) {
        renderDiamond3DFrame(
          liveCanvas,
          liveMesh,
          livePalette,
          0,
          89.5,
          1,
          "studio",
          {
            transparentBg: true,
          },
        );
      }
      if (focusEl) {
        var ringDiameter = Math.max(stoneW, stoneH) + 14;
        focusEl.style.width = ringDiameter.toFixed(1) + "px";
        focusEl.style.height = ringDiameter.toFixed(1) + "px";
      }
    }

    syncVisualSizes();
    var imgEl = rootEl.querySelector(".wsc-hand-photo");
    if (imgEl && !imgEl.complete) {
      imgEl.addEventListener("load", syncVisualSizes);
    }
    if (typeof window.ResizeObserver === "function") {
      var canvasObserve = rootEl.querySelector("[data-wsc-hand-canvas]");
      if (canvasObserve) {
        var ro = new window.ResizeObserver(syncVisualSizes);
        ro.observe(canvasObserve);
      }
    }

    var caratRuler = rootEl.querySelector("[data-wsc-carat-ruler]");
    var caratThumb = rootEl.querySelector("[data-wsc-carat-thumb]");
    var caratLbl = rootEl.querySelector("[data-wsc-carat-label]");
    var STEP_CT = 0.05;

    function updateCaratUi(val) {
      var raw = Math.max(minC, Math.min(maxC, Number(val) || actualCarat));
      var snapped = Math.round(raw / STEP_CT) * STEP_CT;
      var c = Math.max(minC, Math.min(maxC, Number(snapped.toFixed(2))));
      hs.carat = c;
      var pct = ((c - minC) / (maxC - minC)) * 100;
      if (caratThumb) caratThumb.style.left = pct.toFixed(2) + "%";
      if (caratRuler) caratRuler.setAttribute("aria-valuenow", c.toFixed(2));
      if (caratLbl) caratLbl.textContent = c.toFixed(2) + " ct";
      syncVisualSizes();
    }

    if (caratRuler) {
      var isRulerDragging = false;
      var updateRulerFromClientX = function (clientX) {
        var rect = caratRuler.getBoundingClientRect();
        if (!rect.width) return;
        var ratio = Math.max(
          0,
          Math.min(1, (clientX - rect.left) / rect.width),
        );
        updateCaratUi(minC + ratio * (maxC - minC));
      };
      caratRuler.addEventListener("pointerdown", function (e) {
        isRulerDragging = true;
        if (caratRuler.setPointerCapture)
          caratRuler.setPointerCapture(e.pointerId);
        updateRulerFromClientX(e.clientX);
      });
      caratRuler.addEventListener("pointermove", function (e) {
        if (!isRulerDragging) return;
        updateRulerFromClientX(e.clientX);
      });
      caratRuler.addEventListener("pointerup", function () {
        isRulerDragging = false;
      });
      caratRuler.addEventListener("pointercancel", function () {
        isRulerDragging = false;
      });
      caratRuler.addEventListener("keydown", function (e) {
        var cur = hs.carat != null ? hs.carat : actualCarat;
        if (e.key === "ArrowRight" || e.key === "ArrowUp") {
          e.preventDefault();
          updateCaratUi(cur + STEP_CT);
        } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
          e.preventDefault();
          updateCaratUi(cur - STEP_CT);
        } else if (e.key === "Home") {
          e.preventDefault();
          updateCaratUi(minC);
        } else if (e.key === "End") {
          e.preventDefault();
          updateCaratUi(maxC);
        }
      });
    }

    var skinSlider = rootEl.querySelector("[data-wsc-skin-slider]");
    if (skinSlider) {
      preloadHandSkinKeyframes();
      skinSlider.addEventListener("input", function () {
        hs.skinTone = Number(skinSlider.value);
        var blend = getHandSkinBlend(hs.skinTone);
        var baseImg = rootEl.querySelector("[data-wsc-hand-base]");
        var blendImg = rootEl.querySelector("[data-wsc-hand-blend]");
        if (baseImg && blendImg) {
          if (baseImg.getAttribute("src") !== blend.baseSrc)
            baseImg.src = blend.baseSrc;
          if (blendImg.getAttribute("src") !== blend.topSrc)
            blendImg.src = blend.topSrc;
          blendImg.style.opacity = blend.topOpacity.toFixed(3);
        }
      });
    }

    var expandBtn = rootEl.querySelector("[data-wsc-hand-expand]");
    var canvasTarget = rootEl.querySelector("[data-wsc-hand-canvas]");
    if (expandBtn) {
      expandBtn.addEventListener("click", function () {
        hs.ringFocus = !hs.ringFocus;
        if (canvasTarget) {
          canvasTarget.classList.toggle("is-ring-focus", hs.ringFocus);
        }
        expandBtn.classList.toggle("is-active", hs.ringFocus);
        expandBtn.setAttribute("aria-pressed", hs.ringFocus ? "true" : "false");
        var label = hs.ringFocus ? "Zoom out to full hand" : "Zoom in on ring";
        expandBtn.setAttribute("title", label);
        expandBtn.setAttribute("aria-label", label);
        expandBtn.innerHTML = hs.ringFocus
          ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="16" height="16"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="8" y1="11" x2="14" y2="11"/></svg>'
          : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="16" height="16"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="11" y1="8" x2="11" y2="14"/><line x1="8" y1="11" x2="14" y2="11"/></svg>';
      });
    }
  }

  function buildAutoRotateVideoUrl(rawUrl) {
    var str = String(rawUrl || "").trim();
    if (!str) return "";
    try {
      var u = new URL(str, window.location.origin);
      if (
        /loupe360\.com$/i.test(u.hostname) &&
        /\/video\//i.test(u.pathname) &&
        !/\/(true|false)\/?$/i.test(u.pathname)
      ) {
        u.pathname = u.pathname.replace(/\/+$/, "") + "/true";
      }
      return u.toString();
    } catch (_e) {
      if (
        /loupe360\.com\/.*\/video\//i.test(str) &&
        !/\/(true|false)(\?|#|$)/i.test(str)
      ) {
        return str.replace(/(\?|#|$)/, "/true$1");
      }
      return str;
    }
  }

  function renderDetailStageHtml(diamond) {
    var activeTab = uiState.pdpTab || "hd";

    if (activeTab === "video360" && diamond.video) {
      var videoSrc = buildAutoRotateVideoUrl(diamond.video);
      var isMp4 = /\.(mp4|webm|mov)(\?|$)/i.test(String(videoSrc));
      var playerHtml = isMp4
        ? '<video class="wsc-pdp-video" src="' +
          esc(videoSrc) +
          '" controls autoplay muted loop playsinline></video>'
        : '<iframe class="wsc-pdp-iframe" src="' +
          esc(videoSrc) +
          '" title="' +
          esc(diamond.title || "360° Diamond Video") +
          '" scrolling="no" allow="autoplay; fullscreen" loading="lazy"></iframe>';

      return (
        '<div class="wsc-pdp-stage wsc-pdp-stage--video">' +
        '<span class="wsc-pdp-badge wsc-pdp-badge--float">360°</span>' +
        '<button type="button" class="wsc-pdp-stage-switch" data-wsc-stage-switch="hd">Photo</button>' +
        playerHtml +
        "</div>"
      );
    }

    if (activeTab === "structure") {
      var structMode =
        uiState.structMode || (cu.diamondStructureView === "2d" ? "2d" : "3d");
      var struct2dView = uiState.struct2dView === "side" ? "side" : "top";
      return (
        '<div class="wsc-pdp-stage wsc-pdp-stage--structure">' +
        '<div class="wsc-struct-modebar">' +
        '<div class="wsc-struct-toggle" role="tablist" aria-label="Structure View Mode">' +
        '<button type="button" class="wsc-struct-toggle-btn' +
        (structMode === "2d" ? " is-active" : "") +
        '" data-wsc-struct-mode="2d">2D</button>' +
        '<button type="button" class="wsc-struct-toggle-btn' +
        (structMode === "3d" ? " is-active" : "") +
        '" data-wsc-struct-mode="3d">3D</button>' +
        "</div>" +
        '<div class="wsc-struct-toggle wsc-struct-subtoggle" data-wsc-struct-2d-bar' +
        (structMode === "2d" ? "" : " hidden") +
        ' role="tablist" aria-label="2D Angle">' +
        '<button type="button" class="wsc-struct-toggle-btn' +
        (struct2dView === "top" ? " is-active" : "") +
        '" data-wsc-struct-2d-view="top">Top View</button>' +
        '<button type="button" class="wsc-struct-toggle-btn' +
        (struct2dView === "side" ? " is-active" : "") +
        '" data-wsc-struct-2d-view="side">Side Profile</button>' +
        "</div>" +
        "</div>" +
        '<div id="wsc-pdp-struct-host" class="wsc-pdp-struct-host"></div>' +
        "</div>"
      );
    }

    if (activeTab === "hand") {
      return renderOnHandStageHtml(diamond, false);
    }

    var icon360 =
      '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M21 12a9 9 0 0 1-9 9m9-9a9 9 0 0 0-9-9m9 9H3m9 9a9 9 0 0 1-9-9m9 9c1.66 0 3-4.03 3-9s-1.34-9-3-9m0 18c-1.66 0-3-4.03-3-9s1.34-9 3-9m-9 9a9 9 0 0 1 9-9"/>' +
      "</svg>";

    var pairedSetting =
      window.WscByor && typeof window.WscByor.getSetting === "function"
        ? window.WscByor.getSetting()
        : null;
    var pairedBadgeHtml =
      pairedSetting && pairedSetting.image
        ? '<div class="wsc-paired-corner-badge" title="' +
          esc("Paired Setting: " + (pairedSetting.title || "Ring Setting")) +
          '">' +
          '<img class="wsc-paired-corner-thumb" src="' +
          esc(pairedSetting.image) +
          '" alt="Paired setting" />' +
          "</div>"
        : "";

    return (
      '<div class="wsc-pdp-stage wsc-pdp-stage--hd' +
      (diamond.video ? " has-video" : "") +
      '"' +
      (diamond.video
        ? ' data-wsc-stage-switch="video360" title="Click to open 360° View"'
        : "") +
      ">" +
      (diamond.video
        ? '<button type="button" class="wsc-pdp-stage-switch" data-wsc-stage-switch="video360">' +
          icon360 +
          " 360°</button>"
        : "") +
      pairedBadgeHtml +
      renderStoneVisual(diamond, "wsc-pdp-img", "wsc-diamond-svg--pdp") +
      "</div>"
    );
  }

  var GRADE_NOTES = {
    carat: {
      "0.5 ct": "~5.1 mm — delicate, everyday proportions.",
      "0.75 ct": "~5.8 mm — noticeable presence with smart value.",
      "1.0 ct": "~6.5 mm — classic solitaire benchmark.",
      "1.5 ct": "~7.4 mm — bold statement presence.",
      "2.0 ct": "~8.1 mm — luxury showpiece size.",
      "3.0 ct": "~9.3 mm — rare heirloom presence.",
    },
    color: {
      D: "Colorless — purest icy white; ideal for platinum.",
      E: "Colorless — indistinguishable from D to the eye.",
      F: "Colorless — crisp icy white with high rarity.",
      G: "Near-Colorless — bright white; top value sweet spot.",
      H: "Near-Colorless — bright white with smart savings.",
      I: "Near-Colorless — subtle warmth in bright light.",
      J: "Faint Warmth — warm glow; pairs with yellow/rose gold.",
    },
    clarity: {
      FL: "Flawless — zero blemishes even at 10× loupe.",
      IF: "Internally Flawless — no internal inclusions at 10×.",
      VVS1: "VVS1 — microscopic pinpoints, collector grade.",
      VVS2: "VVS2 — virtually impossible to spot at 10×.",
      VS1: "VS1 — 100% eye-clean with crisp transparency.",
      VS2: "VS2 — eye-clean sweet spot for smart value.",
      SI1: "SI1 — minor inclusions; inspect 360° view.",
      SI2: "SI2 — visible at 10×; maximizes carat size.",
    },
    cut: {
      Ideal: "Top 3% proportions — maximum brilliance & fire.",
      "Very Good": "Strong light performance & balanced value.",
      Excellent: "High-precision symmetry & vibrant sparkle.",
      Good: "Classic proportions with refined brilliance.",
    },
  };

  function build4CsScaleHtml(diamond, initialTab) {
    var caratTiers = [
      { label: "0.5 ct", val: 0.5 },
      { label: "0.75 ct", val: 0.75 },
      { label: "1.0 ct", val: 1.0 },
      { label: "1.5 ct", val: 1.5 },
      { label: "2.0 ct", val: 2.0 },
      { label: "3.0 ct", val: 3.0 },
    ];
    var colorScale = ["D", "E", "F", "G", "H", "I", "J", "K", "L"];
    var clarityScale = [
      "FL",
      "IF",
      "VVS1",
      "VVS2",
      "VS1",
      "VS2",
      "SI1",
      "SI2",
      "I1",
    ];
    var cutScale = ["Good", "Very Good", "Excellent", "Ideal"];

    var curCaratNum = Number(diamond.carats || 0);
    var nearestCaratLabel = "1.0 ct";
    if (curCaratNum > 0) {
      var bestDiff = Infinity;
      caratTiers.forEach(function (t) {
        var diff = Math.abs(curCaratNum - t.val);
        if (diff < bestDiff) {
          bestDiff = diff;
          nearestCaratLabel = t.label;
        }
      });
    }
    var curCaratLabel = curCaratNum > 0 ? curCaratNum + " ct" : "—";
    var curColor = String(diamond.color || diamond.colore || "").trim();
    var curColorUp = curColor.toUpperCase();
    var isColorInScale = colorScale.indexOf(curColorUp) !== -1;
    var curClarity = String(diamond.clarity || "")
      .trim()
      .toUpperCase();
    var curCut = String(diamond.cut || "").trim();
    var activeTab = initialTab || (diamond.gemType ? "carat" : "color");

    var caratNote =
      GRADE_NOTES.carat[nearestCaratLabel] ||
      "Select any carat weight to compare size.";
    if (diamond.length && diamond.width) {
      caratNote = diamond.length + " × " + diamond.width + " mm · " + caratNote;
    }

    var colorRowHtml = isColorInScale
      ? '<div class="wsc-scale-seg wsc-scale-seg--color wsc-scale-grid--9" data-wsc-scale-group="color">' +
        colorScale
          .map(function (c) {
            var isStone = c === curColorUp;
            return (
              '<button type="button" class="wsc-scale-cell' +
              (isStone ? " is-active is-stone" : "") +
              '" data-wsc-scale-btn="color" data-wsc-scale-val="' +
              esc(c) +
              '"' +
              (isStone ? ' data-wsc-scale-default="1"' : "") +
              ">" +
              esc(c) +
              "</button>"
            );
          })
          .join("") +
        "</div>"
      : '<div class="wsc-scale-pill-val">' +
        esc(curColor || "Natural / Fancy Color") +
        "</div>";

    var colorNote = isColorInScale ? GRADE_NOTES.color[curColorUp] || "" : "";
    var clarityNote =
      GRADE_NOTES.clarity[curClarity] || "Select any clarity grade to compare.";
    var cutMatchKey = cutScale.find(function (ct) {
      return ct.toLowerCase() === curCut.toLowerCase();
    });
    var cutNote =
      (cutMatchKey && GRADE_NOTES.cut[cutMatchKey]) ||
      "Select any cut grade to compare.";

    var infoSvg =
      '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<circle cx="12" cy="12" r="10"></circle>' +
      '<line x1="12" y1="16" x2="12" y2="12"></line>' +
      '<line x1="12" y1="8" x2="12.01" y2="8"></line>' +
      "</svg>";

    var buildInfoTip = function (group, note) {
      return (
        '<span class="wsc-scale-info">' +
        '<button type="button" class="wsc-scale-info-btn" aria-label="Grade details">' +
        infoSvg +
        "</button>" +
        '<span class="wsc-scale-info-tip" role="tooltip" data-wsc-scale-note="' +
        group +
        '">' +
        esc(note || "Select a grade to compare.") +
        "</span></span>"
      );
    };

    return (
      '<div class="wsc-pdp-scale-body">' +
      '<div class="wsc-scale-row' +
      (activeTab === "carat" ? " is-open" : "") +
      '" data-wsc-scale-panel="carat"' +
      (activeTab === "carat" ? "" : " hidden") +
      ">" +
      '<div class="wsc-scale-meta"><span class="wsc-scale-label">Carat Weight &amp; Visual Size ' +
      buildInfoTip("carat", caratNote) +
      "</span></div>" +
      '<div class="wsc-scale-seg wsc-scale-grid--6" data-wsc-scale-group="carat">' +
      caratTiers
        .map(function (t) {
          var isStone = t.label === nearestCaratLabel;
          return (
            '<button type="button" class="wsc-scale-cell' +
            (isStone ? " is-active is-stone" : "") +
            '" data-wsc-scale-btn="carat" data-wsc-scale-val="' +
            esc(t.label) +
            '"' +
            (isStone ? ' data-wsc-scale-default="1"' : "") +
            ">" +
            esc(t.label) +
            "</button>"
          );
        })
        .join("") +
      "</div></div>" +
      '<div class="wsc-scale-row' +
      (activeTab === "color" ? " is-open" : "") +
      '" data-wsc-scale-panel="color"' +
      (activeTab === "color" ? "" : " hidden") +
      ">" +
      '<div class="wsc-scale-meta"><span class="wsc-scale-label">Colour Grade ' +
      (isColorInScale ? "(D &rarr; L) " : "") +
      buildInfoTip("color", colorNote) +
      "</span></div>" +
      colorRowHtml +
      "</div>" +
      '<div class="wsc-scale-row' +
      (activeTab === "clarity" ? " is-open" : "") +
      '" data-wsc-scale-panel="clarity"' +
      (activeTab === "clarity" ? "" : " hidden") +
      ">" +
      '<div class="wsc-scale-meta"><span class="wsc-scale-label">Clarity Grade (FL &rarr; I1) ' +
      buildInfoTip("clarity", clarityNote) +
      "</span></div>" +
      '<div class="wsc-scale-seg wsc-scale-grid--9" data-wsc-scale-group="clarity">' +
      clarityScale
        .map(function (cl) {
          var isStone = cl === curClarity;
          return (
            '<button type="button" class="wsc-scale-cell' +
            (isStone ? " is-active is-stone" : "") +
            '" data-wsc-scale-btn="clarity" data-wsc-scale-val="' +
            esc(cl) +
            '"' +
            (isStone ? ' data-wsc-scale-default="1"' : "") +
            ">" +
            esc(cl) +
            "</button>"
          );
        })
        .join("") +
      "</div></div>" +
      '<div class="wsc-scale-row' +
      (activeTab === "cut" ? " is-open" : "") +
      '" data-wsc-scale-panel="cut"' +
      (activeTab === "cut" ? "" : " hidden") +
      ">" +
      '<div class="wsc-scale-meta"><span class="wsc-scale-label">Cut Grade (Good &rarr; Ideal) ' +
      buildInfoTip("cut", cutNote) +
      "</span></div>" +
      '<div class="wsc-scale-seg wsc-scale-grid--4" data-wsc-scale-group="cut">' +
      cutScale
        .map(function (ct) {
          var isStone = ct.toLowerCase() === curCut.toLowerCase();
          return (
            '<button type="button" class="wsc-scale-cell' +
            (isStone ? " is-active is-stone" : "") +
            '" data-wsc-scale-btn="cut" data-wsc-scale-val="' +
            esc(ct) +
            '"' +
            (isStone ? ' data-wsc-scale-default="1"' : "") +
            ">" +
            esc(ct) +
            "</button>"
          );
        })
        .join("") +
      "</div></div>" +
      "</div>"
    );
  }

  function wire4CsScale(host) {
    var card = host ? host.querySelector("[data-wsc-4cs-card]") : null;
    if (!card) return;
    var tabBtns = host.querySelectorAll("[data-wsc-c-tab]");
    tabBtns.forEach(function (tabBtn) {
      tabBtn.addEventListener("click", function () {
        var target = tabBtn.getAttribute("data-wsc-c-tab");
        if (!target) return;
        tabBtns.forEach(function (b) {
          var active = b === tabBtn;
          b.classList.toggle("is-active", active);
          b.setAttribute("aria-pressed", active ? "true" : "false");
        });
        card
          .querySelectorAll("[data-wsc-scale-panel]")
          .forEach(function (panel) {
            var match = panel.getAttribute("data-wsc-scale-panel") === target;
            panel.hidden = !match;
            panel.classList.toggle("is-open", match);
          });
      });
    });

    card.querySelectorAll("[data-wsc-scale-btn]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var group = btn.getAttribute("data-wsc-scale-btn");
        var val = btn.getAttribute("data-wsc-scale-val") || "";
        var wrap = card.querySelector('[data-wsc-scale-group="' + group + '"]');
        if (wrap) {
          wrap.querySelectorAll("[data-wsc-scale-btn]").forEach(function (b) {
            b.classList.toggle("is-active", b === btn);
          });
        }
        var noteEl = card.querySelector(
          '[data-wsc-scale-note="' + group + '"]',
        );
        if (noteEl && GRADE_NOTES[group] && GRADE_NOTES[group][val]) {
          noteEl.textContent = GRADE_NOTES[group][val];
        }
      });
    });
  }

  function recordRecentDiamond(diamond) {
    if (!diamond || !diamond.id) return;
    var list = readStorage(RECENT_DIAMONDS_KEY, []);
    if (!Array.isArray(list)) list = [];
    var sid = String(diamond.id);
    var entry = {
      id: sid,
      title: diamond.title || "",
      shape: diamond.shape || "",
      carats: diamond.carats,
      color: diamond.color || diamond.colore || "",
      clarity: diamond.clarity || "",
      cut: diamond.cut || "",
      price: diamond.price,
      image: diamond.image || "",
      video: diamond.video || "",
      report: diamond.report || diamond.lab || "",
    };
    list = list.filter(function (x) {
      return x && String(x.id) !== sid;
    });
    list.unshift(entry);
    writeStorage(RECENT_DIAMONDS_KEY, list.slice(0, 8));
  }

  function getRecentDiamonds(excludeId) {
    var list = readStorage(RECENT_DIAMONDS_KEY, []);
    if (!Array.isArray(list)) return [];
    var ex = excludeId ? String(excludeId) : "";
    return list
      .filter(function (x) {
        return x && x.id && String(x.id) !== ex;
      })
      .slice(0, 4);
  }

  function buildRecCardHtml(d) {
    var selectedId = getSelectedDiamondId();
    var wishlist = getWishlistSet();
    var showCompare = cu.showCompareOnCards === true;
    var sid = String(d.id);
    var isSelected = Boolean(selectedId && sid === selectedId);
    var isWish = wishlist.has(sid);
    var isComp = showCompare && isInCompare(sid);
    var specParts = [
      d.gemType,
      d.intensity,
      d.color || d.colore,
      d.clarity,
      d.cut,
    ].filter(Boolean);
    if (!specParts.length && (d.shape || d.category))
      specParts = [d.shape || d.category];
    var specHtml = esc(specParts.join(" · "));
    var certText = (d.certificate || d.report || d.lab || "Lab") + " Certified";

    return (
      '<article class="wsc-lcard' +
      (isSelected ? " is-selected" : "") +
      '" data-wsc-open="' +
      esc(d.id) +
      '">' +
      '<div class="wsc-lcard-media">' +
      '<div class="wsc-lcard-icons">' +
      '<button type="button" class="wsc-icon-circle' +
      (isWish ? " is-wish" : "") +
      '" data-wsc-wish="' +
      esc(d.id) +
      '" aria-label="Wishlist">' +
      iconHeart(isWish) +
      "</button>" +
      "</div>" +
      '<div class="wsc-lcard-visual">' +
      (d.isSample
        ? '<span class="wsc-lcard-badge is-sample">Sample</span>'
        : d.certificate || d.reportNo
          ? '<span class="wsc-lcard-badge">Verified</span>'
          : "") +
      renderStoneVisual(d, "wsc-lcard-img", "wsc-diamond-svg--card") +
      "</div>" +
      '<button type="button" class="wsc-icon-circle wsc-lcard-quick" data-wsc-quick="' +
      esc(d.id) +
      '" title="Quick view" aria-label="Quick view diamond details">' +
      ICON_EYE +
      "</button></div>" +
      '<div class="wsc-lcard-body">' +
      '<div class="wsc-lcard-title-row">' +
      '<h3 class="wsc-lcard-title">' +
      esc(d.title || (d.shape ? d.shape + " Diamond" : "Certified Diamond")) +
      "</h3>" +
      (showCompare
        ? '<button type="button" class="wsc-icon-circle wsc-lcard-compare' +
          (isComp ? " is-comp" : "") +
          '" data-wsc-compare="' +
          esc(d.id) +
          '" title="Compare" aria-label="Compare">' +
          ICON_COMPARE +
          "</button>"
        : "") +
      "</div>" +
      '<div class="wsc-lcard-specs">' +
      specHtml +
      "</div>" +
      '<div class="wsc-lcard-cert">' +
      ICON_SHIELD +
      "<span>" +
      esc(certText) +
      "</span></div>" +
      '<div class="wsc-lcard-price-row">' +
      '<strong class="wsc-lcard-price">' +
      esc(formatMoney(d.price)) +
      "</strong>" +
      '<div class="wsc-lcard-actions">' +
      '<button type="button" class="wsc-icon-circle wsc-lcard-cart" data-wsc-cart-direct="' +
      esc(d.id) +
      '" aria-label="Add Diamond Directly to Cart">' +
      '<span class="wsc-btn-pill-text">Add to Cart</span>' +
      ICON_CART +
      "</button>" +
      '<button type="button" class="wsc-lcard-choose' +
      (isSelected ? " is-selected" : "") +
      '" data-wsc-choose="' +
      esc(d.id) +
      '" aria-label="' +
      (isSelected ? "Selected — Choose Setting" : "Choose Setting") +
      '">' +
      '<span class="wsc-btn-pill-text">' +
      (isSelected ? "Selected" : "Choose Setting") +
      "</span>" +
      (isSelected ? ICON_DIAMOND : ICON_PLUS) +
      "</button></div></div></div></article>"
    );
  }

  function wireRecCardClicks(container, itemMap, inPopup) {
    if (!container) return;
    wireImageFallbacks(container);
    container.querySelectorAll("[data-wsc-wish]").forEach(function (btn) {
      btn.addEventListener("click", function (e) {
        e.stopPropagation();
        var id = btn.getAttribute("data-wsc-wish");
        if (!id) return;
        var added = toggleWishlistId(id);
        btn.classList.toggle("is-wish", added);
        btn.innerHTML = iconHeart(added);
      });
    });
    container.querySelectorAll("[data-wsc-compare]").forEach(function (btn) {
      btn.addEventListener("click", function (e) {
        e.stopPropagation();
        var id = btn.getAttribute("data-wsc-compare");
        var stone = id ? itemMap[id] : null;
        if (!stone) return;
        toggleCompareStone(stone);
        btn.classList.toggle("is-comp", isInCompare(id));
      });
    });
    container.querySelectorAll("[data-wsc-quick]").forEach(function (btn) {
      btn.addEventListener("click", function (e) {
        e.stopPropagation();
        var id = btn.getAttribute("data-wsc-quick");
        var stone = id ? itemMap[id] : null;
        if (stone) openDiamondQuickView(stone);
      });
    });
    container.querySelectorAll("[data-wsc-cart-direct]").forEach(function (btn) {
      btn.addEventListener("click", function (e) {
        e.stopPropagation();
        var id = btn.getAttribute("data-wsc-cart-direct");
        var stone = id ? itemMap[id] : null;
        if (stone) runDirectAddToCart(btn, stone);
      });
    });
    container.querySelectorAll("[data-wsc-choose]").forEach(function (btn) {
      btn.addEventListener("click", function (e) {
        e.stopPropagation();
        var id = btn.getAttribute("data-wsc-choose");
        var stone = id ? itemMap[id] : null;
        if (stone && window.WscByor) window.WscByor.chooseDiamond(stone);
      });
    });
    container.querySelectorAll("[data-wsc-open]").forEach(function (card) {
      card.addEventListener("click", function () {
        var id = card.getAttribute("data-wsc-open");
        var stone = id ? itemMap[id] : null;
        if (!stone) return;
        if (
          window.WscByor &&
          typeof window.WscByor.savePreviewDiamond === "function"
        ) {
          window.WscByor.savePreviewDiamond(stone);
        }
        if (inPopup) {
          openDiamondQuickView(stone);
        } else {
          window.location.href = detailUrlFor(stone.id, cfg.pageType);
        }
      });
    });
  }

  function wirePdpRecommendations(host, diamond, inPopup) {
    if (!host || !diamond) return;
    if (!inPopup && cu.showRecentlyViewed !== false) {
      var recentSlot = host.querySelector("#wsc-pdp-recent-slot");
      var recentItems = getRecentDiamonds(diamond.id);
      if (recentSlot && recentItems.length) {
        var recentMap = {};
        recentItems.forEach(function (it) {
          recentMap[String(it.id)] = it;
        });
        recentSlot.innerHTML =
          '<section class="wsc-pdp-dossier wsc-pdp-rec-section">' +
          '<div class="wsc-dossier-head">' +
          '<div><span class="wsc-dossier-eyebrow">Your History</span><h2 class="wsc-dossier-title">Recently Viewed Diamonds</h2></div>' +
          "</div>" +
          '<div class="wsc-grid wsc-pdp-rec-grid">' +
          recentItems.map(buildRecCardHtml).join("") +
          "</div></section>";
        wireRecCardClicks(recentSlot, recentMap, inPopup);
      }
    }

    var recentBuysSlot =
      !inPopup && cu.showRecentActivity !== false
        ? host.querySelector("#wsc-pdp-recent-buys-slot")
        : null;
    if (recentBuysSlot) {
      var rbParams = new URLSearchParams();
      rbParams.set("mode", "recentActivity");
      if (cfg.shop) rbParams.set("shop", cfg.shop);
      if (diamond.id) rbParams.set("excludeId", String(diamond.id));
      var rbApiBase = (cfg.appUrl || "").replace(/\/+$/, "");
      fetch(rbApiBase + "/api/diamonds?" + rbParams.toString())
        .then(function (r) {
          return r.json();
        })
        .then(function (data) {
          if (!recentBuysSlot.isConnected) return;
          var list =
            (data &&
              data.ok &&
              Array.isArray(data.diamonds) &&
              data.diamonds) ||
            [];
          if (!list.length) return;
          var rbMap = {};
          list.forEach(function (it) {
            rbMap[String(it.id)] = it;
          });
          recentBuysSlot.innerHTML = "";
        })
        .catch(function () {
          /* ignore recent activity fetch errors */
        });
    }

    var simSlot =
      cu.showSimilarDiamonds !== false
        ? host.querySelector("#wsc-pdp-similar-slot")
        : null;
    if (!simSlot) return;
    var backInfo = resolveBackUrl();
    var shapeLabel = diamond.shape ? String(diamond.shape) : "";

    function renderSimilar(items) {
      if (!simSlot.isConnected) return;
      var curId = String(diamond.id || "");
      var targetPrice = Number(diamond.price || 0);
      var targetCarat = Number(diamond.carats || 0);
      var filtered = (items || [])
        .filter(function (x) {
          return x && x.id && String(x.id) !== curId;
        })
        .sort(function (a, b) {
          var da =
            Math.abs(Number(a.carats || 0) - targetCarat) * 1000 +
            Math.abs(Number(a.price || 0) - targetPrice) / 100;
          var db =
            Math.abs(Number(b.carats || 0) - targetCarat) * 1000 +
            Math.abs(Number(b.price || 0) - targetPrice) / 100;
          return da - db;
        })
        .slice(0, 4);
      if (!filtered.length) {
        simSlot.innerHTML = "";
        return;
      }
      var simMap = {};
      filtered.forEach(function (it) {
        simMap[String(it.id)] = it;
      });
      simSlot.innerHTML =
        '<section class="wsc-pdp-dossier wsc-pdp-rec-section">' +
        '<div class="wsc-dossier-head">' +
        '<div><h2 class="wsc-dossier-title">Similar Diamonds</h2></div>' +
        "</div>" +
        '<div class="wsc-grid wsc-pdp-rec-grid">' +
        filtered.map(buildRecCardHtml).join("") +
        "</div></section>";
      wireRecCardClicks(simSlot, simMap, inPopup);
    }

    if (
      lastData &&
      Array.isArray(lastData.diamonds) &&
      lastData.diamonds.length > 1
    ) {
      var localMatches = lastData.diamonds.filter(function (x) {
        return (
          x &&
          String(x.id) !== String(diamond.id || "") &&
          (!shapeLabel ||
            String(x.shape || "").toLowerCase() === shapeLabel.toLowerCase())
        );
      });
      if (localMatches.length >= 2) {
        renderSimilar(localMatches);
        return;
      }
    }

    var params = new URLSearchParams();
    if (cfg.shop) params.set("shop", cfg.shop);
    params.set("type", cfg.pageType);
    params.set("limit", "10");
    if (shapeLabel) params.set("shape", shapeLabel);
    var cNum = Number(diamond.carats || 0);
    if (cNum > 0) {
      params.set(
        "minCarat",
        String(Math.max(0.1, Number((cNum - 0.35).toFixed(2)))),
      );
      params.set("maxCarat", String(Number((cNum + 0.35).toFixed(2))));
    }
    var apiBase = (cfg.appUrl || "").replace(/\/+$/, "");
    fetch(apiBase + "/api/diamonds?" + params.toString())
      .then(function (r) {
        return r.json();
      })
      .then(function (data) {
        var list = (data && data.diamonds) || [];
        var others = list.filter(function (x) {
          return x && String(x.id) !== String(diamond.id || "");
        });
        if (others.length >= 2 || !shapeLabel) {
          renderSimilar(others);
          return null;
        }
        var fallbackParams = new URLSearchParams();
        if (cfg.shop) fallbackParams.set("shop", cfg.shop);
        fallbackParams.set("type", cfg.pageType);
        fallbackParams.set("limit", "8");
        fallbackParams.set("shape", shapeLabel);
        return fetch(apiBase + "/api/diamonds?" + fallbackParams.toString())
          .then(function (r2) {
            return r2.json();
          })
          .then(function (d2) {
            renderSimilar((d2 && d2.diamonds) || others);
          });
      })
      .catch(function () {
        /* ignore recommendation fetch errors */
      });
  }

  function buildDossierHighlightsHtml(diamond, certLabel) {
    var cutTxt = diamond.cut ? String(diamond.cut) : "Certified";
    var tableTxt =
      diamond.table != null && diamond.table !== "" ? diamond.table + "%" : "";
    var depthTxt =
      diamond.depth != null && diamond.depth !== "" ? diamond.depth + "%" : "";
    var propDesc =
      tableTxt && depthTxt
        ? cutTxt +
          " cut with " +
          tableTxt +
          " table and " +
          depthTxt +
          " depth for strong light return."
        : cutTxt + " cut proportions curated for balanced brilliance and fire.";

    var pol = diamond.polish ? String(diamond.polish) : "Verified";
    var sym = diamond.symmetry ? String(diamond.symmetry) : "Verified";
    var ratioTxt = diamond.ratio ? " (" + diamond.ratio + " L/W ratio)" : "";
    var finishDesc =
      pol +
      " polish and " +
      sym +
      " symmetry" +
      ratioTxt +
      " for crisp facet alignment.";

    var repNo = diamond.reportNo || diamond.ReportNo || "";
    var fluorTxt = diamond.fluorescence
      ? String(diamond.fluorescence) + " fluorescence"
      : "verified lab grading";
    var originLabel =
      cfg.pageType === "lab"
        ? "Lab-Grown"
        : cfg.pageType === "gemstone"
          ? "Gemstone"
          : "Natural";
    var certDesc =
      certLabel +
      "-certified " +
      originLabel.toLowerCase() +
      " stone" +
      (repNo ? " (#" + repNo + ")" : "") +
      " with " +
      fluorTxt.toLowerCase() +
      ".";

    return (
      '<div class="wsc-dossier-highlights">' +
      [
        { title: "Light Return & Cut", desc: propDesc, icon: ICON_DIAMOND },
        { title: "Symmetry & Finish", desc: finishDesc, icon: ICON_AWARD },
        { title: "Certification & Origin", desc: certDesc, icon: ICON_SHIELD },
      ]
        .map(function (c) {
          return (
            '<div class="wsc-highlight-card">' +
            '<div class="wsc-highlight-head">' +
            '<span class="wsc-highlight-ico">' +
            c.icon +
            "</span>" +
            "<strong>" +
            esc(c.title) +
            "</strong>" +
            "</div>" +
            "<p>" +
            esc(c.desc) +
            "</p>" +
            "</div>"
          );
        })
        .join("") +
      "</div>"
    );
  }

  // Shown on every store, so answers may only state facts about the stone or how
  // the builder works — never shipping, return or warranty promises.
  function buildPdpFaqHtml(diamond, certLabel) {
    var clarity = String(diamond.clarity || "")
      .trim()
      .toUpperCase();
    var eyeClean =
      ["FL", "IF", "VVS1", "VVS2", "VS1", "VS2"].indexOf(clarity) !== -1;
    var clarityAnswer = clarity
      ? eyeClean
        ? "Usually, yes. At " +
          clarity +
          " clarity, inclusions are typically not visible to the naked eye at normal wearing distance."
        : "At " +
          clarity +
          " clarity, minor inclusions may be visible upon close inspection. Use the 360° HD view above to inspect exact placement."
      : "Use the 360° HD inspection viewer above to examine clarity and facet reflections from every angle.";

    var repNo = diamond.reportNo || diamond.ReportNo || "";
    var faqs = [
      {
        q: clarity
          ? "Is this " + clarity + " diamond eye-clean?"
          : "How can I inspect this stone's quality?",
        a: clarityAnswer,
      },
      {
        q: "How does pairing this stone with a ring setting work?",
        a: 'Click "Select This Diamond" above to lock this stone into your Ring Builder, then choose your setting style and metal.',
      },
      ...(diamond.certificate && !/^none$/i.test(diamond.certificate)
        ? [
            {
              q: "Is this diamond certified?",
              a:
                "Yes. It is graded by " +
                certLabel +
                (repNo ? " (report " + repNo + ")" : "") +
                ".",
            },
          ]
        : []),
    ];

    return (
      '<section class="wsc-pdp-dossier wsc-pdp-faq">' +
      '<div class="wsc-dossier-head">' +
      '<div><span class="wsc-dossier-eyebrow">Buyer Guide</span><h2 class="wsc-dossier-title">Frequently Asked Questions</h2></div>' +
      '<a class="wsc-dossier-link" href="/pages/contact">Contact Us &rarr;</a>' +
      "</div>" +
      '<div class="wsc-faq-list">' +
      faqs
        .map(function (item) {
          return (
            '<details class="wsc-faq-item">' +
            '<summary class="wsc-faq-q"><span>' +
            esc(item.q) +
            '</span><span class="wsc-faq-plus" aria-hidden="true">+</span></summary>' +
            '<div class="wsc-faq-a">' +
            esc(item.a) +
            "</div>" +
            "</details>"
          );
        })
        .join("") +
      "</div></section>"
    );
  }

  function buildPdpBottomCtaHtml(diamond, isSelected) {
    var label = diamond.carats
      ? diamond.carats + " ct " + (diamond.shape || "Diamond")
      : diamond.title || "This Diamond";
    return (
      '<section class="wsc-pdp-bottom-cta">' +
      '<div class="wsc-bottom-cta-copy">' +
      '<span class="wsc-dossier-eyebrow">Build Your Ring</span>' +
      "<h3>Ready to pair " +
      esc(label) +
      " with a setting?</h3>" +
      '<div class="wsc-bottom-steps">' +
      '<span class="is-done">1. Select Diamond</span>' +
      "<span>&rarr;</span>" +
      "<span>2. Choose Setting</span>" +
      "<span>&rarr;</span>" +
      "<span>3. Review Ring</span>" +
      "</div></div>" +
      '<button type="button" class="wsc-choose-btn' +
      (isSelected ? " wsc-choose-btn--selected" : "") +
      '" id="wsc-bottom-choose-btn">' +
      (isSelected
        ? "Continue Pairing Setting &rarr;"
        : "Select This Diamond &rarr;") +
      "</button></section>"
    );
  }

  function activateDetailMediaStage(host, diamond) {
    if (typeof active3DCleanup === "function") {
      active3DCleanup();
      active3DCleanup = null;
    }
    var mediaCol = host ? host.querySelector(".wsc-pdp-media-col") : null;
    if (mediaCol) wireImageFallbacks(mediaCol);
    else wireImageFallbacks(host);

    var activeTab = uiState.pdpTab || "hd";
    if (activeTab === "hand") {
      wireOnHandStage(diamond, host);
    } else if (activeTab === "structure" && window.WscDiamondStructure) {
      var structHost = host.querySelector("#wsc-pdp-struct-host");
      var mountStructureView = function () {
        if (!structHost) return;
        if (typeof active3DCleanup === "function") {
          try {
            active3DCleanup();
          } catch (_) {}
          active3DCleanup = null;
        }
        var curMode =
          uiState.structMode ||
          (cu.diamondStructureView === "2d" ? "2d" : "3d");
        var cur2dView = uiState.struct2dView === "side" ? "side" : "top";
        var subBar = host.querySelector("[data-wsc-struct-2d-bar]");
        if (subBar) subBar.hidden = curMode !== "2d";
        host.querySelectorAll("[data-wsc-struct-mode]").forEach(function (b) {
          b.classList.toggle(
            "is-active",
            b.getAttribute("data-wsc-struct-mode") === curMode,
          );
        });
        host
          .querySelectorAll("[data-wsc-struct-2d-view]")
          .forEach(function (b) {
            b.classList.toggle(
              "is-active",
              b.getAttribute("data-wsc-struct-2d-view") === cur2dView,
            );
          });
        if (
          curMode === "2d" &&
          typeof window.WscDiamondStructure.mount2DStage === "function"
        ) {
          active3DCleanup = window.WscDiamondStructure.mount2DStage(
            structHost,
            diamond,
            {
              view: cur2dView,
              style: cu.diamond2dStyle || "blueprint",
            },
          );
        } else if (
          typeof window.WscDiamondStructure.mount3DStage === "function"
        ) {
          active3DCleanup = window.WscDiamondStructure.mount3DStage(
            structHost,
            diamond,
            {
              style: cu.diamond3dStyle || "crystal",
            },
          );
        }
      };
      mountStructureView();
      host.querySelectorAll("[data-wsc-struct-mode]").forEach(function (btn) {
        btn.addEventListener("click", function (e) {
          e.stopPropagation();
          var m = btn.getAttribute("data-wsc-struct-mode");
          if (!m) return;
          uiState.structMode = m;
          mountStructureView();
        });
      });
      host
        .querySelectorAll("[data-wsc-struct-2d-view]")
        .forEach(function (btn) {
          btn.addEventListener("click", function (e) {
            e.stopPropagation();
            var v = btn.getAttribute("data-wsc-struct-2d-view");
            if (!v) return;
            uiState.struct2dView = v;
            mountStructureView();
          });
        });
    }

    host.querySelectorAll("[data-wsc-stage-switch]").forEach(function (swBtn) {
      swBtn.addEventListener("click", function (e) {
        e.stopPropagation();
        var nextTab = swBtn.getAttribute("data-wsc-stage-switch");
        if (!nextTab) return;
        uiState.pdpTab = nextTab;
        swapDetailMediaStage(host, diamond);
      });
    });
  }

  function swapDetailMediaStage(host, diamond) {
    var mediaCol = host ? host.querySelector(".wsc-pdp-media-col") : null;
    if (!mediaCol) {
      renderDetailView(diamond, false);
      return;
    }
    var currentStage = mediaCol.querySelector(".wsc-pdp-stage");
    if (!currentStage) {
      renderDetailView(diamond, false);
      return;
    }
    var tmp = document.createElement("div");
    tmp.innerHTML = renderDetailStageHtml(diamond);
    var nextStage = tmp.firstElementChild;
    if (!nextStage) {
      renderDetailView(diamond, false);
      return;
    }
    currentStage.replaceWith(nextStage);
    var activeTab = uiState.pdpTab || "hd";
    var railTab = activeTab === "video360" ? "hd" : activeTab;
    mediaCol.querySelectorAll("[data-wsc-pdp-tab]").forEach(function (btn) {
      btn.classList.toggle(
        "is-active",
        btn.getAttribute("data-wsc-pdp-tab") === railTab,
      );
    });
    activateDetailMediaStage(host, diamond);
    wire4CsScale(host);
  }

  function addBusinessDaysLocal(startDate, daysToAdd) {
    var date = new Date(startDate.getTime());
    var remaining = Math.max(0, Math.round(Number(daysToAdd) || 0));
    while (remaining > 0) {
      date.setDate(date.getDate() + 1);
      var day = date.getDay();
      if (day !== 0 && day !== 6) remaining -= 1;
    }
    return date;
  }

  function getDeliveryLabel(diamond) {
    if (
      window.WscByor &&
      typeof window.WscByor.getDetailDeliveryLabel === "function"
    ) {
      return window.WscByor.getDetailDeliveryLabel(diamond);
    }
    var raw =
      diamond &&
      (diamond.deliveryDays != null
        ? diamond.deliveryDays
        : diamond.maxDeliveryDays);
    var n = Number(raw);
    var safe = Number.isFinite(n) && n >= 1 ? Math.round(n) : 10;
    var est = addBusinessDaysLocal(new Date(), safe).toLocaleDateString(
      "en-US",
      {
        weekday: "short",
        month: "short",
        day: "numeric",
      },
    );
    return (
      "Ships in " +
      safe +
      " business " +
      (safe === 1 ? "day" : "days") +
      " (est. " +
      est +
      ")"
    );
  }

  var ICON_SHIP_TRUCK =
    '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex-shrink:0;">' +
    '<rect x="1" y="3" width="15" height="13" rx="1"></rect>' +
    '<polygon points="16 8 20 8 23 11 23 16 16 16 16 8"></polygon>' +
    '<circle cx="5.5" cy="18.5" r="2.5"></circle>' +
    '<circle cx="18.5" cy="18.5" r="2.5"></circle>' +
    "</svg>";

  function renderDetailView(diamond, isHydrating, targetEl) {
    cu = getCustomization();
    if (typeof active3DCleanup === "function") {
      active3DCleanup();
      active3DCleanup = null;
    }
    var host = targetEl || detailHost || root;
    detailHost = host;
    var inPopup = host !== root;
    var selectedId = getSelectedDiamondId();
    var isSelected = Boolean(selectedId && String(diamond.id) === selectedId);
    var backInfo = resolveBackUrl();
    var backMeta =
      Filters.CATEGORY_CONFIGS[backInfo.key] ||
      Filters.CATEGORY_CONFIGS.natural;
    var allow3D = cu.enable3DViewer !== false;
    var showCompare = cu.showCompareOnCards === true;
    var activeTab = uiState.pdpTab || "hd";
    var isWish = getWishlistSet().has(String(diamond.id));
    var isComp = showCompare && isInCompare(diamond.id);
    var monthly = Math.max(1, Math.round(Number(diamond.price || 0) / 12));
    var certLabel = diamond.certificate || "Lab";

    var dossierSpecs = [
      ["Shape", diamond.shape || "—"],
      ["Carat Weight", diamond.carats != null ? diamond.carats + " ct" : "—"],
      ...(diamond.gemType ? [["Gem Type", diamond.gemType]] : []),
      ...(diamond.intensity ? [["Color Intensity", diamond.intensity]] : []),
      ...(diamond.colorShade ? [["Color Shade", diamond.colorShade]] : []),
      ["Color Grade", diamond.color || diamond.colore || "—"],
      ["Clarity Grade", diamond.clarity || "—"],
      ["Cut Grade", diamond.cut || "—"],
      ["Polish", diamond.polish || diamond.pol || "—"],
      ["Symmetry", diamond.symmetry || diamond.symm || "—"],
      ["Fluorescence", diamond.fluorescence || diamond.flo || "—"],
      ...(diamond.treatment ? [["Treatment", diamond.treatment]] : []),
      ["Table %", diamond.table != null ? diamond.table + "%" : "—"],
      ["Depth %", diamond.depth != null ? diamond.depth + "%" : "—"],
      ["Length / Width Ratio", diamond.lwRatio || "—"],
      ["Measurements", diamond.measurement || "—"],
      ["Girdle", diamond.girdle || "—"],
      ["Culet", diamond.culet || "—"],
      [
        "Certificate #",
        [diamond.certificate, diamond.reportNo || diamond.ReportNo]
          .filter(Boolean)
          .join(" ") || "—",
      ],
      ["Category", diamond.category || "Certified Stone"],
    ];

    var railItems = [];
    var certUpper = String(certLabel || "")
      .trim()
      .toUpperCase();
    var certFileMap = {
      GIA: "detail-cert-gia.svg",
      IGI: "detail-cert-igi.svg",
      GCAL: "detail-cert-gcal.svg",
    };
    var certLogoUrl = certFileMap[certUpper]
      ? resolveExtAssetUrl(certFileMap[certUpper])
      : "";
    var certInnerHtml = certLogoUrl
      ? '<img class="wsc-rail-cert-logo" src="' +
        esc(certLogoUrl) +
        '" alt="' +
        esc(certLabel) +
        '" loading="lazy" />'
      : '<span class="wsc-rail-cert-badge">' + esc(certLabel) + "</span>";

    railItems.push(
      '<button type="button" class="wsc-rail-item wsc-rail-item--photo' +
        (activeTab === "hd" || activeTab === "video360" ? " is-active" : "") +
        '" data-wsc-pdp-tab="hd" title="Photo" aria-label="Photo">' +
        '<div class="wsc-rail-thumb">' +
        renderStoneVisual(diamond, "wsc-rail-img", "wsc-rail-svg") +
        "</div>" +
        "</button>",
      '<button type="button" class="wsc-rail-item wsc-rail-item--photo' +
        (activeTab === "hand" ? " is-active" : "") +
        '" data-wsc-pdp-tab="hand" title="View Size (On-Hand)" aria-label="View Size (On-Hand)">' +
        '<div class="wsc-rail-thumb wsc-rail-thumb--hand">' +
        '<img class="wsc-rail-hand-img" src="' +
        esc(resolveHandSkinUrl("detail-onhand-model.png", "")) +
        '" alt="" loading="lazy" />' +
        '<span class="wsc-rail-hand-ring" aria-hidden="true"></span>' +
        "</div>" +
        "</button>",
    );
    var structSupported = Boolean(
      allow3D &&
      window.WscDiamondStructure &&
      window.WscDiamondStructure.isSupportedForStone(diamond),
    );
    if (structSupported) {
      railItems.push(
        '<button type="button" class="wsc-rail-item' +
          (activeTab === "structure" ? " is-active" : "") +
          '" data-wsc-pdp-tab="structure" title="2D / 3D Structure" aria-label="2D / 3D Structure">' +
          '<svg class="wsc-rail-icon" viewBox="0 0 36 28" fill="none" stroke="currentColor" stroke-width="1.15" stroke-linejoin="round" aria-hidden="true">' +
          '<polygon points="9,6 27,6 32,11.5 18,23 4,11.5" fill="#f8fafc"/>' +
          '<polygon points="9,6 27,6 24,11.5 12,11.5" fill="#e0e7ff" stroke="none"/>' +
          '<polygon points="9,6 27,6 32,11.5 18,23 4,11.5"/>' +
          '<line x1="4" y1="11.5" x2="32" y2="11.5"/>' +
          '<line x1="9" y1="6" x2="12" y2="11.5"/>' +
          '<line x1="27" y1="6" x2="24" y2="11.5"/>' +
          '<line x1="12" y1="11.5" x2="18" y2="23"/>' +
          '<line x1="24" y1="11.5" x2="18" y2="23"/>' +
          '<line x1="18" y1="11.5" x2="18" y2="23"/>' +
          "</svg>" +
          "</button>",
      );
    }

    railItems.push(
      '<button type="button" class="wsc-rail-item wsc-rail-item--cert" id="wsc-open-cert-btn" title="' +
        esc(certLabel) +
        ' Report" aria-label="' +
        esc(certLabel) +
        ' Report">' +
        '<div class="wsc-rail-cert-wrap">' +
        certInnerHtml +
        "</div>" +
        "</button>",
    );

    var fullPageUrl = inPopup ? detailUrlFor(diamond.id, cfg.pageType) : "";
    var topbarHtml = inPopup
      ? '<div class="wsc-pdp-topbar wsc-pdp-topbar--popup">' +
        '<strong class="wsc-quickview-heading">Diamond Details</strong>' +
        '<div class="wsc-pdp-top-actions">' +
        (isHydrating
          ? '<span class="wsc-filter-subtitle">Refreshing live details…</span>'
          : "") +
        (fullPageUrl
          ? '<a class="wsc-detail-back" href="' +
            esc(fullPageUrl) +
            '">View Full Page &rarr;</a>'
          : "") +
        '<button type="button" class="wsc-popup-close" data-wsc-quick-close="1" aria-label="Close">&times;</button>' +
        "</div></div>"
      : '<div class="wsc-pdp-topbar">' +
        '<div class="wsc-pdp-breadcrumb">' +
        '<a href="/">Home</a><span>/</span>' +
        '<a href="' +
        esc(backInfo.url) +
        '">' +
        esc(backMeta.title) +
        "</a><span>/</span>" +
        "<strong>" +
        esc(diamond.title || "Diamond Details") +
        "</strong>" +
        "</div>" +
        '<div class="wsc-pdp-top-actions">' +
        (isHydrating
          ? '<span class="wsc-filter-subtitle">Refreshing live details…</span>'
          : "") +
        '<a class="wsc-detail-back" href="' +
        esc(backInfo.url) +
        '">&larr; Back to All Diamonds</a>' +
        "</div></div>";

    var useSideRail = (cu.detailGalleryLayout || "side") !== "bottom";
    var mediaColumnHtml = useSideRail
      ? '<div class="wsc-pdp-gallery">' +
        '<div class="wsc-pdp-rail" role="tablist" aria-label="Diamond inspection views">' +
        railItems.join("") +
        "</div>" +
        '<div class="wsc-pdp-stage-col">' +
        renderDetailStageHtml(diamond) +
        "</div></div>"
      : '<div class="wsc-pdp-gallery wsc-pdp-gallery--bottom">' +
        '<div class="wsc-pdp-stage-col">' +
        renderDetailStageHtml(diamond) +
        "</div>" +
        '<div class="wsc-pdp-rail wsc-pdp-rail--bottom" role="tablist" aria-label="Diamond inspection views">' +
        railItems.join("") +
        "</div></div>";

    var showDetailExtras = !inPopup && cu.showDetailExtras !== false;
    var showSimilar = cu.showSimilarDiamonds !== false;
    var showRecent = !inPopup && cu.showRecentlyViewed !== false;
    var showRecentActivity = !inPopup && cu.showRecentActivity !== false;

    host.innerHTML =
      '<div class="wsc-pdp-wrap">' +
      topbarHtml +
      '<div class="wsc-pdp-hero">' +
      '<div class="wsc-pdp-media-col">' +
      mediaColumnHtml +
      "</div>" +
      '<div class="wsc-pdp-info">' +
      '<div class="wsc-pdp-meta-row">' +
      '<div class="wsc-pdp-meta-left">' +
      '<span class="wsc-cert-pill">' +
      ICON_SHIELD +
      " " +
      esc(certLabel) +
      " Certified</span>" +
      (diamond.stockId
        ? '<span class="wsc-sku-code">SKU: ' + esc(diamond.stockId) + "</span>"
        : "") +
      "</div>" +
      '<div class="wsc-pdp-icon-group">' +
      '<button type="button" class="wsc-icon-circle' +
      (isWish ? " is-wish" : "") +
      '" id="wsc-pdp-wish" aria-label="Wishlist">' +
      iconHeart(isWish) +
      "</button>" +
      (showCompare
        ? '<button type="button" class="wsc-icon-circle' +
          (isComp ? " is-comp" : "") +
          '" id="wsc-pdp-compare" aria-label="Compare">' +
          ICON_COMPARE +
          "</button>"
        : "") +
      "</div></div>" +
      "<div>" +
      '<h1 class="wsc-pdp-title">' +
      esc(diamond.title || "Diamond") +
      "</h1>" +
      '<div class="wsc-pdp-price-row">' +
      '<span class="wsc-pdp-price">' +
      esc(formatMoney(diamond.price)) +
      "</span>" +
      "" +
      (isSelected
        ? '<span class="wsc-detail-selected-pill">' +
          ICON_DIAMOND +
          " Selected for Ring</span>"
        : "") +
      "</div></div>" +
      (function () {
        var initial4CsTab = diamond.gemType ? "carat" : "color";
        return (
          '<div class="wsc-pdp-4cs-card" data-wsc-4cs-card>' +
          '<div class="wsc-pdp-quick-grid">' +
          [
            {
              key: "carat",
              lbl: "Carat",
              val: diamond.carats != null ? diamond.carats + " ct" : "—",
              sub: diamond.shape ? String(diamond.shape) : "",
            },
            diamond.gemType
              ? { key: "color", lbl: "Gem Type", val: diamond.gemType, sub: "" }
              : {
                  key: "color",
                  lbl: "Color",
                  val: diamond.color || diamond.colore || "—",
                  sub:
                    ["D", "E", "F"].indexOf(
                      String(diamond.color || "").toUpperCase(),
                    ) !== -1
                      ? "Colorless"
                      : ["G", "H", "I", "J"].indexOf(
                            String(diamond.color || "").toUpperCase(),
                          ) !== -1
                        ? "Near Colorless"
                        : "",
                },
            diamond.intensity
              ? {
                  key: "clarity",
                  lbl: "Intensity",
                  val: diamond.intensity,
                  sub: "",
                }
              : {
                  key: "clarity",
                  lbl: "Clarity",
                  val: diamond.clarity || "—",
                  sub:
                    ["FL", "IF", "VVS1", "VVS2", "VS1", "VS2"].indexOf(
                      String(diamond.clarity || "").toUpperCase(),
                    ) !== -1
                      ? "Eye-Clean"
                      : "",
                },
            diamond.gemType
              ? {
                  key: "cut",
                  lbl: "Color",
                  val: diamond.color || diamond.colore || "—",
                  sub: "",
                }
              : {
                  key: "cut",
                  lbl: "Cut",
                  val: diamond.cut || "—",
                  sub:
                    String(diamond.cut || "").toLowerCase() === "ideal"
                      ? "Top 3%"
                      : "",
                },
          ]
            .map(function (box) {
              var isAct = box.key === initial4CsTab;
              return (
                '<button type="button" class="wsc-pdp-quick-box' +
                (isAct ? " is-active" : "") +
                '" data-wsc-c-tab="' +
                esc(box.key) +
                '" aria-pressed="' +
                (isAct ? "true" : "false") +
                '">' +
                '<span class="wsc-quick-lbl">' +
                esc(box.lbl) +
                "</span>" +
                '<strong class="wsc-quick-val">' +
                esc(box.val) +
                "</strong>" +
                "</button>"
              );
            })
            .join("") +
          "</div>" +
          build4CsScaleHtml(diamond, initial4CsTab) +
          "</div>"
        );
      })() +
      '<div class="wsc-pdp-cta-stack">' +
      '<div style="display:flex;align-items:stretch;gap:10px;width:100%;">' +
      '<button type="button" class="wsc-choose-btn' +
      (isSelected ? " wsc-choose-btn--selected" : "") +
      '" id="wsc-choose-diamond-btn" title="Choose The Setting" style="flex:4 1 0;display:inline-flex;align-items:center;justify-content:center;gap:8px;">' +
      ICON_PLUS +
      "<span>" +
      (isSelected
        ? "Selected — Continue Pairing Setting &rarr;"
        : "Select This Diamond") +
      "</span></button>" +
      '<button type="button" class="wsc-btn-outline-full" id="wsc-pdp-cart-direct-btn" title="Add Diamond Directly to Cart" style="flex:1 1 0;min-width:96px;margin:0;display:inline-flex;align-items:center;justify-content:center;gap:6px;white-space:nowrap;">' +
      ICON_CART +
      "<span>Add</span></button>" +
      "</div>" +
      '<div id="wsc-detail-cart-status"></div>' +
      (cu.showDeliveryDate === true
        ? (function () {
            var rawDays =
              diamond &&
              (diamond.deliveryDays != null
                ? diamond.deliveryDays
                : diamond.maxDeliveryDays);
            var safeDays = Number(rawDays);
            var days =
              Number.isFinite(safeDays) && safeDays >= 1
                ? Math.round(safeDays)
                : 10;
            var est = addBusinessDaysLocal(new Date(), days).toLocaleDateString(
              "en-US",
              {
                weekday: "short",
                month: "short",
                day: "numeric",
                year: "numeric",
              },
            );
            return (
              '<div class="wsc-pdp-delivery" style="margin-top:12px;padding:11px 14px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;font-size:12.5px;color:#1e293b;">' +
              '<div style="display:flex;align-items:center;gap:7px;">' +
              ICON_SHIP_TRUCK +
              "<span>Est. delivery by <strong>" +
              esc(est) +
              "</strong> &middot; " +
              esc(days) +
              " business " +
              (days === 1 ? "day" : "days") +
              "</span></div>" +
              '<div style="margin-top:4px;font-size:11.5px;color:#64748b;">' +
              "Free insured shipping &middot; Certified authenticity" +
              "</div></div>"
            );
          })()
        : "") +
      "</div>" +
      "</div></div>" +
      '<section class="wsc-pdp-dossier">' +
      '<div class="wsc-dossier-head">' +
      '<div><h2 class="wsc-dossier-title">Technical Specifications</h2></div></div>' +
      '<div class="wsc-dossier-grid">' +
      dossierSpecs
        .map(function (pair, idx) {
          var zebra = Math.floor(idx / 2) % 2 === 1 ? " is-alt" : "";
          return (
            '<div class="wsc-dossier-row' +
            zebra +
            '"><span>' +
            esc(pair[0]) +
            "</span><strong>" +
            esc(pair[1]) +
            "</strong></div>"
          );
        })
        .join("") +
      "</div></section>" +
      (showSimilar ? '<div id="wsc-pdp-similar-slot"></div>' : "") +
      (showRecent ? '<div id="wsc-pdp-recent-slot"></div>' : "") +
      (showRecentActivity ? '<div id="wsc-pdp-recent-buys-slot"></div>' : "") +
      (showDetailExtras ? buildPdpFaqHtml(diamond, certLabel) : "") +
      (showDetailExtras ? buildPdpBottomCtaHtml(diamond, isSelected) : "") +
      "</div>";

    activateDetailMediaStage(host, diamond);
    wire4CsScale(host);
    if (!inPopup && !isHydrating) recordRecentDiamond(diamond);
    wirePdpRecommendations(host, diamond, inPopup);
    var bottomChooseBtn = host.querySelector("#wsc-bottom-choose-btn");
    if (bottomChooseBtn) {
      bottomChooseBtn.addEventListener("click", function () {
        var mainChoose = host.querySelector("#wsc-choose-diamond-btn");
        if (mainChoose) mainChoose.click();
      });
    }

    var galleryEl = host.querySelector(".wsc-pdp-gallery");
    if (galleryEl) {
      galleryEl.addEventListener("click", function (e) {
        var tabBtn =
          e.target && e.target.closest
            ? e.target.closest("[data-wsc-pdp-tab]")
            : null;
        if (tabBtn) {
          var nextTab = tabBtn.getAttribute("data-wsc-pdp-tab");
          if (!nextTab || nextTab === uiState.pdpTab) return;
          uiState.pdpTab = nextTab;
          swapDetailMediaStage(host, diamond);
          return;
        }
        var certBtn =
          e.target && e.target.closest
            ? e.target.closest("#wsc-open-cert-btn")
            : null;
        if (certBtn) {
          openCertModal(diamond);
        }
      });
    }

    var certLink = host.querySelector("#wsc-open-cert-link");
    if (certLink) {
      certLink.addEventListener("click", function () {
        openCertModal(diamond);
      });
    }

    var wishBtn = document.getElementById("wsc-pdp-wish");
    if (wishBtn) {
      wishBtn.addEventListener("click", function () {
        toggleWishlistId(diamond.id);
        renderDetailView(diamond, false);
      });
    }

    var cmpBtn = document.getElementById("wsc-pdp-compare");
    if (cmpBtn) {
      cmpBtn.addEventListener("click", function () {
        toggleCompareStone(diamond);
        renderDetailView(diamond, false);
      });
    }

    var chooseBtn = document.getElementById("wsc-choose-diamond-btn");
    var cartDirectBtn = document.getElementById("wsc-pdp-cart-direct-btn");
    if (cartDirectBtn) {
      cartDirectBtn.addEventListener("click", function () {
        runDirectAddToCart(cartDirectBtn, diamond, {
          loadingLabel: "Adding…",
          successLabel: "Added!",
          errorLabel: "Retry",
          statusEl: document.getElementById("wsc-detail-cart-status"),
        });
      });
    }
    var bottomCtaEl = host.querySelector(".wsc-pdp-bottom-cta");
    if (
      chooseBtn &&
      bottomCtaEl &&
      typeof IntersectionObserver !== "undefined"
    ) {
      var ctaObs = new IntersectionObserver(
        function (entries) {
          var ent = entries && entries[0];
          if (ent)
            bottomCtaEl.classList.toggle("is-visible", !ent.isIntersecting);
        },
        { threshold: 0.05 },
      );
      ctaObs.observe(chooseBtn);
    }
    if (chooseBtn && window.WscByor) {
      chooseBtn.addEventListener("click", function () {
        window.WscByor.chooseDiamond(diamond);
      });
    }

    var looseBtn = document.getElementById("wsc-add-loose-btn");
    if (looseBtn && window.WscByor && window.WscByor.addLooseDiamond) {
      looseBtn.addEventListener("click", function () {
        runDirectAddToCart(looseBtn, diamond, {
          loadingLabel: "Adding Diamond to Cart…",
          successLabel: "Added to Cart!",
          errorLabel: "Try Again",
          statusEl: document.getElementById("wsc-detail-cart-status"),
        });
      });
    }

    if (window.WscByor && window.WscByor.isDiamondInCart) {
      var currentStoneId = String(diamond.id || "");
      window.WscByor.isDiamondInCart(diamond).then(function (inCart) {
        if (!inCart) return;
        var slot = document.getElementById("wsc-detail-cart-status");
        var chooseEl = document.getElementById("wsc-choose-diamond-btn");
        if (!slot || (diamond.id && String(diamond.id) !== currentStoneId))
          return;
        slot.innerHTML =
          '<a class="wsc-btn-cart-link" href="/cart">' +
          ICON_BAG +
          " <span>Already in Cart · Go to Cart &rarr;</span></a>";
        if (chooseEl && !isSelected) {
          chooseEl.textContent = "Pair With Ring Setting";
        }
      });
    }
  }

  function closeDiamondQuickView() {
    var el = document.getElementById("wsc-quickview");
    if (!el) return;
    detailHost = null;
    el.remove();
    document.documentElement.classList.remove("wsc-quickview-open");
    document.removeEventListener("keydown", onQuickViewKeydown);
    if (lastData) renderListingPanel(lastData);
  }

  function onQuickViewKeydown(e) {
    if (e.key === "Escape") closeDiamondQuickView();
  }

  function openDiamondQuickView(diamond) {
    if (!diamond || !diamond.id) return;
    closeDiamondQuickView();
    if (
      window.WscByor &&
      typeof window.WscByor.savePreviewDiamond === "function"
    ) {
      window.WscByor.savePreviewDiamond(diamond);
    }

    var backdrop = document.createElement("div");
    backdrop.id = "wsc-quickview";
    backdrop.className = "wsc-popup-backdrop wsc-quickview-backdrop";
    if (window.WscByor && window.WscByor.applyThemeTokens) {
      window.WscByor.applyThemeTokens(backdrop, cu);
    }
    backdrop.innerHTML =
      '<div class="wsc-popup wsc-quickview" role="dialog" aria-modal="true" aria-label="Diamond Details">' +
      '<div class="wsc-quickview-body"></div></div>';
    var body = backdrop.querySelector(".wsc-quickview-body");

    backdrop.addEventListener("click", function (e) {
      if (e.target === backdrop || e.target.closest("[data-wsc-quick-close]")) {
        closeDiamondQuickView();
      }
    });
    document.addEventListener("keydown", onQuickViewKeydown);
    document.documentElement.classList.add("wsc-quickview-open");
    document.body.appendChild(backdrop);

    uiState.pdpTab = "hd";
    renderDetailView(diamond, true, body);

    var apiBase = (cfg.appUrl || "").replace(/\/+$/, "");
    var requestedId = String(diamond.id);
    fetch(
      apiBase +
        "/api/diamonds?shop=" +
        encodeURIComponent(cfg.shop || "") +
        "&id=" +
        encodeURIComponent(requestedId),
    )
      .then(function (r) {
        return r.json();
      })
      .then(function (data) {
        if (detailHost !== body || !document.body.contains(body)) return;
        var full = data && data.diamond ? data.diamond : diamond;
        renderDetailView(full, false, body);
      })
      .catch(function () {
        if (detailHost === body && document.body.contains(body)) {
          renderDetailView(diamond, false, body);
        }
      });
  }

  function loadDetailPage() {
    var pid = new URLSearchParams(window.location.search).get("pid");
    if (!pid) {
      var backInfo = resolveBackUrl();
      root.innerHTML =
        '<div class="wsc-empty"><h3>No Diamond Selected</h3><p>Pick any stone from our diamond catalog to inspect its full details and select it.</p>' +
        '<div class="wsc-empty-links"><a class="wsc-btn-primary-sm" href="' +
        esc(backInfo.url) +
        '">Browse Diamonds</a></div></div>';
      return;
    }

    var cachedPreview =
      window.WscByor && window.WscByor.getPreviewDiamond
        ? window.WscByor.getPreviewDiamond(pid)
        : null;

    if (cachedPreview) {
      renderDetailView(cachedPreview, true);
    } else {
      root.innerHTML = '<div class="wsc-empty">Loading diamond details…</div>';
    }

    var apiBase = (cfg.appUrl || "").replace(/\/+$/, "");
    fetch(
      apiBase +
        "/api/diamonds?shop=" +
        encodeURIComponent(cfg.shop || "") +
        "&id=" +
        encodeURIComponent(pid),
    )
      .then(function (r) {
        return r.json();
      })
      .then(function (data) {
        if (!data.ok || !data.diamond) {
          if (!cachedPreview) {
            var backInfo = resolveBackUrl();
            root.innerHTML =
              '<div class="wsc-empty"><h3>Diamond Not Found</h3><p>This stone may have been sold or removed.</p>' +
              '<div class="wsc-empty-links"><a class="wsc-btn-primary-sm" href="' +
              esc(backInfo.url) +
              '">Back to Diamonds</a></div></div>';
          }
          return;
        }
        renderDetailView(data.diamond, false);
      })
      .catch(function () {
        if (!cachedPreview) {
          root.innerHTML =
            '<div class="wsc-empty">Unable to load diamond details right now.</div>';
        }
      });
  }

  function renderGridCards(diamonds) {
    var selectedId = getSelectedDiamondId();
    var wishlist = getWishlistSet();
    var showCompare = cu.showCompareOnCards === true;

    return (
      '<div class="wsc-grid wsc-grid--' +
      esc(uiState.layout) +
      '">' +
      diamonds
        .map(function (d) {
          var sid = String(d.id);
          var isSelected = Boolean(selectedId && sid === selectedId);
          var isWish = wishlist.has(sid);
          var isComp = showCompare && isInCompare(sid);
          var specParts = [
            d.gemType,
            d.intensity,
            d.color || d.colore,
            d.clarity,
            d.cut,
          ].filter(Boolean);
          if (!specParts.length && (d.shape || d.category))
            specParts = [d.shape || d.category];
          var specHtml = esc(specParts.join(" · "));
          var certText = (d.certificate || "Lab") + " Certified";

          return (
            '<article class="wsc-lcard' +
            (isSelected ? " is-selected" : "") +
            '" data-wsc-open="' +
            esc(d.id) +
            '">' +
            '<div class="wsc-lcard-media">' +
            '<div class="wsc-lcard-icons">' +
            '<button type="button" class="wsc-icon-circle' +
            (isWish ? " is-wish" : "") +
            '" data-wsc-wish="' +
            esc(d.id) +
            '" aria-label="Wishlist">' +
            iconHeart(isWish) +
            "</button>" +
            "</div>" +
            '<div class="wsc-lcard-visual">' +
            (d.isSample
              ? '<span class="wsc-lcard-badge is-sample">Sample</span>'
              : d.certificate || d.reportNo
                ? '<span class="wsc-lcard-badge">Verified</span>'
                : "") +
            renderStoneVisual(d, "wsc-lcard-img", "wsc-diamond-svg--card") +
            "</div>" +
            '<button type="button" class="wsc-icon-circle wsc-lcard-quick" data-wsc-quick="' +
            esc(d.id) +
            '" title="Quick view" aria-label="Quick view diamond details">' +
            ICON_EYE +
            "</button></div>" +
            '<div class="wsc-lcard-body">' +
            '<div class="wsc-lcard-title-row">' +
            '<h3 class="wsc-lcard-title">' +
            esc(d.title || "Diamond") +
            "</h3>" +
            (showCompare
              ? '<button type="button" class="wsc-icon-circle wsc-lcard-compare' +
                (isComp ? " is-comp" : "") +
                '" data-wsc-compare="' +
                esc(d.id) +
                '" title="Compare" aria-label="Compare">' +
                ICON_COMPARE +
                "</button>"
              : "") +
            "</div>" +
            '<div class="wsc-lcard-specs">' +
            specHtml +
            "</div>" +
            '<div class="wsc-lcard-cert">' +
            ICON_SHIELD +
            "<span>" +
            esc(certText) +
            "</span></div>" +
            '<div class="wsc-lcard-price-row">' +
            '<strong class="wsc-lcard-price">' +
            esc(formatMoney(d.price)) +
            "</strong>" +
            '<div class="wsc-lcard-actions">' +
            '<button type="button" class="wsc-icon-circle wsc-lcard-cart" data-wsc-cart-direct="' +
            esc(d.id) +
            '" aria-label="Add Diamond Directly to Cart">' +
            '<span class="wsc-btn-pill-text">Add to Cart</span>' +
            ICON_CART +
            "</button>" +
            '<button type="button" class="wsc-lcard-choose' +
            (isSelected ? " is-selected" : "") +
            '" data-wsc-choose="' +
            esc(d.id) +
            '" aria-label="' +
            (isSelected ? "Selected — Choose Setting" : "Choose Setting") +
            '">' +
            '<span class="wsc-btn-pill-text">' +
            (isSelected ? "Selected" : "Choose Setting") +
            "</span>" +
            (isSelected ? ICON_DIAMOND : ICON_PLUS) +
            "</button></div></div></div></article>"
          );
        })
        .join("") +
      "</div>"
    );
  }

  function renderListTable(diamonds) {
    var selectedId = getSelectedDiamondId();
    var wishlist = getWishlistSet();
    var showCompare = cu.showCompareOnCards !== false;
    var allow3D = cu.enable3DViewer !== false;

    return (
      '<div class="wsc-list-stack">' +
      diamonds
        .map(function (d) {
          var sid = String(d.id);
          var isSelected = Boolean(selectedId && sid === selectedId);
          var isWish = wishlist.has(sid);
          var isComp = showCompare && isInCompare(sid);
          var specChips = [
            d.shape ? { k: "Shape", v: d.shape } : null,
            d.carat != null ? { k: "Carat", v: d.carat + "ct" } : null,
            d.color || d.colore ? { k: "Color", v: d.color || d.colore } : null,
            d.clarity ? { k: "Clarity", v: d.clarity } : null,
            d.cut ? { k: "Cut", v: d.cut } : null,
            d.table != null ? { k: "Table", v: d.table + "%" } : null,
            d.depth != null ? { k: "Depth", v: d.depth + "%" } : null,
          ].filter(Boolean);

          return (
            '<article class="wsc-lrow' +
            (isSelected ? " is-selected" : "") +
            '" data-wsc-open="' +
            esc(d.id) +
            '">' +
            '<div class="wsc-lrow-media">' +
            renderStoneVisual(d, "wsc-lrow-img", "wsc-diamond-svg--list") +
            (allow3D
              ? '<button type="button" class="wsc-lrow-360-btn" data-wsc-quick="' +
                esc(d.id) +
                '" title="Open 360° view" aria-label="Open 360° view">360°</button>'
              : "") +
            "</div>" +
            '<div class="wsc-lrow-info">' +
            '<div class="wsc-lrow-head">' +
            '<h3 class="wsc-lrow-title">' +
            esc(d.title || "Diamond") +
            "</h3>" +
            '<span class="wsc-lcard-cert">' +
            ICON_SHIELD +
            "<span>" +
            esc((d.certificate || "Lab") + " Certified") +
            "</span></span>" +
            "</div>" +
            '<div class="wsc-lrow-specs-grid">' +
            specChips
              .map(function (s) {
                return (
                  '<span class="wsc-lrow-spec-pill"><em>' +
                  esc(s.k) +
                  "</em><strong>" +
                  esc(s.v) +
                  "</strong></span>"
                );
              })
              .join("") +
            "</div></div>" +
            '<div class="wsc-lrow-actions">' +
            '<strong class="wsc-lrow-price">' +
            esc(formatMoney(d.price)) +
            "</strong>" +
            '<button type="button" class="wsc-icon-circle' +
            (isWish ? " is-wish" : "") +
            '" data-wsc-wish="' +
            esc(d.id) +
            '" aria-label="Wishlist">' +
            iconHeart(isWish) +
            "</button>" +
            (showCompare
              ? '<button type="button" class="wsc-icon-circle' +
                (isComp ? " is-comp" : "") +
                '" data-wsc-compare="' +
                esc(d.id) +
                '" aria-label="Compare">' +
                ICON_COMPARE +
                "</button>"
              : "") +
            '<button type="button" class="wsc-icon-circle" data-wsc-quick="' +
            esc(d.id) +
            '" title="Quick view" aria-label="Quick view diamond details">' +
            ICON_EYE +
            "</button>" +
            '<button type="button" class="wsc-icon-circle wsc-lcard-cart" data-wsc-cart-direct="' +
            esc(d.id) +
            '" title="Add Diamond Directly to Cart" aria-label="Add Diamond Directly to Cart">' +
            ICON_CART +
            "</button>" +
            '<button type="button" class="wsc-icon-circle wsc-lrow-choose' +
            (isSelected ? " is-selected" : "") +
            '" data-wsc-choose="' +
            esc(d.id) +
            '" title="' +
            (isSelected ? "Selected Diamond" : "Select This Diamond") +
            '" aria-label="' +
            (isSelected ? "Selected Diamond" : "Select This Diamond") +
            '">' +
            (isSelected ? ICON_DIAMOND : ICON_PLUS) +
            "</button></div></article>"
          );
        })
        .join("") +
      "</div>"
    );
  }

  function renderListingPanel(data) {
    lastData = data;
    var viewEl = document.getElementById("wsc-view-panel");
    if (!viewEl) return;

    var diamonds = data.diamonds || [];
    var total = data.totalCount || 0;
    uiState.totalCount = total;
    document.querySelectorAll(".wsc-apply-btn").forEach(function (applyBtn) {
      applyBtn.innerHTML =
        "Apply Filters (" + Number(total).toLocaleString() + ") &rsaquo;";
    });

    var catMeta =
      Filters.CATEGORY_CONFIGS[cfg.pageType] ||
      Filters.CATEGORY_CONFIGS.natural;
    var showCompare = cu.showCompareOnCards === true;
    var cmpCount = getCompareList().length;
    var hasResults = diamonds.length > 0;
    var showCompareBtn = showCompare && (hasResults || cmpCount > 0);
    var activeFilterCount =
      typeof Filters.countActiveFilters === "function"
        ? Filters.countActiveFilters(state)
        : 0;

    var controlsHtml = "";
    if (hasResults || showCompareBtn) {
      controlsHtml =
        '<div class="wsc-toolbar-controls">' +
        (hasResults
          ? buildSortDropdownHtml(state.sort) +
            '<div class="wsc-view-tabs" role="tablist" aria-label="View Mode">' +
            '<button type="button" role="tab" class="wsc-view-tab' +
            (state.viewMode === "grid" ? " wsc-view-tab--active" : "") +
            '" data-wsc-view="grid" aria-label="Grid View">' +
            '<svg width="20" height="20" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="3" width="8" height="8" rx="1.5"/><rect x="3" y="13" width="8" height="8" rx="1.5"/><rect x="13" y="13" width="8" height="8" rx="1.5"/></svg>' +
            "</button>" +
            '<button type="button" role="tab" class="wsc-view-tab' +
            (state.viewMode === "list" ? " wsc-view-tab--active" : "") +
            '" data-wsc-view="list" aria-label="List View">' +
            '<svg width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" d="M3 6h18M3 12h18M3 18h18"/></svg>' +
            "</button></div>"
          : "") +
        (showCompareBtn
          ? '<button type="button" class="wsc-compare-btn" id="wsc-open-compare-drawer" aria-label="Compare (' +
            cmpCount +
            ')">' +
            ICON_COMPARE +
            '<span class="wsc-compare-text">Compare (' +
            cmpCount +
            ")</span>" +
            (cmpCount
              ? '<span class="wsc-tb-badge" aria-hidden="true">' +
                cmpCount +
                "</span>"
              : "") +
            "</button>"
          : "") +
        "</div>";
    }

    var toolbarHtml =
      '<div class="wsc-toolbar">' +
      '<div class="wsc-toolbar-heading">' +
      // Phones only: opens the filter bottom sheet (hidden from 980px, where filters sit inline).
      '<button type="button" class="wsc-mobile-filter-btn" data-wsc-open-filters="1" aria-label="Filters' +
      (activeFilterCount ? " (" + activeFilterCount + " active)" : "") +
      '">' +
      '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24" aria-hidden="true"><line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="17" x2="20" y2="17"/><circle cx="9" cy="7" r="2" fill="#fff"/><circle cx="15" cy="12" r="2" fill="#fff"/><circle cx="10" cy="17" r="2" fill="#fff"/></svg>' +
      (activeFilterCount
        ? '<span class="wsc-tb-badge" aria-hidden="true">' +
          activeFilterCount +
          "</span>"
        : "") +
      "</button>" +
      '<h1 class="wsc-toolbar-title">' +
      esc(total.toLocaleString()) +
      " " +
      esc(
        String(catMeta.title || "")
          .trim()
          .split(/\s+/)
          .pop(),
      ) +
      "</h1></div>" +
      controlsHtml +
      "</div>";

    var bodyHtml =
      !hasResults
        ? '<div class="wsc-empty"><h3>' +
          (state.search
            ? 'No diamonds match "' + esc(state.search) + '"'
            : "No diamonds match your current filters") +
          "</h3><p>" +
          (state.search
            ? "Check the certificate number, SKU, or title keywords and try again."
            : "Try widening your price, carat, or color criteria.") +
          '</p><div class="wsc-empty-links"><button type="button" class="wsc-btn-primary-sm" data-wsc-empty-reset="1">Reset All Filters</button></div></div>'
        : state.viewMode === "list"
          ? renderListTable(diamonds)
          : renderGridCards(diamonds);

    var hasMore = hasResults && diamonds.length < total;
    var loadMoreHtml = hasResults
      ? '<div class="wsc-load-more' +
        (loadingMore ? " is-loading" : "") +
        '" data-wsc-load-more-zone="1">' +
        '<p class="wsc-load-more-count">Showing ' +
        Number(diamonds.length).toLocaleString() +
        " of " +
        Number(total).toLocaleString() +
        "</p>" +
        (hasMore
          ? '<div class="wsc-load-more-spinner" aria-hidden="true"></div>' +
            '<button type="button" class="wsc-load-more-btn" data-wsc-load-more="1"' +
            (loadingMore ? " disabled" : "") +
            ">" +
            (loadingMore ? "Loading more…" : "Load More") +
            "</button>"
          : "") +
        "</div>"
      : "";

    viewEl.innerHTML = toolbarHtml + bodyHtml + loadMoreHtml;
    wireImageFallbacks(viewEl);

    var openFiltersBtn = viewEl.querySelector("[data-wsc-open-filters]");
    if (openFiltersBtn) {
      openFiltersBtn.addEventListener("click", function () {
        if (typeof window.__wscRenderFilters !== "function") return;
        uiState.mobileOpen = true;
        uiState.mobileSheetEnter = true;
        window.__wscRenderFilters();
      });
    }

    wireSortDropdown(viewEl, function (value) {
      if (value === state.sort) return;
      state.sort = value;
      state.page = 1;
      saveCachedListState(state);
      fetchDiamonds();
    });

    var cmpDrawerBtn = document.getElementById("wsc-open-compare-drawer");
    if (cmpDrawerBtn) {
      cmpDrawerBtn.addEventListener("click", openCompareDrawer);
    }

    var byId = new Map(
      diamonds.map(function (d) {
        return [String(d.id), d];
      }),
    );

    viewEl.querySelectorAll("[data-wsc-view]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.viewMode = btn.getAttribute("data-wsc-view");
        saveCachedListState(state);
        renderListingPanel(data);
      });
    });

    viewEl.querySelectorAll("[data-wsc-wish]").forEach(function (btn) {
      btn.addEventListener("click", function (e) {
        e.stopPropagation();
        toggleWishlistId(btn.getAttribute("data-wsc-wish"));
        renderListingPanel(data);
      });
    });

    viewEl.querySelectorAll("[data-wsc-compare]").forEach(function (btn) {
      btn.addEventListener("click", function (e) {
        e.stopPropagation();
        var stone = byId.get(String(btn.getAttribute("data-wsc-compare")));
        if (stone) {
          toggleCompareStone(stone);
          renderListingPanel(data);
        }
      });
    });

    viewEl.querySelectorAll("[data-wsc-cart-direct]").forEach(function (btn) {
      btn.addEventListener("click", function (e) {
        e.stopPropagation();
        var stone = byId.get(String(btn.getAttribute("data-wsc-cart-direct")));
        if (stone) runDirectAddToCart(btn, stone);
      });
    });

    viewEl.querySelectorAll("[data-wsc-choose]").forEach(function (btn) {
      btn.addEventListener("click", function (e) {
        e.stopPropagation();
        var stone = byId.get(String(btn.getAttribute("data-wsc-choose")));
        if (stone && window.WscByor) {
          window.WscByor.chooseDiamond(stone);
        }
      });
    });

    viewEl.querySelectorAll("[data-wsc-quick]").forEach(function (btn) {
      btn.addEventListener("click", function (e) {
        e.stopPropagation();
        var stone = byId.get(String(btn.getAttribute("data-wsc-quick")));
        if (stone) openDiamondQuickView(stone);
      });
    });

    viewEl
      .querySelectorAll(
        "[data-wsc-open], [data-wsc-open-btn], [data-wsc-open-360]",
      )
      .forEach(function (el) {
        el.addEventListener("click", function (e) {
          if (
            e.target.closest(
              "button[data-wsc-wish], button[data-wsc-compare], button[data-wsc-cart-direct], button[data-wsc-choose], button[data-wsc-quick]",
            )
          ) {
            return;
          }
          e.stopPropagation();
          var id =
            el.getAttribute("data-wsc-open") ||
            el.getAttribute("data-wsc-open-btn") ||
            el.getAttribute("data-wsc-open-360");
          var stone = byId.get(String(id));
          if (stone) goToDiamondDetail(stone);
        });
      });

    var emptyResetBtn = viewEl.querySelector("[data-wsc-empty-reset]");
    if (emptyResetBtn) {
      emptyResetBtn.addEventListener("click", function () {
        var resetEl = document.querySelector("[data-wsc-reset]");
        if (resetEl) resetEl.click();
      });
    }

    if (loadMoreObserver) {
      loadMoreObserver.disconnect();
      loadMoreObserver = null;
    }
    var loadMoreBtn = viewEl.querySelector("[data-wsc-load-more]");
    if (loadMoreBtn) {
      loadMoreBtn.addEventListener("click", loadMoreDiamonds);
      var zone = viewEl.querySelector("[data-wsc-load-more-zone]");
      if (zone && "IntersectionObserver" in window) {
        loadMoreObserver = new IntersectionObserver(
          function (entries) {
            if (
              entries.some(function (en) {
                return en.isIntersecting;
              })
            )
              loadMoreDiamonds();
          },
          { rootMargin: "0px 0px 600px 0px" },
        );
        loadMoreObserver.observe(zone);
      }
    }
  }

  function loadMoreDiamonds() {
    if (loadingMore || !lastData) return;
    var loaded = (lastData.diamonds || []).length;
    var total = Number(lastData.totalCount || 0);
    if (!loaded || loaded >= total) return;
    fetchDiamonds({ append: true });
  }

  function renderLoadingSkeleton() {
    var viewEl = document.getElementById("wsc-view-panel");
    if (!viewEl) return;
    var cards = "";
    for (var i = 0; i < 8; i += 1) {
      cards += '<div class="wsc-skeleton-card"></div>';
    }
    viewEl.innerHTML =
      '<div class="wsc-skeleton-grid wsc-grid--' +
      esc(uiState.layout) +
      '">' +
      cards +
      "</div>";
  }

  function syncCategoryTabsDom() {
    var tabsWrap = document.getElementById("wsc-cat-tabs-wrap");
    if (tabsWrap) {
      tabsWrap.innerHTML = Filters.renderCategoryTabs(cfg.pageType, cfg);
    }
  }

  function updateOuterThemeHeading(prevTitle, nextTitle) {
    if (!nextTitle) return;
    if (
      document.title &&
      prevTitle &&
      document.title.indexOf(prevTitle) !== -1
    ) {
      document.title = document.title.replace(prevTitle, nextTitle);
    } else if (document.title) {
      var shopSuffix =
        document.title.indexOf("–") !== -1
          ? " –" + document.title.split("–").slice(1).join("–")
          : document.title.indexOf("|") !== -1
            ? " |" + document.title.split("|").slice(1).join("|")
            : "";
      document.title = nextTitle + shopSuffix;
    }
    var themeH1 = document.querySelector(
      ".main-page-title, main h1.page-title, .page-header h1",
    );
    if (themeH1 && (!root || !root.contains(themeH1))) {
      var curTxt = String(themeH1.textContent || "")
        .trim()
        .toLowerCase();
      if (!prevTitle || curTxt === String(prevTitle).trim().toLowerCase()) {
        themeH1.textContent = nextTitle;
      }
    }
  }

  function fetchDiamonds(opts) {
    var append = Boolean(opts && opts.append && lastData);
    var reqPage = append ? state.page + 1 : 1;

    if (activeController) activeController.abort();
    activeController = new AbortController();

    if (append) {
      loadingMore = true;
      var zoneEl = document.querySelector("[data-wsc-load-more-zone]");
      if (zoneEl) zoneEl.classList.add("is-loading");
      var btnEl = document.querySelector("[data-wsc-load-more]");
      if (btnEl) {
        btnEl.disabled = true;
        btnEl.textContent = "Loading more…";
      }
    } else {
      loadingMore = false;
      state.page = 1;
      renderLoadingSkeleton();
    }

    var reqPageType = state.pageType;
    var needsFacets = !append && !facetsByCategory[reqPageType];
    var params = new URLSearchParams();
    if (cfg.shop) params.set("shop", cfg.shop);
    params.set("type", reqPageType);
    params.set("page", String(reqPage));
    params.set("limit", String(state.limit));
    params.set("sort", state.sort);
    if (needsFacets) params.set("includeFacets", "1");
    [
      "search",
      "shape",
      "cut",
      "polish",
      "symmetry",
      "fluorescence",
      "color",
      "gemType",
      "intensity",
      "treatment",
      "clarity",
      "certificate",
      "minCarat",
      "maxCarat",
      "minPrice",
      "maxPrice",
      "minTable",
      "maxTable",
      "minDepth",
      "maxDepth",
      "minLwRatio",
      "maxLwRatio",
    ]
      .concat(
        (Filters.TOGGLE_FILTERS || []).map(function (t) {
          return t.key;
        }),
      )
      .forEach(function (k) {
        if (state[k]) params.set(k, String(state[k]));
      });

    var apiBase = (cfg.appUrl || "").replace(/\/+$/, "");
    fetch(apiBase + "/api/diamonds?" + params.toString(), {
      signal: activeController.signal,
    })
      .then(function (res) {
        return res.json();
      })
      .then(function (data) {
        if (reqPageType !== state.pageType) return;

        if (append) {
          loadingMore = false;
          var prev = (lastData && lastData.diamonds) || [];
          var seen = new Set(
            prev.map(function (d) {
              return String(d.id);
            }),
          );
          var fresh = ((data && data.diamonds) || []).filter(function (d) {
            return !seen.has(String(d.id));
          });
          state.page = reqPage;
          var merged = Object.assign({}, lastData, {
            diamonds: prev.concat(fresh),
            totalCount:
              data && data.totalCount != null
                ? data.totalCount
                : lastData.totalCount,
            page: reqPage,
          });
          // Nothing new came back: stop asking so the observer can't loop.
          if (!fresh.length) merged.totalCount = merged.diamonds.length;
          renderListingPanel(merged);
          return;
        }

        if (data && data.storefrontMeta) {
          if (data.storefrontMeta.enabledCategories) {
            cfg.enabledCategories = Object.assign(
              {},
              cfg.enabledCategories || {},
              data.storefrontMeta.enabledCategories,
            );
          }
          if (data.storefrontMeta.filterConfig) {
            cfg.setting = cfg.setting || {};
            cfg.setting.filterConfig = data.storefrontMeta.filterConfig;
            if (typeof Filters.setShapeIconConfig === "function") {
              Filters.setShapeIconConfig(data.storefrontMeta.filterConfig);
            }
            if (
              data.storefrontMeta.filterConfig.defaultSort &&
              !readStorage(LIST_STATE_PREFIX + reqPageType, null)
            ) {
              state.sort = data.storefrontMeta.filterConfig.defaultSort;
            }
          }
          if (data.storefrontMeta.pages) {
            Object.keys(data.storefrontMeta.pages).forEach(function (k) {
              if (data.storefrontMeta.pages[k]) {
                cfg.pages[k] = data.storefrontMeta.pages[k];
              }
            });
          }
          syncCategoryTabsDom();
          window.dispatchEvent(
            new CustomEvent("wsc:page-changed", {
              detail: {
                pageType: cfg.pageType,
                enabledCategories: cfg.enabledCategories,
              },
            }),
          );
        }

        if (data && data.facets) {
          facetsByCategory[reqPageType] = data.facets;
          uiState.facets = data.facets;
          uiState.totalCount = Number(data.totalCount || 0);
          if (
            data.facets.colorMode === "white" ||
            data.facets.colorMode === "fancy"
          ) {
            uiState.colourMode = data.facets.colorMode;
          } else if (data.facets.defaultColorMode) {
            uiState.colourMode = data.facets.defaultColorMode;
          }
          var filtersEl = document.getElementById("wsc-filters-panel");
          if (filtersEl && typeof window.__wscRenderFilters === "function") {
            window.__wscRenderFilters();
          }
        }

        renderListingPanel(data);
      })
      .catch(function (err) {
        if (err && err.name === "AbortError") return;
        if (append) {
          loadingMore = false;
          if (loadMoreObserver) {
            loadMoreObserver.disconnect();
            loadMoreObserver = null;
          }
          var zoneErr = document.querySelector("[data-wsc-load-more-zone]");
          if (zoneErr) zoneErr.classList.remove("is-loading");
          var btnErr = document.querySelector("[data-wsc-load-more]");
          if (btnErr) {
            btnErr.disabled = false;
            btnErr.textContent = "Couldn't load more — Try Again";
          }
          return;
        }
        var viewEl = document.getElementById("wsc-view-panel");
        if (viewEl) {
          viewEl.innerHTML =
            '<div class="wsc-empty">Unable to load stones right now.</div>';
        }
      });
  }

  function refreshCurrentSurface() {
    if (cfg.pageType === "detail") {
      loadDetailPage();
    } else if (lastData) {
      renderListingPanel(lastData);
    }
  }

  function resolvePageTypeFromPathname(pathname) {
    var clean = String(pathname || "").replace(/\/+$/, "");
    var pages = cfg.pages || {};
    var keys = ["natural", "lab", "gemstones", "colored", "naturalColored"];
    for (var i = 0; i < keys.length; i += 1) {
      var u = String(pages[keys[i]] || "").replace(/\/+$/, "");
      if (u && u === clean) return keys[i];
    }
    return "";
  }

  function loadListingPage() {
    if (
      cfg.enabledCategories &&
      cfg.pageType &&
      cfg.pageType !== "detail" &&
      cfg.enabledCategories[cfg.pageType] === false
    ) {
      var pages = cfg.pages || {};
      var alternatives = [
        { key: "natural", label: "Natural Diamonds" },
        { key: "lab", label: "Lab Grown Diamonds" },
        { key: "gemstones", label: "Gemstones" },
        { key: "colored", label: "Colored Diamonds" },
        { key: "naturalColored", label: "Natural Colored Diamonds" },
      ].filter(function (item) {
        return (
          cfg.enabledCategories[item.key] !== false && Boolean(pages[item.key])
        );
      });

      root.innerHTML =
        '<div class="wsc-empty"><h3>Collection Hidden</h3>' +
        "<p>This stone category is currently hidden from the storefront.</p>" +
        (alternatives.length
          ? '<div class="wsc-empty-links">' +
            alternatives
              .map(function (item) {
                return (
                  '<a class="wsc-btn-primary-sm" href="' +
                  esc(pages[item.key]) +
                  '">' +
                  esc(item.label) +
                  "</a>"
                );
              })
              .join("") +
            "</div>"
          : "") +
        "</div>";
      return;
    }

    root.innerHTML =
      '<div id="wsc-cat-tabs-wrap">' +
      Filters.renderCategoryTabs(cfg.pageType, cfg) +
      "</div>" +
      '<div class="wsc-catalog-shell wsc-catalog-shell--' +
      esc(uiState.layout) +
      '">' +
      '<aside id="wsc-filters-panel" class="wsc-filters-col"></aside>' +
      '<div class="wsc-results-col">' +
      '<div class="wsc-search-bar">' +
      '<div class="wsc-search-box">' +
      '<svg class="wsc-search-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>' +
      '<input type="search" id="wsc-search-input" class="wsc-search-input" value="' +
      esc(state.search || "") +
      '" placeholder="Search by Certificate #, SKU, or Diamond Title…" aria-label="Search diamonds by certificate number, SKU, or title" autocomplete="off">' +
      '<button type="button" id="wsc-search-clear" class="wsc-search-clear"' +
      (state.search ? "" : " hidden") +
      ' aria-label="Clear search">&times;</button>' +
      "</div></div>" +
      '<section id="wsc-view-panel"></section>' +
      "</div></div>";

    var filtersEl = document.getElementById("wsc-filters-panel");
    var searchInput = document.getElementById("wsc-search-input");
    var searchClear = document.getElementById("wsc-search-clear");
    var searchDebounceTimer = null;

    function syncSearchUi(val) {
      if (searchInput && searchInput.value !== val) searchInput.value = val;
      if (searchClear) searchClear.hidden = !val;
    }

    function commitSearch(rawVal) {
      if (searchDebounceTimer) {
        window.clearTimeout(searchDebounceTimer);
        searchDebounceTimer = null;
      }
      var nextVal = String(rawVal || "").trim();
      if (searchClear) searchClear.hidden = !nextVal;
      if (nextVal === String(state.search || "")) return;
      state.search = nextVal;
      state.page = 1;
      saveCachedListState(state);
      fetchDiamonds();
    }

    if (searchInput) {
      searchInput.addEventListener("input", function () {
        var val = searchInput.value;
        if (searchClear) searchClear.hidden = !val;
        if (searchDebounceTimer) window.clearTimeout(searchDebounceTimer);
        searchDebounceTimer = window.setTimeout(function () {
          commitSearch(val);
        }, 300);
      });
      searchInput.addEventListener("keydown", function (e) {
        if (e.key === "Enter") {
          e.preventDefault();
          commitSearch(searchInput.value);
        } else if (e.key === "Escape" && searchInput.value) {
          e.preventDefault();
          searchInput.value = "";
          commitSearch("");
        }
      });
    }
    if (searchClear) {
      searchClear.addEventListener("click", function () {
        if (searchInput) {
          searchInput.value = "";
          searchInput.focus();
        }
        commitSearch("");
      });
    }

    function updateAndReload(patch, opts) {
      Object.assign(state, patch);
      if ("search" in patch) syncSearchUi(state.search || "");
      saveCachedListState(state);
      Filters.renderFilterBar(
        filtersEl,
        state.pageType,
        state,
        updateAndReload,
        cfg,
        uiState,
      );
      if (opts && opts.toast) showToast(opts.toast);
      if (opts && opts.scrollResults) {
        var viewPanel = document.getElementById("wsc-view-panel");
        if (viewPanel)
          viewPanel.scrollIntoView({ behavior: "smooth", block: "start" });
      }
      if (opts && opts.scrollTop)
        root.scrollIntoView({ behavior: "smooth", block: "start" });
      fetchDiamonds();
    }

    window.__wscRenderFilters = function () {
      Filters.renderFilterBar(
        filtersEl,
        state.pageType,
        state,
        updateAndReload,
        cfg,
        uiState,
      );
    };

    function switchCategory(nextType, opts) {
      var o = opts || {};
      if (
        !nextType ||
        nextType === state.pageType ||
        !Filters.CATEGORY_CONFIGS[nextType]
      )
        return;
      var prevMeta =
        Filters.CATEGORY_CONFIGS[state.pageType] ||
        Filters.CATEGORY_CONFIGS.natural;
      var nextMeta =
        Filters.CATEGORY_CONFIGS[nextType] || Filters.CATEGORY_CONFIGS.natural;
      var targetUrl = o.targetUrl || (cfg.pages && cfg.pages[nextType]) || "";

      if (
        o.pushUrl !== false &&
        targetUrl &&
        window.history &&
        window.history.pushState
      ) {
        window.history.pushState({ wscPageType: nextType }, "", targetUrl);
      }

      cfg.pageType = nextType;
      root.setAttribute("data-wsc-page", nextType);
      updateOuterThemeHeading(prevMeta.title, nextMeta.title);

      state = Object.assign({}, defaultState, {
        pageType: nextType,
        viewMode: state.viewMode,
        limit: state.limit,
      });
      saveCachedListState(state);

      uiState.facets = facetsByCategory[nextType] || null;
      uiState.totalCount = null;
      uiState.expandedAccordions = new Set();
      uiState.colourMode =
        (uiState.facets && uiState.facets.defaultColorMode) ||
        nextMeta.defaultColourMode ||
        "white";

      syncCategoryTabsDom();
      Filters.renderFilterBar(
        filtersEl,
        state.pageType,
        state,
        updateAndReload,
        cfg,
        uiState,
      );
      window.dispatchEvent(
        new CustomEvent("wsc:page-changed", {
          detail: {
            pageType: nextType,
            enabledCategories: cfg.enabledCategories,
          },
        }),
      );
      fetchDiamonds();
    }

    var tabsWrap = document.getElementById("wsc-cat-tabs-wrap");
    if (tabsWrap) {
      tabsWrap.addEventListener("click", function (e) {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0)
          return;
        var link = e.target.closest("[data-wsc-cat-key]");
        if (!link) return;
        var nextKey = link.getAttribute("data-wsc-cat-key");
        if (!nextKey) return;
        e.preventDefault();
        switchCategory(nextKey, {
          pushUrl: true,
          targetUrl: link.getAttribute("href"),
        });
      });
    }

    try {
      if (window.history && window.history.replaceState) {
        window.history.replaceState(
          { wscPageType: cfg.pageType },
          "",
          window.location.href,
        );
      }
    } catch {
      /* ignore history restrictions */
    }

    window.addEventListener("popstate", function (e) {
      var targetType =
        (e.state && e.state.wscPageType) ||
        resolvePageTypeFromPathname(window.location.pathname);
      if (targetType && targetType !== state.pageType) {
        switchCategory(targetType, { pushUrl: false });
      }
    });

    Filters.renderFilterBar(
      filtersEl,
      state.pageType,
      state,
      updateAndReload,
      cfg,
      uiState,
    );
    fetchDiamonds();
  }

  window.addEventListener("wsc:byor-state-changed", refreshCurrentSurface);

  if (cfg.pageType === "detail") {
    loadDetailPage();
  } else {
    loadListingPage();
  }
})();
