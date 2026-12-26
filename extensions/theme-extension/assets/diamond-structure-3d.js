(function () {
  var THREE_CDN = "https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js";
  var threeLoadPromise = null;

  var TOP_OUTLINES = {
    round:
      '<circle cx="140" cy="118" r="64" fill="#f8fafc" stroke="#1e293b" stroke-width="1.6"/>' +
      '<circle cx="140" cy="118" r="50" fill="none" stroke="#cbd5e1" stroke-width="0.9" stroke-dasharray="3 3"/>' +
      '<polygon points="140,82 165,93 176,118 165,143 140,154 115,143 104,118 115,93" fill="#ffffff" stroke="#475569" stroke-width="1.2"/>' +
      '<polygon points="140,54 152,88 185,73 170,106 204,118 170,130 185,163 152,148 140,182 128,148 95,163 110,130 76,118 110,106 95,73 128,88" fill="none" stroke="#94a3b8" stroke-width="0.95"/>' +
      '<line x1="140" y1="54" x2="140" y2="82" stroke="#64748b" stroke-width="0.9"/>' +
      '<line x1="140" y1="154" x2="140" y2="182" stroke="#64748b" stroke-width="0.9"/>' +
      '<line x1="76" y1="118" x2="104" y2="118" stroke="#64748b" stroke-width="0.9"/>' +
      '<line x1="176" y1="118" x2="204" y2="118" stroke="#64748b" stroke-width="0.9"/>',
    princess:
      '<rect x="80" y="58" width="120" height="120" rx="4" fill="#f8fafc" stroke="#1e293b" stroke-width="1.6"/>' +
      '<rect x="102" y="80" width="76" height="76" fill="#ffffff" stroke="#475569" stroke-width="1.2"/>' +
      '<polygon points="140,80 178,118 140,156 102,118" fill="none" stroke="#94a3b8" stroke-width="0.95"/>' +
      '<line x1="80" y1="58" x2="178" y2="156" stroke="#94a3b8" stroke-width="0.9"/>' +
      '<line x1="200" y1="58" x2="102" y2="156" stroke="#94a3b8" stroke-width="0.9"/>' +
      '<line x1="80" y1="58" x2="102" y2="80" stroke="#475569" stroke-width="1"/>' +
      '<line x1="200" y1="58" x2="178" y2="80" stroke="#475569" stroke-width="1"/>' +
      '<line x1="80" y1="178" x2="102" y2="156" stroke="#475569" stroke-width="1"/>' +
      '<line x1="200" y1="178" x2="178" y2="156" stroke="#475569" stroke-width="1"/>',
    cushion:
      '<rect x="80" y="58" width="120" height="120" rx="30" fill="#f8fafc" stroke="#1e293b" stroke-width="1.6"/>' +
      '<rect x="102" y="80" width="76" height="76" rx="14" fill="#ffffff" stroke="#475569" stroke-width="1.2"/>' +
      '<polygon points="140,80 168,90 178,118 168,146 140,156 112,146 102,118 112,90" fill="none" stroke="#94a3b8" stroke-width="0.95"/>' +
      '<line x1="90" y1="68" x2="107" y2="85" stroke="#64748b" stroke-width="0.95"/>' +
      '<line x1="190" y1="68" x2="173" y2="85" stroke="#64748b" stroke-width="0.95"/>' +
      '<line x1="90" y1="168" x2="107" y2="151" stroke="#64748b" stroke-width="0.95"/>' +
      '<line x1="190" y1="168" x2="173" y2="151" stroke="#64748b" stroke-width="0.95"/>',
    oval:
      '<ellipse cx="140" cy="118" rx="48" ry="68" fill="#f8fafc" stroke="#1e293b" stroke-width="1.6"/>' +
      '<ellipse cx="140" cy="118" rx="28" ry="42" fill="#ffffff" stroke="#475569" stroke-width="1.2"/>' +
      '<polygon points="140,76 160,88 168,118 160,148 140,160 120,148 112,118 120,88" fill="none" stroke="#94a3b8" stroke-width="0.9"/>' +
      '<line x1="140" y1="50" x2="140" y2="76" stroke="#64748b" stroke-width="0.9"/>' +
      '<line x1="140" y1="160" x2="140" y2="186" stroke="#64748b" stroke-width="0.9"/>' +
      '<line x1="92" y1="118" x2="112" y2="118" stroke="#64748b" stroke-width="0.9"/>' +
      '<line x1="168" y1="118" x2="188" y2="118" stroke="#64748b" stroke-width="0.9"/>',
    emerald:
      '<polygon points="104,52 176,52 192,68 192,168 176,184 104,184 88,168 88,68" fill="#f8fafc" stroke="#1e293b" stroke-width="1.6"/>' +
      '<polygon points="110,62 170,62 182,74 182,162 170,174 110,174 98,162 98,74" fill="none" stroke="#94a3b8" stroke-width="0.95"/>' +
      '<polygon points="116,72 164,72 174,82 174,154 164,164 116,164 106,154 106,82" fill="#ffffff" stroke="#475569" stroke-width="1.2"/>' +
      '<line x1="104" y1="52" x2="116" y2="72" stroke="#64748b" stroke-width="0.9"/>' +
      '<line x1="176" y1="52" x2="164" y2="72" stroke="#64748b" stroke-width="0.9"/>' +
      '<line x1="104" y1="184" x2="116" y2="164" stroke="#64748b" stroke-width="0.9"/>' +
      '<line x1="176" y1="184" x2="164" y2="164" stroke="#64748b" stroke-width="0.9"/>',
    asscher:
      '<polygon points="106,58 174,58 196,80 196,156 174,178 106,178 84,156 84,80" fill="#f8fafc" stroke="#1e293b" stroke-width="1.6"/>' +
      '<polygon points="112,69 168,69 186,87 186,149 168,167 112,167 94,149 94,87" fill="none" stroke="#94a3b8" stroke-width="0.95"/>' +
      '<polygon points="118,80 162,80 176,94 176,142 162,156 118,156 104,142 104,94" fill="#ffffff" stroke="#475569" stroke-width="1.2"/>' +
      '<line x1="106" y1="58" x2="118" y2="80" stroke="#64748b" stroke-width="0.9"/>' +
      '<line x1="174" y1="58" x2="162" y2="80" stroke="#64748b" stroke-width="0.9"/>' +
      '<line x1="106" y1="178" x2="118" y2="156" stroke="#64748b" stroke-width="0.9"/>' +
      '<line x1="174" y1="178" x2="162" y2="156" stroke="#64748b" stroke-width="0.9"/>',
    radiant:
      '<polygon points="102,52 178,52 194,68 194,168 178,184 102,184 86,168 86,68" fill="#f8fafc" stroke="#1e293b" stroke-width="1.6"/>' +
      '<rect x="108" y="76" width="64" height="84" fill="#ffffff" stroke="#475569" stroke-width="1.2"/>' +
      '<line x1="102" y1="52" x2="172" y2="160" stroke="#94a3b8" stroke-width="0.9"/>' +
      '<line x1="178" y1="52" x2="108" y2="160" stroke="#94a3b8" stroke-width="0.9"/>' +
      '<line x1="86" y1="68" x2="108" y2="76" stroke="#64748b" stroke-width="0.9"/>' +
      '<line x1="194" y1="68" x2="172" y2="76" stroke="#64748b" stroke-width="0.9"/>' +
      '<line x1="86" y1="168" x2="108" y2="160" stroke="#64748b" stroke-width="0.9"/>' +
      '<line x1="194" y1="168" x2="172" y2="160" stroke="#64748b" stroke-width="0.9"/>',
    pear:
      '<path d="M140,48 C166,84 188,116 188,140 A48,48 0 1,1 92,140 C92,116 114,84 140,48 Z" fill="#f8fafc" stroke="#1e293b" stroke-width="1.6"/>' +
      '<path d="M140,76 C155,100 166,120 166,138 A26,26 0 1,1 114,138 C114,120 125,100 140,76 Z" fill="#ffffff" stroke="#475569" stroke-width="1.2"/>' +
      '<line x1="140" y1="48" x2="140" y2="76" stroke="#64748b" stroke-width="0.9"/>' +
      '<line x1="140" y1="164" x2="140" y2="188" stroke="#64748b" stroke-width="0.9"/>' +
      '<line x1="92" y1="140" x2="114" y2="138" stroke="#64748b" stroke-width="0.9"/>' +
      '<line x1="188" y1="140" x2="166" y2="138" stroke="#64748b" stroke-width="0.9"/>',
    marquise:
      '<path d="M140,46 C174,78 184,100 184,118 C184,136 174,158 140,190 C106,158 96,136 96,118 C96,100 106,78 140,46 Z" fill="#f8fafc" stroke="#1e293b" stroke-width="1.6"/>' +
      '<path d="M140,74 C160,94 166,108 166,118 C166,128 160,142 140,162 C120,142 114,128 114,118 C114,108 120,94 140,74 Z" fill="#ffffff" stroke="#475569" stroke-width="1.2"/>' +
      '<line x1="140" y1="46" x2="140" y2="74" stroke="#64748b" stroke-width="0.9"/>' +
      '<line x1="140" y1="162" x2="140" y2="190" stroke="#64748b" stroke-width="0.9"/>' +
      '<line x1="96" y1="118" x2="114" y2="118" stroke="#64748b" stroke-width="0.9"/>' +
      '<line x1="166" y1="118" x2="184" y2="118" stroke="#64748b" stroke-width="0.9"/>',
    heart:
      '<path d="M140,178 C90,142 78,108 78,86 A32,32 0 0,1 140,76 A32,32 0 0,1 202,86 C202,108 190,142 140,178 Z" fill="#f8fafc" stroke="#1e293b" stroke-width="1.6"/>' +
      '<path d="M140,152 C108,128 100,104 100,90 A20,20 0 0,1 140,86 A20,20 0 0,1 180,90 C180,104 172,128 140,152 Z" fill="#ffffff" stroke="#475569" stroke-width="1.2"/>' +
      '<line x1="140" y1="76" x2="140" y2="86" stroke="#64748b" stroke-width="0.9"/>' +
      '<line x1="140" y1="152" x2="140" y2="178" stroke="#64748b" stroke-width="0.9"/>',
  };

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function cleanTextAttr(val) {
    var s = String(val == null ? "" : val).trim();
    if (!s || s === "-" || s === "—" || s.toLowerCase() === "n/a") return "";
    return s;
  }

  function isSupportedForStone(diamond) {
    if (!diamond || !diamond.shape) return false;
    var cat = String(diamond.category || diamond.stoneKey || "").toLowerCase();
    if (cat.indexOf("gemstone") !== -1) return false;
    if (diamond.gemType && cat.indexOf("diamond") === -1) return false;
    return true;
  }

  function normalizeShapeKey(shape) {
    var s = String(shape || "").trim().toLowerCase();
    if (s.indexOf("cushion") !== -1) return "cushion";
    if (s.indexOf("oval") !== -1) return "oval";
    if (s.indexOf("emerald") !== -1) return "emerald";
    if (s.indexOf("asscher") !== -1) return "asscher";
    if (s.indexOf("radiant") !== -1) return "radiant";
    if (s.indexOf("princess") !== -1) return "princess";
    if (s.indexOf("pear") !== -1) return "pear";
    if (s.indexOf("marquise") !== -1) return "marquise";
    if (s.indexOf("heart") !== -1) return "heart";
    return "round";
  }

  function parseStoneMetrics(diamond) {
    var d = diamond || {};
    var shapeKey = normalizeShapeKey(d.shape);
    var parts = String(d.measurement || "")
      .replace(/[x×*]/gi, " ")
      .replace(/[-–]/g, " ")
      .trim()
      .split(/\s+/)
      .map(Number)
      .filter(function (n) {
        return Number.isFinite(n) && n > 0;
      });

    var hasMeasurements = parts.length >= 2;
    var rawDepthPct = Number(d.depth);
    var rawTablePct = Number(d.table);
    var rawLw = Number(d.lwRatio);
    var rawCrown = Number(d.crownAngle || d.crown);
    var rawPavilion = Number(d.pavilionDepth || d.pavilion);

    var geomLength = parts[0] || (shapeKey === "oval" || shapeKey === "emerald" ? 7.9 : 6.51);
    var geomWidth = parts[1] || (shapeKey === "round" ? 6.55 : 5.8);
    var geomDepthPct = rawDepthPct > 0 ? rawDepthPct : 61.8;
    var geomTablePct = rawTablePct > 0 ? rawTablePct : 57;
    var geomDepthMm = parts[2] || Number((Math.min(geomWidth, geomLength) * (geomDepthPct / 100)).toFixed(2));
    var computedLw =
      rawLw > 0
        ? rawLw
        : hasMeasurements
          ? Number((Math.max(geomWidth, geomLength) / Math.max(0.1, Math.min(geomWidth, geomLength))).toFixed(2))
          : null;

    return {
      shapeKey: shapeKey,
      shapeLabel: String(d.shape || "Round"),
      // Geometry values (used for proportional 3D mesh)
      geomWidth: Number(geomWidth.toFixed(2)),
      geomLength: Number(geomLength.toFixed(2)),
      geomDepthMm: Number(geomDepthMm.toFixed(2)),
      geomTablePct: Math.round(geomTablePct),
      // Actual stone attribute values (null/"" if missing on this stone)
      hasMeasurements: hasMeasurements,
      widthMm: hasMeasurements ? Number(geomWidth.toFixed(2)) : null,
      lengthMm: hasMeasurements ? Number(geomLength.toFixed(2)) : null,
      depthMm: parts.length >= 3 ? Number(parts[2].toFixed(2)) : null,
      depthPct: rawDepthPct > 0 ? Number(rawDepthPct.toFixed(1)) : null,
      tablePct: rawTablePct > 0 ? Math.round(rawTablePct) : null,
      lwRatio: computedLw != null ? Number(computedLw.toFixed(2)) : null,
      crownAngle: rawCrown > 0 ? Number(rawCrown.toFixed(1)) : null,
      pavilionPct: rawPavilion > 0 ? Number(rawPavilion.toFixed(1)) : null,
      girdle: cleanTextAttr(d.girdle),
      culet: cleanTextAttr(d.culet),
    };
  }

  function formatShortGirdle(val) {
    var s = cleanTextAttr(val);
    if (!s) return "";
    return s
      .replace(/extremely\s+thin/gi, "Ex. Thin")
      .replace(/very\s+thin/gi, "V. Thin")
      .replace(/slightly\s+thick/gi, "Sl. Thick")
      .replace(/very\s+thick/gi, "V. Thick")
      .replace(/extremely\s+thick/gi, "Ex. Thick")
      .replace(/\bmedium\b/gi, "Med")
      .replace(/\s+to\s+/gi, "–")
      .replace(/,\s*(faceted|polished|bruted)/gi, "");
  }

  function buildAnatomyItems(m) {
    var items = [];
    if (m.tablePct != null) {
      items.push({
        id: "table",
        label: "Table",
        valueText: m.tablePct + "%",
        desc: "Top light window.",
      });
    }
    if (m.crownAngle != null) {
      items.push({
        id: "crown",
        label: "Crown",
        valueText: m.crownAngle + "°",
        desc: "Upper fire facets.",
      });
    }
    if (m.girdle || m.hasMeasurements) {
      var gVal = m.girdle
        ? formatShortGirdle(m.girdle)
        : m.widthMm.toFixed(2) + "×" + m.lengthMm.toFixed(2) + "mm";
      items.push({
        id: "girdle",
        label: "Girdle",
        valueText: gVal,
        desc: "Outer setting rim.",
      });
    }
    if (m.pavilionPct != null || m.depthPct != null) {
      var pVal = m.pavilionPct != null ? m.pavilionPct + "%" : "Depth " + m.depthPct + "%";
      items.push({
        id: "pavilion",
        label: "Pavilion",
        valueText: pVal,
        desc: "Lower light cone.",
      });
    }
    if (m.culet) {
      items.push({
        id: "culet",
        label: "Culet",
        valueText: m.culet,
        desc: "Bottom facet tip.",
      });
    }
    return items;
  }

  function buildTopViewSvg(diamond, compact) {
    var m = parseStoneMetrics(diamond);
    var outline = TOP_OUTLINES[m.shapeKey] || TOP_OUTLINES.round;
    var labels = [];
    if (!compact) {
      if (m.widthMm != null) {
        labels.push(
          '<line x1="78" y1="28" x2="202" y2="28" stroke="#64748b" stroke-width="1"/>',
          '<text x="140" y="21" text-anchor="middle" font-size="11" font-weight="600" fill="#0f172a">Width: ' +
            m.widthMm.toFixed(2) +
            " mm</text>"
        );
      }
      if (m.lengthMm != null) {
        labels.push(
          '<line x1="224" y1="54" x2="224" y2="182" stroke="#64748b" stroke-width="1"/>',
          '<text x="230" y="122" font-size="10.5" font-weight="600" fill="#0f172a">Length: ' +
            m.lengthMm.toFixed(2) +
            " mm</text>"
        );
      }
      if (m.lwRatio != null) {
        labels.push(
          '<text x="140" y="216" text-anchor="middle" font-size="11" font-weight="600" fill="#334155">L/W Ratio: ' +
            m.lwRatio.toFixed(2) +
            "</text>"
        );
      }
    }

    return (
      '<svg viewBox="0 0 320 232" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" aria-label="Diamond Top View Proportions">' +
      '<rect x="0" y="0" width="320" height="232" fill="#ffffff"/>' +
      outline +
      labels.join("") +
      "</svg>"
    );
  }

  function buildSideViewSvg(diamond, compact) {
    var m = parseStoneMetrics(diamond);
    var sideDiagram =
      '<polygon points="94,76 186,76 226,104 54,104" fill="#f1f5f9" stroke="#1e293b" stroke-width="1.3"/>' +
      '<rect x="54" y="104" width="172" height="8" fill="#e2e8f0" stroke="#1e293b" stroke-width="1.3"/>' +
      '<polygon points="54,112 226,112 140,186" fill="#f8fafc" stroke="#1e293b" stroke-width="1.5"/>' +
      '<line x1="94" y1="76" x2="112" y2="104" stroke="#94a3b8" stroke-width="1"/>' +
      '<line x1="186" y1="76" x2="168" y2="104" stroke="#94a3b8" stroke-width="1"/>' +
      '<line x1="140" y1="76" x2="140" y2="186" stroke="#cbd5e1" stroke-width="0.9" stroke-dasharray="3 3"/>' +
      '<line x1="112" y1="112" x2="140" y2="186" stroke="#94a3b8" stroke-width="1"/>' +
      '<line x1="168" y1="112" x2="140" y2="186" stroke="#94a3b8" stroke-width="1"/>' +
      '<line x1="78" y1="112" x2="140" y2="186" stroke="#cbd5e1" stroke-width="0.9"/>' +
      '<line x1="202" y1="112" x2="140" y2="186" stroke="#cbd5e1" stroke-width="0.9"/>';

    var labels = [];
    if (!compact) {
      if (m.tablePct != null) {
        labels.push(
          '<line x1="94" y1="54" x2="186" y2="54" stroke="#64748b" stroke-width="1"/>',
          '<text x="140" y="46" text-anchor="middle" font-size="11" font-weight="600" fill="#0f172a">Table: ' +
            m.tablePct +
            "%</text>"
        );
      }
      if (m.depthPct != null || m.depthMm != null) {
        var dTxt =
          "Depth: " +
          [m.depthPct != null ? m.depthPct + "%" : "", m.depthMm != null ? m.depthMm.toFixed(2) + " mm" : ""]
            .filter(Boolean)
            .join(" · ");
        labels.push(
          '<line x1="242" y1="76" x2="242" y2="186" stroke="#64748b" stroke-width="1"/>',
          '<text x="248" y="134" font-size="10.5" font-weight="600" fill="#0f172a">' +
            esc(dTxt) +
            "</text>"
        );
      }
      if (m.girdle) {
        labels.push(
          '<text x="16" y="112" font-size="10" font-weight="600" fill="#334155">Girdle: ' +
            esc(m.girdle) +
            "</text>"
        );
      }
      if (m.culet) {
        labels.push(
          '<text x="140" y="210" text-anchor="middle" font-size="10.5" font-weight="600" fill="#334155">Culet: ' +
            esc(m.culet) +
            "</text>"
        );
      }
    }

    return (
      '<svg viewBox="0 0 360 232" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" aria-label="Diamond Side Profile Proportions">' +
      '<rect x="0" y="0" width="360" height="232" fill="#ffffff"/>' +
      sideDiagram +
      labels.join("") +
      "</svg>"
    );
  }

  function loadThreeJs() {
    if (window.THREE) return Promise.resolve(window.THREE);
    if (threeLoadPromise) return threeLoadPromise;
    threeLoadPromise = new Promise(function (resolve, reject) {
      var script = document.createElement("script");
      script.src = THREE_CDN;
      script.async = true;
      script.onload = function () {
        if (window.THREE) resolve(window.THREE);
        else reject(new Error("Three.js unavailable"));
      };
      script.onerror = function () {
        threeLoadPromise = null;
        reject(new Error("Failed to load Three.js"));
      };
      document.head.appendChild(script);
    });
    return threeLoadPromise;
  }

  function createStudioEnvTexture(THREE) {
    var c = document.createElement("canvas");
    c.width = 256;
    c.height = 128;
    var ctx = c.getContext("2d");
    var grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, "#ffffff");
    grad.addColorStop(0.28, "#dbeafe");
    grad.addColorStop(0.48, "#0f172a");
    grad.addColorStop(0.62, "#f8fafc");
    grad.addColorStop(0.85, "#e2e8f0");
    grad.addColorStop(1, "#ffffff");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 128);
    // Bright specular studio softbox strips for diamond scintillation
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(18, 12, 52, 22);
    ctx.fillRect(120, 18, 68, 24);
    ctx.fillRect(210, 14, 32, 20);
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.fillRect(48, 76, 44, 18);
    ctx.fillRect(164, 72, 54, 20);
    var tex = new THREE.CanvasTexture(c);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    return tex;
  }

  function contourPoint(shape, angle, rx, rz) {
    var ca = Math.cos(angle);
    var sa = Math.sin(angle);
    if (shape === "cushion") {
      var p = 2.85;
      var denom = Math.pow(Math.pow(Math.abs(ca), p) + Math.pow(Math.abs(sa), p), 1 / p) || 1;
      return [(ca / denom) * rx, (sa / denom) * rz];
    }
    if (shape === "princess") {
      var maxD = Math.max(Math.abs(ca), Math.abs(sa)) || 1;
      return [(ca / maxD) * rx, (sa / maxD) * rz];
    }
    if (shape === "pear") {
      var taper = sa < 0 ? 0.56 + 0.44 * (1 + sa) : 1;
      return [ca * rx * taper, sa * rz];
    }
    if (shape === "marquise") {
      var pinch = Math.pow(Math.abs(ca), 0.72);
      return [ca * rx * 0.78 * (pinch > 0 ? 1 : 0), sa * rz];
    }
    return [ca * rx, sa * rz];
  }

  function buildStageHtml(m, anatomyItems, renderMode) {
    var cams = [
      { id: "isometric", label: "3D Isometric" },
      { id: "top", label: "Top" },
      { id: "side", label: "Side" },
      { id: "bottom", label: "Bottom" },
    ];
    var hasDimValues = m.hasMeasurements || m.depthPct != null;
    var darkClass = renderMode === "dark_polish" ? " is-dark-polish" : "";

    return (
      '<div class="wsc-3d-shell' + darkClass + '">' +
      '<div class="wsc-3d-toolbar">' +
      '<div class="wsc-3d-pill-group" role="group" aria-label="Camera Presets">' +
      cams
        .map(function (c, i) {
          return (
            '<button type="button" class="wsc-3d-pill' +
            (i === 0 ? " is-active" : "") +
            '" data-wsc-cam="' +
            c.id +
            '">' +
            c.label +
            "</button>"
          );
        })
        .join("") +
      "</div>" +
      '<div class="wsc-3d-actions">' +
      (hasDimValues
        ? '<button type="button" class="wsc-3d-mini-btn is-active" data-wsc-3d-meas="1">Measurements</button>'
        : "") +
      '<button type="button" class="wsc-3d-mini-btn is-active" data-wsc-3d-spin="1">Auto-Rotate</button>' +
      "</div>" +
      "</div>" +
      '<div class="wsc-3d-viewport' + darkClass + '" data-wsc-3d-viewport="1">' +
      '<canvas class="wsc-3d-canvas"></canvas>' +
      '<svg class="wsc-3d-dim-svg" xmlns="http://www.w3.org/2000/svg">' +
      '<defs>' +
      '<marker id="wsc-cad-s" viewBox="0 0 10 10" refX="2" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M 9 1.5 L 1.5 5 L 9 8.5" fill="none" stroke="#475569" stroke-width="1.5" stroke-linecap="round"/></marker>' +
      '<marker id="wsc-cad-e" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M 1 1.5 L 8.5 5 L 1 8.5" fill="none" stroke="#475569" stroke-width="1.5" stroke-linecap="round"/></marker>' +
      "</defs>" +
      '<g data-wsc-dim-layer="1"></g>' +
      "</svg>" +
      '<div class="wsc-3d-attr-callout" data-wsc-attr-callout="1" hidden></div>' +
      '<div class="wsc-3d-zoom-stack">' +
      '<button type="button" class="wsc-3d-zoom-btn" data-wsc-zoom="-1.8" title="Zoom In" aria-label="Zoom In">+</button>' +
      '<button type="button" class="wsc-3d-zoom-btn" data-wsc-zoom="1.8" title="Zoom Out" aria-label="Zoom Out">&minus;</button>' +
      '<button type="button" class="wsc-3d-zoom-btn" data-wsc-zoom="reset" title="Reset Camera" aria-label="Reset Camera">&#8634;</button>' +
      "</div>" +
      (m.lwRatio != null
        ? '<span class="wsc-3d-hud-lw">L/W Ratio: <strong>' + m.lwRatio.toFixed(2) + "</strong></span>"
        : "") +
      '<span class="wsc-3d-hud-hint">Drag to orbit · Scroll to zoom</span>' +
      "</div>" +
      (anatomyItems.length
        ? '<div class="wsc-3d-anatomy-row">' +
          '<span class="wsc-3d-anatomy-lbl">Anatomy:</span>' +
          anatomyItems
            .map(function (pt) {
              return (
                '<button type="button" class="wsc-3d-chip" data-wsc-anatomy="' +
                esc(pt.id) +
                '">' +
                esc(pt.label) +
                "</button>"
              );
            })
            .join("") +
          "</div>"
        : "") +
      "</div>"
    );
  }

  function mount3DStage(containerEl, diamond, opts) {
    if (!containerEl) return function () {};
    var m = parseStoneMetrics(diamond);
    var anatomyItems = buildAnatomyItems(m);
    var anatomyById = {};
    anatomyItems.forEach(function (it) {
      anatomyById[it.id] = it;
    });

    // Style is controlled exclusively by Customize (diamond3dStyle)
    var rawStyle = (opts && opts.style) || "crystal";
    var renderMode = rawStyle === "glass" ? "crystal" : rawStyle;
    containerEl.innerHTML = buildStageHtml(m, anatomyItems, renderMode);

    var disposed = false;
    var rafId = 0;
    var renderer = null;
    var scene = null;
    var envTexture = null;
    var camera = null;
    var diamondGroup = null;
    var anatomyGroups = {};
    var culetMarker = null;

    var showMeas = true;
    var autoRotate = true;
    var activeAnatomy = null;

    var orbit = {
      theta: 0.62,
      phi: 1.06,
      radius: 13.6,
      targetTheta: 0.62,
      targetPhi: 1.06,
      targetRadius: 13.6,
      isDragging: false,
      lastX: 0,
      lastY: 0,
      isPreset: false,
    };

    var PRESETS = {
      isometric: { theta: 0.62, phi: 1.06, radius: 13.6 },
      top: { theta: 0.0, phi: 0.01, radius: 13.0 },
      side: { theta: 0.0, phi: Math.PI / 2, radius: 13.2 },
      bottom: { theta: 0.35, phi: Math.PI - 0.14, radius: 13.4 },
    };

    var viewport = containerEl.querySelector("[data-wsc-3d-viewport]");
    var canvas = containerEl.querySelector(".wsc-3d-canvas");
    var dimLayer = containerEl.querySelector("[data-wsc-dim-layer]");
    var calloutEl = containerEl.querySelector("[data-wsc-attr-callout]");

    function updateCanvasCallout() {
      if (!calloutEl) return;
      var item = activeAnatomy ? anatomyById[activeAnatomy] : null;
      if (!item) {
        calloutEl.hidden = true;
        calloutEl.innerHTML = "";
        return;
      }
      calloutEl.hidden = false;
      calloutEl.innerHTML =
        '<div class="wsc-3d-callout-title">' +
        esc(item.label) +
        ": <strong>" +
        esc(item.valueText) +
        "</strong></div>" +
        '<div class="wsc-3d-callout-desc">' +
        esc(item.desc) +
        "</div>";
    }

    function onResize() {
      if (!viewport || !renderer || !camera) return;
      var w = viewport.clientWidth || 420;
      var h = viewport.clientHeight || 360;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    }

    function onWindowMouseMove(e) {
      if (!orbit.isDragging) return;
      var dx = e.clientX - orbit.lastX;
      var dy = e.clientY - orbit.lastY;
      orbit.lastX = e.clientX;
      orbit.lastY = e.clientY;
      orbit.targetTheta -= dx * 0.0085;
      orbit.targetPhi = Math.max(0.01, Math.min(Math.PI - 0.05, orbit.targetPhi - dy * 0.0085));
    }

    function onWindowMouseUp() {
      orbit.isDragging = false;
    }

    loadThreeJs()
      .then(function (THREE) {
        if (disposed || !canvas || !viewport) return;

        var totalH = m.geomDepthMm;
        var girdleH = Math.max(0.11, totalH * 0.036);
        var crownH = Math.min(totalH * 0.27, Math.max(totalH * 0.14, totalH * 0.24));
        var yTop = totalH / 2;
        var yGT = yTop - crownH;
        var yGB = yGT - girdleH;
        var yBot = -totalH / 2;

        function createGeom(tris) {
          var pos = new Float32Array(tris.length * 9);
          for (var i = 0; i < tris.length; i += 1) {
            var tri = tris[i];
            var base = i * 9;
            pos[base] = tri[0][0]; pos[base + 1] = tri[0][1]; pos[base + 2] = tri[0][2];
            pos[base + 3] = tri[1][0]; pos[base + 4] = tri[1][1]; pos[base + 5] = tri[1][2];
            pos[base + 6] = tri[2][0]; pos[base + 7] = tri[2][1]; pos[base + 8] = tri[2][2];
          }
          var g = new THREE.BufferGeometry();
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
          g.computeVertexNormals();
          return g;
        }

        function pushQuad(tris, a, b, c, d) {
          tris.push([a, b, c], [a, c, d]);
        }

        function buildFacets() {
          var rx = m.geomWidth / 2;
          var rz = m.geomLength / 2;
          var tRatio = m.geomTablePct / 100;
          var tableTris = [];
          var crownTris = [];
          var girdleTris = [];
          var pavilionTris = [];

          if (m.shapeKey === "emerald" || m.shapeKey === "asscher" || m.shapeKey === "radiant") {
            var octRing = function (sx, sz, y) {
              var w = rx * sx;
              var l = rz * sz;
              var c = Math.min(w, l) * 0.28;
              return [
                [w - c, y, -l], [w, y, -l + c], [w, y, l - c], [w - c, y, l],
                [-w + c, y, l], [-w, y, l - c], [-w, y, -l + c], [-w + c, y, -l],
              ];
            };
            var rT = octRing(tRatio, tRatio, yTop);
            var rC1 = octRing(tRatio + (1 - tRatio) * 0.45, tRatio + (1 - tRatio) * 0.45, yTop - (yTop - yGT) * 0.45);
            var rUG = octRing(1, 1, yGT);
            var rLG = octRing(1, 1, yGB);
            var rP1 = octRing(0.65, 0.72, yGB - (yGB - yBot) * 0.45);
            var rKeel = octRing(0.08, 0.22, yBot);
            for (var i = 0; i < 8; i += 1) {
              var nx = (i + 1) % 8;
              tableTris.push([[0, yTop, 0], rT[nx], rT[i]]);
              pushQuad(crownTris, rT[i], rT[nx], rC1[nx], rC1[i]);
              pushQuad(crownTris, rC1[i], rC1[nx], rUG[nx], rUG[i]);
              pushQuad(girdleTris, rUG[i], rUG[nx], rLG[nx], rLG[i]);
              pushQuad(pavilionTris, rLG[i], rLG[nx], rP1[nx], rP1[i]);
              pushQuad(pavilionTris, rP1[i], rP1[nx], rKeel[nx], rKeel[i]);
              pavilionTris.push([[0, yBot, 0], rKeel[i], rKeel[nx]]);
            }
            return { tableTris: tableTris, crownTris: crownTris, girdleTris: girdleTris, pavilionTris: pavilionTris };
          }

          var N = 8;
          var offset = m.shapeKey === "princess" ? Math.PI / 8 : 0;
          var yStar = yTop - (yTop - yGT) * 0.5;
          var yPM = yGB - (yGB - yBot) * 0.78;
          var T = [], S = [], UG = [], LG = [], PM = [];
          var j;
          for (j = 0; j < N; j += 1) {
            var a1 = (j * 2 * Math.PI) / N + offset;
            var pT = contourPoint(m.shapeKey, a1, rx * tRatio, rz * tRatio);
            T.push([pT[0], yTop, pT[1]]);
            var a2 = ((j + 0.5) * 2 * Math.PI) / N + offset;
            var sr = tRatio + (1 - tRatio) * 0.52;
            var pS = contourPoint(m.shapeKey, a2, rx * sr, rz * sr);
            S.push([pS[0], yStar, pS[1]]);
            var pP = contourPoint(m.shapeKey, a2, rx * 0.22, rz * 0.22);
            PM.push([pP[0], yPM, pP[1]]);
          }
          for (j = 0; j < N * 2; j += 1) {
            var ag = (j * Math.PI) / N + offset;
            var pg = contourPoint(m.shapeKey, ag, rx, rz);
            UG.push([pg[0], yGT, pg[1]]);
            LG.push([pg[0], yGB, pg[1]]);
          }
          for (j = 0; j < N; j += 1) {
            var next = (j + 1) % N;
            var prev = (j - 1 + N) % N;
            tableTris.push([[0, yTop, 0], T[next], T[j]]);
            crownTris.push([T[j], T[next], S[j]]);
            crownTris.push([T[j], S[j], UG[2 * j]], [T[j], UG[2 * j], S[prev]]);
            crownTris.push([S[j], UG[2 * j + 1], UG[2 * j]], [S[j], UG[(2 * j + 2) % (2 * N)], UG[2 * j + 1]]);
            pavilionTris.push([LG[2 * j], LG[2 * j + 1], PM[j]], [LG[2 * j + 1], LG[(2 * j + 2) % (2 * N)], PM[j]]);
            pavilionTris.push([LG[2 * j], PM[j], [0, yBot, 0]], [LG[2 * j], [0, yBot, 0], PM[prev]]);
          }
          for (j = 0; j < N * 2; j += 1) {
            var ng = (j + 1) % (N * 2);
            pushQuad(girdleTris, UG[j], UG[ng], LG[ng], LG[j]);
          }
          return { tableTris: tableTris, crownTris: crownTris, girdleTris: girdleTris, pavilionTris: pavilionTris };
        }

        function getMat(partName) {
          var isHi = activeAnatomy === partName;
          var isMuted = Boolean(activeAnatomy && !isHi);
          if (renderMode === "blueprint") {
            return {
              mesh: new THREE.MeshStandardMaterial({
                color: isHi ? 0x1a1a1a : 0xffffff,
                roughness: 0.9,
                transparent: true,
                opacity: isHi ? 0.18 : isMuted ? 0.45 : 0.9,
                side: THREE.DoubleSide,
                polygonOffset: true,
                polygonOffsetFactor: 1,
              }),
              edge: new THREE.LineBasicMaterial({
                color: isHi ? 0x111111 : isMuted ? 0xd4d4d4 : 0x475569,
                transparent: true,
                opacity: isHi ? 1 : isMuted ? 0.45 : 0.92,
              }),
            };
          }
          if (renderMode === "crystal") {
            return {
              mesh: new THREE.MeshPhysicalMaterial({
                color: isHi ? 0x1e293b : 0xffffff,
                roughness: 0.02,
                metalness: 0.04,
                clearcoat: 1.0,
                clearcoatRoughness: 0.02,
                reflectivity: 1.0,
                envMap: envTexture,
                envMapIntensity: isHi ? 1.2 : 2.3,
                transparent: true,
                depthWrite: false,
                opacity: isHi ? 0.56 : isMuted ? 0.14 : 0.3,
                side: THREE.DoubleSide,
                flatShading: true,
                polygonOffset: true,
                polygonOffsetFactor: 1,
              }),
              edge: new THREE.LineBasicMaterial({
                color: isHi ? 0x0f172a : isMuted ? 0xcbd5e1 : 0x64748b,
                transparent: true,
                opacity: isHi ? 0.95 : isMuted ? 0.2 : 0.48,
              }),
            };
          }
          if (renderMode === "dark_polish") {
            return {
              mesh: new THREE.MeshPhysicalMaterial({
                color: isHi ? 0xe2c799 : 0x1e293b,
                roughness: 0.05,
                metalness: 0.35,
                clearcoat: 1.0,
                clearcoatRoughness: 0.04,
                reflectivity: 1.0,
                envMap: envTexture,
                envMapIntensity: isHi ? 2.4 : 2.1,
                transparent: true,
                opacity: isHi ? 0.92 : isMuted ? 0.32 : 0.78,
                side: THREE.DoubleSide,
                flatShading: true,
                polygonOffset: true,
                polygonOffsetFactor: 1,
              }),
              edge: new THREE.LineBasicMaterial({
                color: isHi ? 0xfef3c7 : isMuted ? 0x475569 : 0xe2c799,
                transparent: true,
                opacity: isHi ? 1.0 : isMuted ? 0.25 : 0.72,
              }),
            };
          }
          // Brilliant Polish
          return {
            mesh: new THREE.MeshPhysicalMaterial({
              color: isHi ? 0x1e293b : 0xf8fafc,
              roughness: 0.03,
              metalness: 0.24,
              clearcoat: 1.0,
              reflectivity: 1.0,
              envMap: envTexture,
              envMapIntensity: 2.0,
              transparent: true,
              opacity: isHi ? 0.88 : isMuted ? 0.32 : 0.82,
              side: THREE.DoubleSide,
              flatShading: true,
              polygonOffset: true,
              polygonOffsetFactor: 1,
            }),
            edge: new THREE.LineBasicMaterial({
              color: isHi ? 0x0f172a : 0x94a3b8,
              transparent: true,
              opacity: isHi ? 0.95 : isMuted ? 0.15 : 0.32,
            }),
          };
        }

        function refreshMaterials() {
          ["table", "crown", "girdle", "pavilion"].forEach(function (p) {
            if (!anatomyGroups[p]) return;
            var mat = getMat(p);
            anatomyGroups[p].mesh.material.dispose();
            anatomyGroups[p].edges.material.dispose();
            anatomyGroups[p].mesh.material = mat.mesh;
            anatomyGroups[p].edges.material = mat.edge;
          });
          if (culetMarker) culetMarker.visible = activeAnatomy === "culet";
        }

        scene = new THREE.Scene();
        envTexture = createStudioEnvTexture(THREE);
        scene.environment = envTexture;

        var w = viewport.clientWidth || 420;
        var h = viewport.clientHeight || 360;
        camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 100);
        renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(w, h, false);
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.18;

        scene.add(new THREE.AmbientLight(0xffffff, 0.72));
        var kLight = new THREE.DirectionalLight(0xffffff, 1.25);
        kLight.position.set(8, 14, 10);
        scene.add(kLight);
        var fLight = new THREE.DirectionalLight(0xe0e7ff, 0.78);
        fLight.position.set(-10, 6, -8);
        scene.add(fLight);
        var rLight = new THREE.DirectionalLight(0xffffff, 0.9);
        rLight.position.set(0, -10, 8);
        scene.add(rLight);

        diamondGroup = new THREE.Group();
        var facets = buildFacets();
        var map = {
          table: facets.tableTris,
          crown: facets.crownTris,
          girdle: facets.girdleTris,
          pavilion: facets.pavilionTris,
        };
        Object.keys(map).forEach(function (partName) {
          var geom = createGeom(map[partName]);
          var mat = getMat(partName);
          var mesh = new THREE.Mesh(geom, mat.mesh);
          var edges = new THREE.LineSegments(new THREE.EdgesGeometry(geom, 2), mat.edge);
          diamondGroup.add(mesh, edges);
          anatomyGroups[partName] = { mesh: mesh, edges: edges };
        });
        culetMarker = new THREE.Mesh(
          new THREE.SphereGeometry(0.18, 12, 12),
          new THREE.MeshBasicMaterial({ color: 0x0f172a })
        );
        culetMarker.position.set(0, yBot, 0);
        culetMarker.visible = false;
        diamondGroup.add(culetMarker);
        scene.add(diamondGroup);

        function project(vec3, wPx, hPx) {
          var v = vec3.clone().project(camera);
          return { x: (v.x * 0.5 + 0.5) * wPx, y: (-v.y * 0.5 + 0.5) * hPx };
        }

        function drawDimOverlay() {
          if (!dimLayer) return;
          if (!showMeas) {
            dimLayer.innerHTML = "";
            return;
          }
          var wPx = viewport.clientWidth;
          var hPx = viewport.clientHeight;
          if (!wPx || !hPx) return;
          var rx = m.geomWidth / 2;
          var rz = m.geomLength / 2;
          var pts = [
            new THREE.Vector3(-rx, yGT, -rz),
            new THREE.Vector3(rx, yGT, -rz),
            new THREE.Vector3(-rx, yGT, rz),
            new THREE.Vector3(rx, yGT, rz),
            new THREE.Vector3(0, yTop, 0),
            new THREE.Vector3(0, yBot, 0),
          ];
          var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
          pts.forEach(function (pt) {
            var s = project(pt, wPx, hPx);
            if (s.x < minX) minX = s.x;
            if (s.x > maxX) maxX = s.x;
            if (s.y < minY) minY = s.y;
            if (s.y > maxY) maxY = s.y;
          });
          // Phones: keep the labels clear of the controls along the top and right edges.
          var narrow = wPx < 420;
          var topY = Math.max(narrow ? 54 : 30, minY - 24);
          var rightX = Math.min(wPx - 96, maxX + 24);
          var leftX = Math.max(96, minX - 24);
          var midX = (minX + maxX) / 2;
          var midY = (minY + maxY) / 2;
          var isTopDown = orbit.phi < 0.35 || orbit.phi > Math.PI - 0.35;
          var isSideLike = Math.abs(orbit.phi - Math.PI / 2) < 0.32;
          var svg = [];

          var isDark3d = renderMode === "dark_polish";
          var dimLineColor = isDark3d ? "#94a3b8" : "#475569";
          var dimGuideColor = isDark3d ? "rgba(226,199,153,0.28)" : "#cbd5e1";
          var dimPillBg = isDark3d ? "#0e1117" : "#ffffff";
          var dimTextColor = isDark3d ? "#f8fafc" : "#0f172a";

          function drawPillLabel(x, y, text, anchor) {
            var a = anchor || "middle";
            var estW = text.length * 6.2 + 12;
            var rectX = a === "start" ? x - 4 : a === "end" ? x - estW + 4 : x - estW / 2;
            return (
              '<rect x="' + rectX.toFixed(1) + '" y="' + (y - 9).toFixed(1) + '" width="' + estW.toFixed(1) + '" height="17" rx="4" fill="' + dimPillBg + '" fill-opacity="0.94"/>' +
              '<text x="' + x.toFixed(1) + '" y="' + (y + 3).toFixed(1) + '" text-anchor="' + a + '" font-size="10.5" font-weight="600" fill="' + dimTextColor + '">' + esc(text) + "</text>"
            );
          }

          // 1. Top Horizontal: Width (when real measurement exists)
          if (m.widthMm != null) {
            svg.push(
              '<line x1="' + minX.toFixed(1) + '" y1="' + midY.toFixed(1) + '" x2="' + minX.toFixed(1) + '" y2="' + (topY - 4).toFixed(1) + '" stroke="' + dimGuideColor + '" stroke-width="1" stroke-dasharray="3 3"/>',
              '<line x1="' + maxX.toFixed(1) + '" y1="' + midY.toFixed(1) + '" x2="' + maxX.toFixed(1) + '" y2="' + (topY - 4).toFixed(1) + '" stroke="' + dimGuideColor + '" stroke-width="1" stroke-dasharray="3 3"/>',
              '<line x1="' + (minX + 3).toFixed(1) + '" y1="' + topY.toFixed(1) + '" x2="' + (maxX - 3).toFixed(1) + '" y2="' + topY.toFixed(1) + '" stroke="' + dimLineColor + '" stroke-width="1.1" marker-start="url(#wsc-cad-s)" marker-end="url(#wsc-cad-e)"/>',
              drawPillLabel(midX, topY, "Width: " + m.widthMm.toFixed(2) + " mm", "middle")
            );
          }

          if (isTopDown) {
            // 2a. Right Vertical in Top-Down: Length
            if (m.lengthMm != null) {
              svg.push(
                '<line x1="' + midX.toFixed(1) + '" y1="' + minY.toFixed(1) + '" x2="' + (rightX + 6).toFixed(1) + '" y2="' + minY.toFixed(1) + '" stroke="#cbd5e1" stroke-width="1" stroke-dasharray="3 3"/>',
                '<line x1="' + midX.toFixed(1) + '" y1="' + maxY.toFixed(1) + '" x2="' + (rightX + 6).toFixed(1) + '" y2="' + maxY.toFixed(1) + '" stroke="#cbd5e1" stroke-width="1" stroke-dasharray="3 3"/>',
                '<line x1="' + rightX.toFixed(1) + '" y1="' + (minY + 3).toFixed(1) + '" x2="' + rightX.toFixed(1) + '" y2="' + (maxY - 3).toFixed(1) + '" stroke="#475569" stroke-width="1.1" marker-start="url(#wsc-cad-s)" marker-end="url(#wsc-cad-e)"/>',
                drawPillLabel(Math.min(wPx - 8, rightX + 6), midY, "Length: " + m.lengthMm.toFixed(2) + " mm", rightX + 100 > wPx ? "end" : "start")
              );
            }
          } else {
            // 2b. Right Vertical in Side / Isometric: Depth
            if (m.depthMm != null || m.depthPct != null) {
              var pTop = project(new THREE.Vector3(0, yTop, 0), wPx, hPx);
              var pBot = project(new THREE.Vector3(0, yBot, 0), wPx, hPx);
              var dTopY = Math.min(pTop.y, pBot.y);
              var dBotY = Math.max(pTop.y, pBot.y);
              var dMidY = (dTopY + dBotY) / 2;
              var dParts = [];
              if (m.depthMm != null) dParts.push(m.depthMm.toFixed(2) + " mm");
              if (m.depthPct != null) dParts.push(m.depthPct + "%");
              svg.push(
                '<line x1="' + pTop.x.toFixed(1) + '" y1="' + dTopY.toFixed(1) + '" x2="' + (rightX + 6).toFixed(1) + '" y2="' + dTopY.toFixed(1) + '" stroke="#cbd5e1" stroke-width="1" stroke-dasharray="3 3"/>',
                '<line x1="' + pBot.x.toFixed(1) + '" y1="' + dBotY.toFixed(1) + '" x2="' + (rightX + 6).toFixed(1) + '" y2="' + dBotY.toFixed(1) + '" stroke="#cbd5e1" stroke-width="1" stroke-dasharray="3 3"/>',
                '<line x1="' + rightX.toFixed(1) + '" y1="' + (dTopY + 3).toFixed(1) + '" x2="' + rightX.toFixed(1) + '" y2="' + (dBotY - 3).toFixed(1) + '" stroke="#475569" stroke-width="1.1" marker-start="url(#wsc-cad-s)" marker-end="url(#wsc-cad-e)"/>',
                drawPillLabel(narrow ? wPx - 8 : Math.min(wPx - 8, rightX + 6), narrow ? Math.max(dMidY, 152) : dMidY, "Depth: " + dParts.join(" · "), rightX + 108 > wPx ? "end" : "start")
              );
            }

            // 3. Top Table Span Callout
            if (m.tablePct != null) {
              var tHalfW = (m.geomWidth / 2) * (m.geomTablePct / 100);
              var pTL = project(new THREE.Vector3(-tHalfW, yTop, 0), wPx, hPx);
              var pTR = project(new THREE.Vector3(tHalfW, yTop, 0), wPx, hPx);
              var tSpan = Math.abs(pTR.x - pTL.x);
              if (tSpan > 32) {
                var tLineY = Math.min(pTL.y, pTR.y) - 10;
                if (Math.abs(tLineY - topY) > 18) {
                  var tMinX = Math.min(pTL.x, pTR.x);
                  var tMaxX = Math.max(pTL.x, pTR.x);
                  svg.push(
                    '<line x1="' + (tMinX + 2).toFixed(1) + '" y1="' + tLineY.toFixed(1) + '" x2="' + (tMaxX - 2).toFixed(1) + '" y2="' + tLineY.toFixed(1) + '" stroke="#1e293b" stroke-width="1" marker-start="url(#wsc-cad-s)" marker-end="url(#wsc-cad-e)"/>',
                    drawPillLabel((tMinX + tMaxX) / 2, tLineY - 10, "Table: " + m.tablePct + "%", "middle")
                  );
                }
              }
            }

            // 4. Left-Side Callouts (Crown / Pavilion / Girdle in Side Profile; Length in Isometric)
            if (isSideLike) {
              var pGirdle = project(new THREE.Vector3(-rx, yGT, 0), wPx, hPx);
              var leftAnchorX = Math.max(92, leftX - 4);
              var sideLabels = [];
              if (m.crownAngle != null) sideLabels.push("Crown: " + m.crownAngle + "°");
              if (m.girdle) sideLabels.push("Girdle: " + m.girdle);
              if (m.pavilionPct != null) sideLabels.push("Pavilion: " + m.pavilionPct + "%");
              if (sideLabels.length) {
                svg.push(
                  '<line x1="' + pGirdle.x.toFixed(1) + '" y1="' + pGirdle.y.toFixed(1) + '" x2="' + (leftAnchorX + 2).toFixed(1) + '" y2="' + pGirdle.y.toFixed(1) + '" stroke="#cbd5e1" stroke-width="1" stroke-dasharray="3 3"/>'
                );
                sideLabels.forEach(function (txt, idx) {
                  var offsetY = (idx - (sideLabels.length - 1) / 2) * 19;
                  svg.push(drawPillLabel(leftAnchorX, pGirdle.y + offsetY, txt, "end"));
                });
              }
              if (m.culet) {
                var pCulet = project(new THREE.Vector3(0, yBot, 0), wPx, hPx);
                svg.push(drawPillLabel(pCulet.x, Math.min(hPx - 26, pCulet.y + 16), "Culet: " + m.culet, "middle"));
              }
            } else if (m.lengthMm != null) {
              svg.push(
                drawPillLabel(Math.max(96, leftX - 4), midY, "Length: " + m.lengthMm.toFixed(2) + " mm", "end")
              );
            }
          }

          dimLayer.innerHTML = svg.join("");
        }

        function tick() {
          if (disposed) return;
          rafId = window.requestAnimationFrame(tick);
          if (autoRotate && !orbit.isDragging) orbit.targetTheta += 0.006;
          var damp = orbit.isPreset ? 0.12 : 0.16;
          orbit.theta += (orbit.targetTheta - orbit.theta) * damp;
          orbit.phi += (orbit.targetPhi - orbit.phi) * damp;
          orbit.radius += (orbit.targetRadius - orbit.radius) * damp;
          var sinPhi = Math.sin(orbit.phi);
          camera.position.set(
            orbit.radius * sinPhi * Math.sin(orbit.theta),
            orbit.radius * Math.cos(orbit.phi),
            orbit.radius * sinPhi * Math.cos(orbit.theta)
          );
          camera.lookAt(0, 0, 0);
          renderer.render(scene, camera);
          drawDimOverlay();
        }
        tick();

        var activePreset = "isometric";
        var pinchDist = 0;

        viewport.addEventListener("mousedown", function (e) {
          if (e.target && e.target.closest && e.target.closest("button")) return;
          orbit.isDragging = true;
          orbit.isPreset = false;
          orbit.lastX = e.clientX;
          orbit.lastY = e.clientY;
        });
        viewport.addEventListener("dblclick", function (e) {
          if (e.target && e.target.closest && e.target.closest("button")) return;
          var p = PRESETS[activePreset] || PRESETS.isometric;
          orbit.isPreset = true;
          orbit.targetTheta = p.theta;
          orbit.targetPhi = p.phi;
          orbit.targetRadius = p.radius;
        });
        viewport.addEventListener("touchstart", function (e) {
          if (e.target && e.target.closest && e.target.closest("button")) return;
          orbit.isPreset = false;
          if (e.touches.length === 1) {
            orbit.isDragging = true;
            orbit.lastX = e.touches[0].clientX;
            orbit.lastY = e.touches[0].clientY;
          } else if (e.touches.length === 2) {
            orbit.isDragging = false;
            pinchDist = Math.hypot(
              e.touches[0].clientX - e.touches[1].clientX,
              e.touches[0].clientY - e.touches[1].clientY
            );
          }
        }, { passive: false });
        viewport.addEventListener("touchmove", function (e) {
          if (e.target && e.target.closest && e.target.closest("button")) return;
          e.preventDefault();
          if (e.touches.length === 1 && orbit.isDragging) {
            var dx = e.touches[0].clientX - orbit.lastX;
            var dy = e.touches[0].clientY - orbit.lastY;
            orbit.lastX = e.touches[0].clientX;
            orbit.lastY = e.touches[0].clientY;
            orbit.targetTheta -= dx * 0.009;
            orbit.targetPhi = Math.max(0.01, Math.min(Math.PI - 0.05, orbit.targetPhi - dy * 0.009));
          } else if (e.touches.length === 2) {
            var dist = Math.hypot(
              e.touches[0].clientX - e.touches[1].clientX,
              e.touches[0].clientY - e.touches[1].clientY
            );
            if (pinchDist > 0) {
              orbit.targetRadius = Math.max(7.2, Math.min(22, orbit.targetRadius + (pinchDist - dist) * 0.04));
            }
            pinchDist = dist;
          }
        }, { passive: false });
        viewport.addEventListener("touchend", function () {
          orbit.isDragging = false;
          pinchDist = 0;
        });
        viewport.addEventListener("wheel", function (e) {
          e.preventDefault();
          orbit.isPreset = false;
          orbit.targetRadius = Math.max(7.2, Math.min(22, orbit.targetRadius + e.deltaY * 0.01));
        }, { passive: false });
        window.addEventListener("mousemove", onWindowMouseMove);
        window.addEventListener("mouseup", onWindowMouseUp);
        window.addEventListener("resize", onResize);

        containerEl.querySelectorAll("[data-wsc-cam]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            var camKey = btn.getAttribute("data-wsc-cam");
            var p = PRESETS[camKey];
            if (!p) return;
            activePreset = camKey;
            orbit.isPreset = true;
            orbit.targetTheta = p.theta;
            orbit.targetPhi = p.phi;
            orbit.targetRadius = p.radius;
            containerEl.querySelectorAll("[data-wsc-cam]").forEach(function (b) {
              b.classList.toggle("is-active", b === btn);
            });
          });
        });

        containerEl.querySelectorAll("[data-wsc-zoom]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            var z = btn.getAttribute("data-wsc-zoom");
            if (z === "reset") {
              var p = PRESETS[activePreset] || PRESETS.isometric;
              orbit.isPreset = true;
              orbit.targetTheta = p.theta;
              orbit.targetPhi = p.phi;
              orbit.targetRadius = p.radius;
              return;
            }
            orbit.isPreset = false;
            orbit.targetRadius = Math.max(7.2, Math.min(22, orbit.targetRadius + Number(z)));
          });
        });

        containerEl.querySelectorAll("[data-wsc-anatomy]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            var pt = btn.getAttribute("data-wsc-anatomy");
            activeAnatomy = activeAnatomy === pt ? null : pt;
            containerEl.querySelectorAll("[data-wsc-anatomy]").forEach(function (b) {
              b.classList.toggle("is-active", b.getAttribute("data-wsc-anatomy") === activeAnatomy);
            });
            updateCanvasCallout();
            refreshMaterials();
          });
        });

        var measBtn = containerEl.querySelector("[data-wsc-3d-meas]");
        if (measBtn) {
          measBtn.addEventListener("click", function () {
            showMeas = !showMeas;
            measBtn.classList.toggle("is-active", showMeas);
            drawDimOverlay();
          });
        }
        var spinBtn = containerEl.querySelector("[data-wsc-3d-spin]");
        if (spinBtn) {
          spinBtn.addEventListener("click", function () {
            autoRotate = !autoRotate;
            spinBtn.classList.toggle("is-active", autoRotate);
          });
        }
      })
      .catch(function () {
        if (disposed || !viewport) return;
        viewport.innerHTML = buildTopViewSvg(diamond, false);
      });

    return function cleanup() {
      disposed = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("mousemove", onWindowMouseMove);
      window.removeEventListener("mouseup", onWindowMouseUp);
      window.removeEventListener("resize", onResize);
      if (envTexture) envTexture.dispose();
      if (diamondGroup) {
        diamondGroup.traverse(function (obj) {
          if (obj.geometry) obj.geometry.dispose();
          if (obj.material) obj.material.dispose();
        });
      }
      if (renderer) renderer.dispose();
    };
  }

  var STYLES_2D = {
    blueprint: {
      id: "blueprint",
      name: "GIA Blueprint",
      isDark: false,
      svgBg: "transparent",
      grid: "rgba(37, 99, 235, 0.06)",
      strokeMain: "#0f172a",
      strokeSub: "#475569",
      strokeFaint: "#94a3b8",
      accent: "#2563eb",
      dimLine: "#2563eb",
      dimText: "#0f172a",
      dimBg: "rgba(255, 255, 255, 0.88)",
      labelText: "#334155",
      fillTable: "rgba(255, 255, 255, 0.78)",
      fillStar: "rgba(241, 245, 249, 0.72)",
      fillBezel: "rgba(226, 232, 240, 0.72)",
      fillUpperGirdle: "rgba(248, 250, 252, 0.65)",
      fillCrownSide: "rgba(241, 245, 249, 0.72)",
      fillGirdle: "#cbd5e1",
      fillPavilion: "rgba(226, 232, 240, 0.72)",
      highlightFill: "rgba(37, 99, 235, 0.25)",
      highlightStroke: "#2563eb",
      shaded: false,
    },
    minimal: {
      id: "minimal",
      name: "Luxury Minimalist",
      isDark: false,
      svgBg: "transparent",
      grid: null,
      strokeMain: "#292524",
      strokeSub: "#78716c",
      strokeFaint: "#c7b8a1",
      accent: "#b08d57",
      dimLine: "#b08d57",
      dimText: "#292524",
      dimBg: "rgba(250, 248, 245, 0.88)",
      labelText: "#57534e",
      fillTable: "rgba(255, 253, 249, 0.78)",
      fillStar: "rgba(247, 243, 236, 0.72)",
      fillBezel: "rgba(239, 232, 220, 0.72)",
      fillUpperGirdle: "rgba(250, 246, 239, 0.65)",
      fillCrownSide: "rgba(245, 239, 228, 0.72)",
      fillGirdle: "#e5d8c3",
      fillPavilion: "rgba(240, 233, 221, 0.72)",
      highlightFill: "rgba(176, 141, 87, 0.26)",
      highlightStroke: "#9a743b",
      shaded: false,
    },
    crystal: {
      id: "crystal",
      name: "Crystal Shaded 2D",
      isDark: false,
      svgBg: "transparent",
      grid: null,
      strokeMain: "#334155",
      strokeSub: "#64748b",
      strokeFaint: "#94a3b8",
      accent: "#0284c7",
      dimLine: "#0284c7",
      dimText: "#0f172a",
      dimBg: "rgba(255, 255, 255, 0.88)",
      labelText: "#334155",
      fillTable: "#ffffff",
      fillStar: "#e0f2fe",
      fillBezel: "#cbd5e1",
      fillUpperGirdle: "#f1f5f9",
      fillCrownSide: "#e2e8f0",
      fillGirdle: "#94a3b8",
      fillPavilion: "#cbd5e1",
      highlightFill: "rgba(14, 165, 233, 0.35)",
      highlightStroke: "#0284c7",
      shaded: true,
    },
    obsidian: {
      id: "obsidian",
      name: "Dark Obsidian",
      isDark: true,
      svgBg: "#0b0e14",
      grid: "rgba(255, 255, 255, 0.035)",
      strokeMain: "#e2e8f0",
      strokeSub: "#94a3b8",
      strokeFaint: "#475569",
      accent: "#38bdf8",
      dimLine: "#38bdf8",
      dimText: "#f1f5f9",
      dimBg: "#111827",
      labelText: "#cbd5e1",
      fillTable: "rgba(226, 232, 240, 0.08)",
      fillStar: "rgba(148, 163, 184, 0.05)",
      fillBezel: "rgba(56, 189, 248, 0.06)",
      fillUpperGirdle: "rgba(255, 255, 255, 0.03)",
      fillCrownSide: "rgba(226, 232, 240, 0.07)",
      fillGirdle: "rgba(56, 189, 248, 0.22)",
      fillPavilion: "rgba(148, 163, 184, 0.06)",
      highlightFill: "rgba(56, 189, 248, 0.32)",
      highlightStroke: "#38bdf8",
      shaded: false,
    },
  };

  var ANATOMY_2D_PARTS = [
    { id: "table", label: "Table", desc: "Top light window." },
    { id: "crown", label: "Crown", desc: "Upper fire facets." },
    { id: "star", label: "Star", desc: "Table-to-bezel facets." },
    { id: "bezel", label: "Bezel", desc: "Main crown facets." },
    { id: "girdle", label: "Girdle", desc: "Outer setting rim." },
    { id: "pavilion", label: "Pavilion", desc: "Lower light cone." },
    { id: "culet", label: "Culet", desc: "Bottom facet tip." },
  ];

  function get2DCrystalShade(angleRad, baseLightness, variance) {
    var lightAngle = -Math.PI * 0.72;
    var diff = Math.cos(angleRad - lightAngle);
    var l = Math.round((baseLightness || 90) + diff * (variance || 14));
    var clamped = Math.max(66, Math.min(99, l));
    return "hsl(208, 32%, " + clamped + "%)";
  }

  function get2DOutlinePoints(shape, ratio, steps) {
    var count = steps || 72;
    var pts = [];
    var i, a, ca, sa, x, y, t, pinch;
    if (shape === "round") {
      for (i = 0; i < count; i += 1) {
        a = (i / count) * Math.PI * 2 - Math.PI / 2;
        pts.push([Math.cos(a), Math.sin(a)]);
      }
      return pts;
    }
    if (shape === "oval") {
      for (i = 0; i < count; i += 1) {
        a = (i / count) * Math.PI * 2 - Math.PI / 2;
        pts.push([Math.cos(a), Math.sin(a) * ratio]);
      }
      return pts;
    }
    if (shape === "princess") {
      return [[-1, -ratio], [1, -ratio], [1, ratio], [-1, ratio]];
    }
    if (shape === "emerald" || shape === "asscher" || shape === "radiant") {
      var c = shape === "radiant" ? 0.22 : 0.28;
      var h = shape === "asscher" ? 1 : ratio;
      return [
        [-1 + c, -h], [1 - c, -h], [1, -h + c], [1, h - c],
        [1 - c, h], [-1 + c, h], [-1, h - c], [-1, -h + c],
      ];
    }
    if (shape === "cushion") {
      var n = 3.4;
      for (i = 0; i < count; i += 1) {
        a = (i / count) * Math.PI * 2 - Math.PI / 2;
        ca = Math.cos(a);
        sa = Math.sin(a);
        x = (ca < 0 ? -1 : 1) * Math.pow(Math.abs(ca), 2 / n);
        y = (sa < 0 ? -1 : 1) * Math.pow(Math.abs(sa), 2 / n) * ratio;
        pts.push([x, y]);
      }
      return pts;
    }
    if (shape === "marquise") {
      for (i = 0; i < count; i += 1) {
        a = (i / count) * Math.PI * 2 - Math.PI / 2;
        y = Math.sin(a) * ratio;
        x = Math.cos(a) * Math.pow(Math.abs(Math.cos(a)), 0.35);
        pts.push([x, y]);
      }
      return pts;
    }
    if (shape === "pear") {
      for (i = 0; i < count; i += 1) {
        t = (i / count) * Math.PI * 2;
        y = -Math.cos(t);
        pinch = y < 0 ? Math.pow(y + 1, 0.72) : Math.sqrt(Math.max(0, 1 - y * y * 0.85));
        x = Math.sin(t) * (y < 0 ? 0.45 + 0.55 * pinch : 1.0);
        pts.push([x * 0.95, y * ratio]);
      }
      return pts;
    }
    for (i = 0; i < count; i += 1) {
      t = (i / count) * Math.PI * 2;
      x = (16 * Math.pow(Math.sin(t), 3)) / 16;
      y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16;
      pts.push([x, y * ratio]);
    }
    return pts;
  }

  function ptsToSvgAttr(pts, cx, cy, scale) {
    return pts
      .map(function (p) {
        return (cx + p[0] * scale).toFixed(2) + "," + (cy + p[1] * scale).toFixed(2);
      })
      .join(" ");
  }

  function build2DSvgMarkup(m, view, theme, opts) {
    var W = 460;
    var H = 360;
    var cx = W / 2;
    var cy = H / 2 + 6;
    var ratio = m.lwRatio || (m.shapeKey === "round" || m.shapeKey === "princess" || m.shapeKey === "asscher" ? 1 : 1.32);
    var tablePct = m.tablePct != null ? m.tablePct : m.geomTablePct;
    var depthPct = m.depthPct != null ? m.depthPct : 61.5;
    var crownPct = m.crownAngle != null
      ? Math.max(10, Math.min(20, +((Math.tan((m.crownAngle * Math.PI) / 180) * (100 - tablePct)) / 2).toFixed(1)))
      : 15.0;
    var girdlePct = 3.0;
    var pavPct = Math.max(35, +(depthPct - crownPct - girdlePct).toFixed(1));
    var hl = opts.highlightedPart || null;
    var showMeas = opts.showMeasurements !== false;
    var showFacets = opts.showFacets !== false;
    var showRays = Boolean(opts.showLightRays);
    var uid = opts.uid || "wsc2d";

    var defsSvg =
      "<defs>" +
      '<radialGradient id="wsc2dGlow-' + uid + '" cx="50%" cy="50%" r="55%">' +
      '<stop offset="0%" stop-color="#0ea5e9" stop-opacity="0.14" />' +
      '<stop offset="100%" stop-color="' + theme.svgBg + '" stop-opacity="0" />' +
      "</radialGradient>" +
      '<linearGradient id="wsc2dTbl-' + uid + '" x1="0%" y1="0%" x2="100%" y2="100%">' +
      '<stop offset="0%" stop-color="#ffffff" /><stop offset="55%" stop-color="#f0f9ff" /><stop offset="100%" stop-color="#e2e8f0" />' +
      "</linearGradient>" +
      '<linearGradient id="wsc2dCrn-' + uid + '" x1="0%" y1="0%" x2="100%" y2="100%">' +
      '<stop offset="0%" stop-color="#f8fafc" /><stop offset="50%" stop-color="#e0f2fe" /><stop offset="100%" stop-color="#cbd5e1" />' +
      "</linearGradient>" +
      '<linearGradient id="wsc2dPav-' + uid + '" x1="0%" y1="0%" x2="100%" y2="100%">' +
      '<stop offset="0%" stop-color="#e2e8f0" /><stop offset="45%" stop-color="#f1f5f9" /><stop offset="100%" stop-color="#94a3b8" />' +
      "</linearGradient>" +
      '<marker id="wsc2dArr-' + uid + '" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">' +
      '<path d="M 0 1 L 10 5 L 0 9 z" fill="' + theme.dimLine + '" />' +
      "</marker>" +
      "</defs>";

    var gridSvg = "";
    if (theme.grid) {
      for (var gx = 24; gx < W; gx += 24) {
        gridSvg += '<line x1="' + gx + '" y1="0" x2="' + gx + '" y2="' + H + '" stroke="' + theme.grid + '" stroke-width="1" />';
      }
      for (var gy = 24; gy < H; gy += 24) {
        gridSvg += '<line x1="0" y1="' + gy + '" x2="' + W + '" y2="' + gy + '" stroke="' + theme.grid + '" stroke-width="1" />';
      }
    }

    var bodySvg = "";
    var measSvg = "";
    var labelsSvg =
      '<text x="' + cx + '" y="26" text-anchor="middle" font-size="11" font-weight="700" letter-spacing="0.14em" fill="' + theme.labelText + '">' +
      (view === "side" ? "SIDE PROFILE — " + esc(m.shapeLabel.toUpperCase()) : "TOP VIEW — " + esc(m.shapeLabel.toUpperCase())) +
      "</text>";

    if (view === "top") {
      var R = 128;
      var scale = R / Math.max(1, ratio);
      var tScale = tablePct / 100;
      var isTableHL = hl === "table";
      var isGirdleHL = hl === "girdle";
      var isCuletHL = hl === "culet";
      var isCrownHL = hl === "crown";
      var isStarHL = hl === "star" || isCrownHL;
      var isBezelHL = hl === "bezel" || isCrownHL;

      if (m.shapeKey === "round") {
        var rTable = R * tScale;
        var rStar = rTable + (R - rTable) * 0.49;
        var pt = function (radLen, deg) {
          var rad = (deg * Math.PI) / 180;
          return [+(cx + radLen * Math.cos(rad)).toFixed(2), +(cy + radLen * Math.sin(rad)).toFixed(2)];
        };
        var pJoin = function (arr) {
          return arr.map(function (p) { return p[0] + "," + p[1]; }).join(" ");
        };
        var tablePts = [], bezelOuterPts = [], starOuterPts = [], girdleMidPts = [];
        var i;
        for (i = 0; i < 8; i += 1) {
          var aBezel = i * 45 - 90;
          var aTable = aBezel + 22.5;
          bezelOuterPts.push(pt(R, aBezel));
          tablePts.push(pt(rTable, aTable));
          starOuterPts.push(pt(rStar, aTable));
          girdleMidPts.push(pt(R, aTable));
        }

        // 16 Upper Girdle Facets
        for (i = 0; i < 8; i += 1) {
          var next = (i + 1) % 8;
          var aRad1 = ((i * 45 - 90 + 11.25) * Math.PI) / 180;
          var aRad2 = ((i * 45 - 90 + 33.75) * Math.PI) / 180;
          var f1 = isCrownHL ? theme.highlightFill : (theme.shaded ? get2DCrystalShade(aRad1, 86, 11) : theme.fillUpperGirdle);
          var f2 = isCrownHL ? theme.highlightFill : (theme.shaded ? get2DCrystalShade(aRad2, 82, 12) : theme.fillUpperGirdle);
          bodySvg += '<polygon class="wsc-2d-part' + (isCrownHL ? " is-highlighted" : "") + '" data-part="crown" points="' + pJoin([bezelOuterPts[i], starOuterPts[i], girdleMidPts[i]]) + '" fill="' + f1 + '" stroke="' + (isCrownHL ? theme.highlightStroke : theme.strokeSub) + '" stroke-width="0.9" stroke-linejoin="round" />';
          bodySvg += '<polygon class="wsc-2d-part' + (isCrownHL ? " is-highlighted" : "") + '" data-part="crown" points="' + pJoin([girdleMidPts[i], starOuterPts[i], bezelOuterPts[next]]) + '" fill="' + f2 + '" stroke="' + (isCrownHL ? theme.highlightStroke : theme.strokeSub) + '" stroke-width="0.9" stroke-linejoin="round" />';
        }

        // 8 Bezel (Kite) Facets
        for (i = 0; i < 8; i += 1) {
          var prev = (i + 7) % 8;
          var aRadB = ((i * 45 - 90) * Math.PI) / 180;
          var fB = isBezelHL ? theme.highlightFill : (theme.shaded ? get2DCrystalShade(aRadB, 80, 15) : theme.fillBezel);
          bodySvg += '<polygon class="wsc-2d-part' + (isBezelHL ? " is-highlighted" : "") + '" data-part="bezel" points="' + pJoin([tablePts[prev], starOuterPts[prev], bezelOuterPts[i], starOuterPts[i]]) + '" fill="' + fB + '" stroke="' + (isBezelHL ? theme.highlightStroke : theme.strokeMain) + '" stroke-width="1.05" stroke-linejoin="round" />';
        }

        // 8 Star Facets
        for (i = 0; i < 8; i += 1) {
          var prevS = (i + 7) % 8;
          var aRadS = ((i * 45 - 90 + 22.5) * Math.PI) / 180;
          var fS = isStarHL ? theme.highlightFill : (theme.shaded ? get2DCrystalShade(aRadS, 91, 8) : theme.fillStar);
          bodySvg += '<polygon class="wsc-2d-part' + (isStarHL ? " is-highlighted" : "") + '" data-part="star" points="' + pJoin([tablePts[i], tablePts[prevS], starOuterPts[prevS]]) + '" fill="' + fS + '" stroke="' + (isStarHL ? theme.highlightStroke : theme.strokeMain) + '" stroke-width="1" stroke-linejoin="round" />';
        }

        // Octagonal Table
        var tFill = isTableHL ? theme.highlightFill : (theme.shaded ? "url(#wsc2dTbl-" + uid + ")" : theme.fillTable);
        bodySvg += '<polygon class="wsc-2d-part' + (isTableHL ? " is-highlighted" : "") + '" data-part="table" points="' + pJoin(tablePts) + '" fill="' + tFill + '" stroke="' + (isTableHL ? theme.highlightStroke : theme.strokeMain) + '" stroke-width="1.45" stroke-linejoin="round" />';

        if (showFacets) {
          for (i = 0; i < 8; i += 1) {
            bodySvg += '<line x1="' + cx + '" y1="' + cy + '" x2="' + bezelOuterPts[i][0] + '" y2="' + bezelOuterPts[i][1] + '" stroke="' + theme.strokeFaint + '" stroke-width="0.7" stroke-dasharray="3 3" opacity="0.55" pointer-events="none" />';
          }
        }

        if (showRays) {
          for (i = 0; i < 8; i += 1) {
            var deg = i * 45 - 90;
            var tip = pt(R * 0.94, deg);
            var hL = pt(R * 0.62, deg - 8);
            var hR = pt(R * 0.62, deg + 8);
            var sL = pt(R * 0.14, deg - 3.5);
            var sR = pt(R * 0.14, deg + 3.5);
            bodySvg += '<polygon points="' + pJoin([tip, hL, sL, sR, hR]) + '" fill="rgba(56, 189, 248, 0.22)" stroke="#38bdf8" stroke-width="0.85" pointer-events="none" />';
          }
        }

        bodySvg += '<circle class="wsc-2d-part' + (isGirdleHL ? " is-highlighted" : "") + '" data-part="girdle" cx="' + cx + '" cy="' + cy + '" r="' + R + '" fill="none" stroke="' + (isGirdleHL ? theme.highlightStroke : theme.strokeMain) + '" stroke-width="' + (isGirdleHL ? 3.5 : 1.75) + '" />';
        bodySvg += '<circle class="wsc-2d-part' + (isCuletHL ? " is-highlighted" : "") + '" data-part="culet" cx="' + cx + '" cy="' + cy + '" r="' + (isCuletHL ? 4.5 : 2.3) + '" fill="' + (isCuletHL ? theme.highlightStroke : theme.accent) + '" opacity="' + (isCuletHL ? 1 : 0.78) + '" />';
      } else {
        var outline = get2DOutlinePoints(m.shapeKey, ratio, 72);
        var oAttr = ptsToSvgAttr(outline, cx, cy, scale);
        bodySvg += '<polygon class="wsc-2d-part' + (isCrownHL ? " is-highlighted" : "") + '" data-part="crown" points="' + oAttr + '" fill="' + (isCrownHL ? theme.highlightFill : theme.fillUpperGirdle) + '" stroke="' + (isGirdleHL ? theme.highlightStroke : theme.strokeMain) + '" stroke-width="' + (isGirdleHL ? 3.2 : 1.75) + '" stroke-linejoin="round" />';

        if (m.shapeKey === "emerald" || m.shapeKey === "asscher") {
          [0.86, 0.72, tScale].forEach(function (stp, idx, arr) {
            var isTbl = idx === arr.length - 1;
            var pPart = isTbl ? "table" : idx === 0 ? "bezel" : "star";
            var pHL = hl === pPart || (!isTbl && isCrownHL);
            var fl = pHL ? theme.highlightFill : (isTbl ? (theme.shaded ? "url(#wsc2dTbl-" + uid + ")" : theme.fillTable) : (theme.shaded ? get2DCrystalShade(idx * 0.9, 85, 10) : theme.fillBezel));
            bodySvg += '<polygon class="wsc-2d-part' + (pHL ? " is-highlighted" : "") + '" data-part="' + pPart + '" points="' + ptsToSvgAttr(outline, cx, cy, scale * stp) + '" fill="' + fl + '" stroke="' + (pHL ? theme.highlightStroke : isTbl ? theme.strokeMain : theme.strokeSub) + '" stroke-width="' + (isTbl ? 1.4 : 1) + '" stroke-linejoin="round" />';
          });
          if (showFacets) {
            outline.forEach(function (ptItem) {
              bodySvg += '<line x1="' + (cx + ptItem[0] * scale).toFixed(2) + '" y1="' + (cy + ptItem[1] * scale).toFixed(2) + '" x2="' + (cx + ptItem[0] * scale * tScale).toFixed(2) + '" y2="' + (cy + ptItem[1] * scale * tScale).toFixed(2) + '" stroke="' + theme.strokeSub + '" stroke-width="0.95" pointer-events="none" />';
            });
          }
        } else {
          var N = 8;
          var rOuter = [], rMid = [], rTbl = [];
          for (var k = 0; k < N; k += 1) {
            var i1 = Math.floor((k / N) * outline.length);
            var i2 = Math.floor(((k + 0.5) / N) * outline.length) % outline.length;
            var o1 = outline[i1], o2 = outline[i2];
            rOuter.push(o1);
            rMid.push([o2[0] * (tScale + (1 - tScale) * 0.48), o2[1] * (tScale + (1 - tScale) * 0.48)]);
            rTbl.push([o1[0] * tScale, o1[1] * tScale]);
          }
          for (var k2 = 0; k2 < N; k2 += 1) {
            var prevM = rMid[(k2 + N - 1) % N];
            var currM = rMid[k2];
            var nxtT = rTbl[(k2 + 1) % N];
            var aAng = (k2 / N) * Math.PI * 2 - Math.PI / 2;
            var fKite = isBezelHL ? theme.highlightFill : (theme.shaded ? get2DCrystalShade(aAng, 81, 14) : theme.fillBezel);
            var fStar = isStarHL ? theme.highlightFill : (theme.shaded ? get2DCrystalShade(aAng + 0.35, 90, 8) : theme.fillStar);
            bodySvg += '<polygon class="wsc-2d-part' + (isBezelHL ? " is-highlighted" : "") + '" data-part="bezel" points="' + ptsToSvgAttr([rTbl[k2], currM, rOuter[k2], prevM], cx, cy, scale) + '" fill="' + fKite + '" stroke="' + (isBezelHL ? theme.highlightStroke : theme.strokeMain) + '" stroke-width="1" stroke-linejoin="round" />';
            bodySvg += '<polygon class="wsc-2d-part' + (isStarHL ? " is-highlighted" : "") + '" data-part="star" points="' + ptsToSvgAttr([rTbl[k2], nxtT, currM], cx, cy, scale) + '" fill="' + fStar + '" stroke="' + (isStarHL ? theme.highlightStroke : theme.strokeSub) + '" stroke-width="0.9" stroke-linejoin="round" />';
          }
          bodySvg += '<polygon class="wsc-2d-part' + (isTableHL ? " is-highlighted" : "") + '" data-part="table" points="' + ptsToSvgAttr(rTbl, cx, cy, scale) + '" fill="' + (isTableHL ? theme.highlightFill : (theme.shaded ? "url(#wsc2dTbl-" + uid + ")" : theme.fillTable)) + '" stroke="' + (isTableHL ? theme.highlightStroke : theme.strokeMain) + '" stroke-width="1.4" stroke-linejoin="round" />';
        }
        bodySvg += '<polygon class="wsc-2d-part' + (isGirdleHL ? " is-highlighted" : "") + '" data-part="girdle" points="' + oAttr + '" fill="none" stroke="' + (isGirdleHL ? theme.highlightStroke : theme.strokeMain) + '" stroke-width="' + (isGirdleHL ? 3.5 : 1.75) + '" stroke-linejoin="round" />';
        bodySvg += '<circle class="wsc-2d-part' + (isCuletHL ? " is-highlighted" : "") + '" data-part="culet" cx="' + cx + '" cy="' + cy + '" r="' + (isCuletHL ? 4.5 : 2.3) + '" fill="' + (isCuletHL ? theme.highlightStroke : theme.accent) + '" />';
      }

      if (showMeas) {
        if (m.widthMm != null) {
          var tvDimY = Math.min(H - 16, cy + R + 22);
          measSvg +=
            '<g font-size="11" fill="' + theme.dimText + '">' +
            '<line x1="' + (cx - scale) + '" y1="' + (cy + R + 5) + '" x2="' + (cx - scale) + '" y2="' + (tvDimY + 4) + '" stroke="' + theme.dimLine + '" stroke-width="0.8" stroke-dasharray="2 2" opacity="0.7" />' +
            '<line x1="' + (cx + scale) + '" y1="' + (cy + R + 5) + '" x2="' + (cx + scale) + '" y2="' + (tvDimY + 4) + '" stroke="' + theme.dimLine + '" stroke-width="0.8" stroke-dasharray="2 2" opacity="0.7" />' +
            '<line x1="' + (cx - scale) + '" y1="' + tvDimY + '" x2="' + (cx + scale) + '" y2="' + tvDimY + '" stroke="' + theme.dimLine + '" stroke-width="1.1" marker-start="url(#wsc2dArr-' + uid + ')" marker-end="url(#wsc2dArr-' + uid + ')" />' +
            '<rect x="' + (cx - 46) + '" y="' + (tvDimY - 10) + '" width="92" height="19" rx="4" fill="' + theme.dimBg + '" stroke="' + theme.dimLine + '" stroke-width="0.75" />' +
            '<text x="' + cx + '" y="' + (tvDimY + 3.5) + '" text-anchor="middle" font-weight="600">W: ' + m.widthMm.toFixed(2) + " mm</text></g>";
        }
        if (m.lengthMm != null) {
          var rDimX = Math.min(W - 44, cx + scale + 22);
          measSvg +=
            '<g font-size="11" fill="' + theme.dimText + '">' +
            '<line x1="' + (cx + scale + 5) + '" y1="' + (cy - R) + '" x2="' + (rDimX + 4) + '" y2="' + (cy - R) + '" stroke="' + theme.dimLine + '" stroke-width="0.8" stroke-dasharray="2 2" opacity="0.7" />' +
            '<line x1="' + (cx + scale + 5) + '" y1="' + (cy + R) + '" x2="' + (rDimX + 4) + '" y2="' + (cy + R) + '" stroke="' + theme.dimLine + '" stroke-width="0.8" stroke-dasharray="2 2" opacity="0.7" />' +
            '<line x1="' + rDimX + '" y1="' + (cy - R) + '" x2="' + rDimX + '" y2="' + (cy + R) + '" stroke="' + theme.dimLine + '" stroke-width="1.1" />' +
            '<rect x="' + (rDimX - 36) + '" y="' + (cy - 10) + '" width="72" height="19" rx="4" fill="' + theme.dimBg + '" stroke="' + theme.dimLine + '" stroke-width="0.75" />' +
            '<text x="' + rDimX + '" y="' + (cy + 3.5) + '" text-anchor="middle" font-weight="600">L: ' + m.lengthMm.toFixed(2) + " mm</text></g>";
        }
        if (m.lwRatio != null) {
          measSvg += '<text x="' + cx + '" y="42" text-anchor="middle" font-size="10.5" font-weight="600" fill="' + theme.labelText + '">L/W Ratio: ' + m.lwRatio.toFixed(2) + "</text>";
        }
      }
    } else {
      // SIDE PROFILE VIEW
      var sideW = 296;
      var sideHalfW = sideW / 2;
      var totalH = sideW * (depthPct / 100);
      var crownH = sideW * (crownPct / 100);
      var girdleH = Math.max(4.5, sideW * (girdlePct / 100));
      var pavH = Math.max(24, totalH - crownH - girdleH);
      var tableHalfW = sideHalfW * (tablePct / 100);
      var topY = Math.round(cy - totalH / 2);
      var girdleTopY = +(topY + crownH).toFixed(2);
      var girdleBotY = +(girdleTopY + girdleH).toFixed(2);
      var culetY = +(girdleBotY + pavH).toFixed(2);
      var xL = cx - sideHalfW, xR = cx + sideHalfW;
      var xTL = cx - tableHalfW, xTR = cx + tableHalfW;
      var xStarL = cx - sideHalfW * (0.5 * (tablePct / 100) + 0.32);
      var xStarR = cx + sideHalfW * (0.5 * (tablePct / 100) + 0.32);
      var xInnerL = cx - tableHalfW * 0.42, xInnerR = cx + tableHalfW * 0.42;
      var yStar = +(topY + crownH * 0.56).toFixed(2);

      var isCrownSideHL = hl === "crown" || hl === "bezel" || hl === "star";
      var isTableSideHL = hl === "table";
      var isGirdleSideHL = hl === "girdle";
      var isPavSideHL = hl === "pavilion";
      var isCuletSideHL = hl === "culet";

      bodySvg += '<polygon class="wsc-2d-part' + (isCrownSideHL ? " is-highlighted" : "") + '" data-part="crown" points="' + xTL + "," + topY + " " + xTR + "," + topY + " " + xR + "," + girdleTopY + " " + xL + "," + girdleTopY + '" fill="' + (isCrownSideHL ? theme.highlightFill : (theme.shaded ? "url(#wsc2dCrn-" + uid + ")" : theme.fillCrownSide)) + '" stroke="' + (isCrownSideHL ? theme.highlightStroke : theme.strokeMain) + '" stroke-width="1.5" stroke-linejoin="round" />';

      if (showFacets) {
        if (m.shapeKey === "emerald" || m.shapeKey === "asscher") {
          [0.35, 0.7].forEach(function (f) {
            var yC = topY + crownH * f;
            var xOffC = tableHalfW + (sideHalfW - tableHalfW) * f;
            bodySvg += '<line x1="' + (cx - xOffC) + '" y1="' + yC + '" x2="' + (cx + xOffC) + '" y2="' + yC + '" stroke="' + theme.strokeSub + '" stroke-width="0.95" pointer-events="none" />';
          });
        } else {
          bodySvg +=
            '<polyline points="' + xTL + "," + topY + " " + xStarL + "," + yStar + " " + xL + "," + girdleTopY + '" fill="none" stroke="' + theme.strokeSub + '" stroke-width="0.95" pointer-events="none" />' +
            '<polyline points="' + xTR + "," + topY + " " + xStarR + "," + yStar + " " + xR + "," + girdleTopY + '" fill="none" stroke="' + theme.strokeSub + '" stroke-width="0.95" pointer-events="none" />' +
            '<polyline points="' + xInnerL + "," + topY + " " + xStarL + "," + yStar + " " + (cx - sideHalfW * 0.52) + "," + girdleTopY + '" fill="none" stroke="' + theme.strokeSub + '" stroke-width="0.95" pointer-events="none" />' +
            '<polyline points="' + xInnerR + "," + topY + " " + xStarR + "," + yStar + " " + (cx + sideHalfW * 0.52) + "," + girdleTopY + '" fill="none" stroke="' + theme.strokeSub + '" stroke-width="0.95" pointer-events="none" />' +
            '<polyline points="' + xInnerL + "," + topY + " " + cx + "," + yStar + " " + xInnerR + "," + topY + '" fill="none" stroke="' + theme.strokeSub + '" stroke-width="0.95" pointer-events="none" />' +
            '<line x1="' + cx + '" y1="' + yStar + '" x2="' + cx + '" y2="' + girdleTopY + '" stroke="' + theme.strokeSub + '" stroke-width="0.95" pointer-events="none" />';
        }
      }

      bodySvg += '<line class="wsc-2d-part' + (isTableSideHL ? " is-highlighted" : "") + '" data-part="table" x1="' + xTL + '" y1="' + topY + '" x2="' + xTR + '" y2="' + topY + '" stroke="' + (isTableSideHL ? theme.highlightStroke : theme.strokeMain) + '" stroke-width="' + (isTableSideHL ? 4.2 : 2.3) + '" stroke-linecap="round" />';
      bodySvg += '<rect class="wsc-2d-part' + (isGirdleSideHL ? " is-highlighted" : "") + '" data-part="girdle" x="' + xL + '" y="' + girdleTopY + '" width="' + sideW + '" height="' + girdleH + '" rx="1" fill="' + (isGirdleSideHL ? theme.highlightFill : theme.fillGirdle) + '" stroke="' + (isGirdleSideHL ? theme.highlightStroke : theme.strokeMain) + '" stroke-width="1.35" />';
      bodySvg += '<polygon class="wsc-2d-part' + (isPavSideHL ? " is-highlighted" : "") + '" data-part="pavilion" points="' + xL + "," + girdleBotY + " " + xR + "," + girdleBotY + " " + cx + "," + culetY + '" fill="' + (isPavSideHL ? theme.highlightFill : (theme.shaded ? "url(#wsc2dPav-" + uid + ")" : theme.fillPavilion)) + '" stroke="' + (isPavSideHL ? theme.highlightStroke : theme.strokeMain) + '" stroke-width="1.5" stroke-linejoin="round" />';

      if (showFacets) {
        var pavMidY = +(girdleBotY + pavH * 0.24).toFixed(2);
        bodySvg +=
          '<line x1="' + cx + '" y1="' + girdleBotY + '" x2="' + cx + '" y2="' + culetY + '" stroke="' + theme.strokeSub + '" stroke-width="1" pointer-events="none" />' +
          '<line x1="' + (cx - sideHalfW * 0.52) + '" y1="' + girdleBotY + '" x2="' + cx + '" y2="' + culetY + '" stroke="' + theme.strokeSub + '" stroke-width="0.95" pointer-events="none" />' +
          '<line x1="' + (cx + sideHalfW * 0.52) + '" y1="' + girdleBotY + '" x2="' + cx + '" y2="' + culetY + '" stroke="' + theme.strokeSub + '" stroke-width="0.95" pointer-events="none" />' +
          '<polyline points="' + xL + "," + girdleBotY + " " + (cx - sideHalfW * 0.72) + "," + pavMidY + " " + (cx - sideHalfW * 0.52) + "," + girdleBotY + '" fill="none" stroke="' + theme.strokeFaint + '" stroke-width="0.85" pointer-events="none" />' +
          '<polyline points="' + xR + "," + girdleBotY + " " + (cx + sideHalfW * 0.72) + "," + pavMidY + " " + (cx + sideHalfW * 0.52) + "," + girdleBotY + '" fill="none" stroke="' + theme.strokeFaint + '" stroke-width="0.85" pointer-events="none" />';
      }

      bodySvg += '<circle class="wsc-2d-part' + (isCuletSideHL ? " is-highlighted" : "") + '" data-part="culet" cx="' + cx + '" cy="' + culetY + '" r="' + (isCuletSideHL ? 5 : 2.6) + '" fill="' + (isCuletSideHL ? theme.highlightStroke : theme.accent) + '" />';

      if (showRays) {
        var pavAng = m.pavilionAngle != null ? m.pavilionAngle : +(Math.atan(pavPct / 50) * (180 / Math.PI)).toFixed(1);
        var isIdeal = pavAng >= 39.5 && pavAng <= 42.0;
        var rC1 = isIdeal ? "#fbbf24" : "#f43f5e";
        var rC2 = isIdeal ? "#38bdf8" : "#fb7185";
        var eX1 = cx - tableHalfW * 0.52;
        var h1Y = girdleBotY + pavH * 0.42;
        var h1X = cx - sideHalfW * 0.58;
        var h2X = cx + sideHalfW * 0.58;
        if (isIdeal) {
          bodySvg +=
            '<polyline class="wsc-2d-ray" points="' + eX1 + "," + (topY - 22) + " " + eX1 + "," + topY + " " + h1X + "," + h1Y + " " + h2X + "," + h1Y + " " + (cx + tableHalfW * 0.52) + "," + topY + " " + (cx + tableHalfW * 0.52) + "," + (topY - 22) + '" fill="none" stroke="' + rC1 + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" pointer-events="none" />' +
            '<polyline class="wsc-2d-ray" points="' + (cx + tableHalfW * 0.25) + "," + (topY - 18) + " " + (cx + tableHalfW * 0.25) + "," + topY + " " + (cx + sideHalfW * 0.28) + "," + (girdleBotY + pavH * 0.72) + " " + (cx - sideHalfW * 0.28) + "," + (girdleBotY + pavH * 0.72) + " " + (cx - tableHalfW * 0.25) + "," + topY + " " + (cx - tableHalfW * 0.25) + "," + (topY - 18) + '" fill="none" stroke="' + rC2 + '" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" opacity="0.9" pointer-events="none" />';
        } else {
          bodySvg +=
            '<polyline class="wsc-2d-ray" points="' + eX1 + "," + (topY - 22) + " " + eX1 + "," + topY + " " + h1X + "," + h1Y + " " + (h1X - 34) + "," + (h1Y + 38) + '" fill="none" stroke="' + rC1 + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" pointer-events="none" />' +
            '<polyline class="wsc-2d-ray" points="' + (cx + tableHalfW * 0.45) + "," + (topY - 22) + " " + (cx + tableHalfW * 0.45) + "," + topY + " " + h2X + "," + h1Y + " " + (h2X + 34) + "," + (h1Y + 38) + '" fill="none" stroke="' + rC2 + '" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" pointer-events="none" />';
        }
      }

      if (showMeas) {
        if (m.tablePct != null) {
          var svTY = topY - 22;
          measSvg +=
            '<g font-size="11" fill="' + theme.dimText + '">' +
            '<line x1="' + xTL + '" y1="' + (topY - 4) + '" x2="' + xTL + '" y2="' + (svTY - 4) + '" stroke="' + theme.dimLine + '" stroke-width="0.8" stroke-dasharray="2 2" opacity="0.7" />' +
            '<line x1="' + xTR + '" y1="' + (topY - 4) + '" x2="' + xTR + '" y2="' + (svTY - 4) + '" stroke="' + theme.dimLine + '" stroke-width="0.8" stroke-dasharray="2 2" opacity="0.7" />' +
            '<line x1="' + xTL + '" y1="' + svTY + '" x2="' + xTR + '" y2="' + svTY + '" stroke="' + theme.dimLine + '" stroke-width="1.1" />' +
            '<rect x="' + (cx - 42) + '" y="' + (svTY - 10) + '" width="84" height="18" rx="4" fill="' + theme.dimBg + '" stroke="' + theme.dimLine + '" stroke-width="0.75" />' +
            '<text x="' + cx + '" y="' + (svTY + 3) + '" text-anchor="middle" font-weight="600">Table ' + m.tablePct + "%</text></g>";
        }
        if (m.depthPct != null || m.depthMm != null) {
          var lDimX = xL - 28;
          var dTxt = m.depthPct != null ? m.depthPct + "%" : (m.depthMm.toFixed(2) + "mm");
          measSvg +=
            '<g font-size="10.5" fill="' + theme.dimText + '">' +
            '<line x1="' + (xTL - 6) + '" y1="' + topY + '" x2="' + (lDimX - 4) + '" y2="' + topY + '" stroke="' + theme.dimLine + '" stroke-width="0.8" stroke-dasharray="2 2" opacity="0.65" />' +
            '<line x1="' + (cx - 8) + '" y1="' + culetY + '" x2="' + (lDimX - 4) + '" y2="' + culetY + '" stroke="' + theme.dimLine + '" stroke-width="0.8" stroke-dasharray="2 2" opacity="0.65" />' +
            '<line x1="' + lDimX + '" y1="' + topY + '" x2="' + lDimX + '" y2="' + culetY + '" stroke="' + theme.dimLine + '" stroke-width="1.1" />' +
            '<rect x="' + (lDimX - 28) + '" y="' + ((topY + culetY) / 2 - 14) + '" width="56" height="27" rx="4" fill="' + theme.dimBg + '" stroke="' + theme.dimLine + '" stroke-width="0.75" />' +
            '<text x="' + lDimX + '" y="' + ((topY + culetY) / 2 - 2) + '" text-anchor="middle" font-size="8.5" opacity="0.75">DEPTH</text>' +
            '<text x="' + lDimX + '" y="' + ((topY + culetY) / 2 + 10) + '" text-anchor="middle" font-weight="600">' + dTxt + "</text></g>";
        }
        if (m.crownAngle != null) {
          measSvg += '<text x="' + (xR - 10) + '" y="' + (topY + crownH * 0.45) + '" text-anchor="end" font-size="10.5" font-weight="700" fill="' + theme.accent + '">' + m.crownAngle + "°</text>";
        }
        if (m.pavilionPct != null) {
          measSvg += '<text x="' + (xR - 16) + '" y="' + (girdleBotY + pavH * 0.34) + '" text-anchor="end" font-size="10.5" font-weight="700" fill="' + theme.accent + '">' + m.pavilionPct + "%</text>";
        }
        if (m.girdle) {
          var gLblY = girdleBotY + 34;
          measSvg +=
            '<g font-size="9.5" font-weight="600" fill="' + theme.labelText + '">' +
            '<polyline points="' + (xR - 4) + "," + girdleBotY + " " + (xR + 6) + "," + (gLblY - 12) + " " + (W - 14) + "," + (gLblY - 12) + '" fill="none" stroke="' + theme.dimLine + '" stroke-width="0.85" opacity="0.7" />' +
            '<text x="' + (W - 14) + '" y="' + gLblY + '" text-anchor="end">Girdle: ' + esc(formatShortGirdle(m.girdle)) + "</text></g>";
        }
        if (m.culet) {
          measSvg += '<text x="' + cx + '" y="' + Math.min(H - 12, culetY + 22) + '" text-anchor="middle" font-size="10" font-weight="600" fill="' + theme.labelText + '">Culet: ' + esc(m.culet) + "</text>";
        }
      }
    }

    return (
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + " " + H + '" class="wsc-2d-svg" role="img" aria-label="' + esc(view === "side" ? "Diamond Side Profile" : "Diamond Top View") + '">' +
      defsSvg +
      '<rect width="' + W + '" height="' + H + '" rx="10" fill="' + theme.svgBg + '" />' +
      (theme.isDark ? '<rect width="' + W + '" height="' + H + '" rx="10" fill="url(#wsc2dGlow-' + uid + ')" />' : "") +
      gridSvg +
      bodySvg +
      measSvg +
      labelsSvg +
      "</svg>"
    );
  }

  function get2DPartValueLabel(partId, m) {
    if (partId === "table" && m.tablePct != null) return m.tablePct + "%";
    if (partId === "crown" && m.crownAngle != null) return m.crownAngle + "°";
    if (partId === "girdle" && (m.girdle || m.hasMeasurements)) {
      return m.girdle
        ? formatShortGirdle(m.girdle)
        : m.widthMm.toFixed(2) + "×" + m.lengthMm.toFixed(2) + "mm";
    }
    if (partId === "pavilion" && (m.pavilionPct != null || m.depthPct != null)) {
      return m.pavilionPct != null ? m.pavilionPct + "%" : "Depth " + m.depthPct + "%";
    }
    if (partId === "culet" && m.culet) return m.culet;
    return "";
  }

  function mount2DStage(containerEl, diamond, opts) {
    if (!containerEl) return function () {};
    var view = opts && opts.view === "side" ? "side" : "top";
    var styleKey = opts && STYLES_2D[opts.style] ? opts.style : "blueprint";
    var theme = STYLES_2D[styleKey];
    var m = parseStoneMetrics(diamond);
    var existingAnatomy = buildAnatomyItems(m);
    var state2d = {
      showMeasurements: true,
      showFacets: true,
      showLightRays: false,
      highlightedPart: null,
      uid: "s" + Math.random().toString(36).slice(2, 7),
    };

    containerEl.innerHTML =
      '<div class="wsc-2d-shell' + (theme.isDark ? " is-dark" : "") + '">' +
      '  <div class="wsc-2d-stage"></div>' +
      '  <div class="wsc-2d-footer">' +
      (existingAnatomy.length
        ? '    <div class="wsc-2d-anatomy-row">' +
          existingAnatomy
            .map(function (p) {
              return (
                '<button type="button" class="wsc-2d-anatomy-pill" data-2d-part="' + p.id + '">' +
                esc(p.label) + (p.valueText ? ' <span class="wsc-2d-pill-val">' + esc(p.valueText) + "</span>" : "") +
                "</button>"
              );
            })
            .join("") +
          "    </div>"
        : "") +
      '    <div class="wsc-2d-tooltip">Hover or click a facet to inspect.</div>' +
      "  </div>" +
      "</div>";

    var stageEl = containerEl.querySelector(".wsc-2d-stage");
    var tooltipEl = containerEl.querySelector(".wsc-2d-tooltip");

    function updateTooltip() {
      if (!tooltipEl) return;
      if (!state2d.highlightedPart) {
        tooltipEl.textContent = "Hover or click a facet to inspect.";
        return;
      }
      var part = ANATOMY_2D_PARTS.find(function (p) { return p.id === state2d.highlightedPart; });
      if (!part) return;
      var val = get2DPartValueLabel(part.id, m);
      tooltipEl.innerHTML =
        "<strong>" + esc(part.label) + (val ? " (" + esc(val) + ")" : "") + ":</strong> " + esc(part.desc);
    }

    function syncPills() {
      containerEl.querySelectorAll("[data-2d-part]").forEach(function (btn) {
        btn.classList.toggle("is-active", btn.getAttribute("data-2d-part") === state2d.highlightedPart);
      });
    }

    function renderDiagram() {
      if (!stageEl) return;
      stageEl.innerHTML = build2DSvgMarkup(m, view, theme, state2d);
      stageEl.querySelectorAll(".wsc-2d-part").forEach(function (el) {
        el.addEventListener("mouseenter", function () {
          var partId = el.getAttribute("data-part");
          if (partId && partId !== state2d.highlightedPart) {
            state2d.highlightedPart = partId;
            renderDiagram();
            syncPills();
            updateTooltip();
          }
        });
        el.addEventListener("mouseleave", function () {
          if (state2d.highlightedPart) {
            state2d.highlightedPart = null;
            renderDiagram();
            syncPills();
            updateTooltip();
          }
        });
        el.addEventListener("click", function () {
          var partId = el.getAttribute("data-part");
          state2d.highlightedPart = state2d.highlightedPart === partId ? null : partId;
          renderDiagram();
          syncPills();
          updateTooltip();
        });
      });
    }

    containerEl.querySelectorAll("[data-2d-part]").forEach(function (btn) {
      btn.addEventListener("mouseenter", function () {
        state2d.highlightedPart = btn.getAttribute("data-2d-part");
        renderDiagram();
        syncPills();
        updateTooltip();
      });
      btn.addEventListener("mouseleave", function () {
        state2d.highlightedPart = null;
        renderDiagram();
        syncPills();
        updateTooltip();
      });
      btn.addEventListener("click", function () {
        var pid = btn.getAttribute("data-2d-part");
        state2d.highlightedPart = state2d.highlightedPart === pid ? null : pid;
        renderDiagram();
        syncPills();
        updateTooltip();
      });
    });

    renderDiagram();
    return function cleanup2D() {
      if (containerEl) containerEl.innerHTML = "";
    };
  }

  window.WscDiamondStructure = {
    isSupportedForStone: isSupportedForStone,
    parseStoneMetrics: parseStoneMetrics,
    buildTopViewSvg: buildTopViewSvg,
    buildSideViewSvg: buildSideViewSvg,
    mount2DStage: mount2DStage,
    mount3DStage: mount3DStage,
  };
})();
