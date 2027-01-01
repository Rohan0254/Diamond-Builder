(function () {
  var rawCfg = window.__WSC_DR_CONFIG__;
  if (!rawCfg) return;

  function hexToLuminance(hex) {
    var clean = String(hex || "")
      .trim()
      .replace(/^#/, "");
    if (/^[0-9a-f]{3}$/i.test(clean)) {
      clean = clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2];
    }
    if (!/^[0-9a-f]{6}$/i.test(clean)) clean = "1A1A1A";
    var vals = [0, 2, 4].map(function (i) {
      var c = parseInt(clean.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * vals[0] + 0.7152 * vals[1] + 0.0722 * vals[2];
  }

  function contrastRatio(a, b) {
    var l1 = hexToLuminance(a);
    var l2 = hexToLuminance(b);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  }

  function pickContrastText(bgHex) {
    return contrastRatio(bgHex, "#111827") >= contrastRatio(bgHex, "#FFFFFF")
      ? "#111827"
      : "#FFFFFF";
  }

  function resolveCustomization(rawCustom, fallbackStrip) {
    var src = rawCustom && typeof rawCustom === "object" ? rawCustom : {};
    var primaryColor = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(
      String(src.primaryColor || ""),
    )
      ? String(src.primaryColor).toUpperCase()
      : "#1A1A1A";
    var secondaryColor = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(
      String(src.secondaryColor || ""),
    )
      ? String(src.secondaryColor).toUpperCase()
      : "#F5F5F5";
    var accentColor = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(
      String(src.accentColor || ""),
    )
      ? String(src.accentColor).toUpperCase()
      : "#1A1A1A";
    var primaryTextColor =
      src.primaryTextColor || pickContrastText(primaryColor);
    var secondaryTextColor =
      src.secondaryTextColor || pickContrastText(secondaryColor);
    var isSecondaryDark = secondaryTextColor === "#FFFFFF";
    var accentTextColor = src.accentTextColor || pickContrastText(accentColor);
    var radiusNum = Number(src.radiusPx);
    var radiusPx =
      radiusNum === 4 || radiusNum === 16 || radiusNum === 10 ? radiusNum : 10;

    return {
      primaryColor: primaryColor,
      secondaryColor: secondaryColor,
      accentColor: accentColor,
      primaryTextColor: primaryTextColor,
      secondaryTextColor: secondaryTextColor,
      secondaryMutedColor:
        src.secondaryMutedColor || (isSecondaryDark ? "#CBD5E1" : "#4B5563"),
      secondaryBorderColor: isSecondaryDark
        ? "rgba(255,255,255,0.18)"
        : "#E5E7EB",
      accentTextColor: accentTextColor,
      radiusPx: radiusPx,
      stripStyle: String(src.stripStyle || fallbackStrip || "1"),
      stickyBar: src.stickyBar === true,
      showLiveTotal: src.showLiveTotal !== false,
      filterLayout: src.filterLayout === "side" ? "side" : "upper",
      pageWidth: String(src.pageWidth || "1280"),
      showCompareOnCards: src.showCompareOnCards === true,
      showDeliveryDate: src.showDeliveryDate === true,
      enable3DViewer: src.enable3DViewer !== false,
      detailGalleryLayout:
        src.detailGalleryLayout === "bottom" ? "bottom" : "side",
      diamondStructureView: src.diamondStructureView === "2d" ? "2d" : "3d",
      diamond3dStyle:
        src.diamond3dStyle === "dark_polish" ||
        src.diamond3dStyle === "polish" ||
        src.diamond3dStyle === "blueprint"
          ? src.diamond3dStyle
          : "crystal",
      diamond2dStyle:
        src.diamond2dStyle === "minimal" ||
        src.diamond2dStyle === "crystal" ||
        src.diamond2dStyle === "obsidian"
          ? src.diamond2dStyle
          : "blueprint",
      defaultStartWith:
        src.defaultStartWith === "setting" ? "setting" : "diamond",
      showSimilarDiamonds: src.showSimilarDiamonds !== false,
      showRecentlyViewed: src.showRecentlyViewed !== false,
      showRecentActivity: src.showRecentActivity !== false,
      showDetailExtras: src.showDetailExtras !== false,
      certificateLogos:
        src.certificateLogos && typeof src.certificateLogos === "object"
          ? src.certificateLogos
          : {},
    };
  }

  function applyThemeTokens(targetEl, customization) {
    if (!targetEl || !targetEl.style) return;
    var cu = customization || cfg.customization;
    if (!cu) return;
    targetEl.style.setProperty("--wsc-primary", cu.primaryColor);
    targetEl.style.setProperty("--wsc-primary-text", cu.primaryTextColor);
    targetEl.style.setProperty("--wsc-secondary", cu.secondaryColor);
    targetEl.style.setProperty("--wsc-secondary-text", cu.secondaryTextColor);
    targetEl.style.setProperty("--wsc-secondary-muted", cu.secondaryMutedColor);
    targetEl.style.setProperty(
      "--wsc-secondary-border",
      cu.secondaryBorderColor,
    );
    targetEl.style.setProperty("--wsc-accent", cu.accentColor);
    targetEl.style.setProperty("--wsc-accent-text", cu.accentTextColor);
    targetEl.style.setProperty("--wsc-radius", String(cu.radiusPx) + "px");
    targetEl.style.setProperty(
      "--wsc-btn-radius",
      String(Math.min(cu.radiusPx, 12)) + "px",
    );
    var pwRaw = String(cu.pageWidth || "1280")
      .trim()
      .toLowerCase();
    var pwCss =
      pwRaw === "full" || pwRaw === "100%"
        ? "100%"
        : (pwRaw.replace(/px$/i, "") || "1280") + "px";
    targetEl.style.setProperty("--wsc-page-width", pwCss);
    if (document.documentElement && document.documentElement.style) {
      document.documentElement.style.setProperty("--wsc-page-width", pwCss);
    }
  }

  function bootstrapConfig(c) {
    var s = c.setting && typeof c.setting === "object" ? c.setting : {};
    var cats =
      s.enabledCategories && typeof s.enabledCategories === "object"
        ? s.enabledCategories
        : {};
    var pm = s.pages && typeof s.pages === "object" ? s.pages : {};
    var tpl = String(c.template || "");

    c.appUrl = c.appUrlOverride || s.appUrl || "";
    c.customization = resolveCustomization(
      s.customization,
      s.stripStyle || c.stripStyle || "1",
    );
    c.stripStyle = c.customization.stripStyle;
    var rawCollectionId = String(s.ringCollectionNumericId || "");
    if (!rawCollectionId && s.ringCollectionId) {
      var colMatch = String(s.ringCollectionId).match(/(\d+)\s*$/);
      if (colMatch) rawCollectionId = colMatch[1];
    }
    var ringCols = Array.isArray(s.ringCollections) ? s.ringCollections : [];
    var primaryCol = null;
    var ringIds = [];
    for (var ri = 0; ri < ringCols.length; ri++) {
      var rc = ringCols[ri];
      if (!rc) continue;
      var rcNum = String(rc.numericId || "");
      if (!rcNum && rc.id) {
        var rm = String(rc.id).match(/(\d+)\s*$/);
        if (rm) rcNum = rm[1];
      }
      if (rcNum && ringIds.indexOf(rcNum) === -1) ringIds.push(rcNum);
      if (rc.isPrimary && !primaryCol) primaryCol = rc;
    }
    if (!primaryCol && ringCols.length > 0) primaryCol = ringCols[0];
    if (rawCollectionId && ringIds.indexOf(rawCollectionId) === -1) {
      ringIds.unshift(rawCollectionId);
    }
    c.ringCollectionIds = ringIds;
    c.ringCollectionId =
      (primaryCol && (primaryCol.numericId || rawCollectionId)) ||
      rawCollectionId;
    c.ringCollectionUrl =
      (primaryCol &&
        (primaryCol.url ||
          (primaryCol.handle ? "/collections/" + primaryCol.handle : ""))) ||
      s.ringCollectionUrl ||
      (s.ringCollectionHandle ? "/collections/" + s.ringCollectionHandle : "");
    c.ringCollectionTitle =
      (primaryCol && primaryCol.title) ||
      s.ringCollectionTitle ||
      "Ring Settings";
    c.enabledCategories = {
      natural: cats.natural !== false,
      lab: cats.lab !== false,
      gemstones: cats.gemstones !== false,
      colored: cats.colored !== false,
      naturalColored: cats.naturalColored !== false,
    };
    c.pages = {
      natural: (pm.natural && pm.natural.url) || "",
      lab: (pm.lab && pm.lab.url) || "",
      gemstones: (pm.gemstones && pm.gemstones.url) || "",
      colored: (pm.colored && pm.colored.url) || "",
      naturalColored: (pm.naturalColored && pm.naturalColored.url) || "",
      detail: (pm.detail && pm.detail.url) || "",
    };
    c.pageType = "";
    if (tpl === "page") {
      var curPid = String(c.pageId || "");
      var curPath = String((window.location && window.location.pathname) || "")
        .toLowerCase()
        .replace(/\/+$/, "");
      var pageKeys = [
        "natural",
        "lab",
        "gemstones",
        "colored",
        "naturalColored",
        "detail",
      ];
      if (curPid) {
        pageKeys.some(function (k) {
          if (pm[k] && String(pm[k].numericId || "") === curPid) {
            c.pageType = k;
            return true;
          }
          return false;
        });
      }
      if (!c.pageType && curPath) {
        var defaultHandles = {
          natural: "/pages/natural-diamonds",
          lab: "/pages/lab-grown-diamonds",
          gemstones: "/pages/gemstones",
          colored: "/pages/colored-diamonds",
          naturalColored: "/pages/natural-colored-diamonds",
          detail: "/pages/diamond-detail",
        };
        pageKeys.some(function (k) {
          var metaUrl = String((pm[k] && pm[k].url) || "")
            .toLowerCase()
            .replace(/\/+$/, "");
          var metaHandle =
            pm[k] && pm[k].handle
              ? "/pages/" +
                String(pm[k].handle)
                  .toLowerCase()
                  .replace(/^\/+|\/+$/g, "")
              : "";
          if (
            (metaUrl && curPath === metaUrl) ||
            (metaHandle && curPath === metaHandle) ||
            curPath === defaultHandles[k]
          ) {
            c.pageType = k;
            return true;
          }
          return false;
        });
      }
    }
    c.isCart = tpl === "cart";
    c.isDiamondProduct = Boolean(
      tpl === "product" &&
      c.product &&
      (c.product.vendor === "WS Diamond Ring Builder" || c.product.diamondId),
    );
    c.isRingCollection = Boolean(
      tpl === "collection" &&
      c.ringCollectionIds.length > 0 &&
      c.ringCollectionIds.indexOf(String(c.collectionId || "")) !== -1,
    );
    c.isRingProduct = Boolean(
      tpl === "product" &&
      !c.isDiamondProduct &&
      c.ringCollectionIds.length > 0 &&
      c.product &&
      Array.isArray(c.product.collectionIds) &&
      c.product.collectionIds.some(function (id) {
        return c.ringCollectionIds.indexOf(String(id)) !== -1;
      }),
    );
    return c;
  }

  var cfg = bootstrapConfig(rawCfg);

  if (cfg.isDiamondProduct && cfg.product) {
    var diaId = String(cfg.product.diamondId || "").trim();
    var target = String(cfg.product.diamondDetailUrl || "").trim();
    if (!target && cfg.pages.detail && diaId) {
      target =
        cfg.pages.detail +
        (cfg.pages.detail.indexOf("?") === -1 ? "?" : "&") +
        "pid=" +
        encodeURIComponent(diaId);
    }
    if (!target) {
      target =
        ["natural", "lab", "gemstones", "colored", "naturalColored"]
          .map(function (k) {
            return cfg.enabledCategories[k] !== false ? cfg.pages[k] : "";
          })
          .find(Boolean) ||
        cfg.ringCollectionUrl ||
        "/";
    }
    if (target && window.location.href !== target) {
      window.location.replace(target);
    }
    return;
  }

  var nativeFetch = window.fetch.bind(window);
  var DIAMOND_KEY = "wsc_byor_diamond";
  var PREVIEW_KEY = "wsc_byor_diamond_preview";
  var SETTING_KEY = "wsc_byor_setting";
  var START_WITH_KEY = "wsc_byor_start_with";

  function readJson(key) {
    try {
      var raw = window.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function writeJson(key, val) {
    try {
      if (val === null) window.localStorage.removeItem(key);
      else window.localStorage.setItem(key, JSON.stringify(val));
    } catch {
      /* ignore storage errors */
    }
  }

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function resolveDeliveryDays(diamond) {
    var raw =
      diamond &&
      (diamond.deliveryDays != null
        ? diamond.deliveryDays
        : diamond.maxDeliveryDays);
    var n = Number(raw);
    return Number.isFinite(n) && n >= 1 ? Math.round(n) : 10;
  }

  function addBusinessDays(startDate, daysToAdd) {
    var date = new Date(startDate.getTime());
    var remaining = Math.max(0, Math.round(Number(daysToAdd) || 0));
    while (remaining > 0) {
      date.setDate(date.getDate() + 1);
      var day = date.getDay();
      if (day !== 0 && day !== 6) remaining -= 1;
    }
    return date;
  }

  function formatShortDate(date) {
    return date.toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  }

  function getDetailDeliveryLabel(diamond) {
    var days = resolveDeliveryDays(diamond);
    var estDate = addBusinessDays(new Date(), days);
    return (
      "Est. delivery by " +
      formatShortDate(estDate) +
      " · " +
      days +
      " business " +
      (days === 1 ? "day" : "days")
    );
  }

  function getReviewDeliveryWindow(diamond, setting) {
    var diamondDays = resolveDeliveryDays(diamond);
    var settingRaw =
      setting &&
      (setting.deliveryDays != null
        ? setting.deliveryDays
        : setting.leadTimeDays);
    var settingNum = Number(settingRaw);
    var settingDays =
      Number.isFinite(settingNum) && settingNum >= 1
        ? Math.round(settingNum)
        : 0;
    return formatShortDate(
      addBusinessDays(new Date(), Math.max(settingDays, diamondDays)),
    );
  }

  var ICON_TRUCK =
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex-shrink:0;">' +
    '<rect x="1" y="3" width="15" height="13" rx="1"></rect>' +
    '<polygon points="16 8 20 8 23 11 23 16 16 16 16 8"></polygon>' +
    '<circle cx="5.5" cy="18.5" r="2.5"></circle>' +
    '<circle cx="18.5" cy="18.5" r="2.5"></circle>' +
    "</svg>";

  function formatMoney(amount) {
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

  function isReviewMode() {
    return new URLSearchParams(window.location.search).get("review") === "1";
  }

  function appendReviewParam(url) {
    if (!url) return "#";
    try {
      var parsed = new URL(String(url), window.location.origin);
      parsed.searchParams.set("review", "1");
      if (/^https?:\/\//i.test(String(url))) return parsed.toString();
      return parsed.pathname + parsed.search + parsed.hash;
    } catch {
      var str = String(url);
      var hashIdx = str.indexOf("#");
      var base = hashIdx === -1 ? str : str.slice(0, hashIdx);
      var hash = hashIdx === -1 ? "" : str.slice(hashIdx);
      if (/[?&]review=1(?:&|$)/.test(base)) return str;
      return (
        base + (base.indexOf("?") === -1 ? "?review=1" : "&review=1") + hash
      );
    }
  }

  function isCategoryEnabled(key) {
    if (!cfg.enabledCategories) return true;
    return cfg.enabledCategories[key] !== false;
  }

  function getFirstEnabledDiamondUrl() {
    var pages = cfg.pages || {};
    var order = ["natural", "lab", "gemstones", "colored", "naturalColored"];
    if (
      cfg.pageType &&
      cfg.pageType !== "detail" &&
      isCategoryEnabled(cfg.pageType) &&
      pages[cfg.pageType]
    ) {
      return pages[cfg.pageType];
    }
    for (var i = 0; i < order.length; i += 1) {
      var key = order[i];
      if (isCategoryEnabled(key) && pages[key]) {
        return pages[key];
      }
    }
    return "#";
  }

  function normalizePathname(url) {
    if (!url) return "";
    try {
      var parsed = new URL(String(url), window.location.origin);
      var p = parsed.pathname.replace(/\/+$/, "");
      return p || "/";
    } catch {
      return String(url).split("?")[0].split("#")[0].replace(/\/+$/, "") || "/";
    }
  }

  function resolveDiamondListingUrl(diamond) {
    var pages = cfg.pages || {};
    var key = "";
    if (diamond && typeof diamond === "object") {
      var rawKey = String(diamond.pageType || diamond.stoneKey || "")
        .trim()
        .toLowerCase()
        .replace(/[\s_-]+/g, "");
      if (rawKey === "natural" || rawKey === "naturaldiamonds") key = "natural";
      else if (
        rawKey === "lab" ||
        rawKey === "labgrown" ||
        rawKey === "labgrowndiamonds"
      )
        key = "lab";
      else if (rawKey === "gemstone" || rawKey === "gemstones")
        key = "gemstones";
      else if (
        rawKey === "colored" ||
        rawKey === "coloreddiamonds" ||
        rawKey === "labcolored"
      )
        key = "colored";
      else if (
        rawKey === "naturalcolored" ||
        rawKey === "naturalcoloreddiamonds"
      )
        key = "naturalColored";

      if (!key && diamond.category) {
        var cat = String(diamond.category).toLowerCase();
        if (cat.indexOf("natural colored") !== -1) key = "naturalColored";
        else if (cat.indexOf("colored") !== -1) key = "colored";
        else if (cat.indexOf("gem") !== -1) key = "gemstones";
        else if (cat.indexOf("lab") !== -1) key = "lab";
        else if (cat.indexOf("natural") !== -1) key = "natural";
      }
    }
    if (key && isCategoryEnabled(key) && pages[key]) {
      return pages[key];
    }
    return getFirstEnabledDiamondUrl();
  }

  function resolveSettingCollectionUrl(setting) {
    if (setting && setting.collectionUrl) {
      var raw = String(setting.collectionUrl).trim();
      if (
        raw &&
        (raw.charAt(0) === "/" || raw.indexOf(window.location.origin) === 0)
      ) {
        return raw;
      }
    }
    return cfg.ringCollectionUrl || "/collections/engagement-rings";
  }

  function scrollToCatalogSection() {
    var target =
      document.querySelector("#wsc-diamonds-root") ||
      document.querySelector("#diamond-builder-root") ||
      document.querySelector("#product-grid, .product-grid, ul.grid") ||
      document.querySelector("main");
    if (target && typeof target.scrollIntoView === "function") {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function getActiveProductVariant(preferredForm) {
    if (!cfg.product || !Array.isArray(cfg.product.variants)) return null;
    var scopedEl = preferredForm
      ? preferredForm.querySelector('input[name="id"], select[name="id"]')
      : null;
    var idEl =
      scopedEl ||
      document.querySelector(
        'form[action*="/cart/add"]:not([id*="installment"]) input[name="id"], form[action*="/cart/add"]:not([id*="installment"]) select[name="id"], form[action*="/cart/add"] input[name="id"], form[action*="/cart/add"] select[name="id"]',
      );
    var activeId = idEl
      ? Number(idEl.value)
      : Number(cfg.product.selectedVariantId);
    return (
      cfg.product.variants.find(function (v) {
        return Number(v.id) === activeId;
      }) || cfg.product.variants[0]
    );
  }

  /** The variant's metal and color, e.g. "Yellow Gold"; "" when the ring has neither option. */
  function getVariantMetal(variant) {
    var names = (cfg.product && cfg.product.optionNames) || [];
    var values = (variant && variant.options) || [];
    return values
      .filter(function (value, i) {
        return value && /metal|^colou?r$/i.test(String(names[i] || "").trim());
      })
      .join(" · ");
  }

  /** Product link that opens on the chosen variant, so the review page keeps it. */
  function getVariantUrl(variant) {
    var url = cfg.product.url || window.location.pathname;
    if (!variant || cfg.product.variants.length < 2) return url;
    return (
      url + (url.indexOf("?") === -1 ? "?" : "&") + "variant=" + variant.id
    );
  }

  function closePopup() {
    var existing = document.querySelector(".wsc-popup-backdrop");
    if (existing) existing.remove();
  }

  function openPopup(title, description, bodyHtml) {
    closePopup();
    var backdrop = document.createElement("div");
    backdrop.className = "wsc-popup-backdrop";
    backdrop.innerHTML =
      '<div class="wsc-popup" role="dialog" aria-modal="true">' +
      '<button type="button" class="wsc-popup-close" aria-label="Close">&times;</button>' +
      '<h3 class="wsc-popup-title">' +
      esc(title) +
      "</h3>" +
      '<p class="wsc-popup-desc">' +
      esc(description) +
      "</p>" +
      bodyHtml +
      "</div>";

    backdrop.addEventListener("click", function (e) {
      if (
        e.target === backdrop ||
        e.target.classList.contains("wsc-popup-close")
      ) {
        closePopup();
      }
    });
    document.body.appendChild(backdrop);
    return backdrop;
  }

  function openChooseDiamondPagePopup() {
    var pages = cfg.pages || {};
    var entries = [
      {
        key: "natural",
        label: "Natural Diamonds",
        sub: "Earth-mined certified stones",
        primary: true,
      },
      {
        key: "lab",
        label: "Lab Grown Diamonds",
        sub: "Eco-conscious brilliance",
      },
      { key: "gemstones", label: "Gemstones", sub: "Sapphire, emerald & more" },
      { key: "colored", label: "Colored Diamonds", sub: "Rare fancy hues" },
      {
        key: "naturalColored",
        label: "Natural Colored Diamonds",
        sub: "Natural fancy yellow, pink & blue",
      },
    ].filter(function (item) {
      return isCategoryEnabled(item.key) && Boolean(pages[item.key]);
    });

    if (!entries.length) {
      window.alert(
        "No diamond categories are currently enabled for your storefront.",
      );
      return;
    }

    var body =
      '<div class="wsc-popup-options">' +
      entries
        .map(function (item) {
          return (
            '<button type="button" class="wsc-popup-btn' +
            (item.primary ? " wsc-popup-btn--primary" : "") +
            '" data-wsc-go="' +
            esc(pages[item.key]) +
            '"><strong>' +
            esc(item.label) +
            "</strong><span>" +
            esc(item.sub) +
            "</span></button>"
          );
        })
        .join("") +
      "</div>";

    var modal = openPopup(
      "Select Your Center Stone",
      "Your ring setting has been saved. Choose which diamond collection you want to browse next:",
      body,
    );

    modal.querySelectorAll("[data-wsc-go]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        window.location.href = btn.getAttribute("data-wsc-go");
      });
    });
  }

  function openDiamondSelectedPopup() {
    var setting = readJson(SETTING_KEY);
    if (setting && setting.url) {
      window.location.href = appendReviewParam(setting.url);
      return;
    }
    var ringHref = cfg.ringCollectionUrl || "";
    if (ringHref) {
      window.location.href = ringHref;
    }
  }

  var STRIP_ICONS = {
    diamond:
      '<svg class="wsc-strip-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M6 3h12l4 6-10 12L2 9l4-6z"/><path d="M2 9h20"/></svg>',
    ring: '<svg class="wsc-strip-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="14" r="7"/><path d="M9.5 7.5L12 3l2.5 4.5"/></svg>',
    complete:
      '<svg class="wsc-strip-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="14.5" r="6.5"/><path d="M9 5.5L12 2l3 3.5L12 8.5 9 5.5z"/></svg>',
    check:
      '<svg class="wsc-strip-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><polyline points="20 6 9 17 4 12"/></svg>',
    chevron:
      '<svg class="wsc-strip-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><polyline points="9 18 15 12 9 6"/></svg>',
  };

  function getStartWithFlow() {
    var hasD = Boolean(readJson(DIAMOND_KEY));
    var hasS = Boolean(readJson(SETTING_KEY));
    if (hasS && !hasD) return "setting";
    if (hasD && !hasS) return "diamond";
    try {
      var saved = window.localStorage.getItem(START_WITH_KEY);
      if (saved === "setting" || saved === "diamond") return saved;
    } catch {
      /* ignore storage errors */
    }
    if (!hasD && !hasS) {
      if (cfg.pageType) return "diamond";
      if (
        cfg.isRingCollection ||
        cfg.isRingProduct ||
        cfg.template === "collection" ||
        cfg.template === "product"
      ) {
        return "setting";
      }
    }
    return cfg.customization && cfg.customization.defaultStartWith === "setting"
      ? "setting"
      : "diamond";
  }

  function setStartWithFlow(flow) {
    try {
      window.localStorage.setItem(
        START_WITH_KEY,
        flow === "setting" ? "setting" : "diamond",
      );
    } catch {
      /* ignore storage errors */
    }
  }

  function buildStripMarkup(st) {
    var d = st.diamond;
    var s = st.setting;
    var cu = cfg.customization || {};
    var showTotal = cu.showLiveTotal !== false;
    var style = String(cfg.stripStyle || "1");
    var dHref = (d && d.detailUrl) || st.diamondHref;
    var sHref = (s && s.url) || st.ringHref;
    var totalStr = showTotal ? formatMoney(st.total) : "";
    var dSub = d
      ? d.title + (showTotal ? " · " + formatMoney(d.price) : "")
      : "Select certified stone";
    var sSub = s
      ? s.title + (showTotal ? " · " + formatMoney(s.price) : "")
      : "Pair with a band";
    // `activeStep` is a position, so each step's number follows the start-with order.
    var settingFirst = st.startWith === "setting";
    var dPos = settingFirst ? 2 : 1;
    var sPos = settingFirst ? 1 : 2;
    var curPath = normalizePathname(window.location.pathname);
    var dIsCurrent = Boolean(
      !st.onReview &&
        !d &&
        dHref &&
        dHref !== "#" &&
        normalizePathname(dHref) === curPath,
    );
    var sIsCurrent = Boolean(
      !st.onReview &&
        !s &&
        sHref &&
        sHref !== "#" &&
        normalizePathname(sHref) === curPath,
    );
    var stepCurrentAttrs = function (isCurrent) {
      return isCurrent ? ' onclick="return false;" aria-current="step"' : "";
    };
    var inOrder = function (dHtml, sHtml) {
      return settingFirst ? sHtml + dHtml : dHtml + sHtml;
    };

    if (style === "2") {
      return (
        '<div class="wsc-strip-s2">' +
        '<div class="wsc-pill-track">' +
        inOrder(
          '<a href="' +
            esc(dIsCurrent ? "#" : dHref) +
            '" class="wsc-pill-item ' +
            (st.activeStep === dPos ? "is-active" : d ? "is-done" : "") +
            '"' +
            (d ? ' data-wsc-change="diamond"' : stepCurrentAttrs(dIsCurrent)) +
            ">" +
            '<span class="wsc-pill-num">' +
            (d ? STRIP_ICONS.check : dPos) +
            "</span>" +
            "<span>" +
            (d
              ? esc((d.carats ? d.carats + "ct " : "") + (d.shape || "Diamond"))
              : dPos + ". Diamond") +
            "</span></a>",
          '<a href="' +
            esc(sIsCurrent ? "#" : sHref) +
            '" class="wsc-pill-item ' +
            (st.activeStep === sPos ? "is-active" : s ? "is-done" : "") +
            '"' +
            (s ? ' data-wsc-change="setting"' : stepCurrentAttrs(sIsCurrent)) +
            ">" +
            '<span class="wsc-pill-num">' +
            (s ? STRIP_ICONS.check : sPos) +
            "</span>" +
            "<span>" +
            (s ? esc(s.title) : sPos + ". Setting") +
            "</span></a>",
        ) +
        '<a href="' +
        esc(st.bothReady && !st.onReview ? st.reviewHref : "#") +
        '" class="wsc-pill-item ' +
        (st.bothReady ? "is-active" : "") +
        '"' +
        (st.bothReady && !st.onReview ? "" : ' onclick="return false;"') +
        (st.onReview
          ? ' aria-current="step"'
          : st.bothReady
            ? ""
            : ' aria-disabled="true"') +
        ">" +
        '<span class="wsc-pill-num">3</span><span>Complete Ring</span></a>' +
        "</div>" +
        '<div class="wsc-strip-right">' +
        (showTotal
          ? '<span class="wsc-total-chip">Est. Total: <strong>' +
            esc(totalStr) +
            "</strong></span>"
          : "") +
        (d || s
          ? '<button type="button" class="wsc-link-action" data-wsc-clear="all">Start Over</button>'
          : "") +
        "</div></div>"
      );
    }

    if (style === "3") {
      var s3Step3Kicker = st.onReview
        ? "3. Current Step"
        : st.bothReady
          ? "3. Complete Ring"
          : "3. Ring Summary";
      var s3Step3Value = showTotal
        ? st.bothReady
          ? totalStr
          : st.total > 0
            ? "Est. " + totalStr
            : formatMoney(0)
        : st.onReview
          ? "Final Review"
          : st.bothReady
            ? "Ready"
            : "In progress";
      var s3RightAction = st.onReview
        ? '<span class="wsc-mini-status" aria-current="step">Reviewing</span>'
        : '<a href="' +
          esc(st.bothReady ? st.reviewHref : "#") +
          '" class="wsc-mini-cta' +
          (st.bothReady ? "" : " is-disabled") +
          '"' +
          (st.bothReady
            ? ""
            : ' onclick="return false;" aria-disabled="true"') +
          ">" +
          esc(st.bothReady ? "Review & Buy" : "Complete Steps 1-2") +
          "</a>";
      return (
        '<div class="wsc-strip-s3">' +
        inOrder(
          '<div class="wsc-slot-card ' +
            (d ? "is-filled" : st.activeStep === dPos ? "is-active" : "") +
            '">' +
            '<a href="' +
            esc(dIsCurrent ? "#" : dHref) +
            '" class="wsc-step-main" title="' +
            esc(d ? d.title : "Choose a diamond") +
            '"' +
            stepCurrentAttrs(dIsCurrent) +
            ">" +
            (d && d.image
              ? '<img class="wsc-step-thumb" src="' + esc(d.image) + '" alt="">'
              : '<span class="wsc-slot-icon">' +
                STRIP_ICONS.diamond +
                "</span>") +
            '<div class="wsc-step-text"><div class="wsc-step-sub">' +
            esc(
              dPos +
                ". Diamond" +
                (d && showTotal ? " · " + formatMoney(d.price) : ""),
            ) +
            '</div><div class="wsc-step-title' +
            (d ? "" : " wsc-step-title--muted") +
            '" title="' +
            esc(d ? d.title : "Select a Diamond") +
            '">' +
            esc(d ? d.title : "Select a Diamond") +
            "</div></div></a>" +
            (d
              ? '<button type="button" class="wsc-link-action" data-wsc-change="diamond">Change</button>'
              : "") +
            "</div>",
          '<div class="wsc-slot-card ' +
            (s ? "is-filled" : st.activeStep === sPos ? "is-active" : "") +
            '">' +
            '<a href="' +
            esc(sIsCurrent ? "#" : sHref) +
            '" class="wsc-step-main" title="' +
            esc(s ? s.title : "Choose a ring setting") +
            '"' +
            stepCurrentAttrs(sIsCurrent) +
            ">" +
            (s && s.image
              ? '<img class="wsc-step-thumb" src="' + esc(s.image) + '" alt="">'
              : '<span class="wsc-slot-icon">' + STRIP_ICONS.ring + "</span>") +
            '<div class="wsc-step-text"><div class="wsc-step-sub">' +
            esc(
              sPos +
                ". Setting" +
                (s && showTotal ? " · " + formatMoney(s.price) : ""),
            ) +
            '</div><div class="wsc-step-title' +
            (s ? "" : " wsc-step-title--muted") +
            '" title="' +
            esc(s ? s.title : "Select a Setting") +
            '">' +
            esc(s ? s.title : "Select a Setting") +
            "</div></div></a>" +
            (s
              ? '<button type="button" class="wsc-link-action" data-wsc-change="setting">Change</button>'
              : "") +
            "</div>",
        ) +
        '<div class="wsc-slot-card wsc-slot-card--summary' +
        (st.bothReady ? " is-active" : "") +
        '">' +
        '<div class="wsc-step-main"><span class="wsc-slot-icon ' +
        (st.bothReady ? "is-done" : "") +
        '">' +
        STRIP_ICONS.complete +
        "</span>" +
        '<div class="wsc-step-text"><div class="wsc-step-sub">' +
        esc(s3Step3Kicker) +
        '</div><div class="wsc-step-title' +
        (st.bothReady ? "" : " wsc-step-title--muted") +
        '">' +
        esc(s3Step3Value) +
        "</div></div></div>" +
        s3RightAction +
        "</div></div>"
      );
    }

    if (style === "4") {
      return (
        '<div class="wsc-strip-s4">' +
        inOrder(
          '<div class="wsc-ed-col ' +
            (st.activeStep === dPos ? "is-active" : d ? "is-done" : "") +
            '">' +
            '<div class="wsc-ed-head"><a href="' +
            esc(dIsCurrent ? "#" : dHref) +
            '" class="wsc-ed-title" title="' +
            esc(dSub) +
            '"' +
            stepCurrentAttrs(dIsCurrent) +
            "><span>0" +
            dPos +
            " /</span> Diamond</a>" +
            (d
              ? '<button type="button" class="wsc-link-action" data-wsc-change="diamond">Edit</button>'
              : "") +
            "</div>" +
            '<div class="wsc-step-sub" title="' +
            esc(dSub) +
            '">' +
            esc(dSub) +
            "</div></div>",
          '<div class="wsc-ed-col ' +
            (st.activeStep === sPos ? "is-active" : s ? "is-done" : "") +
            '">' +
            '<div class="wsc-ed-head"><a href="' +
            esc(sIsCurrent ? "#" : sHref) +
            '" class="wsc-ed-title" title="' +
            esc(sSub) +
            '"' +
            stepCurrentAttrs(sIsCurrent) +
            "><span>0" +
            sPos +
            " /</span> Setting</a>" +
            (s
              ? '<button type="button" class="wsc-link-action" data-wsc-change="setting">Edit</button>'
              : "") +
            "</div>" +
            '<div class="wsc-step-sub" title="' +
            esc(sSub) +
            '">' +
            esc(sSub) +
            "</div></div>",
        ) +
        '<div class="wsc-ed-col ' +
        (st.bothReady ? "is-active" : "") +
        '">' +
        '<div class="wsc-ed-head"><span class="wsc-ed-title"><span>03 /</span> Complete</span>' +
        (showTotal ? "<strong>" + esc(totalStr) + "</strong>" : "") +
        "</div>" +
        '<div class="wsc-step-sub">' +
        (st.onReview
          ? "Reviewing below"
          : st.bothReady
            ? '<a href="' +
              esc(st.reviewHref) +
              '" class="wsc-link-action">Review your ring &rarr;</a>'
            : "Final ring summary") +
        "</div></div></div>"
      );
    }

    if (style === "5") {
      var dStep = {
        key: "diamond",
        label: "Diamond",
        item: d,
        href: dHref,
        isCurrent: dIsCurrent,
      };
      var sStep = {
        key: "setting",
        label: "Setting",
        item: s,
        href: sHref,
        isCurrent: sIsCurrent,
      };
      var first = st.startWith === "setting" ? sStep : dStep;
      var second = st.startWith === "setting" ? dStep : sStep;
      var stepTag = function (idx, itemObj, isCur) {
        return (
          '<a href="' +
          esc(itemObj.isCurrent ? "#" : itemObj.href) +
          '" class="wsc-flow-step ' +
          (isCur || itemObj.item ? "is-on" : "") +
          '"' +
          (itemObj.item
            ? ' data-wsc-change="' + itemObj.key + '"'
            : stepCurrentAttrs(itemObj.isCurrent)) +
          ' title="' +
          esc(itemObj.item ? itemObj.item.title : itemObj.label) +
          '">' +
          '<span class="wsc-flow-num ' +
          (itemObj.item ? "is-done" : isCur ? "is-cur" : "") +
          '">' +
          (itemObj.item ? STRIP_ICONS.check : idx) +
          "</span>" +
          "<span>" +
          idx +
          ". " +
          esc(itemObj.label) +
          (itemObj.item && showTotal
            ? " (" + esc(formatMoney(itemObj.item.price)) + ")"
            : "") +
          "</span></a>"
        );
      };
      return (
        '<div class="wsc-strip-s5">' +
        '<div class="wsc-flow-steps">' +
        stepTag(1, first, st.activeStep === 1) +
        STRIP_ICONS.chevron +
        stepTag(2, second, st.activeStep === 2) +
        STRIP_ICONS.chevron +
        '<a href="' +
        esc(st.bothReady && !st.onReview ? st.reviewHref : "#") +
        '" class="wsc-flow-step ' +
        (st.bothReady ? "is-on" : "") +
        '"' +
        (st.bothReady && !st.onReview ? "" : ' onclick="return false;"') +
        (st.onReview
          ? ' aria-current="step"'
          : st.bothReady
            ? ""
            : ' aria-disabled="true"') +
        ">" +
        '<span class="wsc-flow-num ' +
        (st.bothReady ? "is-cur" : "") +
        '">3</span><span>3. Complete Ring</span></a>' +
        (showTotal
          ? '<span class="wsc-total-chip"><strong>' +
            esc(totalStr) +
            "</strong></span>"
          : "") +
        (d || s
          ? '<button type="button" class="wsc-link-action" data-wsc-clear="all">Start Over</button>'
          : "") +
        "</div>" +
        '<div class="wsc-flow-toggle">' +
        '<button type="button" class="' +
        (st.startWith === "diamond" ? "is-active" : "") +
        '" data-wsc-start-with="diamond">Start with Diamond</button>' +
        '<button type="button" class="' +
        (st.startWith === "setting" ? "is-active" : "") +
        '" data-wsc-start-with="setting">Start with Setting</button>' +
        "</div></div>"
      );
    }

    // Default Style 1: Architectural 3-Column
    var step1IsSetting = st.startWith === "setting";

    var dCellHtml =
      '<div class="wsc-arch-cell ' +
      (st.activeStep === (step1IsSetting ? 2 : 1) ? "is-active" : "") +
      '">' +
      '<a href="' +
      esc(dIsCurrent ? "#" : dHref) +
      '" class="wsc-step-main" title="' +
      esc(dSub) +
      '"' +
      stepCurrentAttrs(dIsCurrent) +
      ">" +
      '<span class="wsc-arch-icon ' +
      (d
        ? "is-done"
        : st.activeStep === (step1IsSetting ? 2 : 1)
          ? "is-cur"
          : "") +
      '">' +
      (d ? STRIP_ICONS.check : STRIP_ICONS.diamond) +
      "</span>" +
      '<div class="wsc-step-text"><div class="wsc-step-title"><span class="wsc-arch-num">' +
      (step1IsSetting ? "02" : "01") +
      "</span> Choose a Diamond</div>" +
      '<div class="wsc-step-sub" title="' +
      esc(dSub) +
      '">' +
      esc(dSub) +
      "</div></div></a>" +
      (d
        ? '<button type="button" class="wsc-link-action" data-wsc-change="diamond">Change</button>'
        : STRIP_ICONS.chevron) +
      "</div>";

    var sCellHtml =
      '<div class="wsc-arch-cell ' +
      (st.activeStep === (step1IsSetting ? 1 : 2) ? "is-active" : "") +
      '">' +
      '<a href="' +
      esc(sIsCurrent ? "#" : sHref) +
      '" class="wsc-step-main" title="' +
      esc(sSub) +
      '"' +
      stepCurrentAttrs(sIsCurrent) +
      ">" +
      '<span class="wsc-arch-icon ' +
      (s
        ? "is-done"
        : st.activeStep === (step1IsSetting ? 1 : 2)
          ? "is-cur"
          : "") +
      '">' +
      (s ? STRIP_ICONS.check : STRIP_ICONS.ring) +
      "</span>" +
      '<div class="wsc-step-text"><div class="wsc-step-title"><span class="wsc-arch-num">' +
      (step1IsSetting ? "01" : "02") +
      "</span> Choose a Setting</div>" +
      '<div class="wsc-step-sub" title="' +
      esc(sSub) +
      '">' +
      esc(sSub) +
      "</div></div></a>" +
      (s
        ? '<button type="button" class="wsc-link-action" data-wsc-change="setting">Change</button>'
        : STRIP_ICONS.chevron) +
      "</div>";

    return (
      '<div class="wsc-strip-s1">' +
      (step1IsSetting ? sCellHtml + dCellHtml : dCellHtml + sCellHtml) +
      '<div class="wsc-arch-cell ' +
      (st.activeStep === 3 ? "is-active" : "") +
      '">' +
      '<a href="' +
      esc(st.bothReady && !st.onReview ? st.reviewHref : "#") +
      '" class="wsc-step-main"' +
      (st.bothReady && !st.onReview ? "" : ' onclick="return false;"') +
      (st.onReview
        ? ' aria-current="step"'
        : st.bothReady
          ? ""
          : ' aria-disabled="true"') +
      ">" +
      '<span class="wsc-arch-icon ' +
      (st.bothReady ? "is-done" : "") +
      '">' +
      STRIP_ICONS.complete +
      "</span>" +
      '<div class="wsc-step-text"><div class="wsc-step-title"><span class="wsc-arch-num">03</span> Complete Ring</div>' +
      '<div class="wsc-step-sub">' +
      (st.onReview
        ? "Reviewing below"
        : st.bothReady
          ? "Ready for review"
          : "Review &amp; add to bag") +
      "</div></div></a>" +
      '<div class="wsc-strip-right">' +
      (showTotal
        ? '<span class="wsc-arch-total"><strong>' +
          esc(totalStr) +
          "</strong></span>"
        : "") +
      (st.bothReady && !st.onReview
        ? '<a href="' + esc(st.reviewHref) + '" class="wsc-mini-cta">Review</a>'
        : "") +
      "</div></div></div>"
    );
  }

  var stickyRafId = null;
  var stickyListenersBound = false;
  var stickyHeaderObserver = null;
  var rootTokensApplied = false;

  function computeStickyNavbarOffset() {
    var selectors = [
      "sticky-header",
      ".shopify-section-header-sticky",
      ".shopify-section-group-header-group",
      ".section-header",
      "[id$='__header'].shopify-section",
      "#shopify-section-header",
      "header[role='banner']",
      "header.header",
      ".site-header",
      ".header-wrapper",
    ].join(", ");
    var nodes = document.querySelectorAll(selectors);
    var maxBottom = 0;

    for (var i = 0; i < nodes.length; i += 1) {
      var el = nodes[i];
      if (
        !el ||
        el.classList.contains("wsc-strip") ||
        el.classList.contains("shopify-section-header-hidden") ||
        el.closest("#diamond-builder-root") ||
        el.closest(".shopify-section-header-hidden")
      ) {
        continue;
      }
      var style = window.getComputedStyle(el);
      if (
        !style ||
        style.display === "none" ||
        style.visibility === "hidden" ||
        style.opacity === "0"
      ) {
        continue;
      }
      var isPinned = style.position === "fixed" || style.position === "sticky";
      if (!isPinned) {
        var pinnedAncestor = el.closest(
          ".shopify-section-header-sticky, .section-header, sticky-header, #shopify-section-header, [id$='__header'].shopify-section",
        );
        if (pinnedAncestor && pinnedAncestor !== el) {
          var ancStyle = window.getComputedStyle(pinnedAncestor);
          isPinned =
            Boolean(ancStyle) &&
            (ancStyle.position === "fixed" || ancStyle.position === "sticky");
        }
      }
      if (!isPinned) continue;

      var innerHeader = el.querySelector(
        "sticky-header, header, .header-wrapper",
      );
      var targetRectEl = innerHeader || el;
      if (innerHeader) {
        var innerStyle = window.getComputedStyle(innerHeader);
        if (
          innerStyle &&
          (innerStyle.display === "none" ||
            innerStyle.visibility === "hidden" ||
            innerStyle.opacity === "0")
        ) {
          continue;
        }
      }
      var rect = targetRectEl.getBoundingClientRect();
      if (!rect || rect.height <= 0 || rect.height > 220) continue;
      if (rect.top <= 12 && rect.bottom > 0 && rect.bottom > maxBottom) {
        maxBottom = rect.bottom;
      }
    }

    return Math.max(0, Math.min(220, Math.ceil(maxBottom)));
  }

  function syncStickyNavbarOffset() {
    stickyRafId = null;
    var strip = document.querySelector(".wsc-strip");
    if (!strip) return;
    if (!strip.classList.contains("wsc-strip--sticky")) {
      strip.style.removeProperty("--wsc-sticky-top");
      document.documentElement.style.removeProperty("--wsc-sticky-top");
      document.documentElement.style.removeProperty("--wsc-strip-height");
      delete strip.dataset.wscLastTop;
      delete strip.dataset.wscLastHeight;
      return;
    }
    var offset = computeStickyNavbarOffset();
    var px = String(offset) + "px";
    if (strip.dataset.wscLastTop !== px) {
      strip.dataset.wscLastTop = px;
      strip.style.setProperty("--wsc-sticky-top", px);
      document.documentElement.style.setProperty("--wsc-sticky-top", px);
    }
    var hPx =
      String(Math.ceil(strip.getBoundingClientRect().height || 84)) + "px";
    if (strip.dataset.wscLastHeight !== hPx) {
      strip.dataset.wscLastHeight = hPx;
      document.documentElement.style.setProperty("--wsc-strip-height", hPx);
    }
  }

  function scheduleStickySync() {
    if (stickyRafId !== null) return;
    if (typeof window.requestAnimationFrame === "function") {
      stickyRafId = window.requestAnimationFrame(syncStickyNavbarOffset);
    } else {
      syncStickyNavbarOffset();
    }
  }

  function ensureStickyListeners() {
    if (stickyListenersBound) return;
    stickyListenersBound = true;
    window.addEventListener("scroll", scheduleStickySync, { passive: true });
    window.addEventListener("resize", scheduleStickySync, { passive: true });
    var headerRoot = document.querySelector(
      ".section-header, .shopify-section-group-header-group, [id$='__header'].shopify-section, #shopify-section-header, sticky-header",
    );
    if (headerRoot) {
      headerRoot.addEventListener("transitionend", scheduleStickySync, {
        passive: true,
      });
      if (
        typeof window.MutationObserver === "function" &&
        !stickyHeaderObserver
      ) {
        stickyHeaderObserver = new window.MutationObserver(scheduleStickySync);
        stickyHeaderObserver.observe(headerRoot, {
          attributes: true,
          attributeFilter: ["class", "style"],
          subtree: false,
        });
      }
    }
  }

  function renderStrip() {
    if (
      cfg.isCart ||
      (!cfg.isRingCollection && !cfg.isRingProduct && !cfg.pageType)
    ) {
      var existingStrip = document.querySelector(".wsc-strip");
      if (existingStrip) existingStrip.remove();
      return;
    }
    var diamond = readJson(DIAMOND_KEY);
    var setting = readJson(SETTING_KEY);
    var bothReady = Boolean(diamond && setting);
    var startWith = getStartWithFlow();

    var mountTarget =
      document.querySelector("main") ||
      document.querySelector("#MainContent") ||
      document.body;
    if (!mountTarget) return;

    var strip = document.querySelector(".wsc-strip");
    if (!strip) {
      strip = document.createElement("section");
      strip.className = "wsc-strip";
      strip.setAttribute("aria-label", "Build Your Own Ring Steps");
      mountTarget.insertBefore(strip, mountTarget.firstChild);
    }

    var onReviewPage = isReviewMode() && bothReady;
    var onDiamondPage = Boolean(cfg.pageType);
    var onRingPage =
      !onDiamondPage &&
      (cfg.template === "collection" || cfg.template === "product");
    if (document.body && document.body.classList) {
      document.body.classList.toggle(
        "wsc-ring-collection-page",
        !onDiamondPage && cfg.template === "collection",
      );
      document.body.classList.toggle(
        "wsc-ring-product-page",
        !onDiamondPage && cfg.template === "product",
      );
    }
    var settingFirst = startWith === "setting";

    var activeStep = onReviewPage
      ? 3
      : onDiamondPage
        ? settingFirst
          ? 2
          : 1
        : onRingPage
          ? settingFirst
            ? 1
            : 2
          : bothReady
            ? 3
            : settingFirst
              ? setting
                ? 2
                : 1
              : diamond
                ? 2
                : 1;

    var isSticky = Boolean(cfg.customization && cfg.customization.stickyBar);
    var nextClass =
      "wsc-strip wsc-strip--s" +
      String(cfg.stripStyle || "1") +
      (isSticky ? " wsc-strip--sticky" : "");
    if (strip.className !== nextClass) {
      strip.className = nextClass;
    }
    if (!rootTokensApplied) {
      rootTokensApplied = true;
      applyThemeTokens(document.documentElement, cfg.customization);
    }
    applyThemeTokens(strip, cfg.customization);
    if (isSticky) ensureStickyListeners();
    syncStickyNavbarOffset();
    if (
      !onDiamondPage &&
      cfg.template === "product" &&
      onReviewPage &&
      diamond &&
      diamond.image
    ) {
      var ringImg = document.querySelector(
        ".product__media img, .product-media-container img, .product__media-wrapper img",
      );
      var mediaWrap =
        (ringImg && ringImg.parentElement) ||
        document.querySelector(
          ".product-media-container, .product__media, .product__media-wrapper, .product-gallery",
        );
      if (mediaWrap) {
        if (window.getComputedStyle(mediaWrap).position === "static") {
          mediaWrap.style.position = "relative";
        }
        var oldBadge = mediaWrap.querySelector(".wsc-paired-corner-badge");
        if (oldBadge) oldBadge.remove();
        var oldPop = mediaWrap.querySelector(".wsc-paired-popover");
        if (oldPop) oldPop.remove();

        var badgeEl = document.createElement("button");
        badgeEl.type = "button";
        badgeEl.className = "wsc-paired-corner-badge";
        badgeEl.title = "Inspect Paired Diamond";
        badgeEl.setAttribute("aria-expanded", "false");
        badgeEl.innerHTML =
          '<img class="wsc-paired-corner-thumb" src="' +
          esc(diamond.image) +
          '" alt="Paired diamond" />';

        var popEl = document.createElement("div");
        popEl.className = "wsc-paired-popover";
        popEl.hidden = true;
        var dSpecs = [
          diamond.color,
          diamond.clarity,
          diamond.cut,
          diamond.certificate,
        ]
          .filter(Boolean)
          .join(" · ");
        popEl.innerHTML =
          '<div class="wsc-paired-pop-head">' +
          '<span class="wsc-paired-pop-lbl">Paired Diamond</span>' +
          '<button type="button" class="wsc-paired-pop-close" aria-label="Close">&times;</button>' +
          "</div>" +
          '<div class="wsc-paired-pop-title">' +
          esc(diamond.title || "Selected Diamond") +
          "</div>" +
          (dSpecs
            ? '<div class="wsc-paired-pop-specs">' + esc(dSpecs) + "</div>"
            : "") +
          '<div class="wsc-paired-pop-foot">' +
          '<strong class="wsc-paired-pop-price">' +
          esc(formatMoney(diamond.price)) +
          "</strong>" +
          (diamond.detailUrl
            ? '<a class="wsc-paired-pop-link" href="' +
              esc(diamond.detailUrl) +
              '">View Diamond &rarr;</a>'
            : "") +
          "</div>";

        var isSwapped = false;
        var renderPopContent = function (showSetting) {
          if (showSetting && setting) {
            var sSpecsTxt = [setting.metal, setting.style]
              .filter(Boolean)
              .join(" · ");
            popEl.innerHTML =
              '<div class="wsc-paired-pop-head">' +
              '<span class="wsc-paired-pop-lbl">Paired Band</span>' +
              '<button type="button" class="wsc-paired-pop-close" aria-label="Close">&times;</button>' +
              "</div>" +
              '<div class="wsc-paired-pop-title">' +
              esc(setting.title || "Selected Setting") +
              "</div>" +
              (sSpecsTxt
                ? '<div class="wsc-paired-pop-specs">' +
                  esc(sSpecsTxt) +
                  "</div>"
                : "") +
              '<div class="wsc-paired-pop-foot">' +
              '<strong class="wsc-paired-pop-price">' +
              esc(formatMoney(setting.price)) +
              "</strong>" +
              (setting.url
                ? '<a class="wsc-paired-pop-link" href="' +
                  esc(setting.url) +
                  '">View Setting &rarr;</a>'
                : "") +
              "</div>";
          } else {
            popEl.innerHTML =
              '<div class="wsc-paired-pop-head">' +
              '<span class="wsc-paired-pop-lbl">Paired Diamond</span>' +
              '<button type="button" class="wsc-paired-pop-close" aria-label="Close">&times;</button>' +
              "</div>" +
              '<div class="wsc-paired-pop-title">' +
              esc(diamond.title || "Selected Diamond") +
              "</div>" +
              (dSpecs
                ? '<div class="wsc-paired-pop-specs">' + esc(dSpecs) + "</div>"
                : "") +
              '<div class="wsc-paired-pop-foot">' +
              '<strong class="wsc-paired-pop-price">' +
              esc(formatMoney(diamond.price)) +
              "</strong>" +
              (diamond.detailUrl
                ? '<a class="wsc-paired-pop-link" href="' +
                  esc(diamond.detailUrl) +
                  '">View Diamond &rarr;</a>'
                : "") +
              "</div>";
          }
          var closeBtn = popEl.querySelector(".wsc-paired-pop-close");
          if (closeBtn) {
            closeBtn.addEventListener("click", function (ev) {
              ev.stopPropagation();
              popEl.hidden = true;
              badgeEl.setAttribute("aria-expanded", "false");
            });
          }
        };
        badgeEl.addEventListener("click", function (ev) {
          ev.stopPropagation();
          if (!onReviewPage) return;
          var thumbImg = badgeEl.querySelector(".wsc-paired-corner-thumb");
          if (ringImg && thumbImg && ringImg.src && thumbImg.src) {
            var prevMain = ringImg.currentSrc || ringImg.src;
            var prevThumb = thumbImg.src;
            ringImg.removeAttribute("srcset");
            ringImg.src = prevThumb;
            thumbImg.src = prevMain;
            isSwapped = !isSwapped;
            badgeEl.title = isSwapped
              ? "Inspect Paired Band"
              : "Inspect Paired Diamond";
            renderPopContent(isSwapped);
          }
        });
        var popHideTimer = null;
        var openHoverPop = function () {
          if (popHideTimer) {
            clearTimeout(popHideTimer);
            popHideTimer = null;
          }
          popEl.hidden = false;
          badgeEl.setAttribute("aria-expanded", "true");
        };
        var closeHoverPop = function () {
          popHideTimer = setTimeout(function () {
            popEl.hidden = true;
            badgeEl.setAttribute("aria-expanded", "false");
          }, 120);
        };
        badgeEl.addEventListener("mouseenter", openHoverPop);
        badgeEl.addEventListener("mouseleave", closeHoverPop);
        popEl.addEventListener("mouseenter", openHoverPop);
        popEl.addEventListener("mouseleave", closeHoverPop);
        popEl
          .querySelector(".wsc-paired-pop-close")
          .addEventListener("click", function (ev) {
            ev.stopPropagation();
            popEl.hidden = true;
            badgeEl.setAttribute("aria-expanded", "false");
          });
        mediaWrap.appendChild(badgeEl);
        mediaWrap.appendChild(popEl);
      }
    }
    if (onReviewPage && diamond && setting) {
      var existingLower = document.getElementById("wsc-review-lower");
      if (!existingLower) {
        var hostMain = document.querySelector("main") || document.body;
        var lowerEl = document.createElement("div");
        lowerEl.id = "wsc-review-lower";
        lowerEl.className = "wsc-review-lower";
        var dPriceNum = Number(diamond.price || 0);
        var sPriceNum = Number(setting.price || 0);
        var totalNum = dPriceNum + sPriceNum;

        // Record this combo in localStorage for Recent Combos
        var COMBOS_KEY = "wsc_byor_recent_combos_v1";
        var recentCombos = [];
        try {
          var rawC = window.localStorage.getItem(COMBOS_KEY);
          recentCombos = rawC ? JSON.parse(rawC) : [];
          if (!Array.isArray(recentCombos)) recentCombos = [];
        } catch {
          recentCombos = [];
        }
        var comboId =
          String(diamond.id || "") +
          "::" +
          String(setting.id || setting.url || "");
        var otherCombos = recentCombos.filter(function (c) {
          return c && c.comboId !== comboId;
        });
        var nextCombos = [
          {
            comboId: comboId,
            diamondTitle: diamond.title || "Diamond",
            diamondImage: diamond.image || "",
            diamondPrice: dPriceNum,
            settingTitle: setting.title || "Ring Setting",
            settingImage: setting.image || "",
            settingUrl: setting.url || "",
            total: totalNum,
          },
        ]
          .concat(otherCombos)
          .slice(0, 6);
        try {
          window.localStorage.setItem(COMBOS_KEY, JSON.stringify(nextCombos));
        } catch {
          /* ignore */
        }

        lowerEl.innerHTML = "";
        hostMain.appendChild(lowerEl);

        // Fetch Similar Combos (same diamond shape paired with this setting)
        var simComboSlot = lowerEl.querySelector("#wsc-review-similar-combos");
        if (simComboSlot && diamond.shape) {
          var apiBase = (cfg.appUrl || "").replace(/\/+$/, "");
          var sParams = new URLSearchParams();
          if (cfg.shop) sParams.set("shop", cfg.shop);
          sParams.set("shape", String(diamond.shape));
          sParams.set("limit", "6");
          fetch(apiBase + "/api/diamonds?" + sParams.toString())
            .then(function (r) {
              return r.json();
            })
            .then(function (dRes) {
              var list = ((dRes && dRes.diamonds) || [])
                .filter(function (x) {
                  return x && String(x.id) !== String(diamond.id || "");
                })
                .slice(0, 4);
              if (!list.length || !simComboSlot.isConnected) return;
              simComboSlot.innerHTML =
                '<section class="wsc-pdp-dossier wsc-pdp-rec-section">' +
                '<div class="wsc-dossier-head"><div><span class="wsc-dossier-eyebrow">Compare Combos</span><h2 class="wsc-dossier-title">Similar Diamond + Setting Combos</h2></div></div>' +
                '<div class="wsc-pdp-rec-grid">' +
                list
                  .map(function (stItem) {
                    var comboTotal = Number(stItem.price || 0) + sPriceNum;
                    return (
                      '<div class="wsc-rec-card">' +
                      '<div class="wsc-rec-media">' +
                      (stItem.image
                        ? '<img class="wsc-rec-img" src="' +
                          esc(stItem.image) +
                          '" alt="" loading="lazy" />'
                        : "") +
                      "</div>" +
                      '<div class="wsc-rec-body">' +
                      '<div class="wsc-rec-title">' +
                      esc(
                        stItem.title || stItem.carats + "ct " + stItem.shape,
                      ) +
                      "</div>" +
                      '<div class="wsc-rec-specs">+ ' +
                      esc(setting.title || "This Setting") +
                      "</div>" +
                      '<div class="wsc-rec-foot"><strong class="wsc-rec-price">' +
                      esc(formatMoney(comboTotal)) +
                      '</strong><span class="wsc-rec-cta">Combo</span></div>' +
                      "</div></div>"
                    );
                  })
                  .join("") +
                "</div></section>";
            })
            .catch(function () {
              /* ignore */
            });
        }
        var bAdd = lowerEl.querySelector("#wsc-review-bottom-add");
        if (bAdd) {
          bAdd.addEventListener("click", function () {
            var mainAdd = document.querySelector(
              ".product-form__submit, [data-wsc-review-add]",
            );
            if (mainAdd) mainAdd.click();
          });
        }
      }
    }
    var nextMarkup = buildStripMarkup({
      diamond: diamond,
      setting: setting,
      bothReady: bothReady,
      onReview: isReviewMode() && bothReady,
      startWith: startWith,
      activeStep: activeStep,
      total:
        Math.round(
          (Number(setting ? setting.price || 0 : 0) +
            Number(diamond ? diamond.price || 0 : 0) +
            Number.EPSILON) *
            100,
        ) / 100,
      ringHref: resolveSettingCollectionUrl(setting),
      diamondHref: resolveDiamondListingUrl(diamond),
      reviewHref: setting && setting.url ? appendReviewParam(setting.url) : "#",
    });
    if (strip.dataset.wscMarkup !== nextMarkup) {
      strip.dataset.wscMarkup = nextMarkup;
      strip.innerHTML = nextMarkup;
      syncStickyNavbarOffset();
    }

    if (!window.__wscClearDelegated) {
      window.__wscClearDelegated = true;
      document.addEventListener(
        "click",
        function (e) {
          var startBtn =
            e.target && e.target.closest
              ? e.target.closest("[data-wsc-start-with]")
              : null;
          if (startBtn) {
            e.preventDefault();
            var nextFlow =
              startBtn.getAttribute("data-wsc-start-with") === "setting"
                ? "setting"
                : "diamond";
            setStartWithFlow(nextFlow);
            renderStrip();
            return;
          }

          var changeBtn =
            e.target && e.target.closest
              ? e.target.closest("[data-wsc-change]")
              : null;
          if (changeBtn) {
            e.preventDefault();
            e.stopPropagation();
            e.stopImmediatePropagation();
            var changeWhich = changeBtn.getAttribute("data-wsc-change");
            var curDiamond = readJson(DIAMOND_KEY);
            var curSetting = readJson(SETTING_KEY);
            var targetUrl =
              changeWhich === "setting"
                ? resolveSettingCollectionUrl(curSetting)
                : resolveDiamondListingUrl(curDiamond);
            if (!targetUrl || targetUrl === "#") targetUrl = "/pages/diamonds";

            if (changeWhich === "setting") {
              writeJson(SETTING_KEY, null);
              if (curDiamond) {
                setStartWithFlow("diamond");
              } else {
                try {
                  window.localStorage.removeItem(START_WITH_KEY);
                } catch {
                  /* ignore */
                }
              }
            } else {
              writeJson(DIAMOND_KEY, null);
              writeJson(PREVIEW_KEY, null);
              if (curSetting) {
                setStartWithFlow("setting");
              } else {
                try {
                  window.localStorage.removeItem(START_WITH_KEY);
                } catch {
                  /* ignore */
                }
              }
            }

            var willStayOnPage =
              normalizePathname(targetUrl) ===
                normalizePathname(window.location.pathname) && !isReviewMode();

            if (willStayOnPage) {
              renderStrip();
              window.dispatchEvent(new CustomEvent("wsc:byor-state-changed"));
              scrollToCatalogSection();
            } else {
              window.location.assign(targetUrl);
            }
            return;
          }

          var btn =
            e.target && e.target.closest
              ? e.target.closest("[data-wsc-clear]")
              : null;
          if (!btn) return;
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();
          var which = btn.getAttribute("data-wsc-clear");
          if (which === "setting" || which === "all")
            writeJson(SETTING_KEY, null);
          if (which === "diamond" || which === "all") {
            writeJson(DIAMOND_KEY, null);
            writeJson(PREVIEW_KEY, null);
          }
          if (which === "all") {
            try {
              window.localStorage.removeItem(START_WITH_KEY);
            } catch {
              /* ignore */
            }
          }
          renderStrip();
          window.dispatchEvent(new CustomEvent("wsc:byor-state-changed"));
          if (isReviewMode()) {
            window.location.assign(
              cfg.product ? cfg.product.url : window.location.pathname,
            );
          }
        },
        true,
      );
    }
  }

  // Shopify app proxy for this app; must match [app_proxy] in shopify.app.toml.
  var APP_PROXY_PATH = "/apps/diamond-builder";

  /**
   * Resolves with the Shopify variant to charge for this diamond, and rejects
   * when there isn't one, so a ring is never sold with an uncharged diamond.
   */
  function prepareDiamondForCart(diamond, setting, bundleId) {
    return nativeFetch(APP_PROXY_PATH + "/cart-prepare", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        diamondId: diamond.id,
        ringProductId: setting ? String(setting.productId || "") : "",
        ringVariantId: setting ? String(setting.variantId || "") : "",
        bundleId: bundleId || "",
      }),
    })
      .then(function (res) {
        return res.json();
      })
      .catch(function () {
        return null;
      })
      .then(function (prep) {
        if (!prep || !prep.ok || !prep.diamondVariantNumericId) {
          throw new Error(
            (prep && prep.error) ||
              "This diamond can't be added to the cart right now. Please try again or contact the store.",
          );
        }
        return prep;
      });
  }

  function buildDiamondProps(diamond, extra) {
    return Object.assign(
      {
        Diamond: diamond.title || "",
        SKU: diamond.stockId || "",
        Gemstone: diamond.gemType || "",
        "Color Intensity": diamond.intensity || "",
        Certificate: diamond.certificate || "",
      },
      extra || {},
    );
  }

  function sleep(ms) {
    return new Promise(function (resolve) {
      setTimeout(resolve, ms);
    });
  }

  function waitUntilDiamondReady(handle) {
    if (!handle) return Promise.resolve(false);
    var attempt = 0;
    var maxAttempts = 12;

    function poll() {
      attempt += 1;
      return nativeFetch(
        "/products/" +
          encodeURIComponent(handle) +
          ".js?cacheBust=" +
          Date.now(),
        {
          headers: { Accept: "application/json" },
        },
      )
        .then(function (res) {
          if (!res.ok) return false;
          return res.json().then(function (p) {
            return Boolean(
              p &&
              (p.available === true ||
                (Array.isArray(p.variants) &&
                  p.variants[0] &&
                  p.variants[0].available)),
            );
          });
        })
        .catch(function () {
          return false;
        })
        .then(function (ready) {
          if (ready) return true;
          if (attempt >= maxAttempts) return false;
          return sleep(850).then(poll);
        });
    }

    return poll();
  }

  function isDiamondInCart(diamond, skuOverride) {
    if (!diamond || !diamond.id) return Promise.resolve(false);
    var targetId = String(diamond.id);
    var targetSku = String(skuOverride || diamond.stockId || "").trim();
    return nativeFetch("/cart.json", {
      headers: { Accept: "application/json" },
    })
      .then(function (r) {
        return r.ok ? r.json() : null;
      })
      .then(function (cart) {
        var items = (cart && cart.items) || [];
        return items.some(function (item) {
          var props = item.properties || {};
          if (
            props._wsc_diamond_id &&
            String(props._wsc_diamond_id) === targetId
          )
            return true;
          if (
            targetSku &&
            (String(item.sku || "") === targetSku ||
              String(props.SKU || "") === targetSku)
          ) {
            return true;
          }
          return false;
        });
      })
      .catch(function () {
        return false;
      });
  }

  function postCartAdd(items, maxAttempts) {
    var totalTries = maxAttempts || 4;

    function tryPost(attempt) {
      return nativeFetch("/cart/add.js", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ items: items }),
      }).then(function (res) {
        if (res.status === 422 && attempt < totalTries) {
          return sleep(1400).then(function () {
            return tryPost(attempt + 1);
          });
        }
        if (!res.ok) {
          return res
            .json()
            .catch(function () {
              return {};
            })
            .then(function (errJson) {
              throw new Error(
                (errJson && (errJson.description || errJson.message)) ||
                  "Failed to add items to cart (" + res.status + ")",
              );
            });
        }
        return res.json();
      });
    }

    return tryPost(1);
  }

  function addLooseDiamondToCart(diamond, opts) {
    var options = opts || {};
    function finishRedirect(result) {
      if (options.delayRedirect) {
        window.setTimeout(function () {
          window.location.href = "/cart";
        }, 400);
      } else {
        window.location.href = "/cart";
      }
      return result;
    }

    return isDiamondInCart(diamond)
      .then(function (alreadyInCart) {
        if (alreadyInCart) {
          var savedDia = readJson(DIAMOND_KEY);
          if (savedDia && String(savedDia.id) === String(diamond.id)) {
            writeJson(DIAMOND_KEY, null);
          }
          return finishRedirect({ ok: true, alreadyInCart: true });
        }
        return prepareDiamondForCart(diamond, null, "").then(function (prep) {
          var stone = prep.diamond || diamond;
          var sku = prep.sku || stone.stockId || "";
          var readyPromise =
            prep.notNew === false && prep.diamondProductHandle
              ? waitUntilDiamondReady(prep.diamondProductHandle)
              : Promise.resolve(true);

          return readyPromise
            .then(function () {
              return postCartAdd([
                {
                  id: Number(prep.diamondVariantNumericId),
                  quantity: 1,
                  properties: buildDiamondProps(stone, {
                    SKU: sku,
                    _wsc_diamond_id: String(stone.id || ""),
                    _wsc_byor_role: "diamond",
                  }),
                },
              ]);
            })
            .then(function () {
              var currentSelected = readJson(DIAMOND_KEY);
              if (
                currentSelected &&
                String(currentSelected.id) === String(stone.id)
              ) {
                writeJson(DIAMOND_KEY, null);
              }
              return finishRedirect({ ok: true, alreadyInCart: false });
            });
        });
      })
      .catch(function (err) {
        console.error("[byor-strip] Loose diamond cart error:", err);
        var message =
          err && err.message
            ? err.message
            : "Could not add diamond to cart. Please try again.";
        if (!options.silentError) {
          window.alert(message);
        }
        return { ok: false, error: message };
      });
  }

  function addCombinedToCart(setting, diamond) {
    var bundleId =
      "wsc-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7);

    return prepareDiamondForCart(diamond, setting, bundleId)
      .then(function (prep) {
        var stone = prep.diamond || diamond;
        var sku = prep.sku || stone.stockId || "";
        var ringMapId = prep.ringMappingId || String(setting.productId || "");
        var readyPromise =
          prep.notNew === false && prep.diamondProductHandle
            ? waitUntilDiamondReady(prep.diamondProductHandle)
            : Promise.resolve(true);

        var settingProps = buildDiamondProps(stone, {
          SKU: sku,
          _wsc_byor_bundle: bundleId,
          _wsc_byor_role: "setting",
          _wsc_paired: "true",
          _wsc_diamond_id: String(stone.id || ""),
          _wsc_ring_mapping_id: ringMapId,
        });

        var items = [
          {
            id: Number(prep.diamondVariantNumericId),
            quantity: 1,
            properties: buildDiamondProps(stone, {
              SKU: sku,
              _wsc_byor_bundle: bundleId,
              _wsc_byor_role: "diamond",
              _wsc_paired: "true",
              _wsc_diamond_id: String(stone.id || ""),
              _wsc_ring_mapping_id: ringMapId,
              "Paired Setting": setting.title || "",
            }),
          },
          {
            id: Number(setting.variantId),
            quantity: 1,
            properties: settingProps,
          },
        ];

        return readyPromise
          .then(function () {
            return postCartAdd(items);
          })
          .then(function () {
            writeJson(DIAMOND_KEY, null);
            writeJson(SETTING_KEY, null);
            writeJson(PREVIEW_KEY, null);
            window.location.href = "/cart";
          });
      })
      .catch(function (err) {
        console.error("[byor-strip] Cart error:", err);
        window.alert(
          err && err.message
            ? err.message
            : "Could not add the ring bundle to cart. Please try again.",
        );
      });
  }

  var ringPageSyncTimer = null;
  var isSyncingRingPage = false;
  var ringObserverStarted = false;

  // Use Element.prototype.getAttribute because <form> elements with <input name="id">
  // shadow `form.id` with the HTMLInputElement (DOM clobbering -> `pf.id.replace is not a function`).
  function getElementAttr(el, attr) {
    if (!el) return "";
    try {
      if (
        typeof Element !== "undefined" &&
        Element.prototype &&
        typeof Element.prototype.getAttribute === "function"
      ) {
        return String(Element.prototype.getAttribute.call(el, attr) || "");
      }
      return typeof el.getAttribute === "function"
        ? String(el.getAttribute(attr) || "")
        : "";
    } catch {
      return "";
    }
  }

  function isFormElementVisible(el) {
    if (!el) return false;
    if (
      el.closest &&
      el.closest(
        '[hidden], .wsc-hidden-control, [data-wsc-native-hidden="1"], cart-drawer, #CartDrawer, .cart-drawer, quick-add-modal, modal-dialog:not([open]), header, footer, product-recommendations, .related-products, .complementary-products',
      )
    ) {
      return false;
    }
    var isDisplayContents = false;
    if (typeof window.getComputedStyle === "function") {
      var st = window.getComputedStyle(el);
      if (st && (st.display === "none" || st.visibility === "hidden")) {
        return false;
      }
      isDisplayContents = Boolean(st && st.display === "contents");
    }
    if (!isDisplayContents && typeof el.getBoundingClientRect === "function") {
      var rect = el.getBoundingClientRect();
      if (rect && rect.width === 0 && rect.height === 0) {
        return false;
      }
    }
    return true;
  }

  function findFormSubmitControl(pf) {
    if (!pf) return null;
    var internal = pf.querySelector(
      'button[name="add"]:not(#wsc-add-bundle-btn):not(.wsc-choose-btn):not(#wsc-add-setting-only-btn), button[type="submit"]:not(#wsc-add-bundle-btn):not(.wsc-choose-btn):not(#wsc-add-setting-only-btn), button:not([type]):not(#wsc-add-bundle-btn):not(.wsc-choose-btn):not(#wsc-add-setting-only-btn), .product-form__submit:not(#wsc-add-bundle-btn):not(.wsc-choose-btn):not(#wsc-add-setting-only-btn), .add-to-cart-button:not(#wsc-add-bundle-btn):not(.wsc-choose-btn):not(#wsc-add-setting-only-btn), [data-add-to-cart]:not(#wsc-add-bundle-btn):not(.wsc-choose-btn):not(#wsc-add-setting-only-btn), input[type="submit"]:not(#wsc-add-bundle-btn):not(.wsc-choose-btn):not(#wsc-add-setting-only-btn)',
    );
    if (internal) return internal;
    var formId = getElementAttr(pf, "id");
    if (formId) {
      var safeId = formId.replace(/["\\]/g, "\\$&");
      return document.querySelector(
        'button[form="' +
          safeId +
          '"]:not(#wsc-add-bundle-btn):not(.wsc-choose-btn):not(#wsc-add-setting-only-btn), input[form="' +
          safeId +
          '"][type="submit"]:not(#wsc-add-bundle-btn):not(.wsc-choose-btn):not(#wsc-add-setting-only-btn)',
      );
    }
    return null;
  }

  function resolveRingProductForm() {
    var seen = [];
    var allCartForms = [];
    document
      .querySelectorAll(
        'form[action*="/cart/add"], form[data-type="add-to-cart-form"], product-form form, product-form-component form',
      )
      .forEach(function (f) {
        if (seen.indexOf(f) === -1) {
          seen.push(f);
          allCartForms.push(f);
        }
      });
    if (!allCartForms.length) return { form: null, mainForms: [] };

    var variantIds = {};
    if (cfg.product && Array.isArray(cfg.product.variants)) {
      cfg.product.variants.forEach(function (v) {
        if (v && v.id != null) variantIds[String(v.id)] = true;
      });
    }

    var scored = allCartForms.map(function (f, idx) {
      var score = 0;
      var idLower = getElementAttr(f, "id").toLowerCase();
      var clsLower = getElementAttr(f, "class").toLowerCase();
      var isInstallment =
        idLower.indexOf("installment") !== -1 ||
        clsLower.indexOf("installment") !== -1;
      if (isInstallment) score -= 500;

      var submitEl = findFormSubmitControl(f);
      if (submitEl) score += 120;

      var inMainProduct = Boolean(
        f.closest &&
        f.closest(
          'main, #MainContent, product-info, .product, [data-section-type="product"]',
        ),
      );
      if (inMainProduct) score += 80;

      var inDrawerOrRecs = Boolean(
        f.closest &&
        f.closest(
          "cart-drawer, #CartDrawer, .cart-drawer, quick-add-modal, header, footer, product-recommendations, .related-products, .complementary-products",
        ),
      );
      if (inDrawerOrRecs) score -= 250;

      var submitAlreadyReplaced = Boolean(
        submitEl &&
        submitEl.getAttribute &&
        submitEl.getAttribute("data-wsc-native-hidden") === "1",
      );
      var visible =
        (isFormElementVisible(f) ||
          Boolean(
            f.getAttribute && f.getAttribute("data-wsc-ring-form") === "1",
          )) &&
        (!submitEl || submitAlreadyReplaced || isFormElementVisible(submitEl));
      if (visible) score += 150;
      else score -= 100;

      var idInput = f.querySelector('input[name="id"], select[name="id"]');
      if (idInput && idInput.value && variantIds[String(idInput.value)]) {
        score += 90;
      }

      return {
        form: f,
        score: score,
        idx: idx,
        isInstallment: isInstallment,
        inDrawerOrRecs: inDrawerOrRecs,
        hasSubmit: Boolean(submitEl),
      };
    });

    scored.sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      return a.idx - b.idx;
    });

    var primary = scored[0] ? scored[0].form : null;
    var mainForms = scored
      .filter(function (entry) {
        return !entry.isInstallment && !entry.inDrawerOrRecs && entry.hasSubmit;
      })
      .map(function (entry) {
        return entry.form;
      });
    if (primary && mainForms.indexOf(primary) === -1) {
      mainForms.unshift(primary);
    }

    return { form: primary, mainForms: mainForms };
  }

  function suppressNativeControl(el, triggerAction) {
    if (!el) return;
    el.classList.add("wsc-hidden-control");
    el.setAttribute("data-wsc-native-hidden", "1");
    el.setAttribute("aria-hidden", "true");
    try {
      el.hidden = true;
    } catch {
      /* ignore readonly */
    }
    if (el.style && typeof el.style.setProperty === "function") {
      el.style.setProperty("display", "none", "important");
    }
    if (!el.dataset || el.dataset.wscNativeGuarded !== "1") {
      if (el.dataset) el.dataset.wscNativeGuarded = "1";
      el.addEventListener(
        "click",
        function (e) {
          e.preventDefault();
          e.stopImmediatePropagation();
          if (typeof triggerAction === "function") triggerAction();
        },
        true,
      );
    }
  }

  function setupRingProductPage() {
    if (!cfg.isRingProduct || !cfg.product) {
      document.documentElement.classList.remove("wsc-is-ring-product");
      document.documentElement.classList.remove("wsc-is-ring-review");
      return;
    }
    if (isSyncingRingPage) return;
    isSyncingRingPage = true;
    try {
      var resolved = resolveRingProductForm();
      var form = resolved.form;
      if (!form) return;
      document.documentElement.classList.add("wsc-is-ring-product");
      var productForms = resolved.mainForms;
      var productScope =
        (form.closest &&
          form.closest(
            'product-info, .product, [data-section-type="product"], .shopify-section, main, #MainContent',
          )) ||
        document;
      if (productScope && productScope.setAttribute) {
        productScope.setAttribute("data-wsc-ring-scope", "1");
      }

      var triggerCurrentRingAction = function () {
        var needsBundle = isReviewMode() && Boolean(readJson(DIAMOND_KEY));
        var targetBtn = needsBundle
          ? document.getElementById("wsc-add-bundle-btn")
          : productScope.querySelector(".wsc-choose-btn") ||
            document.querySelector(".wsc-choose-btn");
        if (targetBtn) targetBtn.click();
      };

      var bindSubmitInterceptor = function (pf) {
        if (!pf || (pf.dataset && pf.dataset.wscSubmitBound === "1")) return;
        if (pf.dataset) pf.dataset.wscSubmitBound = "1";
        pf.addEventListener(
          "submit",
          function (e) {
            e.preventDefault();
            e.stopImmediatePropagation();
            triggerCurrentRingAction();
          },
          true,
        );
      };

      var hideAllNativeBuyControls = function () {
        var targetForms = productForms.length ? productForms : [form];
        targetForms.forEach(function (pf) {
          if (pf.setAttribute) pf.setAttribute("data-wsc-ring-form", "1");
          bindSubmitInterceptor(pf);
          pf.querySelectorAll(
            'button[name="add"]:not(#wsc-add-bundle-btn):not(.wsc-choose-btn):not(#wsc-add-setting-only-btn), button[type="submit"]:not(#wsc-add-bundle-btn):not(.wsc-choose-btn):not(#wsc-add-setting-only-btn), button:not([type]):not(#wsc-add-bundle-btn):not(.wsc-choose-btn):not(#wsc-add-setting-only-btn), input[type="submit"]:not(#wsc-add-bundle-btn):not(.wsc-choose-btn):not(#wsc-add-setting-only-btn), .product-form__submit:not(#wsc-add-bundle-btn):not(.wsc-choose-btn):not(#wsc-add-setting-only-btn), .add-to-cart-button:not(#wsc-add-bundle-btn):not(.wsc-choose-btn):not(#wsc-add-setting-only-btn), [data-add-to-cart]:not(#wsc-add-bundle-btn):not(.wsc-choose-btn):not(#wsc-add-setting-only-btn), .shopify-payment-button, shopify-accelerated-checkout',
          ).forEach(function (el) {
            suppressNativeControl(el, triggerCurrentRingAction);
          });
          pf.querySelectorAll("add-to-cart-component").forEach(function (el) {
            if (
              !el.querySelector(
                ".wsc-choose-btn, #wsc-add-bundle-btn, #wsc-add-setting-only-btn",
              )
            ) {
              suppressNativeControl(el, triggerCurrentRingAction);
            }
          });
          var pfId = getElementAttr(pf, "id");
          if (pfId) {
            var safeId = pfId.replace(/["\\]/g, "\\$&");
            document
              .querySelectorAll(
                'button[form="' +
                  safeId +
                  '"]:not(#wsc-add-bundle-btn):not(.wsc-choose-btn):not(#wsc-add-setting-only-btn), input[form="' +
                  safeId +
                  '"][type="submit"]:not(#wsc-add-bundle-btn):not(.wsc-choose-btn):not(#wsc-add-setting-only-btn)',
              )
              .forEach(function (el) {
                suppressNativeControl(el, triggerCurrentRingAction);
              });
          }
        });
      };

      var nativeSubmit = findFormSubmitControl(form);
      var insertionAnchor =
        (nativeSubmit &&
          nativeSubmit.closest &&
          nativeSubmit.closest("add-to-cart-component")) ||
        nativeSubmit;
      var canInsertBeforeNative = Boolean(
        insertionAnchor &&
        insertionAnchor.parentNode &&
        !(
          insertionAnchor.parentNode.closest &&
          insertionAnchor.parentNode.closest(
            '[hidden], .wsc-hidden-control, [data-wsc-native-hidden="1"], .shopify-payment-button, shopify-accelerated-checkout, add-to-cart-component',
          )
        ),
      );
      var paymentButtons = productScope.querySelectorAll(
        ".shopify-payment-button, shopify-accelerated-checkout",
      );

      var diamond = readJson(DIAMOND_KEY);
      var setting = readJson(SETTING_KEY);
      var review = isReviewMode();

      // Case A: Review mode (?review=1) with Diamond + Setting selected
      if (review && diamond) {
        document.documentElement.classList.add("wsc-is-ring-review");
        var activeVar = getActiveProductVariant(form);
        var livePrice = activeVar ? Number(activeVar.price || 0) : 0;
        if (!setting || Number(setting.productId) !== Number(cfg.product.id)) {
          setting = {
            productId: cfg.product.id,
            title: cfg.product.title,
            url: getVariantUrl(activeVar),
            image: cfg.product.image,
            variantId: activeVar ? activeVar.id : cfg.product.selectedVariantId,
            metal: getVariantMetal(activeVar),
            price: livePrice,
          };
          writeJson(SETTING_KEY, setting);
        } else if (activeVar) {
          setting = Object.assign({}, setting, {
            variantId: activeVar.id || setting.variantId,
            url: getVariantUrl(activeVar),
            metal: getVariantMetal(activeVar),
            price: livePrice || Number(setting.price || 0),
          });
          writeJson(SETTING_KEY, setting);
        }
        renderStrip();

        productScope
          .querySelectorAll(
            "variant-selects, variant-radios, .product-form__input, quantity-input, .product-form__quantity, .shopify-payment-button",
          )
          .forEach(function (el) {
            var containsForm =
              typeof el.contains === "function" && el.contains(form);
            if (!containsForm && !el.querySelector("#wsc-add-bundle-btn")) {
              el.classList.add("wsc-hidden-control");
            }
          });

        document
          .querySelectorAll(
            ".wsc-choose-btn:not(#wsc-add-bundle-btn), #wsc-add-setting-only-btn",
          )
          .forEach(function (el) {
            el.remove();
          });

        // Hide all native theme submit buttons so Dawn never renders a duplicate Add to Cart button
        hideAllNativeBuyControls();

        var total =
          Math.round(
            (Number(setting.price || 0) +
              Number(diamond.price || 0) +
              Number.EPSILON) *
              100,
          ) / 100;
        if (!document.getElementById("wsc-add-bundle-btn")) {
          var reviewBox = document.createElement("div");
          reviewBox.className = "wsc-review-box";
          reviewBox.innerHTML =
            '<div class="wsc-review-head"><span class="wsc-review-head-title">Your Custom Ring Summary</span><span class="wsc-review-pill">Complete Bundle</span></div>' +
            '<div class="wsc-review-item">' +
            (setting.image
              ? '<img class="wsc-review-thumb" src="' +
                esc(setting.image) +
                '" alt="">'
              : "") +
            '<div class="wsc-review-meta">' +
            '<div class="wsc-review-title">' +
            esc(setting.title) +
            "</div>" +
            '<div class="wsc-review-sub">' +
            esc(["Setting", setting.metal].filter(Boolean).join(" · ")) +
            "</div>" +
            "</div>" +
            '<div class="wsc-review-right" style="display:flex;flex-direction:column;align-items:flex-end;gap:2px;flex-shrink:0;">' +
            '<div class="wsc-review-price">' +
            esc(formatMoney(setting.price)) +
            "</div>" +
            '<button type="button" class="wsc-link-action" data-wsc-change="setting">Change</button>' +
            "</div>" +
            "</div>" +
            '<div class="wsc-review-item">' +
            (diamond.image
              ? '<img class="wsc-review-thumb" src="' +
                esc(diamond.image) +
                '" alt="">'
              : "") +
            '<div class="wsc-review-meta">' +
            '<div class="wsc-review-title">' +
            esc(diamond.title || "Selected Diamond") +
            "</div>" +
            '<div class="wsc-review-sub">' +
            esc(
              [
                diamond.shape,
                diamond.carats ? diamond.carats + "ct" : "",
                diamond.color || diamond.colore
                  ? "Color " + (diamond.color || diamond.colore)
                  : "",
                diamond.clarity ? diamond.clarity : "",
                diamond.certificate || "",
              ]
                .filter(Boolean)
                .join(" · "),
            ) +
            "</div></div>" +
            '<div class="wsc-review-right" style="display:flex;flex-direction:column;align-items:flex-end;gap:2px;flex-shrink:0;">' +
            '<div class="wsc-review-price">' +
            esc(formatMoney(diamond.price)) +
            "</div>" +
            '<button type="button" class="wsc-link-action" data-wsc-change="diamond">Change</button>' +
            "</div>" +
            "</div>" +
            '<div class="wsc-review-total"><span>Total Price</span><span>' +
            esc(formatMoney(total)) +
            "</span></div>";

          var deliveryRow = document.createElement("div");
          deliveryRow.className = "wsc-review-delivery";
          deliveryRow.style.cssText =
            "display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;background:#f4f7fb;border:1px solid #e1e8f0;border-radius:8px;padding:9px 12px;margin-bottom:10px;font-size:12.5px;color:#1e293b;";
          deliveryRow.innerHTML =
            '<span style="display:inline-flex;align-items:center;gap:6px;">' +
            ICON_TRUCK +
            "<span>Est. delivery by <strong>" +
            esc(getReviewDeliveryWindow(diamond, setting)) +
            "</strong></span></span>" +
            '<span style="font-size:11.5px;color:#475569;white-space:nowrap;">Free insured shipping</span>';

          var trustStrip = document.createElement("div");
          trustStrip.className = "wsc-review-trust";
          trustStrip.style.cssText =
            "text-align:center;font-size:11.5px;color:#64748b;margin-top:8px;";
          trustStrip.textContent = "Insured Shipping · Certified Authenticity";

          var bundleBtnLabelHtml =
            '<span>Add Complete Ring to Cart</span><span class="wsc-btn-price-nowrap">&middot; ' +
            esc(formatMoney(total)) +
            "</span>";
          var bundleBtn = document.createElement("button");
          bundleBtn.type = "button";
          bundleBtn.id = "wsc-add-bundle-btn";
          bundleBtn.className = "wsc-choose-btn";
          bundleBtn.innerHTML = bundleBtnLabelHtml;

          bundleBtn.addEventListener("click", function () {
            bundleBtn.disabled = true;
            bundleBtn.textContent = "Adding Custom Ring to Cart…";
            addCombinedToCart(setting, diamond).finally(function () {
              bundleBtn.disabled = false;
              bundleBtn.innerHTML = bundleBtnLabelHtml;
            });
          });

          if (canInsertBeforeNative) {
            insertionAnchor.parentNode.insertBefore(reviewBox, insertionAnchor);
            insertionAnchor.parentNode.insertBefore(deliveryRow, insertionAnchor);
            insertionAnchor.parentNode.insertBefore(bundleBtn, insertionAnchor);
            insertionAnchor.parentNode.insertBefore(trustStrip, insertionAnchor);
          } else {
            form.insertBefore(reviewBox, form.firstChild);
            form.appendChild(deliveryRow);
            form.appendChild(bundleBtn);
            form.appendChild(trustStrip);
          }
        }
        return;
      }

      document.documentElement.classList.remove("wsc-is-ring-review");

      // Case B: Normal Ring Collection PDP -> replace Add to Cart with "Choose This Setting"
      hideAllNativeBuyControls();
      paymentButtons.forEach(function (el) {
        if (typeof el.contains !== "function" || !el.contains(form)) {
          suppressNativeControl(el, triggerCurrentRingAction);
        }
      });

      if (!productScope.querySelector(".wsc-choose-btn")) {
        var chooseBtn = document.createElement("button");
        chooseBtn.type = "button";
        chooseBtn.className = "wsc-choose-btn";
        chooseBtn.textContent = "Choose This Setting";

        if (canInsertBeforeNative) {
          insertionAnchor.parentNode.insertBefore(chooseBtn, insertionAnchor);
        } else {
          form.appendChild(chooseBtn);
        }

        chooseBtn.addEventListener("click", function () {
          var variant = getActiveProductVariant(form);
          var prevSetting = readJson(SETTING_KEY);
          var refCollectionUrl = "";
          if (document.referrer) {
            try {
              var refUrl = new URL(document.referrer);
              if (
                refUrl.origin === window.location.origin &&
                refUrl.pathname.indexOf("/collections/") === 0
              ) {
                refCollectionUrl = refUrl.pathname;
              }
            } catch {
              /* ignore invalid referrer */
            }
          }
          var nextSetting = {
            productId: cfg.product.id,
            title: cfg.product.title,
            url: getVariantUrl(variant),
            collectionUrl:
              refCollectionUrl ||
              (prevSetting && prevSetting.collectionUrl) ||
              cfg.ringCollectionUrl ||
              "",
            image: cfg.product.image,
            variantId: variant ? variant.id : cfg.product.selectedVariantId,
            metal: getVariantMetal(variant),
            price: variant ? variant.price : 0,
            selectedAt: new Date().toISOString(),
          };
          var existingDiamond = readJson(DIAMOND_KEY);
          if (!existingDiamond) {
            setStartWithFlow("setting");
          }
          writeJson(SETTING_KEY, nextSetting);
          renderStrip();

          if (existingDiamond) {
            window.location.href = appendReviewParam(nextSetting.url);
          } else {
            openChooseDiamondPagePopup();
          }
        });
      }
    } finally {
      isSyncingRingPage = false;
    }
  }

  function scheduleRingPageSync() {
    if (!cfg.isRingProduct || !cfg.product || isSyncingRingPage) return;
    if (ringPageSyncTimer) window.clearTimeout(ringPageSyncTimer);
    ringPageSyncTimer = window.setTimeout(function () {
      ringPageSyncTimer = null;
      setupRingProductPage();
    }, 60);
  }

  function ensureRingPageObserver() {
    if (ringObserverStarted || !cfg.isRingProduct || !cfg.product) return;
    ringObserverStarted = true;
    document.addEventListener("shopify:section:load", scheduleRingPageSync);
    window.addEventListener("wsc:byor-state-changed", scheduleRingPageSync);
    document.addEventListener("change", function (e) {
      if (
        e &&
        e.target &&
        e.target.closest &&
        e.target.closest(
          "variant-selects, variant-radios, .product-form__input",
        )
      ) {
        scheduleRingPageSync();
      }
    });
    if (typeof window.MutationObserver === "function") {
      var observeRoot =
        document.querySelector("product-info, #MainContent, main") ||
        document.body;
      if (observeRoot) {
        var obs = new window.MutationObserver(function () {
          if (isSyncingRingPage) return;
          var needsBundle = isReviewMode() && Boolean(readJson(DIAMOND_KEY));
          var hasBtn = needsBundle
            ? Boolean(document.getElementById("wsc-add-bundle-btn"))
            : Boolean(document.querySelector(".wsc-choose-btn"));
          var hasUnhiddenNative = Boolean(
            document.querySelector(
              'form[data-wsc-ring-form="1"] button[name="add"]:not(.wsc-hidden-control):not(#wsc-add-bundle-btn):not(.wsc-choose-btn), form[data-wsc-ring-form="1"] .product-form__submit:not(.wsc-hidden-control):not(#wsc-add-bundle-btn):not(.wsc-choose-btn), form[data-wsc-ring-form="1"] .add-to-cart-button:not(.wsc-hidden-control):not(#wsc-add-bundle-btn):not(.wsc-choose-btn)',
            ),
          );
          if (!hasBtn || hasUnhiddenNative) {
            scheduleRingPageSync();
          }
        });
        obs.observe(observeRoot, { childList: true, subtree: true });
      }
    }
  }

  var isReconcilingOrphans = false;

  function refreshCartDrawerSections() {
    nativeFetch("/?sections=cart-drawer,cart-icon-bubble", {
      headers: { Accept: "application/json" },
    })
      .then(function (r) {
        return r.ok ? r.json() : null;
      })
      .then(function (sections) {
        if (!sections) return;
        ["cart-drawer", "cart-icon-bubble"].forEach(function (secId) {
          if (!sections[secId]) return;
          var doc = new DOMParser().parseFromString(
            sections[secId],
            "text/html",
          );
          var nextEl =
            doc.getElementById("shopify-section-" + secId) ||
            doc.body.firstElementChild;
          var curEl = document.getElementById("shopify-section-" + secId);
          if (curEl && nextEl) {
            curEl.innerHTML = nextEl.innerHTML;
          }
        });
        document.dispatchEvent(new CustomEvent("cart:refresh"));
      })
      .catch(function () {
        /* ignore if theme does not expose standard Dawn section IDs */
      });
  }

  function reconcileOrphanBundles(fromInterceptedChange) {
    if (isReconcilingOrphans) return Promise.resolve(false);
    isReconcilingOrphans = true;

    return nativeFetch("/cart.json", {
      headers: { Accept: "application/json" },
    })
      .then(function (r) {
        return r.ok ? r.json() : null;
      })
      .then(function (cart) {
        var items = (cart && cart.items) || [];
        var bundles = new Map();

        items.forEach(function (item) {
          var props = item.properties || {};
          var bid = props._wsc_byor_bundle;
          if (!bid) return;
          if (!bundles.has(bid)) bundles.set(bid, []);
          bundles.get(bid).push(item);
        });

        // Clean up orphaned paired items cleanly when one half of a paired bundle was removed
        var orphanUpdates = {};
        var hasOrphans = false;
        bundles.forEach(function (group) {
          var isPaired = group.some(function (it) {
            return (it.properties || {})._wsc_paired === "true";
          });
          if (isPaired && group.length === 1) {
            orphanUpdates[group[0].key] = 0;
            hasOrphans = true;
          }
        });

        if (hasOrphans) {
          return nativeFetch("/cart/update.js", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Accept: "application/json",
            },
            body: JSON.stringify({ updates: orphanUpdates }),
          }).then(function () {
            if (cfg.isCart) {
              window.location.reload();
            } else if (fromInterceptedChange) {
              refreshCartDrawerSections();
            }
            return true;
          });
        }
        return false;
      })
      .catch(function (err) {
        console.warn("[byor-strip] Cart verification skipped:", err);
        return false;
      })
      .finally(function () {
        isReconcilingOrphans = false;
      });
  }

  function installCartDrawerInterceptor() {
    if (window.__wscFetchPatched) return;
    window.__wscFetchPatched = true;

    window.fetch = function (input, init) {
      var reqUrl =
        typeof input === "string" ? input : (input && input.url) || "";
      var isCartMutation = /\/cart\/(change|update)(\.js)?(\?|$)/i.test(reqUrl);
      var resultPromise = nativeFetch(input, init);
      if (isCartMutation && !isReconcilingOrphans) {
        resultPromise.then(function (res) {
          if (res && res.ok) {
            setTimeout(function () {
              reconcileOrphanBundles(true);
            }, 60);
          }
        });
      }
      return resultPromise;
    };
  }

  window.WscByor = {
    getState: function () {
      return {
        diamond: readJson(DIAMOND_KEY),
        setting: readJson(SETTING_KEY),
        preview: readJson(PREVIEW_KEY),
      };
    },
    getCustomization: function () {
      return cfg.customization;
    },
    applyThemeTokens: applyThemeTokens,
    addLooseDiamond: addLooseDiamondToCart,
    formatMoney: formatMoney,
    resolveDeliveryDays: resolveDeliveryDays,
    getDetailDeliveryLabel: getDetailDeliveryLabel,
    getReviewDeliveryWindow: getReviewDeliveryWindow,
    isDiamondInCart: isDiamondInCart,
    savePreviewDiamond: function (diamond) {
      if (!diamond || !diamond.id) return;
      writeJson(
        PREVIEW_KEY,
        Object.assign({}, diamond, { cachedAt: Date.now() }),
      );
    },
    getPreviewDiamond: function (id) {
      var cached = readJson(PREVIEW_KEY);
      if (cached && String(cached.id) === String(id)) return cached;
      var selected = readJson(DIAMOND_KEY);
      if (selected && String(selected.id) === String(id)) return selected;
      return null;
    },
    chooseDiamond: function (diamond) {
      var fromPageType =
        cfg.pageType && cfg.pageType !== "detail"
          ? cfg.pageType
          : diamond.pageType || "";
      var detailBase = (cfg.pages && cfg.pages.detail) || "";
      var detailUrl = detailBase
        ? detailBase +
          (detailBase.indexOf("?") === -1 ? "?" : "&") +
          "pid=" +
          encodeURIComponent(diamond.id) +
          (fromPageType ? "&from=" + encodeURIComponent(fromPageType) : "")
        : "";
      var saved = Object.assign({}, diamond, {
        pageType: fromPageType,
        detailUrl: detailUrl,
        selectedAt: new Date().toISOString(),
      });
      if (!readJson(SETTING_KEY)) {
        setStartWithFlow("diamond");
      }
      writeJson(DIAMOND_KEY, saved);
      writeJson(PREVIEW_KEY, saved);
      renderStrip();
      window.dispatchEvent(new CustomEvent("wsc:byor-state-changed"));
      openDiamondSelectedPopup(saved);
    },
    appendReviewParam: appendReviewParam,
    renderStrip: renderStrip,
  };

  function boot() {
    installCartDrawerInterceptor();
    if (!cfg.isCart) {
      renderStrip();
      setupRingProductPage();
      ensureRingPageObserver();
    } else {
      reconcileOrphanBundles(false);
    }
  }

  window.addEventListener("wsc:page-changed", function (e) {
    var detail = (e && e.detail) || {};
    if (detail.pageType) cfg.pageType = detail.pageType;
    if (
      detail.enabledCategories &&
      typeof detail.enabledCategories === "object"
    ) {
      cfg.enabledCategories = detail.enabledCategories;
    }
    if (!cfg.isCart) renderStrip();
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
