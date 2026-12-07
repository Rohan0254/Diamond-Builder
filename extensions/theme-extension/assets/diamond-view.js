(function () {
  var cfg = window.__WSC_DR_CONFIG__;
  var Filters = window.WscDiamondFilters;
  if (!cfg || !Filters || !cfg.pageType) return;

  var LIST_STATE_PREFIX = "wsc_byor_list_";
  var WISHLIST_KEY = "wsc_byor_wishlist";
  var COMPARE_KEY = "wsc_byor_compare";
  var activeController = null;
  var root = null;
  var lastData = null;
  var loadingMore = false;
  var loadMoreObserver = null;
  var spinTimer = null;
  var activeDragCleanup = null;
  var facetsByCategory = {};
  var detailHost = null;

  function getCustomization() {
    if (window.WscByor && typeof window.WscByor.getCustomization === "function") {
      return window.WscByor.getCustomization() || {};
    }
    return (cfg.setting && cfg.setting.customization) || {};
  }

  var cu = getCustomization();
  var pageCatMeta = Filters.CATEGORY_CONFIGS[cfg.pageType] || Filters.CATEGORY_CONFIGS.natural;
  var uiState = {
    layout: cu.filterLayout === "side" ? "side" : "upper",
    expandedAccordions: new Set(),
    closedSections: new Set(),
    colourMode: pageCatMeta.defaultColourMode || "white",
    mobileOpen: false,
    upperMoreOpen: false,
    totalCount: null,
    facets: null,
    pdpTab: cu.enable3DViewer !== false ? "360" : "hd",
    rotationAngle: 0,
    autoSpin: false,
    useInteractive360Fallback: false,
  };

  var defaultState = {
    pageType: cfg.pageType,
    viewMode: "grid",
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
    writeStorage(LIST_STATE_PREFIX + (next.pageType || cfg.pageType), Object.assign({}, next, { page: 1 }));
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
      'iframe[src*="/embed/diamonds"], iframe[src*="diamonds"], iframe[src*="embed/"]'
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
    var scope = document.querySelector("main") || document.getElementById("MainContent") || document.body;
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
    var active = SORT_OPTIONS.filter(function (o) { return o.value === current; })[0] || SORT_OPTIONS[0];
    var lastGroup = "";
    var items = SORT_OPTIONS.map(function (o) {
      var sep = lastGroup && o.group !== lastGroup ? '<li class="wsc-sort-sep" role="separator"></li>' : "";
      lastGroup = o.group;
      var on = o.value === active.value;
      return (
        sep +
        '<li role="option" tabindex="-1" class="wsc-sort-opt' + (on ? " is-selected" : "") +
        '" data-wsc-sort="' + esc(o.value) + '" aria-selected="' + (on ? "true" : "false") + '">' +
        "<span>" + esc(o.label) + "</span>" + (on ? SORT_CHECK_SVG : "") + "</li>"
      );
    }).join("");
    return (
      '<div class="wsc-sort-dd">' +
      '<button type="button" class="wsc-sort-trigger" aria-haspopup="listbox" aria-expanded="false">' +
      '<svg class="wsc-sort-ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4"/></svg>' +
      '<span class="wsc-sort-label">Sort by</span>' +
      '<span class="wsc-sort-value">' + esc(active.label) + "</span>" +
      '<svg class="wsc-sort-chev" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>' +
      "</button>" +
      '<ul class="wsc-sort-menu" role="listbox" aria-label="Sort diamonds">' +
      '<li class="wsc-sort-head" role="presentation"><span>Sort by</span>' +
      '<button type="button" class="wsc-sort-close" data-wsc-sort-close="1" aria-label="Close sort options">' +
      '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="6" y1="6" x2="18" y2="18"/><line x1="18" y1="6" x2="6" y2="18"/></svg>' +
      "</button></li>" +
      items + "</ul>" +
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
      opt.addEventListener("click", function () { pick(opt); });
      opt.addEventListener("keydown", function (e) {
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          var next = opts[(i + (e.key === "ArrowDown" ? 1 : opts.length - 1)) % opts.length];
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

  function showToast(msg) {
    var wrap = document.querySelector(".wsc-toast-wrap");
    if (!wrap) {
      wrap = document.createElement("div");
      wrap.className = "wsc-toast-wrap";
      document.body.appendChild(wrap);
    }
    var item = document.createElement("div");
    item.className = "wsc-toast";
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
    }, 2400);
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
    if (window.WscByor && typeof window.WscByor.savePreviewDiamond === "function") {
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
    var st = window.WscByor && window.WscByor.getState ? window.WscByor.getState() : null;
    return st && st.diamond ? String(st.diamond.id || "") : "";
  }

  // Placeholder for stones without a photo: the same shape icon used in the shape filter.
  function shapePlaceholderSvg(shape, svgClass) {
    return Filters.getShapeSvg(shape || "Round", 0, "wsc-diamond-svg " + (svgClass || "wsc-diamond-svg--card"));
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
    container.querySelectorAll("img[data-wsc-fallback-shape]").forEach(function (img) {
      img.addEventListener("error", function () {
        var shape = img.getAttribute("data-wsc-fallback-shape") || "Round";
        var cls = img.getAttribute("data-wsc-fallback-cls") || "wsc-diamond-svg--card";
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
    var from = rawFrom.toLowerCase() === "naturalcolored" ? "naturalColored" : rawFrom.toLowerCase();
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
  var ICON_CHECK =
    '<svg class="wsc-ico-xs" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';
  var ICON_COMPARE =
    '<svg class="wsc-ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 3.5a1 1 0 1 0 2 0a1 1 0 1 0 -2 0 M12 4.5V20 M8.5 20H15.5 M4.5 7H19.5 M4.5 7V10 M19.5 7V10 M3 10H6L8 12.5L4.5 17L1 12.5Z M18 10H21L23 12.5L19.5 17L16 12.5Z"/></svg>';
  var ICON_PLUS =
    '<svg class="wsc-ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';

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
              '<div><span>Color / Clarity</span><strong>' +
              esc(((d.color || d.colore) || "—") + " / " + (d.clarity || "—")) +
              "</strong></div>" +
              (d.gemType ? '<div><span>Gem Type</span><strong>' + esc(d.gemType) + "</strong></div>" : "") +
              (d.intensity ? '<div><span>Intensity</span><strong>' + esc(d.intensity) + "</strong></div>" : "") +
              '<div><span>Cut / Polish</span><strong>' +
              esc((d.cut || "—") + " / " + ((d.polish || d.pol) || "—")) +
              "</strong></div>" +
              '<div><span>Table / Depth</span><strong>' +
              esc((d.table ? d.table + "%" : "—") + " / " + (d.depth ? d.depth + "%" : "—")) +
              "</strong></div>" +
              '<div><span>L/W Ratio</span><strong>' +
              esc(d.lwRatio || "—") +
              "</strong></div>" +
              '<div><span>Certificate</span><strong>' +
              esc([d.certificate, d.reportNo || d.ReportNo].filter(Boolean).join(" ") || "—") +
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
      })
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
    var certNum = diamond.reportNo || diamond.ReportNo || diamond.stockId || "Pending Verification";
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
      '<span class="wsc-cert-monogram">' + esc(certLabel.slice(0, 4)) + "</span>" +
      '<div><h3>' + esc(certLabel) + ' Diamond Grading Report</h3><p>Digital Verification Preview</p></div>' +
      "</div>" +
      '<button type="button" class="wsc-popup-close" aria-label="Close">&times;</button>' +
      "</div>" +
      '<div class="wsc-cert-dossier">' +
      '<div class="wsc-cert-dossier-top">' +
      '<div><span class="wsc-cert-eyebrow">Certified Dossier</span><div class="wsc-cert-num">' +
      esc([diamond.certificate, certNum].filter(Boolean).join(" ")) +
      "</div></div>" +
      '<span class="wsc-cert-verified">VERIFIED</span>' +
      "</div>" +
      '<div class="wsc-cert-grid">' +
      '<div><span>Shape</span><strong>' + esc(diamond.shape || "—") + "</strong></div>" +
      '<div><span>Measurements</span><strong>' + esc(diamond.measurement || "—") + "</strong></div>" +
      '<div><span>Carat Weight</span><strong>' + esc(diamond.carats != null ? diamond.carats + " ct" : "—") + "</strong></div>" +
      '<div><span>Color Grade</span><strong>' + esc((diamond.color || diamond.colore) || "—") + "</strong></div>" +
      '<div><span>Clarity Grade</span><strong>' + esc(diamond.clarity || "—") + "</strong></div>" +
      '<div><span>Cut Grade</span><strong>' + esc(diamond.cut || "—") + "</strong></div>" +
      '<div><span>Polish / Symmetry</span><strong>' + esc([diamond.polish || diamond.pol, diamond.symmetry || diamond.symm].filter(Boolean).join(" / ") || "—") + "</strong></div>" +
      '<div><span>Table / Depth</span><strong>' + esc([diamond.table ? diamond.table + "%" : "", diamond.depth ? diamond.depth + "%" : ""].filter(Boolean).join(" / ") || "—") + "</strong></div>" +
      "</div>" +
      '<div class="wsc-cert-foot">' +
      '<span>Laser inscribed reference: <strong>' + esc(certNum) + "</strong></span>" +
      (diamond.pdf
        ? '<a class="wsc-btn-primary-sm" href="' + esc(diamond.pdf) + '" target="_blank" rel="noopener noreferrer">Open Official PDF ↗</a>'
        : "") +
      "</div></div></div>";

    backdrop.addEventListener("click", function (e) {
      if (e.target === backdrop || e.target.closest(".wsc-popup-close")) {
        closeModalOverlay("wsc-cert-modal");
      }
    });
    document.body.appendChild(backdrop);
  }

  function stop360Loop() {
    if (spinTimer) {
      window.clearInterval(spinTimer);
      spinTimer = null;
    }
    if (activeDragCleanup) {
      activeDragCleanup();
      activeDragCleanup = null;
    }
  }

  function update360Visual(angle) {
    uiState.rotationAngle = angle;
    var el = document.getElementById("wsc-pdp-rotatable");
    var ind = document.getElementById("wsc-pdp-angle");
    var sheen = document.getElementById("wsc-pdp-sheen");
    var normDeg = Math.round(((angle % 360) + 360) % 360);
    if (el) {
      var scaleX = (0.82 + 0.18 * Math.abs(Math.cos((angle * Math.PI) / 180))).toFixed(3);
      el.style.transform = "rotate(" + angle + "deg) scaleX(" + scaleX + ")";
    }
    if (ind) ind.textContent = normDeg + "°";
    if (sheen) {
      var pos = (normDeg / 360) * 100;
      sheen.style.background =
        "radial-gradient(circle at " + pos + "% 30%, rgba(255,255,255,0.92), transparent 62%)";
    }
  }

  function wire360Stage(diamond) {
    stop360Loop();
    var stage = document.getElementById("wsc-pdp-360-stage");
    if (!stage) return;

    var dragging = false;
    var startX = 0;
    var startAngle = uiState.rotationAngle;

    var onStart = function (clientX) {
      dragging = true;
      startX = clientX;
      startAngle = uiState.rotationAngle;
      if (uiState.autoSpin) {
        uiState.autoSpin = false;
        if (spinTimer) {
          window.clearInterval(spinTimer);
          spinTimer = null;
        }
        var spinBtn = document.getElementById("wsc-spin-toggle");
        if (spinBtn) spinBtn.textContent = "Auto Spin";
      }
    };

    var onMove = function (clientX) {
      if (!dragging) return;
      var delta = clientX - startX;
      update360Visual(startAngle + delta * 0.9);
    };

    var onEnd = function () {
      dragging = false;
    };

    var onMouseDown = function (e) {
      onStart(e.clientX);
    };
    var onMouseMove = function (e) {
      onMove(e.clientX);
    };
    var onTouchStart = function (e) {
      if (e.touches && e.touches[0]) onStart(e.touches[0].clientX);
    };
    var onTouchMove = function (e) {
      if (e.touches && e.touches[0]) onMove(e.touches[0].clientX);
    };

    stage.addEventListener("mousedown", onMouseDown);
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onEnd);
    stage.addEventListener("touchstart", onTouchStart, { passive: true });
    stage.addEventListener("touchmove", onTouchMove, { passive: true });
    stage.addEventListener("touchend", onEnd);

    activeDragCleanup = function () {
      stage.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onEnd);
      stage.removeEventListener("touchstart", onTouchStart);
      stage.removeEventListener("touchmove", onTouchMove);
      stage.removeEventListener("touchend", onEnd);
    };

    if (uiState.autoSpin) {
      spinTimer = window.setInterval(function () {
        update360Visual((uiState.rotationAngle + 3) % 360);
      }, 30);
    }

    var toggleSpin = document.getElementById("wsc-spin-toggle");
    if (toggleSpin) {
      toggleSpin.addEventListener("click", function () {
        uiState.autoSpin = !uiState.autoSpin;
        renderDetailView(diamond, false);
      });
    }
  }

  function renderDetailStageHtml(diamond) {
    var allow3D = cu.enable3DViewer !== false;
    var activeTab = !allow3D && uiState.pdpTab === "360" ? "hd" : uiState.pdpTab;

    if (activeTab === "360") {
      if (diamond.video && !uiState.useInteractive360Fallback) {
        var isMp4 = /\.(mp4|webm|mov)(\?|$)/i.test(String(diamond.video));
        var playerHtml = isMp4
          ? '<video class="wsc-pdp-video" src="' + esc(diamond.video) + '" controls autoplay muted loop playsinline></video>'
          : '<iframe class="wsc-pdp-iframe" src="' + esc(diamond.video) + '" title="' + esc(diamond.title || "360° Diamond Video") + '" allow="autoplay; fullscreen" loading="lazy"></iframe>';

        return (
          '<div class="wsc-pdp-stage wsc-pdp-stage--video">' +
          '<div class="wsc-pdp-stage-top">' +
          '<span class="wsc-pdp-badge">360° Video</span>' +
          '<button type="button" class="wsc-stage-pill-btn" data-wsc-360-mode="interactive">Interactive Facet View</button>' +
          "</div>" +
          playerHtml +
          "</div>"
        );
      }

      var deg = Math.round(((uiState.rotationAngle % 360) + 360) % 360);
      var scaleX = (0.82 + 0.18 * Math.abs(Math.cos((uiState.rotationAngle * Math.PI) / 180))).toFixed(3);
      var sheenPos = (deg / 360) * 100;

      return (
        '<div id="wsc-pdp-360-stage" class="wsc-pdp-stage wsc-stage-360">' +
        '<span id="wsc-pdp-sheen" class="wsc-pdp-sheen" aria-hidden="true" style="background: radial-gradient(circle at ' +
        sheenPos +
        '% 30%, rgba(255,255,255,0.92), transparent 62%);">&#8203;</span>' +
        '<div class="wsc-pdp-stage-top">' +
        '<div class="wsc-pdp-badge-pair">' +
        '<span class="wsc-pdp-badge">360° Interactive</span>' +
        '<span id="wsc-pdp-angle" class="wsc-pdp-angle">' + deg + "°</span>" +
        "</div>" +
        '<div class="wsc-pdp-stage-btns">' +
        (diamond.video
          ? '<button type="button" class="wsc-stage-pill-btn" data-wsc-360-mode="video">360° Video</button>'
          : "") +
        '<button type="button" id="wsc-spin-toggle" class="wsc-stage-pill-btn">' +
        (uiState.autoSpin ? "Pause Spin" : "Auto Spin") +
        "</button></div></div>" +
        '<div id="wsc-pdp-rotatable" class="wsc-pdp-rotatable" style="transform: rotate(' +
        uiState.rotationAngle +
        "deg) scaleX(" +
        scaleX +
        ');">' +
        renderStoneVisual(diamond, "wsc-pdp-img", "wsc-diamond-svg--pdp") +
        "</div>" +
        '<div class="wsc-pdp-drag-hint">' +
        '<span>&#8596; Drag left or right to inspect facets</span>' +
        "</div></div>"
      );
    }

    if (activeTab === "hd") {
      return (
        '<div class="wsc-pdp-stage wsc-pdp-stage--hd">' +
        '<span class="wsc-pdp-badge wsc-pdp-badge--float">10× Loupe HD View</span>' +
        '<div class="wsc-pdp-hd-frame">' +
        renderStoneVisual(diamond, "wsc-pdp-img", "wsc-diamond-svg--pdp") +
        "</div>" +
        '<p class="wsc-pdp-caption">Measurements: <strong>' +
        esc(diamond.measurement || "Standard Calibrated") +
        "</strong></p></div>"
      );
    }

    var caratNum = Math.max(0.25, Number(diamond.carats) || 1);
    var pxSize = Math.min(48, Math.max(22, Math.round(20 + caratNum * 12)));
    return (
      '<div class="wsc-pdp-stage wsc-pdp-stage--hand">' +
      '<span class="wsc-pdp-badge wsc-pdp-badge--float">On-Hand Scale · Size 6.0</span>' +
      '<div class="wsc-hand-wrap">' +
      '<svg class="wsc-hand-svg" viewBox="0 0 200 240" fill="none">' +
      '<path d="M56 235 L56 128 C56 118 72 118 72 128 L72 68 C72 56 90 56 90 68 L90 48 C90 36 108 36 108 48 L108 62 C108 50 126 50 126 62 L126 96 C126 86 144 88 144 100 L144 235 Z" fill="#EFEAE4" stroke="#D6CFC7" stroke-width="1.5"/>' +
      '<rect x="72" y="136" width="18" height="4" rx="2" fill="#D1D5DB" stroke="#6B7280" stroke-width="0.6"/>' +
      "</svg>" +
      '<div class="wsc-hand-stone" style="width:' +
      pxSize +
      "px;height:" +
      pxSize +
      'px;">' +
      Filters.getFacetedDiamondSvg(diamond.shape, "wsc-diamond-svg--full") +
      "</div></div>" +
      '<p class="wsc-pdp-caption">' +
      esc((diamond.carats != null ? diamond.carats + "ct " : "") + (diamond.shape || "Diamond")) +
      " shown to scale on a US 6.0 hand</p></div>"
    );
  }

  function build4CsScaleHtml(diamond) {
    var colorScale = ["J", "I", "H", "G", "F", "E", "D"];
    var clarityScale = ["SI2", "SI1", "VS2", "VS1", "VVS2", "VVS1", "IF", "FL"];
    var cutScale = ["Good", "Very Good", "Excellent", "Ideal"];

    var curColor = String(diamond.color || diamond.colore || "").trim();
    var isColorInScale = colorScale.indexOf(curColor.toUpperCase()) !== -1;
    var curClarity = String(diamond.clarity || "").trim().toUpperCase();
    var curCut = String(diamond.cut || "").trim();

    var colorRowHtml = isColorInScale
      ? '<div class="wsc-scale-grid wsc-scale-grid--7">' +
        colorScale
          .map(function (c) {
            return (
              '<div class="wsc-scale-cell' +
              (c === curColor.toUpperCase() ? " is-active" : "") +
              '">' +
              esc(c) +
              "</div>"
            );
          })
          .join("") +
        "</div>"
      : '<div class="wsc-scale-pill-val">' + esc(curColor || "Natural / Fancy Color") + "</div>";

    return (
      '<div class="wsc-pdp-scale-card">' +
      '<div class="wsc-pdp-scale-heading">4Cs Grading Scale Position</div>' +
      '<div class="wsc-scale-row">' +
      '<div class="wsc-scale-meta"><span>Color Grade ' +
      (isColorInScale ? "(J &rarr; D)" : "") +
      "</span><strong>" +
      esc(curColor || "—") +
      "</strong></div>" +
      colorRowHtml +
      "</div>" +
      '<div class="wsc-scale-row">' +
      '<div class="wsc-scale-meta"><span>Clarity Grade (SI2 &rarr; FL)</span><strong>' +
      esc(diamond.clarity || "—") +
      "</strong></div>" +
      '<div class="wsc-scale-grid wsc-scale-grid--8">' +
      clarityScale
        .map(function (cl) {
          return (
            '<div class="wsc-scale-cell' +
            (cl === curClarity ? " is-active" : "") +
            '">' +
            esc(cl) +
            "</div>"
          );
        })
        .join("") +
      "</div></div>" +
      '<div class="wsc-scale-row">' +
      '<div class="wsc-scale-meta"><span>Cut Grade (Good &rarr; Ideal)</span><strong>' +
      esc(curCut || "—") +
      "</strong></div>" +
      '<div class="wsc-scale-grid wsc-scale-grid--4">' +
      cutScale
        .map(function (ct) {
          return (
            '<div class="wsc-scale-cell' +
            (ct.toLowerCase() === curCut.toLowerCase() ? " is-active" : "") +
            '">' +
            esc(ct) +
            "</div>"
          );
        })
        .join("") +
      "</div></div></div>"
    );
  }

  function renderDetailView(diamond, isHydrating, targetEl) {
    stop360Loop();
    var host = targetEl || detailHost || root;
    detailHost = host;
    var inPopup = host !== root;
    var selectedId = getSelectedDiamondId();
    var isSelected = Boolean(selectedId && String(diamond.id) === selectedId);
    var backInfo = resolveBackUrl();
    var backMeta = Filters.CATEGORY_CONFIGS[backInfo.key] || Filters.CATEGORY_CONFIGS.natural;
    var allow3D = cu.enable3DViewer !== false;
    var showCompare = cu.showCompareOnCards === true;
    var activeTab = !allow3D && uiState.pdpTab === "360" ? "hd" : uiState.pdpTab;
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
      ["Color Grade", (diamond.color || diamond.colore) || "—"],
      ["Clarity Grade", diamond.clarity || "—"],
      ["Cut Grade", diamond.cut || "—"],
      ["Polish", (diamond.polish || diamond.pol) || "—"],
      ["Symmetry", (diamond.symmetry || diamond.symm) || "—"],
      ["Fluorescence", (diamond.fluorescence || diamond.flo) || "—"],
      ...(diamond.treatment ? [["Treatment", diamond.treatment]] : []),
      ["Table %", diamond.table != null ? diamond.table + "%" : "—"],
      ["Depth %", diamond.depth != null ? diamond.depth + "%" : "—"],
      ["Length / Width Ratio", diamond.lwRatio || "—"],
      ["Measurements", diamond.measurement || "—"],
      ["Girdle", diamond.girdle || "—"],
      ["Culet", diamond.culet || "—"],
      ["Certificate #", [diamond.certificate, diamond.reportNo || diamond.ReportNo].filter(Boolean).join(" ") || "—"],
      ["Category", diamond.category || "Certified Stone"],
    ];

    var viewTabs = [];
    if (allow3D) {
      viewTabs.push(
        '<button type="button" class="wsc-pdp-tab' +
          (activeTab === "360" ? " is-active" : "") +
          '" data-wsc-pdp-tab="360">360° View</button>'
      );
    }
    viewTabs.push(
      '<button type="button" class="wsc-pdp-tab' +
        (activeTab === "hd" ? " is-active" : "") +
        '" data-wsc-pdp-tab="hd">HD Photo</button>',
      '<button type="button" class="wsc-pdp-tab' +
        (activeTab === "hand" ? " is-active" : "") +
        '" data-wsc-pdp-tab="hand">On-Hand</button>',
      '<button type="button" class="wsc-pdp-tab wsc-pdp-tab--report" id="wsc-open-cert-btn">' +
        esc(certLabel) +
        " Report</button>"
    );

    var fullPageUrl = inPopup ? detailUrlFor(diamond.id, cfg.pageType) : "";
    var topbarHtml = inPopup
      ? '<div class="wsc-pdp-topbar wsc-pdp-topbar--popup">' +
        '<strong class="wsc-quickview-heading">Diamond Details</strong>' +
        '<div class="wsc-pdp-top-actions">' +
        (isHydrating ? '<span class="wsc-filter-subtitle">Refreshing live details…</span>' : "") +
        (fullPageUrl
          ? '<a class="wsc-detail-back" href="' + esc(fullPageUrl) + '">View Full Page &rarr;</a>'
          : "") +
        '<button type="button" class="wsc-popup-close" data-wsc-quick-close="1" aria-label="Close">&times;</button>' +
        "</div></div>"
      : '<div class="wsc-pdp-topbar">' +
        '<div class="wsc-pdp-breadcrumb">' +
        '<a href="/">Home</a><span>/</span>' +
        '<a href="' + esc(backInfo.url) + '">' + esc(backMeta.title) + "</a><span>/</span>" +
        '<strong>' + esc(diamond.title || "Diamond Details") + "</strong>" +
        "</div>" +
        '<div class="wsc-pdp-top-actions">' +
        (isHydrating ? '<span class="wsc-filter-subtitle">Refreshing live details…</span>' : "") +
        '<a class="wsc-detail-back" href="' + esc(backInfo.url) + '">&larr; Back to All Diamonds</a>' +
        "</div></div>";

    host.innerHTML =
      '<div class="wsc-pdp-wrap">' +
      topbarHtml +
      '<div class="wsc-pdp-hero">' +
      '<div class="wsc-pdp-media-col">' +
      renderDetailStageHtml(diamond) +
      '<div class="wsc-pdp-tabs wsc-pdp-tabs--cols-' + viewTabs.length + '">' +
      viewTabs.join("") +
      "</div></div>" +
      '<div class="wsc-pdp-info">' +
      '<div class="wsc-pdp-meta-row">' +
      '<div class="wsc-pdp-meta-left">' +
      '<span class="wsc-cert-pill">' + ICON_SHIELD + " " + esc(certLabel) + " Certified</span>" +
      (diamond.stockId ? '<span class="wsc-sku-code">SKU: ' + esc(diamond.stockId) + "</span>" : "") +
      "</div>" +
      '<div class="wsc-pdp-icon-group">' +
      '<button type="button" class="wsc-icon-circle' + (isWish ? " is-wish" : "") + '" id="wsc-pdp-wish" aria-label="Wishlist">' +
      iconHeart(isWish) +
      "</button>" +
      (showCompare
        ? '<button type="button" class="wsc-icon-circle' + (isComp ? " is-comp" : "") + '" id="wsc-pdp-compare" aria-label="Compare">' +
          ICON_COMPARE +
          "</button>"
        : "") +
      "</div></div>" +
      '<div>' +
      '<h1 class="wsc-pdp-title">' + esc(diamond.title || "Diamond") + "</h1>" +
      '<div class="wsc-pdp-price-row">' +
      '<span class="wsc-pdp-price">' + esc(formatMoney(diamond.price)) + "</span>" +
      '<span class="wsc-pdp-monthly">Loose Stone · From <strong>' + esc(formatMoney(monthly)) + "/mo</strong> at 0% APR</span>" +
      (isSelected ? '<span class="wsc-detail-selected-pill">✓ Selected for Ring</span>' : "") +
      "</div></div>" +
      '<div class="wsc-pdp-quick-grid">' +
      [
        ["Carat", diamond.carats != null ? diamond.carats + " ct" : "—"],
        diamond.gemType ? ["Gem Type", diamond.gemType] : ["Color", diamond.color || diamond.colore || "—"],
        diamond.intensity ? ["Intensity", diamond.intensity] : ["Clarity", diamond.clarity || "—"],
        diamond.gemType ? ["Color", diamond.color || diamond.colore || "—"] : ["Cut", diamond.cut || "—"],
      ]
        .map(function (box) {
          return (
            '<div class="wsc-pdp-quick-box">' +
            "<span>" + esc(box[0]) + "</span>" +
            "<strong>" + esc(box[1]) + "</strong>" +
            "</div>"
          );
        })
        .join("") +
      "</div>" +
      build4CsScaleHtml(diamond) +
      '<div class="wsc-pdp-cta-stack">' +
      '<button type="button" class="wsc-choose-btn' +
      (isSelected ? " wsc-choose-btn--selected" : "") +
      '" id="wsc-choose-diamond-btn">' +
      (isSelected ? "✓ Selected — Continue Pairing Setting" : "Select This Diamond") +
      "</button>" +
      '<div id="wsc-detail-cart-status">' +
      '<button type="button" class="wsc-btn-outline-full" id="wsc-add-loose-btn">' +
      "Add Loose Diamond · " + esc(formatMoney(diamond.price)) +
      "</button>" +
      "</div></div>" +
      '<div class="wsc-pdp-trust">' +
      [
        "Free Insured Shipping",
        "30-Day Returns",
        "Lifetime Warranty",
        certLabel + " Verified",
      ]
        .map(function (badge) {
          return (
            '<div class="wsc-trust-item">' +
            '<span class="wsc-trust-dot">' + ICON_CHECK + "</span>" +
            "<span>" + esc(badge) + "</span></div>"
          );
        })
        .join("") +
      "</div></div></div>" +
      '<section class="wsc-pdp-dossier">' +
      '<div class="wsc-dossier-head">' +
      '<div><span class="wsc-dossier-eyebrow">Certified Dossier</span><h2 class="wsc-dossier-title">Technical Specifications</h2></div>' +
      '<button type="button" class="wsc-dossier-link" id="wsc-open-cert-link">' +
      "View Official Certificate" +
      ((diamond.reportNo || diamond.ReportNo) ? " (" + esc(diamond.reportNo || diamond.ReportNo) + ")" : "") +
      " &rarr;</button></div>" +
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
      "</div></section></div>";

    wireImageFallbacks(host);
    if (activeTab === "360" && (!diamond.video || uiState.useInteractive360Fallback)) {
      wire360Stage(diamond);
    }

    host.querySelectorAll("[data-wsc-pdp-tab]").forEach(function (tabBtn) {
      tabBtn.addEventListener("click", function () {
        uiState.pdpTab = tabBtn.getAttribute("data-wsc-pdp-tab");
        renderDetailView(diamond, false);
      });
    });

    host.querySelectorAll("[data-wsc-360-mode]").forEach(function (modeBtn) {
      modeBtn.addEventListener("click", function () {
        uiState.useInteractive360Fallback =
          modeBtn.getAttribute("data-wsc-360-mode") === "interactive";
        renderDetailView(diamond, false);
      });
    });

    ["wsc-open-cert-btn", "wsc-open-cert-link"].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) {
        el.addEventListener("click", function () {
          openCertModal(diamond);
        });
      }
    });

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
    if (chooseBtn && window.WscByor) {
      chooseBtn.addEventListener("click", function () {
        window.WscByor.chooseDiamond(diamond);
      });
    }

    var looseBtn = document.getElementById("wsc-add-loose-btn");
    if (looseBtn && window.WscByor && window.WscByor.addLooseDiamond) {
      looseBtn.addEventListener("click", function () {
        looseBtn.disabled = true;
        looseBtn.textContent = "Adding Diamond to Cart…";
        window.WscByor.addLooseDiamond(diamond).finally(function () {
          looseBtn.disabled = false;
          looseBtn.textContent = "Add Loose Diamond · " + formatMoney(diamond.price);
        });
      });
    }

    if (window.WscByor && window.WscByor.isDiamondInCart) {
      var currentStoneId = String(diamond.id || "");
      window.WscByor.isDiamondInCart(diamond).then(function (inCart) {
        if (!inCart) return;
        var slot = document.getElementById("wsc-detail-cart-status");
        var chooseEl = document.getElementById("wsc-choose-diamond-btn");
        if (!slot || (diamond.id && String(diamond.id) !== currentStoneId)) return;
        slot.innerHTML = '<a class="wsc-btn-cart-link" href="/cart">✓ Already in Cart · Go to Cart</a>';
        if (chooseEl && !isSelected) {
          chooseEl.textContent = "Pair With Ring Setting";
        }
      });
    }
  }

  function closeDiamondQuickView() {
    var el = document.getElementById("wsc-quickview");
    if (!el) return;
    stop360Loop();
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
    if (window.WscByor && typeof window.WscByor.savePreviewDiamond === "function") {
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

    uiState.rotationAngle = 0;
    renderDetailView(diamond, true, body);

    var apiBase = (cfg.appUrl || "").replace(/\/+$/, "");
    var requestedId = String(diamond.id);
    fetch(apiBase + "/api/diamonds?id=" + encodeURIComponent(requestedId))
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
    fetch(apiBase + "/api/diamonds?id=" + encodeURIComponent(pid))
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
          root.innerHTML = '<div class="wsc-empty">Unable to load diamond details right now.</div>';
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
          var specParts = [d.gemType, d.intensity, d.color || d.colore, d.clarity, d.cut].filter(Boolean);
          if (!specParts.length && (d.shape || d.category)) specParts = [d.shape || d.category];
          var specHtml = specParts
            .map(function (part) {
              return "<span>" + esc(part) + "</span>";
            })
            .join('<span class="wsc-lcard-spec-sep" aria-hidden="true">|</span>');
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
            renderStoneVisual(d, "wsc-lcard-img", "wsc-diamond-svg--card") +
            "</div>" +
            '<button type="button" class="wsc-icon-circle wsc-lcard-quick" data-wsc-quick="' +
            esc(d.id) +
            '" title="Quick view" aria-label="Quick view diamond details">' +
            ICON_PLUS +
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
            '<div class="wsc-lcard-price-row">' +
            '<strong class="wsc-lcard-price">' +
            esc(formatMoney(d.price)) +
            "</strong>" +
            '<span class="wsc-lcard-sep">|</span>' +
            '<span class="wsc-lcard-cert">' +
            ICON_SHIELD +
            "<span>" +
            esc(certText) +
            "</span></span></div>" +
            '<button type="button" class="wsc-lcard-choose' +
            (isSelected ? " is-selected" : "") +
            '" data-wsc-choose="' +
            esc(d.id) +
            '">' +
            (isSelected ? ICON_CHECK + "<span>Selected Diamond</span>" : "Choose This Diamond") +
            "</button></div></article>"
          );
        })
        .join("") +
      "</div>"
    );
  }

  function renderListTable(diamonds) {
    var selectedId = getSelectedDiamondId();
    var wishlist = getWishlistSet();
    var showCompare = cu.showCompareOnCards === true;
    var allow3D = cu.enable3DViewer !== false;

    return (
      '<div class="wsc-list-stack">' +
      diamonds
        .map(function (d) {
          var sid = String(d.id);
          var isSelected = Boolean(selectedId && sid === selectedId);
          var isWish = wishlist.has(sid);
          var isComp = showCompare && isInCompare(sid);
          var specBits = [
            d.gemType,
            d.intensity,
            d.color || d.colore,
            d.clarity,
            d.cut,
            d.table != null ? "Table " + d.table + "%" : "",
            d.depth != null ? "Depth " + d.depth + "%" : "",
          ].filter(Boolean);

          return (
            '<article class="wsc-lrow' +
            (isSelected ? " is-selected" : "") +
            '" data-wsc-open="' +
            esc(d.id) +
            '">' +
            '<div class="wsc-lrow-media">' +
            (allow3D ? '<span class="wsc-lcard-360">360°</span>' : "") +
            renderStoneVisual(d, "wsc-lrow-img", "wsc-diamond-svg--list") +
            "</div>" +
            '<div class="wsc-lrow-info">' +
            '<h3 class="wsc-lrow-title">' +
            esc(d.title || "Diamond") +
            "</h3>" +
            '<p class="wsc-lrow-meta">' +
            esc(specBits.join(" | ")) +
            "</p>" +
            '<div class="wsc-lcard-price-row">' +
            '<strong class="wsc-lcard-price">' +
            esc(formatMoney(d.price)) +
            "</strong>" +
            '<span class="wsc-lcard-sep">|</span>' +
            '<span class="wsc-lcard-cert">' +
            ICON_SHIELD +
            "<span>" +
            esc((d.certificate || "Lab") + " Certified") +
            "</span></span></div></div>" +
            '<div class="wsc-lrow-actions">' +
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
            '<button type="button" class="wsc-btn-outline-sm" data-wsc-open-btn="' +
            esc(d.id) +
            '">Details</button>' +
            '<button type="button" class="wsc-btn-primary-sm' +
            (isSelected ? " is-selected" : "") +
            '" data-wsc-choose="' +
            esc(d.id) +
            '">' +
            (isSelected ? "Selected ✓" : "Choose This Diamond") +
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
      applyBtn.innerHTML = "Apply Filters (" + Number(total).toLocaleString() + ") &rsaquo;";
    });

    var catMeta = Filters.CATEGORY_CONFIGS[cfg.pageType] || Filters.CATEGORY_CONFIGS.natural;
    var showCompare = cu.showCompareOnCards === true;
    var cmpCount = getCompareList().length;
    var hasResults = diamonds.length > 0;
    var showCompareBtn = showCompare && (hasResults || cmpCount > 0);
    var activeFilterCount = typeof Filters.countActiveFilters === "function" ? Filters.countActiveFilters(state) : 0;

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
          ? '<button type="button" class="wsc-compare-btn" id="wsc-open-compare-drawer" aria-label="Compare (' + cmpCount + ')">' +
            ICON_COMPARE +
            '<span class="wsc-compare-text">Compare (' +
            cmpCount +
            ")</span>" +
            (cmpCount ? '<span class="wsc-tb-badge" aria-hidden="true">' + cmpCount + "</span>" : "") +
            "</button>"
          : "") +
        "</div>";
    }

    var toolbarHtml =
      '<div class="wsc-toolbar">' +
      '<div class="wsc-toolbar-heading">' +
      // Phones only: opens the filter bottom sheet (hidden from 980px, where filters sit inline).
      '<button type="button" class="wsc-mobile-filter-btn" data-wsc-open-filters="1" aria-label="Filters' +
      (activeFilterCount ? " (" + activeFilterCount + " active)" : "") + '">' +
      '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24" aria-hidden="true"><line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="17" x2="20" y2="17"/><circle cx="9" cy="7" r="2" fill="#fff"/><circle cx="15" cy="12" r="2" fill="#fff"/><circle cx="10" cy="17" r="2" fill="#fff"/></svg>' +
      (activeFilterCount ? '<span class="wsc-tb-badge" aria-hidden="true">' + activeFilterCount + "</span>" : "") +
      "</button>" +
      '<h1 class="wsc-toolbar-title">' +
      esc(total.toLocaleString()) +
      " " +
      esc(String(catMeta.title || "").trim().split(/\s+/).pop()) +
      "</h1></div>" +
      controlsHtml +
      "</div>";

    var bodyHtml =
      !hasResults
        ? '<div class="wsc-empty"><h3>No diamonds match your current filters</h3><p>Try widening your price, carat, or color criteria.</p>' +
          '<div class="wsc-empty-links"><button type="button" class="wsc-btn-primary-sm" data-wsc-empty-reset="1">Reset All Filters</button></div></div>'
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
      })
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

    viewEl.querySelectorAll("[data-wsc-open], [data-wsc-open-btn], [data-wsc-open-360]").forEach(function (el) {
      el.addEventListener("click", function (e) {
        if (e.target.closest("button[data-wsc-wish], button[data-wsc-compare], button[data-wsc-choose], button[data-wsc-quick]")) {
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
            if (entries.some(function (en) { return en.isIntersecting; })) loadMoreDiamonds();
          },
          { rootMargin: "0px 0px 600px 0px" }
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
      '<div class="wsc-skeleton-grid wsc-grid--' + esc(uiState.layout) + '">' + cards + "</div>";
  }

  function syncCategoryTabsDom() {
    var tabsWrap = document.getElementById("wsc-cat-tabs-wrap");
    if (tabsWrap) {
      tabsWrap.innerHTML = Filters.renderCategoryTabs(cfg.pageType, cfg);
    }
  }

  function updateOuterThemeHeading(prevTitle, nextTitle) {
    if (!nextTitle) return;
    if (document.title && prevTitle && document.title.indexOf(prevTitle) !== -1) {
      document.title = document.title.replace(prevTitle, nextTitle);
    } else if (document.title) {
      var shopSuffix = document.title.indexOf("–") !== -1
        ? " –" + document.title.split("–").slice(1).join("–")
        : document.title.indexOf("|") !== -1
        ? " |" + document.title.split("|").slice(1).join("|")
        : "";
      document.title = nextTitle + shopSuffix;
    }
    var themeH1 = document.querySelector(".main-page-title, main h1.page-title, .page-header h1");
    if (themeH1 && (!root || !root.contains(themeH1))) {
      var curTxt = String(themeH1.textContent || "").trim().toLowerCase();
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
    ].concat((Filters.TOGGLE_FILTERS || []).map(function (t) { return t.key; })).forEach(function (k) {
      if (state[k]) params.set(k, String(state[k]));
    });

    var apiBase = (cfg.appUrl || "").replace(/\/+$/, "");
    fetch(apiBase + "/api/diamonds?" + params.toString(), { signal: activeController.signal })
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
            })
          );
          var fresh = ((data && data.diamonds) || []).filter(function (d) {
            return !seen.has(String(d.id));
          });
          state.page = reqPage;
          var merged = Object.assign({}, lastData, {
            diamonds: prev.concat(fresh),
            totalCount: data && data.totalCount != null ? data.totalCount : lastData.totalCount,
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
              data.storefrontMeta.enabledCategories
            );
          }
          if (data.storefrontMeta.filterConfig) {
            cfg.setting = cfg.setting || {};
            cfg.setting.filterConfig = data.storefrontMeta.filterConfig;
            if (typeof Filters.setShapeIconConfig === "function") {
              Filters.setShapeIconConfig(data.storefrontMeta.filterConfig);
            }
            if (data.storefrontMeta.filterConfig.defaultSort && !readStorage(LIST_STATE_PREFIX + reqPageType, null)) {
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
            })
          );
        }

        if (data && data.facets) {
          facetsByCategory[reqPageType] = data.facets;
          uiState.facets = data.facets;
          uiState.totalCount = Number(data.totalCount || 0);
          if (data.facets.colorMode === "white" || data.facets.colorMode === "fancy") {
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
          viewEl.innerHTML = '<div class="wsc-empty">Unable to load stones right now.</div>';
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
        return cfg.enabledCategories[item.key] !== false && Boolean(pages[item.key]);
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
      '<section id="wsc-view-panel" class="wsc-results-col"></section>' +
      "</div>";

    var filtersEl = document.getElementById("wsc-filters-panel");

    function updateAndReload(patch, opts) {
      Object.assign(state, patch);
      saveCachedListState(state);
      Filters.renderFilterBar(filtersEl, state.pageType, state, updateAndReload, cfg, uiState);
      if (opts && opts.toast) showToast(opts.toast);
      if (opts && opts.scrollResults) {
        var viewPanel = document.getElementById("wsc-view-panel");
        if (viewPanel) viewPanel.scrollIntoView({ behavior: "smooth", block: "start" });
      }
      if (opts && opts.scrollTop) root.scrollIntoView({ behavior: "smooth", block: "start" });
      fetchDiamonds();
    }

    window.__wscRenderFilters = function () {
      Filters.renderFilterBar(filtersEl, state.pageType, state, updateAndReload, cfg, uiState);
    };

    function switchCategory(nextType, opts) {
      var o = opts || {};
      if (!nextType || nextType === state.pageType || !Filters.CATEGORY_CONFIGS[nextType]) return;
      var prevMeta = Filters.CATEGORY_CONFIGS[state.pageType] || Filters.CATEGORY_CONFIGS.natural;
      var nextMeta = Filters.CATEGORY_CONFIGS[nextType] || Filters.CATEGORY_CONFIGS.natural;
      var targetUrl = o.targetUrl || (cfg.pages && cfg.pages[nextType]) || "";

      if (o.pushUrl !== false && targetUrl && window.history && window.history.pushState) {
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
      Filters.renderFilterBar(filtersEl, state.pageType, state, updateAndReload, cfg, uiState);
      window.dispatchEvent(
        new CustomEvent("wsc:page-changed", {
          detail: {
            pageType: nextType,
            enabledCategories: cfg.enabledCategories,
          },
        })
      );
      fetchDiamonds();
    }

    var tabsWrap = document.getElementById("wsc-cat-tabs-wrap");
    if (tabsWrap) {
      tabsWrap.addEventListener("click", function (e) {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        var link = e.target.closest("[data-wsc-cat-key]");
        if (!link) return;
        var nextKey = link.getAttribute("data-wsc-cat-key");
        if (!nextKey) return;
        e.preventDefault();
        switchCategory(nextKey, { pushUrl: true, targetUrl: link.getAttribute("href") });
      });
    }

    try {
      if (window.history && window.history.replaceState) {
        window.history.replaceState({ wscPageType: cfg.pageType }, "", window.location.href);
      }
    } catch {
      /* ignore history restrictions */
    }

    window.addEventListener("popstate", function (e) {
      var targetType =
        (e.state && e.state.wscPageType) || resolvePageTypeFromPathname(window.location.pathname);
      if (targetType && targetType !== state.pageType) {
        switchCategory(targetType, { pushUrl: false });
      }
    });

    Filters.renderFilterBar(filtersEl, state.pageType, state, updateAndReload, cfg, uiState);
    fetchDiamonds();
  }

  window.addEventListener("wsc:byor-state-changed", refreshCurrentSurface);

  if (cfg.pageType === "detail") {
    loadDetailPage();
  } else {
    loadListingPage();
  }
})();
