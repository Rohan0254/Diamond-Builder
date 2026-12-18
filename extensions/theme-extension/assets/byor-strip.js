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
      : "#B45309";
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
      enableEngraving: src.enableEngraving === true,
      showVerifiedReviews: src.showVerifiedReviews === true,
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
    var pwRaw = String(cu.pageWidth || "1280").trim().toLowerCase();
    var pwCss = pwRaw === "full" || pwRaw === "100%" ? "100%" : (pwRaw.replace(/px$/i, "") || "1280") + "px";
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
      (primaryCol && (primaryCol.numericId || rawCollectionId)) || rawCollectionId;
    c.ringCollectionUrl =
      (primaryCol && (primaryCol.url || (primaryCol.handle ? "/collections/" + primaryCol.handle : ""))) ||
      s.ringCollectionUrl ||
      (s.ringCollectionHandle ? "/collections/" + s.ringCollectionHandle : "");
    c.ringCollectionTitle =
      (primaryCol && primaryCol.title) || s.ringCollectionTitle || "Ring Settings";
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
              ? "/pages/" + String(pm[k].handle).toLowerCase().replace(/^\/+|\/+$/g, "")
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
      (c.product.vendor === "Diamond Builder By WS" || c.product.diamondId),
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
      return base + (base.indexOf("?") === -1 ? "?review=1" : "&review=1") + hash;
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

  function openDiamondSelectedPopup(diamond) {
    var setting = readJson(SETTING_KEY);
    if (getStartWithFlow() === "setting" && setting && setting.url) {
      window.location.href = appendReviewParam(setting.url);
      return;
    }
    var ringHref = cfg.ringCollectionUrl || "";

    var primaryLabel = setting
      ? "Complete Your Ring (Review)"
      : "Choose a Ring Setting";
    var primarySub = setting
      ? "Pair with " + setting.title
      : ringHref
        ? "Browse " + (cfg.ringCollectionTitle || "Ring Settings")
        : "Select a Ring Collection in Dashboard";

    var body =
      '<div class="wsc-popup-stack">' +
      '<button type="button" class="wsc-popup-btn wsc-popup-btn--primary" data-wsc-action="ring"' +
      (!setting && !ringHref ? " disabled" : "") +
      ">" +
      "<strong>" +
      esc(primaryLabel) +
      "</strong>" +
      "<span>" +
      esc(primarySub) +
      "</span>" +
      "</button>" +
      '<button type="button" class="wsc-popup-btn" data-wsc-action="cart">' +
      "<strong>Add Diamond Directly</strong>" +
      "<span>" +
      esc(diamond.title || "Selected Diamond") +
      " · " +
      esc(formatMoney(diamond.price)) +
      "</span>" +
      "</button>" +
      "</div>";

    var modal = openPopup(
      "Diamond Selected for Builder",
      (diamond.title || "Selected Diamond") +
        " (" +
        formatMoney(diamond.price) +
        ")",
      body,
    );

    modal
      .querySelector('[data-wsc-action="ring"]')
      .addEventListener("click", function () {

        if (getStartWithFlow() === "setting" && setting && setting.url) {
          window.location.href = appendReviewParam(setting.url);
        } else if (ringHref) {
          window.location.href = ringHref;
        } else if (setting && setting.url) {
          window.location.href = appendReviewParam(setting.url);
        }
      });

    modal
      .querySelector('[data-wsc-action="cart"]')
      .addEventListener("click", function () {
        var actionBtn = modal.querySelector('[data-wsc-action="cart"]');
        var titleEl = actionBtn ? actionBtn.querySelector("strong") : null;
        var origLabel = titleEl ? titleEl.textContent : "";
        if (actionBtn) actionBtn.disabled = true;
        if (titleEl) titleEl.textContent = "Preparing Diamond for Cart…";
        if (setting && setting.variantId) {
          addCombinedToCart(setting, diamond).finally(function () {
            closePopup();
            if (actionBtn) actionBtn.disabled = false;
            if (titleEl) titleEl.textContent = origLabel;
          });
        } else {
          addLooseDiamondToCart(diamond).finally(function () {
            closePopup();
            if (actionBtn) actionBtn.disabled = false;
            if (titleEl) titleEl.textContent = origLabel;
          });
        }
      });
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
    if (hasD && hasS) {
      try {
        var saved = window.localStorage.getItem(START_WITH_KEY);
        if (saved === "setting" || saved === "diamond") return saved;
      } catch {
        /* ignore storage errors */
      }
    } else {
      try {
        window.localStorage.removeItem(START_WITH_KEY);
      } catch {
        /* ignore */
      }
    }
    return cfg.customization && cfg.customization.defaultStartWith === "setting"
      ? "setting"
      : "diamond";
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

    if (style === "2") {
      return (
        '<div class="wsc-strip-s2">' +
        '<div class="wsc-pill-track">' +
        '<a href="' +
        esc(dHref) +
        '" class="wsc-pill-item ' +
        (st.activeStep === 1 ? "is-active" : d ? "is-done" : "") +
        '">' +
        '<span class="wsc-pill-num">' +
        (d ? STRIP_ICONS.check : "1") +
        "</span>" +
        "<span>" +
        (d
          ? esc((d.carats ? d.carats + "ct " : "") + (d.shape || "Diamond"))
          : "1. Diamond") +
        "</span></a>" +
        '<a href="' +
        esc(sHref) +
        '" class="wsc-pill-item ' +
        (st.activeStep === 2 ? "is-active" : s ? "is-done" : "") +
        '">' +
        '<span class="wsc-pill-num">' +
        (s ? STRIP_ICONS.check : "2") +
        "</span>" +
        "<span>" +
        (s ? esc(s.title) : "2. Setting") +
        "</span></a>" +
        '<a href="' +
        esc(st.bothReady && !st.onReview ? st.reviewHref : "#") +
        '" class="wsc-pill-item ' +
        (st.bothReady ? "is-active" : "") +
        '"' +
        (st.bothReady && !st.onReview ? "" : ' onclick="return false;"') +
        (st.onReview ? ' aria-current="step"' : st.bothReady ? "" : ' aria-disabled="true"') +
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
          (st.bothReady ? "" : ' onclick="return false;" aria-disabled="true"') +
          ">" +
          esc(st.bothReady ? "Review & Buy" : "Complete Steps 1-2") +
          "</a>";
      return (
        '<div class="wsc-strip-s3">' +
        '<div class="wsc-slot-card ' +
        (d ? "is-filled" : st.activeStep === 1 ? "is-active" : "") +
        '">' +
        '<a href="' +
        esc(dHref) +
        '" class="wsc-step-main" title="' +
        esc(d ? d.title : "Choose a diamond") +
        '">' +
        (d && d.image
          ? '<img class="wsc-step-thumb" src="' + esc(d.image) + '" alt="">'
          : '<span class="wsc-slot-icon">' + STRIP_ICONS.diamond + "</span>") +
        '<div class="wsc-step-text"><div class="wsc-step-sub">' +
        esc(
          "1. Diamond" + (d && showTotal ? " · " + formatMoney(d.price) : ""),
        ) +
        '</div><div class="wsc-step-title' +
        (d ? "" : " wsc-step-title--muted") +
        '" title="' +
        esc(d ? d.title : "Select a Diamond") +
        '">' +
        esc(d ? d.title : "Select a Diamond") +
        "</div></div></a>" +
        (d
          ? '<button type="button" class="wsc-link-action" data-wsc-clear="diamond">Change</button>'
          : "") +
        "</div>" +
        '<div class="wsc-slot-card ' +
        (s ? "is-filled" : st.activeStep === 2 ? "is-active" : "") +
        '">' +
        '<a href="' +
        esc(sHref) +
        '" class="wsc-step-main" title="' +
        esc(s ? s.title : "Choose a ring setting") +
        '">' +
        (s && s.image
          ? '<img class="wsc-step-thumb" src="' + esc(s.image) + '" alt="">'
          : '<span class="wsc-slot-icon">' + STRIP_ICONS.ring + "</span>") +
        '<div class="wsc-step-text"><div class="wsc-step-sub">' +
        esc(
          "2. Setting" + (s && showTotal ? " · " + formatMoney(s.price) : ""),
        ) +
        '</div><div class="wsc-step-title' +
        (s ? "" : " wsc-step-title--muted") +
        '" title="' +
        esc(s ? s.title : "Select a Setting") +
        '">' +
        esc(s ? s.title : "Select a Setting") +
        "</div></div></a>" +
        (s
          ? '<button type="button" class="wsc-link-action" data-wsc-clear="setting">Change</button>'
          : "") +
        "</div>" +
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
        '<div class="wsc-ed-col ' +
        (st.activeStep === 1 ? "is-active" : d ? "is-done" : "") +
        '">' +
        '<div class="wsc-ed-head"><a href="' +
        esc(dHref) +
        '" class="wsc-ed-title" title="' +
        esc(dSub) +
        '"><span>01 /</span> Diamond</a>' +
        (d
          ? '<button type="button" class="wsc-link-action" data-wsc-clear="diamond">Edit</button>'
          : "") +
        "</div>" +
        '<div class="wsc-step-sub" title="' +
        esc(dSub) +
        '">' +
        esc(dSub) +
        "</div></div>" +
        '<div class="wsc-ed-col ' +
        (st.activeStep === 2 ? "is-active" : s ? "is-done" : "") +
        '">' +
        '<div class="wsc-ed-head"><a href="' +
        esc(sHref) +
        '" class="wsc-ed-title" title="' +
        esc(sSub) +
        '"><span>02 /</span> Setting</a>' +
        (s
          ? '<button type="button" class="wsc-link-action" data-wsc-clear="setting">Edit</button>'
          : "") +
        "</div>" +
        '<div class="wsc-step-sub" title="' +
        esc(sSub) +
        '">' +
        esc(sSub) +
        "</div></div>" +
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
      var dStep = { key: "diamond", label: "Diamond", item: d, href: dHref };
      var sStep = { key: "setting", label: "Setting", item: s, href: sHref };
      var first = st.startWith === "setting" ? sStep : dStep;
      var second = st.startWith === "setting" ? dStep : sStep;
      var stepTag = function (idx, itemObj, isCur) {
        return (
          '<a href="' +
          esc(itemObj.href) +
          '" class="wsc-flow-step ' +
          (isCur || itemObj.item ? "is-on" : "") +
          '" title="' +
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
        (st.onReview ? ' aria-current="step"' : st.bothReady ? "" : ' aria-disabled="true"') +
        ">" +
        '<span class="wsc-flow-num ' +
        (st.bothReady ? "is-cur" : "") +
        '">3</span><span>3. Complete Ring</span></a>' +
        (showTotal
          ? '<span class="wsc-total-chip"><strong>' +
            esc(totalStr) +
            "</strong></span>"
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
    var step1Done = step1IsSetting ? Boolean(s) : Boolean(d);
    var step2Unlocked = step1Done;

    var dCellHtml =
      '<div class="wsc-arch-cell ' +
      (st.activeStep === (step1IsSetting ? 2 : 1) ? "is-active" : "") +
      '">' +
      '<a href="' +
      esc(!step1IsSetting || step2Unlocked ? dHref : "#") +
      '" class="wsc-step-main" title="' +
      esc(!step1IsSetting || step2Unlocked ? dSub : "Select a setting first") +
      '"' +
      (!step1IsSetting || step2Unlocked ? "" : ' onclick="return false;" aria-disabled="true"') +
      ">" +
      '<span class="wsc-arch-icon ' +
      (d ? "is-done" : st.activeStep === (step1IsSetting ? 2 : 1) ? "is-cur" : "") +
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
        ? '<button type="button" class="wsc-link-action" data-wsc-clear="diamond">Change</button>'
        : STRIP_ICONS.chevron) +
      "</div>";

    var sCellHtml =
      '<div class="wsc-arch-cell ' +
      (st.activeStep === (step1IsSetting ? 1 : 2) ? "is-active" : "") +
      '">' +
      '<a href="' +
      esc(step1IsSetting || step2Unlocked ? sHref : "#") +
      '" class="wsc-step-main" title="' +
      esc(step1IsSetting || step2Unlocked ? sSub : "Select a diamond first") +
      '"' +
      (step1IsSetting || step2Unlocked ? "" : ' onclick="return false;" aria-disabled="true"') +
      ">" +
      '<span class="wsc-arch-icon ' +
      (s ? "is-done" : st.activeStep === (step1IsSetting ? 1 : 2) ? "is-cur" : "") +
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
        ? '<button type="button" class="wsc-link-action" data-wsc-clear="setting">Change</button>'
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
      (st.onReview ? ' aria-current="step"' : st.bothReady ? "" : ' aria-disabled="true"') +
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

  function computeStickyNavbarOffset() {
    var selectors = [
      "sticky-header",
      ".shopify-section-header-sticky",
      ".shopify-section-group-header-group",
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
        el.closest("#diamond-builder-root")
      )
        continue;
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
      if (!isPinned) continue;

      var innerHeader = el.querySelector("sticky-header, header");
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
      delete strip.dataset.wscLastTop;
      return;
    }
    var offset = computeStickyNavbarOffset();
    var px = String(offset) + "px";
    if (strip.dataset.wscLastTop !== px) {
      strip.dataset.wscLastTop = px;
      strip.style.setProperty("--wsc-sticky-top", px);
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
    var onRingPage = !onDiamondPage && (cfg.template === "collection" || cfg.template === "product");
    if (document.body && document.body.classList) {
      document.body.classList.toggle("wsc-ring-collection-page", !onDiamondPage && cfg.template === "collection");
      if (!onDiamondPage && cfg.template === "collection") {
        var sGrid = document.querySelector("#product-grid, .product-grid, ul.grid");
        if (sGrid) {
          sGrid.querySelectorAll(":scope > .grid__item, :scope > li").forEach(function (cardEl) {
            if (cardEl.querySelector(".wsc-set-lcard")) return;
            var linkEl = cardEl.querySelector("a[href*='/products/']");
            var href = linkEl ? linkEl.getAttribute("href") : "";
            var imgEl = cardEl.querySelector("img");
            var imgSrc = imgEl ? (imgEl.currentSrc || imgEl.getAttribute("src") || "") : "";
            var titleEl = cardEl.querySelector(".card__heading a, .card__heading, h3");
            var titleTxt = titleEl ? titleEl.textContent.trim() : "Ring Setting";
            var priceEl = cardEl.querySelector(".price__regular .price-item--regular, .price-item--regular, .price-item");
            var rawPrice = priceEl ? priceEl.textContent.trim() : "";
            var pm = rawPrice.match(/\$[\d,]+(?:\.\d{2})?/);
            var priceTxt = pm ? pm[0] : rawPrice;
            var origWrapper = cardEl.querySelector(".card-wrapper, .card");
            if (origWrapper) origWrapper.style.display = "none";

            var art = document.createElement("article");
            art.className = "wsc-lcard wsc-set-lcard";
            art.innerHTML =
              '<div class="wsc-lcard-media">' +
              '<div class="wsc-lcard-icons" style="left:auto;right:8px;">' +
              '<button type="button" class="wsc-icon-circle" data-wsc-set-wish="' + esc(href) + '" aria-label="Wishlist" title="Save setting">' +
              '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 20.5s-7.5-4.7-9.5-9A5.4 5.4 0 0 1 12 6.2a5.4 5.4 0 0 1 9.5 5.3c-2 4.3-9.5 9-9.5 9Z"/></svg>' +
              "</button></div>" +
              '<div class="wsc-lcard-visual">' +
              (imgSrc ? '<img class="wsc-lcard-img" src="' + esc(imgSrc) + '" alt="' + esc(titleTxt) + '" loading="lazy" />' : "") +
              "</div>" +
              (href
                ? '<a class="wsc-icon-circle wsc-lcard-quick" href="' + esc(href) + '" title="View setting details" aria-label="View setting details">' +
                  '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z"/><circle cx="12" cy="12" r="2.8"/></svg></a>'
                : "") +
              "</div>" +
              '<div class="wsc-lcard-body">' +
              '<div class="wsc-lcard-title-row"><h3 class="wsc-lcard-title">' + esc(titleTxt) + "</h3></div>" +
              '<div class="wsc-lcard-specs">Engagement Ring Setting</div>' +
              '<div class="wsc-lcard-cert">' +
              '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3l7 3v6c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6l7-3Z"/><path d="m9 12 2 2 4-4"/></svg>' +
              "<span>Certified Setting</span></div>" +
              '<div class="wsc-lcard-price-row">' +
              '<strong class="wsc-lcard-price">' + esc(priceTxt) + "</strong>" +
              (href
                ? '<a class="wsc-lcard-choose" href="' + esc(href) + '" title="Select This Setting" aria-label="Select This Setting" style="text-decoration:none;display:inline-flex;align-items:center;justify-content:center;">' +
                  '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 5v14M5 12h14"/></svg></a>'
                : "") +
              "</div></div>";
            art.addEventListener("click", function (ev) {
              if (ev.target && ev.target.closest && ev.target.closest("button, a")) return;
              if (href) window.location.assign(href);
            });
            var wishBtn = art.querySelector("[data-wsc-set-wish]");
            if (wishBtn) {
              var SET_WISH_KEY = "wsc_byor_set_wishlist";
              try {
                var savedW = JSON.parse(window.localStorage.getItem(SET_WISH_KEY) || "[]");
                if (Array.isArray(savedW) && savedW.indexOf(href) !== -1) wishBtn.classList.add("is-wish");
              } catch { /* ignore */ }
              wishBtn.addEventListener("click", function (ev) {
                ev.preventDefault();
                ev.stopPropagation();
                var isNow = wishBtn.classList.toggle("is-wish");
                try {
                  var listW = JSON.parse(window.localStorage.getItem(SET_WISH_KEY) || "[]");
                  if (!Array.isArray(listW)) listW = [];
                  listW = isNow ? (listW.indexOf(href) === -1 ? listW.concat([href]) : listW) : listW.filter(function (u) { return u !== href; });
                  window.localStorage.setItem(SET_WISH_KEY, JSON.stringify(listW));
                } catch { /* ignore */ }
              });
            }
            cardEl.appendChild(art);
          });
        }
      }
      if (!onDiamondPage && cfg.template === "collection" && cfg.customization && cfg.customization.showSettingFilters === true && !document.getElementById("wsc-setting-filter-bar")) {
        var gridEl = document.querySelector("#product-grid, .product-grid, ul.grid");
        if (gridEl && gridEl.parentNode) {
          var sBar = document.createElement("div");
          sBar.id = "wsc-setting-filter-bar";
          sBar.className = "wsc-filters-card wsc-setting-filters-card";
          sBar.style.marginBottom = "18px";
          var metalSwatches = [
            { id: "All", label: "All", bg: "linear-gradient(135deg,#e2e8f0,#fef08a,#fecdd3)" },
            { id: "Silver", label: "Silver", bg: "linear-gradient(135deg,#e2e8f0,#cbd5e1)" },
            { id: "White Gold", label: "White Gold", bg: "linear-gradient(135deg,#f8fafc,#cbd5e1)" },
            { id: "Yellow Gold", label: "Yellow Gold", bg: "linear-gradient(135deg,#fef08a,#eab308)" },
            { id: "Rose Gold", label: "Rose Gold", bg: "linear-gradient(135deg,#fecdd3,#f43f5e)" },
            { id: "Platinum", label: "Platinum", bg: "linear-gradient(135deg,#f1f5f9,#94a3b8)" },
          ];
          sBar.innerHTML =
            '<div style="display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin-bottom:16px;" data-sf="style">' +
            ["All Settings", "Solitaire", "Halo", "Pavé", "Three-Stone", "Bezel"].map(function (st, i) {
              return '<button type="button" class="wsc-chip' + (i === 0 ? " is-active" : "") + '" data-val="' + esc(st === "All Settings" ? "All" : st) + '" style="padding:7px 16px;font-weight:600;">' + esc(st) + "</button>";
            }).join("") +
            "</div>" +
            '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px;margin-bottom:14px;">' +
            '<div class="wsc-filter-group"><div class="wsc-filter-label" style="font-size:11px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;margin-bottom:8px;">METAL</div>' +
            '<div class="wsc-chip-row" data-sf="metal" style="display:flex;flex-wrap:wrap;gap:10px;">' +
            metalSwatches.map(function (m, i) {
              return '<button type="button" class="wsc-chip' + (i === 0 ? " is-active" : "") + '" data-val="' + esc(m.id) + '" style="display:flex;flex-direction:column;align-items:center;gap:4px;padding:6px 10px;border-radius:10px;">' +
                '<span style="width:22px;height:22px;border-radius:999px;background:' + m.bg + ';border:1px solid rgba(15,23,42,.18);display:block;"></span>' +
                '<span style="font-size:11px;">' + esc(m.label) + "</span></button>";
            }).join("") +
            "</div></div>" +
            '<div class="wsc-filter-group"><div class="wsc-filter-label" style="font-size:11px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;margin-bottom:8px;display:flex;justify-content:space-between;align-items:center;"><span>PRICE (USD)</span><span id="wsc-sf-price-readout" style="font-weight:600;color:#334155;">$0 – $5,000+</span></div>' +
            '<input id="wsc-sf-price-range" type="range" min="0" max="5000" step="100" value="5000" style="width:100%;accent-color:var(--wsc-primary,#14532d);cursor:pointer;margin-bottom:8px;" />' +
            '<div class="wsc-chip-row" data-sf="price" style="display:flex;flex-wrap:wrap;gap:6px;">' +
            ["All", "Under $1,000", "$1,000–$2,000", "$2,000+"].map(function (m, i) {
              return '<button type="button" class="wsc-chip' + (i === 0 ? " is-active" : "") + '" data-val="' + esc(m) + '">' + esc(m) + "</button>";
            }).join("") +
            "</div></div></div>" +
            '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:14px;">' +
            '<div class="wsc-filter-group"><div class="wsc-filter-label" style="font-size:11px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;margin-bottom:6px;display:flex;justify-content:space-between;"><span>BAND WIDTH (MM)</span><span id="wsc-sf-width-readout" style="font-weight:600;color:#334155;">1.2 – 3.0mm</span></div>' +
            '<input id="wsc-sf-width-range" type="range" min="1.2" max="3.0" step="0.1" value="3.0" style="width:100%;accent-color:var(--wsc-primary,#14532d);cursor:pointer;" />' +
            '<div style="display:flex;justify-content:space-between;font-size:10px;color:#64748b;margin-top:2px;"><span>1.2mm</span><span>1.8mm</span><span>2.4mm</span><span>3.0mm</span></div></div>' +
            '<div class="wsc-filter-group"><div class="wsc-filter-label" style="font-size:11px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;margin-bottom:6px;display:flex;justify-content:space-between;"><span>WEIGHT (G)</span><span id="wsc-sf-weight-readout" style="font-weight:600;color:#334155;">1.5 – 10.0g</span></div>' +
            '<input id="wsc-sf-weight-range" type="range" min="1.5" max="10" step="0.5" value="10" style="width:100%;accent-color:var(--wsc-primary,#14532d);cursor:pointer;" />' +
            '<div style="display:flex;justify-content:space-between;font-size:10px;color:#64748b;margin-top:2px;"><span>1.5g</span><span>4g</span><span>7g</span><span>10g</span></div></div>' +
            '<div class="wsc-filter-group"><div class="wsc-filter-label" style="font-size:11px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;margin-bottom:6px;">SIDE STONES</div><div class="wsc-chip-row" data-sf="side">' +
            ["All", "None", "Pavé", "Halo", "Channel"].map(function (m, i) {
              return '<button type="button" class="wsc-chip' + (i === 0 ? " is-active" : "") + '" data-val="' + esc(m) + '">' + esc(m) + "</button>";
            }).join("") +
            "</div></div></div>";
          gridEl.parentNode.insertBefore(sBar, gridEl);

          var sState = { style: "All", metal: "All", side: "All", width: "All", weight: "All", price: "All" };
          var applySettingFilters = function () {
            var cards = gridEl.querySelectorAll(".grid__item, .product-card-wrapper, li");
            cards.forEach(function (card) {
              var txt = (card.textContent || "").toLowerCase();
              var ok = true;
              if (sState.style !== "All" && txt.indexOf(sState.style.toLowerCase().replace("é", "e")) === -1 && txt.indexOf(sState.style.toLowerCase()) === -1) ok = false;
              if (sState.metal !== "All" && txt.indexOf(sState.metal.toLowerCase()) === -1) ok = false;
              if (sState.side !== "All" && sState.side !== "None" && txt.indexOf(sState.side.toLowerCase().replace("é", "e")) === -1 && txt.indexOf(sState.side.toLowerCase()) === -1) ok = false;
              if (sState.price !== "All") {
                var pm = txt.match(/\$([\d,]+(?:\.\d+)?)/);
                var pNum = pm ? Number(pm[1].replace(/,/g, "")) : 0;
                if (sState.price === "Under $1,000" && pNum >= 1000) ok = false;
                if (sState.price === "$1,000–$2,000" && (pNum < 1000 || pNum > 2000)) ok = false;
                if (sState.price === "$2,000+" && pNum <= 2000) ok = false;
              }
              card.style.display = ok ? "" : "none";
            });
          };
          sBar.addEventListener("click", function (ev) {
            var btn = ev.target && ev.target.closest ? ev.target.closest(".wsc-chip") : null;
            if (!btn) return;
            var row = btn.closest("[data-sf]");
            if (!row) return;
            var key = row.getAttribute("data-sf");
            sState[key] = btn.getAttribute("data-val") || "All";
            row.querySelectorAll(".wsc-chip").forEach(function (c) { c.classList.toggle("is-active", c === btn); });
            applySettingFilters();
          });
          sBar.addEventListener("input", function (ev) {
            var tgt = ev.target;
            if (!tgt || !tgt.id) return;
            if (tgt.id === "wsc-sf-price-range") {
              var pv = Number(tgt.value || 5000);
              var prEl = document.getElementById("wsc-sf-price-readout");
              if (prEl) prEl.textContent = "$0 – $" + pv.toLocaleString() + (pv >= 5000 ? "+" : "");
              var cards = gridEl.querySelectorAll(".grid__item, .product-card-wrapper, li");
              cards.forEach(function (card) {
                var pm = (card.textContent || "").match(/\$([\d,]+(?:\.\d+)?)/);
                var pNum = pm ? Number(pm[1].replace(/,/g, "")) : 0;
                card.style.display = pv >= 5000 || pNum <= pv ? "" : "none";
              });
            } else if (tgt.id === "wsc-sf-width-range") {
              var wv = Number(tgt.value || 3.0);
              var wrEl = document.getElementById("wsc-sf-width-readout");
              if (wrEl) wrEl.textContent = "1.2 – " + wv.toFixed(1) + "mm";
            } else if (tgt.id === "wsc-sf-weight-range") {
              var gtv = Number(tgt.value || 10);
              var grEl = document.getElementById("wsc-sf-weight-readout");
              if (grEl) grEl.textContent = "1.5 – " + gtv.toFixed(1) + "g";
            }
          });
        }
      }
      document.body.classList.toggle("wsc-ring-product-page", !onDiamondPage && cfg.template === "product");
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
    strip.className =
      "wsc-strip wsc-strip--s" +
      String(cfg.stripStyle || "1") +
      (isSticky ? " wsc-strip--sticky" : "");
    applyThemeTokens(strip, cfg.customization);
    applyThemeTokens(document.documentElement, cfg.customization);
    if (isSticky) ensureStickyListeners();
    syncStickyNavbarOffset();
    if (!onDiamondPage && cfg.template === "product" && (onReviewPage || getStartWithFlow() !== "setting") && diamond && diamond.image) {
      var ringImg = document.querySelector(".product__media img, .product-media-container img, .product__media-wrapper img");
      var mediaWrap = (ringImg && ringImg.parentElement) || document.querySelector(".product-media-container, .product__media, .product__media-wrapper, .product-gallery");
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
          '<img class="wsc-paired-corner-thumb" src="' + esc(diamond.image) + '" alt="Paired diamond" />';

        var popEl = document.createElement("div");
        popEl.className = "wsc-paired-popover";
        popEl.hidden = true;
        var dSpecs = [diamond.color, diamond.clarity, diamond.cut, diamond.certificate].filter(Boolean).join(" · ");
        popEl.innerHTML =
          '<div class="wsc-paired-pop-head">' +
          '<span class="wsc-paired-pop-lbl">Paired Diamond</span>' +
          '<button type="button" class="wsc-paired-pop-close" aria-label="Close">&times;</button>' +
          "</div>" +
          '<div class="wsc-paired-pop-title">' + esc(diamond.title || "Selected Diamond") + "</div>" +
          (dSpecs ? '<div class="wsc-paired-pop-specs">' + esc(dSpecs) + "</div>" : "") +
          '<div class="wsc-paired-pop-foot">' +
          '<strong class="wsc-paired-pop-price">' + esc(formatMoney(diamond.price)) + "</strong>" +
          (diamond.detailUrl ? '<a class="wsc-paired-pop-link" href="' + esc(diamond.detailUrl) + '">View Diamond &rarr;</a>' : "") +
          "</div>";

        var isSwapped = false;
        var renderPopContent = function (showSetting) {
          if (showSetting && setting) {
            var sSpecsTxt = [setting.metal, setting.style].filter(Boolean).join(" · ");
            popEl.innerHTML =
              '<div class="wsc-paired-pop-head">' +
              '<span class="wsc-paired-pop-lbl">Paired Band</span>' +
              '<button type="button" class="wsc-paired-pop-close" aria-label="Close">&times;</button>' +
              "</div>" +
              '<div class="wsc-paired-pop-title">' + esc(setting.title || "Selected Setting") + "</div>" +
              (sSpecsTxt ? '<div class="wsc-paired-pop-specs">' + esc(sSpecsTxt) + "</div>" : "") +
              '<div class="wsc-paired-pop-foot">' +
              '<strong class="wsc-paired-pop-price">' + esc(formatMoney(setting.price)) + "</strong>" +
              (setting.url ? '<a class="wsc-paired-pop-link" href="' + esc(setting.url) + '">View Setting &rarr;</a>' : "") +
              "</div>";
          } else {
            popEl.innerHTML =
              '<div class="wsc-paired-pop-head">' +
              '<span class="wsc-paired-pop-lbl">Paired Diamond</span>' +
              '<button type="button" class="wsc-paired-pop-close" aria-label="Close">&times;</button>' +
              "</div>" +
              '<div class="wsc-paired-pop-title">' + esc(diamond.title || "Selected Diamond") + "</div>" +
              (dSpecs ? '<div class="wsc-paired-pop-specs">' + esc(dSpecs) + "</div>" : "") +
              '<div class="wsc-paired-pop-foot">' +
              '<strong class="wsc-paired-pop-price">' + esc(formatMoney(diamond.price)) + "</strong>" +
              (diamond.detailUrl ? '<a class="wsc-paired-pop-link" href="' + esc(diamond.detailUrl) + '">View Diamond &rarr;</a>' : "") +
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
          var thumbImg = badgeEl.querySelector(".wsc-paired-corner-thumb");
          if (ringImg && thumbImg && ringImg.src && thumbImg.src) {
            var prevMain = ringImg.currentSrc || ringImg.src;
            var prevThumb = thumbImg.src;
            ringImg.removeAttribute("srcset");
            ringImg.src = prevThumb;
            thumbImg.src = prevMain;
            isSwapped = !isSwapped;
            badgeEl.title = isSwapped ? "Inspect Paired Band" : "Inspect Paired Diamond";
            renderPopContent(isSwapped);
          }
        });
        var popHideTimer = null;
        var openHoverPop = function () {
          if (popHideTimer) { clearTimeout(popHideTimer); popHideTimer = null; }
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
        popEl.querySelector(".wsc-paired-pop-close").addEventListener("click", function (ev) {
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
        var dCert = String(diamond.certificate || "IGI").toUpperCase();
        var dPriceNum = Number(diamond.price || 0);
        var sPriceNum = Number(setting.price || 0);
        var totalNum = dPriceNum + sPriceNum;
        var monthlyNum = Math.max(1, Math.round(totalNum / 12));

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
        var comboId = String(diamond.id || "") + "::" + String(setting.id || setting.url || "");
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

        var rCu = cfg.customization || {};
        var showRevSpecs = rCu.showReviewSpecsAndPrice !== false;
        var showRevTime = rCu.showReviewTimeline !== false;
        var showRevCombos = rCu.showReviewCombos !== false;
        var showRevFaq = rCu.showReviewFaq !== false;
        var estDate = new Date(Date.now() + 10 * 86400000).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });

        var reviewTopHtml =
          '<section class="wsc-pdp-dossier" style="margin-bottom:18px;">' +
          '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px;margin-bottom:14px;">' +
          '<div style="border:1px solid #e2e8f0;border-radius:12px;padding:12px 14px;background:#f8fafc;display:flex;align-items:center;gap:12px;">' +
          '<span style="font-size:20px;">🎁</span>' +
          '<div><span style="display:inline-block;font-size:10px;font-weight:700;background:#111827;color:#fff;padding:2px 8px;border-radius:999px;margin-bottom:4px;">Complimentary Gift</span>' +
          '<div style="font-size:12.5px;font-weight:700;color:#0f172a;">Free Lab-Grown Diamond Studs on orders over $3,000</div>' +
          '<div style="font-size:11px;color:#64748b;">1/2 Carat Total Weight in Sterling Silver</div></div></div>' +
          '<div style="border:1px solid #e2e8f0;border-radius:12px;padding:12px 14px;background:#f8fafc;display:flex;align-items:center;gap:10px;font-size:12.5px;color:#0f172a;">' +
          '<span>🚚</span><span>Order now for insured delivery by <strong>' + esc(estDate) + "</strong>.</span></div></div>" +
          '<div style="border-top:1px solid #e5e7eb;border-bottom:1px solid #e5e7eb;padding:12px 0;margin-bottom:14px;text-align:center;">' +
          '<div style="font-size:12px;color:#475569;margin-bottom:8px;">Need real-time customization or assistance?</div>' +
          '<div style="display:flex;justify-content:center;gap:28px;flex-wrap:wrap;font-size:12px;font-weight:600;color:#0f172a;">' +
          '<a href="/pages/contact" style="color:inherit;text-decoration:none;">📞 Call Concierge</a>' +
          '<a href="/pages/contact" style="color:inherit;text-decoration:none;">💬 Text Us</a>' +
          '<a href="/pages/contact" style="color:inherit;text-decoration:none;">✉️ Email Us</a>' +
          "</div></div>" +
          '<div class="wsc-faq-list">' +
          '<details class="wsc-faq-item"><summary class="wsc-faq-q"><span>Description</span><span class="wsc-faq-plus">+</span></summary><div class="wsc-faq-a">Custom-crafted ' + esc(setting.title || "ring setting") + " paired with your " + esc(diamond.title || "selected diamond") + ", hand-set and inspected by our master jewelers.</div></details>" +
          '<details class="wsc-faq-item"><summary class="wsc-faq-q"><span>Product Details</span><span class="wsc-faq-plus">+</span></summary><div class="wsc-faq-a">Center Stone: ' + esc(diamond.title || "Diamond") + " (" + esc(dCert) + " Certified) · Setting: " + esc(setting.title || "Ring Setting") + " · Total: " + esc(formatMoney(totalNum)) + ".</div></details>" +
          '<details class="wsc-faq-item"><summary class="wsc-faq-q"><span>Free Shipping &amp; Returns</span><span class="wsc-faq-plus">+</span></summary><div class="wsc-faq-a">Complimentary insured express shipping and 30-day hassle-free returns on every complete ring.</div></details>' +
          '<details class="wsc-faq-item"><summary class="wsc-faq-q"><span>Lifetime Warranty &amp; Resizing</span><span class="wsc-faq-plus">+</span></summary><div class="wsc-faq-a">Includes complimentary resizing within 30 days and lifetime prong, polish, and manufacturing coverage.</div></details>' +
          "</div></section>";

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
                      (stItem.image ? '<img class="wsc-rec-img" src="' + esc(stItem.image) + '" alt="" loading="lazy" />' : "") +
                      "</div>" +
                      '<div class="wsc-rec-body">' +
                      '<div class="wsc-rec-title">' + esc(stItem.title || (stItem.carats + "ct " + stItem.shape)) + "</div>" +
                      '<div class="wsc-rec-specs">+ ' + esc(setting.title || "This Setting") + "</div>" +
                      '<div class="wsc-rec-foot"><strong class="wsc-rec-price">' + esc(formatMoney(comboTotal)) + '</strong><span class="wsc-rec-cta">Combo</span></div>' +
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
            var mainAdd = document.querySelector(".product-form__submit, [data-wsc-review-add]");
            if (mainAdd) mainAdd.click();
          });
        }
      }
    }
    strip.innerHTML = buildStripMarkup({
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
      ringHref: cfg.ringCollectionUrl || "#",
      diamondHref: getFirstEnabledDiamondUrl(),
      reviewHref: setting && setting.url ? appendReviewParam(setting.url) : "#",
    });

    if (!window.__wscClearDelegated) {
      window.__wscClearDelegated = true;
      document.addEventListener(
        "click",
        function (e) {
          var btn = e.target && e.target.closest ? e.target.closest("[data-wsc-clear]") : null;
          if (!btn) return;
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();
          var which = btn.getAttribute("data-wsc-clear");
          if (which === "setting" || which === "all") writeJson(SETTING_KEY, null);
          if (which === "diamond" || which === "all") writeJson(DIAMOND_KEY, null);
          if (which === "diamond" && (readJson(SETTING_KEY) || !onDiamondPage)) {
            setStartWithFlow("setting");
          } else if (which === "setting" && (readJson(DIAMOND_KEY) || onDiamondPage)) {
            setStartWithFlow("diamond");
          }
          renderStrip();
          window.dispatchEvent(new CustomEvent("wsc:byor-state-changed"));
          var dTarget = getFirstEnabledDiamondUrl();
          if (!dTarget || dTarget === "#") dTarget = "/pages/diamonds";
          var sTarget = cfg.ringCollectionUrl || "/collections/engagement-rings";
          if (which === "diamond" && dTarget !== window.location.pathname) {
            window.location.assign(dTarget);
          } else if (which === "setting" && sTarget !== window.location.pathname) {
            window.location.assign(sTarget);
          } else if (isReviewMode()) {
            window.location.assign(cfg.product ? cfg.product.url : window.location.pathname);
          }
        },
        true,
      );
    }

    strip.querySelectorAll("[data-wsc-start-with]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var nextFlow =
          btn.getAttribute("data-wsc-start-with") === "setting"
            ? "setting"
            : "diamond";
        try {
          window.localStorage.setItem(START_WITH_KEY, nextFlow);
        } catch {
          /* ignore storage errors */
        }
        renderStrip();
      });
    });
  }

  function getAbsoluteDetailUrl(diamond) {
    var detailBase = (cfg.pages && cfg.pages.detail) || "";
    if (!detailBase || !diamond || !diamond.id) return "";
    var sep = detailBase.indexOf("?") === -1 ? "?" : "&";
    var path = detailBase + sep + "pid=" + encodeURIComponent(diamond.id);
    if (/^https?:\/\//i.test(path)) return path;
    return window.location.origin + path;
  }

  function prepareDiamondForCart(diamond, setting, bundleId) {
    var apiBase = (cfg.appUrl || "").replace(/\/+$/, "");
    var detailUrl = getAbsoluteDetailUrl(diamond);
    if (!apiBase || !cfg.shop || !diamond || !diamond.id) {
      return Promise.resolve({
        ok: true,
        mode: "properties_only",
        sku: diamond ? diamond.stockId || "" : "",
        detailUrl: detailUrl,
        ringMappingId: setting ? String(setting.productId || "") : "",
        diamond: diamond,
      });
    }
    return fetch(apiBase + "/api/cart-prepare", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        shop: cfg.shop,
        diamondId: diamond.id,
        ringProductId: setting ? String(setting.productId || "") : "",
        ringVariantId: setting ? String(setting.variantId || "") : "",
        ringTitle: setting ? String(setting.title || "") : "",
        detailPageUrl: detailUrl,
        bundleId: bundleId || "",
      }),
    })
      .then(function (res) {
        return res.json();
      })
      .catch(function () {
        return {
          ok: true,
          mode: "properties_only",
          sku: diamond.stockId || "",
          detailUrl: detailUrl,
          ringMappingId: setting ? String(setting.productId || "") : "",
          diamond: diamond,
        };
      });
  }

  function buildDiamondProps(diamond, extra) {
    return Object.assign(
      {
        Diamond: diamond.title || "",
        SKU: diamond.stockId || "",
        "Gemstone": diamond.gemType || "",
        "Color Intensity": diamond.intensity || "",
        "Report #": diamond.reportNo || diamond.ReportNo || "",
        Shape: diamond.shape || "",
        Carat: diamond.carats != null ? String(diamond.carats) + " ct" : "",
        Color: diamond.color || diamond.colore || "",
        Clarity: diamond.clarity || "",
        Cut: diamond.cut || "",
        Certificate: [diamond.certificate, diamond.reportNo || diamond.ReportNo]
          .filter(Boolean)
          .join(" "),
        Measurements: diamond.measurement || "",
        "Diamond Price": formatMoney(diamond.price),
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

  function addLooseDiamondToCart(diamond) {
    return isDiamondInCart(diamond)
      .then(function (alreadyInCart) {
        if (alreadyInCart) {
          var savedDia = readJson(DIAMOND_KEY);
          if (savedDia && String(savedDia.id) === String(diamond.id)) {
            writeJson(DIAMOND_KEY, null);
          }
          window.location.href = "/cart";
          return null;
        }
        return prepareDiamondForCart(diamond, null, "").then(function (prep) {
          if (prep && prep.ok === false) {
            throw new Error(
              prep.error || "Selected diamond is no longer available.",
            );
          }
          var stone = (prep && prep.diamond) || diamond;
          var detailUrl =
            (prep && prep.detailUrl) || getAbsoluteDetailUrl(stone);
          var sku = (prep && prep.sku) || stone.stockId || "";
          if (!prep || !prep.diamondVariantNumericId) {
            window.alert(
              "Unable to add a standalone diamond right now. Select a ring setting to bundle it, or grant product publication permissions in the app.",
            );
            return null;
          }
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
                    "Diamond Detail": detailUrl,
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
              window.location.href = "/cart";
            });
        });
      })
      .catch(function (err) {
        console.error("[byor-strip] Loose diamond cart error:", err);
        window.alert(
          err && err.message
            ? err.message
            : "Could not add diamond to cart. Please try again.",
        );
      });
  }

  function addCombinedToCart(setting, diamond) {
    var bundleId =
      "wsc-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7);

    return prepareDiamondForCart(diamond, setting, bundleId)
      .then(function (prep) {
        if (prep && prep.ok === false) {
          throw new Error(
            prep.error || "Selected diamond is no longer available.",
          );
        }
        var stone = (prep && prep.diamond) || diamond;
        var detailUrl = (prep && prep.detailUrl) || getAbsoluteDetailUrl(stone);
        var sku = (prep && prep.sku) || stone.stockId || "";
        var ringMapId =
          (prep && prep.ringMappingId) || String(setting.productId || "");
        var total = Number(setting.price || 0) + Number(stone.price || 0);
        var paired = Boolean(
          prep &&
          prep.mode === "paired_variants" &&
          prep.diamondVariantNumericId,
        );

        var readyPromise =
          paired && prep.notNew === false && prep.diamondProductHandle
            ? waitUntilDiamondReady(prep.diamondProductHandle)
            : Promise.resolve(true);

        var settingProps = buildDiamondProps(stone, {
          SKU: sku,
          "Diamond Detail": detailUrl,
          _wsc_byor_bundle: bundleId,
          _wsc_byor_role: "setting",
          _wsc_paired: paired ? "true" : "false",
          _wsc_diamond_id: String(stone.id || ""),
          _wsc_ring_mapping_id: ringMapId,
          "Setting Price": formatMoney(setting.price),
          "Combined Ring Total": formatMoney(total),
        });

        var items = [];
        if (paired) {
          items.push({
            id: Number(prep.diamondVariantNumericId),
            quantity: 1,
            properties: buildDiamondProps(stone, {
              SKU: sku,
              "Diamond Detail": detailUrl,
              _wsc_byor_bundle: bundleId,
              _wsc_byor_role: "diamond",
              _wsc_paired: "true",
              _wsc_diamond_id: String(stone.id || ""),
              _wsc_ring_mapping_id: ringMapId,
              "Paired Setting": setting.title || "",
              "Combined Ring Total": formatMoney(total),
            }),
          });
        }

        items.push({
          id: Number(setting.variantId),
          quantity: 1,
          properties: settingProps,
        });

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

  function injectHiddenPropertyInputs(form, props) {
    form.querySelectorAll("[data-wsc-prop-input]").forEach(function (el) {
      el.remove();
    });
    Object.keys(props).forEach(function (key) {
      var val = props[key];
      if (!val) return;
      var input = document.createElement("input");
      input.type = "hidden";
      input.name = "properties[" + key + "]";
      input.value = String(val);
      input.setAttribute("data-wsc-prop-input", "1");
      form.appendChild(input);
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
          'cart-drawer, #CartDrawer, .cart-drawer, quick-add-modal, header, footer, product-recommendations, .related-products, .complementary-products',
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
          Boolean(f.getAttribute && f.getAttribute("data-wsc-ring-form") === "1")) &&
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
            url: cfg.product.url,
            image: cfg.product.image,
            variantId: activeVar ? activeVar.id : cfg.product.selectedVariantId,
            variantTitle: activeVar ? activeVar.title : "",
            price: livePrice,
          };
          writeJson(SETTING_KEY, setting);
        } else if (activeVar) {
          setting = Object.assign({}, setting, {
            variantId: activeVar.id || setting.variantId,
            variantTitle: activeVar.title || setting.variantTitle || "",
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
        injectHiddenPropertyInputs(
          form,
          buildDiamondProps(diamond, {
            _wsc_diamond_id: String(diamond.id || ""),
            "Setting Price": formatMoney(setting.price),
            "Combined Ring Total": formatMoney(total),
          }),
        );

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
            '<div class="wsc-review-sub">Setting · ' +
            esc(setting.variantTitle || "Standard") +
            "</div>" +
            "</div>" +
            '<div class="wsc-review-price">' +
            esc(formatMoney(setting.price)) +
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
                (diamond.color || diamond.colore) ? "Color " + (diamond.color || diamond.colore) : "",
                diamond.clarity ? diamond.clarity : "",
                diamond.certificate || "",
              ]
                .filter(Boolean)
                .join(" · "),
            ) +
            "</div></div>" +
            '<div class="wsc-review-price">' +
            esc(formatMoney(diamond.price)) +
            "</div>" +
            "</div>" +
            '<div class="wsc-review-total"><span>Total Price</span><span>' +
            esc(formatMoney(total)) +
            "</span></div>";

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
            insertionAnchor.parentNode.insertBefore(bundleBtn, insertionAnchor);
          } else {
            form.insertBefore(reviewBox, form.firstChild);
            form.appendChild(bundleBtn);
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
          var nextSetting = {
            productId: cfg.product.id,
            title: cfg.product.title,
            url: cfg.product.url,
            image: cfg.product.image,
            variantId: variant ? variant.id : cfg.product.selectedVariantId,
            variantTitle: variant ? variant.title : "",
            price: variant ? variant.price : 0,
            selectedAt: new Date().toISOString(),
          };
          writeJson(SETTING_KEY, nextSetting);
          renderStrip();

          var existingDiamond = readJson(DIAMOND_KEY);
          if (existingDiamond) {
            window.location.href = appendReviewParam(
              cfg.product.url || window.location.pathname,
            );
          } else {
            openChooseDiamondPagePopup();
          }
        });

        // Case C: Setting-only fallback (buy mounting without a diamond)
        if (!productScope.querySelector("#wsc-add-setting-only-btn")) {
          var settingOnlyBtn = document.createElement("button");
          settingOnlyBtn.type = "button";
          settingOnlyBtn.id = "wsc-add-setting-only-btn";
          settingOnlyBtn.className = "wsc-setting-only-btn";
          settingOnlyBtn.textContent = "Add setting without a diamond";

          if (chooseBtn.nextSibling && chooseBtn.parentNode) {
            chooseBtn.parentNode.insertBefore(
              settingOnlyBtn,
              chooseBtn.nextSibling,
            );
          } else if (chooseBtn.parentNode) {
            chooseBtn.parentNode.appendChild(settingOnlyBtn);
          }

          settingOnlyBtn.addEventListener("click", function () {
            var activeVar = getActiveProductVariant(form);
            var variantId = activeVar
              ? activeVar.id
              : cfg.product.selectedVariantId;
            if (!variantId) return;
            settingOnlyBtn.disabled = true;
            settingOnlyBtn.textContent = "Adding setting to cart…";
            postCartAdd([{ id: Number(variantId), quantity: 1 }])
              .then(function () {
                window.location.href = "/cart";
              })
              .catch(function (err) {
                console.error("[byor-strip] Setting-only cart error:", err);
                window.alert("Could not add setting to cart. Please try again.");
              })
              .finally(function () {
                settingOnlyBtn.disabled = false;
                settingOnlyBtn.textContent = "Add setting without a diamond";
              });
          });
        }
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
        e.target.closest("variant-selects, variant-radios, .product-form__input")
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
      var detailBase = (cfg.pages && cfg.pages.detail) || "";
      var detailUrl = detailBase
        ? detailBase +
          (detailBase.indexOf("?") === -1 ? "?" : "&") +
          "pid=" +
          encodeURIComponent(diamond.id)
        : "";
      var saved = Object.assign({}, diamond, {
        detailUrl: detailUrl,
        selectedAt: new Date().toISOString(),
      });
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
