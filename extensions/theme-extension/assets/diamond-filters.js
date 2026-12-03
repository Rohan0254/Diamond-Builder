(function () {
  var svgSeq = 0;

  var SIDEBAR_SHAPE_SVGS = {
    Round:
      '<circle cx="12" cy="12" r="8"/><polygon points="12,5 17,9 15,17 9,17 7,9" stroke-opacity="0.45"/><line x1="12" y1="4" x2="12" y2="20" stroke-opacity="0.22"/><line x1="4" y1="12" x2="20" y2="12" stroke-opacity="0.22"/>',
    Oval:
      '<ellipse cx="12" cy="12" rx="6" ry="8.5"/><ellipse cx="12" cy="12" rx="3.2" ry="5" stroke-opacity="0.45"/>',
    Emerald:
      '<polygon points="8,4 16,4 19,7 19,17 16,20 8,20 5,17 5,7"/><rect x="8.2" y="7.2" width="7.6" height="9.6" stroke-opacity="0.45"/>',
    Pear:
      '<path d="M12 3.5C15.5 9 18 12 18 15a6 6 0 1 1-12 0c0-3 2.5-6 6-11.5z"/><path d="M12 8c2 3.2 3.2 5 3.2 6.8a3.2 3.2 0 1 1-6.4 0c0-1.8 1.2-3.6 3.2-6.8z" stroke-opacity="0.45"/>',
    Princess:
      '<rect x="5" y="5" width="14" height="14"/><line x1="5" y1="5" x2="19" y2="19" stroke-opacity="0.4"/><line x1="19" y1="5" x2="5" y2="19" stroke-opacity="0.4"/><rect x="8.5" y="8.5" width="7" height="7" stroke-opacity="0.45"/>',
    Cushion:
      '<path d="M5.5,7.5 C5.5,5.5 7.5,4.8 12,4.8 C16.5,4.8 18.5,5.5 18.5,7.5 C19.2,9.5 19.2,14.5 18.5,16.5 C18.5,18.5 16.5,19.2 12,19.2 C7.5,19.2 5.5,18.5 5.5,16.5 C4.8,14.5 4.8,9.5 5.5,7.5 Z"/><polygon points="12,7.2 15.8,9.2 16.8,12 15.8,14.8 12,16.8 8.2,14.8 7.2,12 8.2,9.2" stroke-opacity="0.6"/><polygon points="12,7.2 14.8,12 12,16.8 9.2,12" stroke-opacity="0.45"/><line x1="6" y1="6" x2="8.2" y2="9.2" stroke-opacity="0.4"/><line x1="18" y1="6" x2="15.8" y2="9.2" stroke-opacity="0.4"/><line x1="6" y1="18" x2="8.2" y2="14.8" stroke-opacity="0.4"/><line x1="18" y1="18" x2="15.8" y2="14.8" stroke-opacity="0.4"/>',
    Radiant:
      '<polygon points="7.5,4 16.5,4 19,6.5 19,17.5 16.5,20 7.5,20 5,17.5 5,6.5"/><line x1="7.5" y1="4" x2="16.5" y2="20" stroke-opacity="0.35"/><line x1="16.5" y1="4" x2="7.5" y2="20" stroke-opacity="0.35"/>',
    Marquise:
      '<path d="M12 3C16.2 7.5 17.5 10.5 17.5 12S16.2 16.5 12 21C7.8 16.5 6.5 13.5 6.5 12S7.8 7.5 12 3z"/><path d="M12 7.5c2 2.2 2.6 3.5 2.6 4.5s-.6 2.3-2.6 4.5c-2-2.2-2.6-3.5-2.6-4.5S10 9.7 12 7.5z" stroke-opacity="0.45"/>',
    Heart:
      '<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>',
    Asscher:
      '<polygon points="9,4 15,4 20,9 20,15 15,20 9,20 4,15 4,9"/><polygon points="10,7.2 14,7.2 16.8,10 16.8,14 14,16.8 10,16.8 7.2,14 7.2,10" stroke-opacity="0.65"/><rect x="10.2" y="10.2" width="3.6" height="3.6" stroke-opacity="0.55"/><line x1="6.5" y1="6.5" x2="10.2" y2="10.2" stroke-opacity="0.5"/><line x1="17.5" y1="6.5" x2="13.8" y2="10.2" stroke-opacity="0.5"/><line x1="6.5" y1="17.5" x2="10.2" y2="13.8" stroke-opacity="0.5"/><line x1="17.5" y1="17.5" x2="13.8" y2="13.8" stroke-opacity="0.5"/>',
    Baguette:
      '<rect x="7.5" y="3.5" width="9" height="17"/><rect x="9.5" y="5.5" width="5" height="13" stroke-opacity="0.55"/><line x1="7.5" y1="3.5" x2="9.5" y2="5.5" stroke-opacity="0.45"/><line x1="16.5" y1="3.5" x2="14.5" y2="5.5" stroke-opacity="0.45"/><line x1="7.5" y1="20.5" x2="9.5" y2="18.5" stroke-opacity="0.45"/><line x1="16.5" y1="20.5" x2="14.5" y2="18.5" stroke-opacity="0.45"/>',
    Trilliant:
      '<polygon points="12,4 20,19 4,19"/><polygon points="12,8.5 16.5,17 7.5,17" stroke-opacity="0.5"/>',
    Triangular:
      '<polygon points="12,4 20,19 4,19"/><polygon points="12,8.5 16.5,17 7.5,17" stroke-opacity="0.5"/>',
    European:
      '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.2" stroke-opacity="0.5"/>',
    Square:
      '<rect x="5" y="5" width="14" height="14" rx="1"/><rect x="8.5" y="8.5" width="7" height="7" stroke-opacity="0.45"/>',
    Other:
      '<polygon points="12,4 19,9 19,15 12,20 5,15 5,9"/><polygon points="12,7.5 16,10.5 16,13.5 12,16.5 8,13.5 8,10.5" stroke-opacity="0.45"/>',
  };

  var COMMON_SHAPES = [
    "Round",
    "Oval",
    "Emerald",
    "Pear",
    "Princess",
    "Cushion",
    "Radiant",
    "Marquise",
    "Heart",
    "Asscher",
  ];
  var EXTRA_SHAPES = ["Baguette", "Trilliant", "Triangular", "European", "Square", "Other"];

  var WHITE_COLOR_GRADES = ["D", "E", "F", "G", "H", "I", "J", "K", "L", "M"];
  var FANCY_COLOR_HUES = [
    "Yellow",
    "Pink",
    "Blue",
    "Green",
    "Orange",
    "Brown",
    "Champagne",
    "Grey",
    "Violet",
  ];
  var CLARITY_GRADES = ["FL", "IF", "VVS1", "VVS2", "VS1", "VS2", "SI1", "SI2", "I1"];
  var QUALITY_GRADES = ["Ideal", "Excellent", "Very Good", "Good", "Fair"];
  var FLUORESCENCE_GRADES = ["None", "Faint", "Medium", "Strong", "Very Strong"];
  var CERTIFICATE_LABS = ["GIA", "IGI", "HRD", "AGS", "GCAL", "Other"];

  var PRICE_PRESETS = [
    { label: "Under 5K", min: "", max: "5000" },
    { label: "5K - 10K", min: "5000", max: "10000" },
    { label: "10K - 20K", min: "10000", max: "20000" },
    { label: "20K+", min: "20000", max: "" },
  ];

  var CARAT_PRESETS = [
    { label: "0.5 - 1", min: "0.5", max: "1" },
    { label: "1 - 2", min: "1", max: "2" },
    { label: "2 - 3", min: "2", max: "3" },
    { label: "3+", min: "3", max: "" },
  ];

  var CATEGORY_CONFIGS = {
    natural: {
      title: "Natural Diamonds",
      subtitle: "Explore certified earth-mined stones ready for your custom ring.",
      shapes: COMMON_SHAPES,
      defaultColourMode: "white",
      colors: WHITE_COLOR_GRADES,
      fancyColors: FANCY_COLOR_HUES,
      clarities: CLARITY_GRADES,
      certificates: CERTIFICATE_LABS,
    },
    lab: {
      title: "Lab Grown Diamonds",
      subtitle: "Explore our curated selection of certified lab grown diamonds.",
      shapes: COMMON_SHAPES,
      defaultColourMode: "white",
      colors: WHITE_COLOR_GRADES,
      fancyColors: FANCY_COLOR_HUES,
      clarities: CLARITY_GRADES,
      certificates: CERTIFICATE_LABS,
    },
    gemstones: {
      title: "Gemstones",
      subtitle: "Sapphire, emerald, ruby, and fine natural colored gemstones.",
      shapes: COMMON_SHAPES,
      defaultColourMode: "fancy",
      colorMode: "fancy",
      colors: [],
      fancyColors: ["Blue", "Pink", "Green", "Red", "Yellow", "Purple", "Peach", "Orange", "Teal"],
      clarities: CLARITY_GRADES,
      moreFilters: ["cut", "polish", "symmetry", "lwRatio", "certificate"],
      certificates: CERTIFICATE_LABS,
    },
    colored: {
      title: "Colored Diamonds",
      subtitle: "Fancy yellow, pink, blue, and rare colored diamonds.",
      shapes: COMMON_SHAPES,
      defaultColourMode: "fancy",
      colors: WHITE_COLOR_GRADES,
      fancyColors: FANCY_COLOR_HUES,
      clarities: CLARITY_GRADES,
      certificates: CERTIFICATE_LABS,
    },
    naturalColored: {
      title: "Natural Colored Diamonds",
      subtitle: "Rare earth-mined fancy yellow, pink, blue, and collector hues.",
      shapes: COMMON_SHAPES,
      defaultColourMode: "fancy",
      colors: WHITE_COLOR_GRADES,
      fancyColors: FANCY_COLOR_HUES,
      clarities: CLARITY_GRADES,
      certificates: CERTIFICATE_LABS,
    },
  };

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function normalizeShapeName(shape) {
    var s = String(shape || "").trim().toLowerCase();
    var all = COMMON_SHAPES.concat(EXTRA_SHAPES);
    for (var i = 0; i < all.length; i += 1) {
      if (all[i].toLowerCase() === s) return all[i];
    }
    return "Round";
  }

  function getShapeSvg(shape, size) {
    var s = size || 22;
    var norm = normalizeShapeName(shape);
    var inner = SIDEBAR_SHAPE_SVGS[norm] || SIDEBAR_SHAPE_SVGS.Round;
    return (
      '<svg class="wsc-shape-svg" width="' +
      s +
      '" height="' +
      s +
      '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linejoin="round">' +
      inner +
      "</svg>"
    );
  }

  function getFacetedDiamondSvg(shape, className, extraStyle) {
    svgSeq += 1;
    var norm = normalizeShapeName(shape);
    var uid = norm.toLowerCase() + "_" + svgSeq;
    var cls = className ? "wsc-diamond-svg " + className : "wsc-diamond-svg";
    var styleAttr = extraStyle ? ' style="' + esc(extraStyle) + '"' : "";
    var defs =
      "<defs>" +
      '<linearGradient id="gl_' + uid + '" x1="0%" y1="0%" x2="100%" y2="100%">' +
      '<stop offset="0%" stop-color="#FFFFFF"/><stop offset="45%" stop-color="#E5E7EB"/><stop offset="100%" stop-color="#9CA3AF"/>' +
      "</linearGradient>" +
      '<linearGradient id="gd_' + uid + '" x1="100%" y1="0%" x2="0%" y2="100%">' +
      '<stop offset="0%" stop-color="#D1D5DB"/><stop offset="50%" stop-color="#4B5563"/><stop offset="100%" stop-color="#111827"/>' +
      "</linearGradient>" +
      '<linearGradient id="gt_' + uid + '" x1="0%" y1="0%" x2="0%" y2="100%">' +
      '<stop offset="0%" stop-color="#FFFFFF"/><stop offset="100%" stop-color="#F3F4F6"/>' +
      "</linearGradient></defs>";

    var body = "";
    if (norm === "Round") {
      body =
        '<circle cx="60" cy="60" r="48" fill="url(#gl_' + uid + ')" stroke="#374151" stroke-width="1.2"/>' +
        '<polygon points="60,12 85,20 75,38 60,32" fill="#FFFFFF"/>' +
        '<polygon points="85,20 104,42 84,50 75,38" fill="url(#gd_' + uid + ')" opacity="0.65"/>' +
        '<polygon points="104,42 108,60 88,60 84,50" fill="#F9FAFB"/>' +
        '<polygon points="108,60 100,85 82,76 88,60" fill="#374151" opacity="0.7"/>' +
        '<polygon points="100,85 78,104 70,85 82,76" fill="#E5E7EB"/>' +
        '<polygon points="78,104 60,108 60,88 70,85" fill="#1F2937" opacity="0.6"/>' +
        '<polygon points="60,108 35,100 44,82 60,88" fill="#F3F4F6"/>' +
        '<polygon points="35,100 16,78 35,70 44,82" fill="#4B5563" opacity="0.65"/>' +
        '<polygon points="16,78 12,60 32,60 35,70" fill="#FFFFFF"/>' +
        '<polygon points="12,60 20,35 38,44 32,60" fill="#374151" opacity="0.55"/>' +
        '<polygon points="20,35 42,16 50,35 38,44" fill="#D1D5DB"/>' +
        '<polygon points="42,16 60,12 60,32 50,35" fill="#1F2937" opacity="0.45"/>' +
        '<polygon points="60,32 75,38 88,60 82,76 60,88 44,82 32,60 38,44" fill="url(#gt_' + uid + ')" stroke="#6B7280" stroke-width="0.9"/>' +
        '<polygon points="60,32 88,60 60,88 32,60" stroke="#9CA3AF" stroke-width="0.7" fill="none"/>' +
        '<circle cx="60" cy="60" r="48" stroke="#1F2937" stroke-width="1"/>';
    } else if (norm === "Oval") {
      body =
        '<ellipse cx="60" cy="60" rx="36" ry="50" fill="url(#gl_' + uid + ')" stroke="#374151" stroke-width="1.2"/>' +
        '<polygon points="60,10 82,22 72,38 60,30" fill="#FFFFFF"/>' +
        '<polygon points="82,22 96,60 79,60 72,38" fill="url(#gd_' + uid + ')" opacity="0.65"/>' +
        '<polygon points="96,60 82,98 72,82 79,60" fill="#4B5563" opacity="0.6"/>' +
        '<polygon points="82,98 60,110 60,90 72,82" fill="#E5E7EB"/>' +
        '<polygon points="60,110 38,98 48,82 60,90" fill="#1F2937" opacity="0.55"/>' +
        '<polygon points="38,98 24,60 41,60 48,82" fill="#F3F4F6"/>' +
        '<polygon points="24,60 38,22 48,38 41,60" fill="#374151" opacity="0.5"/>' +
        '<polygon points="38,22 60,10 60,30 48,38" fill="#D1D5DB"/>' +
        '<polygon points="60,30 72,38 79,60 72,82 60,90 48,82 41,60 48,38" fill="url(#gt_' + uid + ')" stroke="#6B7280" stroke-width="0.9"/>' +
        '<line x1="60" y1="30" x2="60" y2="90" stroke="#9CA3AF" stroke-width="0.6"/>' +
        '<line x1="41" y1="60" x2="79" y2="60" stroke="#9CA3AF" stroke-width="0.6"/>' +
        '<ellipse cx="60" cy="60" rx="36" ry="50" stroke="#1F2937" stroke-width="1"/>';
    } else if (norm === "Emerald") {
      body =
        '<polygon points="36,12 84,12 98,26 98,94 84,108 36,108 22,94 22,26" fill="url(#gl_' + uid + ')" stroke="#1F2937" stroke-width="1.2"/>' +
        '<polygon points="36,12 84,12 78,22 42,22" fill="#FFFFFF"/>' +
        '<polygon points="84,12 98,26 88,32 78,22" fill="#4B5563" opacity="0.7"/>' +
        '<polygon points="98,26 98,94 88,88 88,32" fill="#D1D5DB"/>' +
        '<polygon points="98,94 84,108 78,98 88,88" fill="#1F2937" opacity="0.75"/>' +
        '<polygon points="84,108 36,108 42,98 78,98" fill="#6B7280" opacity="0.5"/>' +
        '<polygon points="36,108 22,94 32,88 42,98" fill="#E5E7EB"/>' +
        '<polygon points="22,94 22,26 32,32 32,88" fill="#374151" opacity="0.55"/>' +
        '<polygon points="42,22 78,22 88,32 88,88 78,98 42,98 32,88 32,32" fill="#F3F4F6" stroke="#6B7280" stroke-width="0.9"/>' +
        '<polygon points="47,30 73,30 80,37 80,83 73,90 47,90 40,83 40,37" fill="#FFFFFF" stroke="#4B5563" stroke-width="0.9"/>' +
        '<rect x="49" y="39" width="22" height="42" fill="#E5E7EB" fill-opacity="0.5" stroke="#9CA3AF" stroke-width="0.8"/>';
    } else if (norm === "Pear") {
      body =
        '<path d="M60 10 C78 36 94 54 94 74 A34 34 0 1 1 26 74 C26 54 42 36 60 10 Z" fill="url(#gl_' + uid + ')" stroke="#1F2937" stroke-width="1.2"/>' +
        '<polygon points="60,10 78,44 60,40" fill="#FFFFFF"/>' +
        '<polygon points="60,10 42,44 60,40" fill="#4B5563" opacity="0.55"/>' +
        '<polygon points="78,44 94,74 78,74 72,56" fill="#374151" opacity="0.65"/>' +
        '<polygon points="42,44 26,74 42,74 48,56" fill="#E5E7EB"/>' +
        '<polygon points="94,74 82,99 71,86 78,74" fill="#F9FAFB"/>' +
        '<polygon points="26,74 38,99 49,86 42,74" fill="#1F2937" opacity="0.6"/>' +
        '<polygon points="38,99 60,108 60,92 49,86" fill="#D1D5DB"/>' +
        '<polygon points="82,99 60,108 60,92 71,86" fill="#4B5563" opacity="0.6"/>' +
        '<polygon points="60,40 72,56 78,74 71,86 60,92 49,86 42,74 48,56" fill="url(#gt_' + uid + ')" stroke="#6B7280" stroke-width="0.9"/>';
    } else if (norm === "Cushion") {
      body =
        '<rect x="16" y="16" width="88" height="88" rx="22" fill="url(#gl_' + uid + ')" stroke="#1F2937" stroke-width="1.2"/>' +
        '<polygon points="38,16 82,16 74,34 46,34" fill="#FFFFFF"/>' +
        '<polygon points="82,16 104,38 86,46 74,34" fill="#374151" opacity="0.6"/>' +
        '<polygon points="104,38 104,82 86,74 86,46" fill="#E5E7EB"/>' +
        '<polygon points="104,82 82,104 74,86 86,74" fill="#1F2937" opacity="0.65"/>' +
        '<polygon points="82,104 38,104 46,86 74,86" fill="#9CA3AF" opacity="0.5"/>' +
        '<polygon points="38,104 16,82 34,74 46,86" fill="#F9FAFB"/>' +
        '<polygon points="16,82 16,38 34,46 34,74" fill="#4B5563" opacity="0.55"/>' +
        '<polygon points="46,34 74,34 86,46 86,74 74,86 46,86 34,74 34,46" fill="url(#gt_' + uid + ')" stroke="#6B7280" stroke-width="0.9"/>' +
        '<polygon points="60,34 86,60 60,86 34,60" stroke="#9CA3AF" stroke-width="0.7" fill="none"/>';
    } else if (norm === "Princess") {
      body =
        '<rect x="18" y="18" width="84" height="84" fill="url(#gl_' + uid + ')" stroke="#1F2937" stroke-width="1.2"/>' +
        '<polygon points="18,18 60,18 45,35 35,45" fill="#FFFFFF"/>' +
        '<polygon points="60,18 102,18 85,45 75,35" fill="#4B5563" opacity="0.6"/>' +
        '<polygon points="102,18 102,60 85,60 85,45" fill="#E5E7EB"/>' +
        '<polygon points="102,60 102,102 75,85 85,75" fill="#1F2937" opacity="0.65"/>' +
        '<polygon points="102,102 60,102 60,85 75,85" fill="#D1D5DB"/>' +
        '<polygon points="60,102 18,102 35,75 45,85" fill="#374151" opacity="0.55"/>' +
        '<polygon points="18,102 18,60 35,60 35,75" fill="#F9FAFB"/>' +
        '<rect x="35" y="35" width="50" height="50" fill="url(#gt_' + uid + ')" stroke="#6B7280" stroke-width="0.9"/>' +
        '<line x1="18" y1="18" x2="102" y2="102" stroke="#6B7280" stroke-width="0.7" opacity="0.55"/>' +
        '<line x1="102" y1="18" x2="18" y2="102" stroke="#6B7280" stroke-width="0.7" opacity="0.55"/>';
    } else if (norm === "Marquise") {
      body =
        '<path d="M60 8 C84 32 90 48 90 60 C90 72 84 88 60 112 C36 88 30 72 30 60 C30 48 36 32 60 8 Z" fill="url(#gl_' + uid + ')" stroke="#1F2937" stroke-width="1.2"/>' +
        '<polygon points="60,8 80,38 69,46 60,28" fill="#FFFFFF"/>' +
        '<polygon points="80,38 90,60 76,60 69,46" fill="#374151" opacity="0.65"/>' +
        '<polygon points="90,60 80,82 69,74 76,60" fill="#E5E7EB"/>' +
        '<polygon points="80,82 60,112 60,92 69,74" fill="#1F2937" opacity="0.6"/>' +
        '<polygon points="60,112 40,82 51,74 60,92" fill="#D1D5DB"/>' +
        '<polygon points="40,82 30,60 44,60 51,74" fill="#4B5563" opacity="0.55"/>' +
        '<polygon points="30,60 40,38 51,46 44,60" fill="#F9FAFB"/>' +
        '<polygon points="60,28 69,46 76,60 69,74 60,92 51,74 44,60 51,46" fill="url(#gt_' + uid + ')" stroke="#6B7280" stroke-width="0.9"/>';
    } else if (norm === "Heart") {
      body =
        '<path d="M60 104 C28 80 14 60 14 40 C14 23 27 14 41 14 C50 14 56 19 60 27 C64 19 70 14 79 14 C93 14 106 23 106 40 C106 60 92 80 60 104 Z" fill="url(#gl_' + uid + ')" stroke="#1F2937" stroke-width="1.2"/>' +
        '<polygon points="60,27 82,20 96,42 78,48" fill="#FFFFFF"/>' +
        '<polygon points="96,42 104,54 84,74 78,48" fill="#374151" opacity="0.6"/>' +
        '<polygon points="84,74 60,104 60,82 78,48" fill="#1F2937" opacity="0.5"/>' +
        '<polygon points="60,104 36,74 42,48 60,82" fill="#E5E7EB"/>' +
        '<polygon points="36,74 16,54 24,42 42,48" fill="#4B5563" opacity="0.55"/>' +
        '<polygon points="24,42 38,20 60,27 42,48" fill="#F9FAFB"/>' +
        '<polygon points="60,36 78,48 72,72 60,82 48,72 42,48" fill="url(#gt_' + uid + ')" stroke="#6B7280" stroke-width="0.9"/>';
    } else if (norm === "Asscher") {
      body =
        '<polygon points="34,16 86,16 104,34 104,86 86,104 34,104 16,86 16,34" fill="url(#gl_' + uid + ')" stroke="#1F2937" stroke-width="1.2"/>' +
        '<polygon points="34,16 86,16 78,26 42,26" fill="#FFFFFF"/>' +
        '<polygon points="86,16 104,34 94,42 78,26" fill="#374151" opacity="0.65"/>' +
        '<polygon points="104,34 104,86 94,78 94,42" fill="#E5E7EB"/>' +
        '<polygon points="104,86 86,104 78,94 94,78" fill="#1F2937" opacity="0.7"/>' +
        '<polygon points="86,104 34,104 42,94 78,94" fill="#6B7280" opacity="0.5"/>' +
        '<polygon points="34,104 16,86 26,78 42,94" fill="#F9FAFB"/>' +
        '<polygon points="16,86 16,34 26,42 26,78" fill="#4B5563" opacity="0.55"/>' +
        '<polygon points="42,26 78,26 94,42 94,78 78,94 42,94 26,78 26,42" fill="#F3F4F6" stroke="#6B7280" stroke-width="0.9"/>' +
        '<polygon points="48,34 72,34 86,48 86,72 72,86 48,86 34,72 34,48" fill="#FFFFFF" stroke="#4B5563" stroke-width="0.9"/>' +
        '<rect x="47" y="47" width="26" height="26" fill="#E5E7EB" fill-opacity="0.5" stroke="#9CA3AF" stroke-width="0.8"/>';
    } else {
      body =
        '<polygon points="34,14 86,14 98,26 98,94 86,106 34,106 22,94 22,26" fill="url(#gl_' + uid + ')" stroke="#1F2937" stroke-width="1.2"/>' +
        '<polygon points="34,14 86,14 76,30 44,30" fill="#FFFFFF"/>' +
        '<polygon points="86,14 98,26 84,38 76,30" fill="#374151" opacity="0.65"/>' +
        '<polygon points="98,26 98,94 84,82 84,38" fill="#E5E7EB"/>' +
        '<polygon points="98,94 86,106 76,90 84,82" fill="#1F2937" opacity="0.7"/>' +
        '<polygon points="86,106 34,106 44,90 76,90" fill="#6B7280" opacity="0.45"/>' +
        '<polygon points="34,106 22,94 36,82 44,90" fill="#F9FAFB"/>' +
        '<polygon points="22,94 22,26 36,38 36,82" fill="#4B5563" opacity="0.55"/>' +
        '<polygon points="44,30 76,30 84,38 84,82 76,90 44,90 36,82 36,38" fill="url(#gt_' + uid + ')" stroke="#6B7280" stroke-width="0.9"/>' +
        '<line x1="44" y1="30" x2="76" y2="90" stroke="#9CA3AF" stroke-width="0.6"/>' +
        '<line x1="76" y1="30" x2="44" y2="90" stroke="#9CA3AF" stroke-width="0.6"/>';
    }

    return '<svg class="' + esc(cls) + '"' + styleAttr + ' viewBox="0 0 120 120" fill="none">' + defs + body + "</svg>";
  }

  function renderCategoryTabs(pageType, cfg) {
    var pages = (cfg && cfg.pages) || {};
    var enabled = (cfg && cfg.enabledCategories) || {};
    var order = ["natural", "lab", "gemstones", "colored", "naturalColored"];
    var links = order
      .filter(function (key) {
        return enabled[key] !== false && Boolean(pages[key]);
      })
      .map(function (key) {
        var meta = CATEGORY_CONFIGS[key];
        var active = key === pageType;
        return (
          '<a class="wsc-cat-tab' +
          (active ? " wsc-cat-tab--active" : "") +
          '" href="' +
          esc(pages[key]) +
          '" data-wsc-cat-key="' +
          esc(key) +
          '">' +
          esc(meta.title) +
          "</a>"
        );
      });

    if (links.length <= 1) return "";
    return '<div class="wsc-cat-tabs" role="navigation" aria-label="Stone Categories">' + links.join("") + "</div>";
  }

  function toggleCsvToken(current, val) {
    var parts = String(current || "")
      .split(",")
      .map(function (s) {
        return s.trim();
      })
      .filter(Boolean);
    var idx = parts.indexOf(val);
    if (idx === -1) parts.push(val);
    else parts.splice(idx, 1);
    return parts.join(",");
  }

  function hasCsvToken(current, val) {
    return (
      String(current || "")
        .split(",")
        .map(function (s) {
          return s.trim();
        })
        .indexOf(val) !== -1
    );
  }

  function csvToSpan(grades, csv) {
    if (!csv) return [0, grades.length - 1];
    var parts = String(csv)
      .split(",")
      .map(function (s) {
        return s.trim();
      })
      .filter(Boolean);
    var indices = parts
      .map(function (p) {
        return grades.indexOf(p);
      })
      .filter(function (i) {
        return i >= 0;
      });
    if (!indices.length) return [0, grades.length - 1];
    return [Math.min.apply(null, indices), Math.max.apply(null, indices)];
  }

  function spanToCsv(grades, minIdx, maxIdx, extras) {
    if (minIdx <= 0 && maxIdx >= grades.length - 1) return "";
    var picked = grades.slice(minIdx, maxIdx + 1);
    if (extras && maxIdx === grades.length - 1) {
      picked = picked.concat(extras);
    }
    return picked.join(",");
  }

  function csvToSteppedMaxIdx(grades, csv) {
    if (!csv) return grades.length - 1;
    var parts = String(csv)
      .split(",")
      .map(function (s) {
        return s.trim();
      })
      .filter(Boolean);
    var maxIdx = -1;
    parts.forEach(function (p) {
      var idx = grades.indexOf(p);
      if (idx > maxIdx) maxIdx = idx;
    });
    return maxIdx >= 0 ? maxIdx : grades.length - 1;
  }

  function steppedMaxIdxToCsv(grades, maxIdx) {
    if (maxIdx >= grades.length - 1) return "";
    return grades.slice(0, maxIdx + 1).join(",");
  }

  function countActiveFilters(state) {
    var count = 0;
    [
      "shape",
      "color",
      "clarity",
      "cut",
      "polish",
      "symmetry",
      "fluorescence",
      "certificate",
      "minPrice",
      "maxPrice",
      "minCarat",
      "maxCarat",
      "minTable",
      "maxTable",
      "minDepth",
      "maxDepth",
      "minLwRatio",
      "maxLwRatio",
    ].forEach(function (k) {
      if (state[k]) count += 1;
    });
    return count;
  }

  function infoIconHtml(tip) {
    return (
      '<span class="wsc-info-tip" title="' +
      esc(tip) +
      '" aria-label="' +
      esc(tip) +
      '">i</span>'
    );
  }

  function formatPriceInputVal(val) {
    if (val === "" || val == null) return "";
    var n = Number(String(val).replace(/[^0-9.]/g, ""));
    return Number.isFinite(n) && n > 0 ? Math.round(n).toLocaleString("en-US") : "";
  }

  function formatCaratInputVal(val) {
    if (val === "" || val == null) return "";
    var n = Number(String(val).replace(/[^0-9.]/g, ""));
    return Number.isFinite(n) && n > 0 ? n.toFixed(2) : "";
  }

  function parseRangeInputVal(field, raw, minBound, maxBound) {
    var str = String(raw || "").trim();
    if (!str) return "";
    var cleaned = Number(str.replace(/[^0-9.]/g, ""));
    if (!Number.isFinite(cleaned)) return "";
    var isMin = field.indexOf("min") === 0;
    var isMax = field.indexOf("max") === 0;
    if (isMin && minBound != null && Number.isFinite(minBound) && cleaned <= minBound) return "";
    if (isMax && maxBound != null && Number.isFinite(maxBound) && cleaned >= maxBound) return "";
    if (field === "minPrice" || field === "maxPrice") {
      return cleaned <= 0 && isMin ? "" : String(Math.round(cleaned));
    }
    if (field === "minCarat" || field === "maxCarat" || field === "minLwRatio" || field === "maxLwRatio") {
      return cleaned.toFixed(2);
    }
    return String(Math.round(cleaned));
  }

  function buildSingleChipHtml(field, val, currentValue) {
    var on = hasCsvToken(currentValue, val);
    return (
      '<div class="wsc-cert-pill-grid">' +
      '<button type="button" class="wsc-cert-chip' +
      (on ? " is-active" : "") +
      '" data-wsc-multi="' +
      esc(field) +
      '" data-wsc-val="' +
      esc(val) +
      '">' +
      esc(val) +
      "</button></div>"
    );
  }

  function formatShortPriceTick(val, plusSuffix) {
    var n = Math.round(Number(val) || 0);
    var txt;
    if (n === 0) txt = "0";
    else if (n >= 1000) txt = n % 1000 === 0 ? n / 1000 + "K" : (n / 1000).toFixed(1) + "K";
    else txt = "$" + n;
    return plusSuffix ? txt + "+" : txt;
  }

  function buildDynamicPriceTicks(pr) {
    var lo = pr.min || 0;
    var hi = pr.max || 50000;
    if (!pr.hasData && hi === 50000 && lo === 0) {
      return ["0", "5K", "10K", "20K", "50K+"];
    }
    var ticks = [];
    for (var i = 0; i < 5; i += 1) {
      var val = lo + ((hi - lo) * i) / 4;
      ticks.push(formatShortPriceTick(val, i === 4 && pr.unboundedMax));
    }
    return ticks;
  }

  function buildDynamicCaratTicks(cr) {
    var lo = Number(cr.min != null ? cr.min : 0.2);
    var hi = Number(cr.max != null ? cr.max : 5.0);
    if (!cr.hasData && lo === 0.2 && hi === 5.0) {
      return ["0.20", "0.50", "1.00", "2.00", "3.00", "5.00+"];
    }
    var ticks = [];
    for (var i = 0; i < 5; i += 1) {
      var val = lo + ((hi - lo) * i) / 4;
      ticks.push(val.toFixed(2) + (i === 4 && cr.unboundedMax ? "+" : ""));
    }
    return ticks;
  }

  function buildNumericTicks(range, decimals) {
    var lo = Number(range.min);
    var hi = Number(range.max);
    var ticks = [];
    for (var i = 0; i < 5; i += 1) {
      var val = lo + ((hi - lo) * i) / 4;
      ticks.push(decimals > 0 ? val.toFixed(decimals) : String(Math.round(val)));
    }
    return ticks;
  }

  function applyHiddenStoreFilters(spec) {
    var rootCfg = window.__WSC_DR_CONFIG__;
    var fc = rootCfg && rootCfg.setting && rootCfg.setting.filterConfig;
    var hiddenList = fc && Array.isArray(fc.hiddenFilters) ? fc.hiddenFilters : [];
    if (!hiddenList.length) return spec;
    var hidden = new Set(hiddenList);
    if (hidden.has("shapes") || hidden.has("shape")) spec.shapes = [];
    if (hidden.has("color")) {
      spec.colorMode = "none";
      spec.whiteColors = [];
      spec.fancyColors = [];
    }
    if (hidden.has("clarity")) spec.clarities = [];
    if (hidden.has("cut")) spec.cuts = [];
    if (hidden.has("polish")) spec.polishes = [];
    if (hidden.has("symmetry")) spec.symmetries = [];
    if (hidden.has("fluorescence")) spec.fluorescences = [];
    if (hidden.has("certificate")) spec.certificates = [];
    if (hidden.has("gemType")) spec.gemTypes = [];
    if (hidden.has("intensity")) spec.intensities = [];
    if (hidden.has("treatment")) spec.treatments = [];
    if (hidden.has("table")) spec.tableRange = null;
    if (hidden.has("depth")) spec.depthRange = null;
    if (hidden.has("lwRatio")) spec.lwRatioRange = null;
    return spec;
  }

  function resolveFilterSpec(pageType, facets) {
    var config = CATEGORY_CONFIGS[pageType] || CATEGORY_CONFIGS.natural;
    var f = facets && facets.pageType === pageType ? facets : null;
    if (f && f.hasInventory) {
      return applyHiddenStoreFilters({
        hasInventory: true,
        shapes: Array.isArray(f.shapes) ? f.shapes : [],
        colorMode: f.colorMode || "none",
        defaultColorMode: f.defaultColorMode || config.defaultColourMode || "white",
        whiteColors: Array.isArray(f.whiteColors) ? f.whiteColors : [],
        fancyColors: Array.isArray(f.fancyColors) ? f.fancyColors : [],
        clarities: Array.isArray(f.clarities) ? f.clarities : [],
        cuts: Array.isArray(f.cuts) ? f.cuts : [],
        polishes: Array.isArray(f.polishes) ? f.polishes : [],
        symmetries: Array.isArray(f.symmetries) ? f.symmetries : [],
        fluorescences: Array.isArray(f.fluorescences) ? f.fluorescences : [],
        certificates: Array.isArray(f.certificates) ? f.certificates : [],
        gemTypes: Array.isArray(f.gemTypes) ? f.gemTypes : [],
        intensities: Array.isArray(f.intensities) ? f.intensities : [],
        treatments: Array.isArray(f.treatments) ? f.treatments : [],
        priceRange: f.priceRange || { min: 0, max: 50000, step: 250, unboundedMax: true, hasData: true },
        caratRange: f.caratRange || { min: 0.2, max: 5.0, step: 0.05, unboundedMax: true, hasData: true },
        tableRange: f.tableRange || null,
        depthRange: f.depthRange || null,
        lwRatioRange: f.lwRatioRange || null,
      });
    }

    var isGemstone = pageType === "gemstones";
    return applyHiddenStoreFilters({
      hasInventory: false,
      shapes: config.shapes || COMMON_SHAPES,
      colorMode: config.colorMode || "both",
      defaultColorMode: config.defaultColourMode || "white",
      whiteColors: isGemstone ? [] : config.colors || WHITE_COLOR_GRADES,
      fancyColors: config.fancyColors || FANCY_COLOR_HUES,
      clarities: config.clarities || CLARITY_GRADES,
      cuts: QUALITY_GRADES,
      polishes: QUALITY_GRADES,
      symmetries: QUALITY_GRADES,
      fluorescences: isGemstone ? [] : FLUORESCENCE_GRADES,
      certificates: config.certificates || CERTIFICATE_LABS,
      gemTypes: isGemstone ? ["Sapphire", "Emerald", "Ruby", "Morganite", "Aquamarine", "Moissanite"] : [],
      intensities: pageType === "colored" || pageType === "naturalColored"
        ? ["Faint", "Light", "Fancy Light", "Fancy", "Fancy Intense", "Fancy Vivid", "Fancy Deep"]
        : [],
      treatments: isGemstone ? ["Unheated", "Heated", "Minor Oil", "None"] : [],
      priceRange: { min: 0, max: 50000, step: 250, unboundedMax: true, hasData: false },
      caratRange: { min: 0.2, max: 5.0, step: 0.05, unboundedMax: true, hasData: false },
      tableRange: isGemstone ? null : { min: 40, max: 70, step: 1, unboundedMax: false, hasData: false },
      depthRange: isGemstone ? null : { min: 50, max: 80, step: 1, unboundedMax: false, hasData: false },
      lwRatioRange: { min: 0.8, max: 3.0, step: 0.05, unboundedMax: false, hasData: false },
    });
  }

  function buildDualRangeHtml(opts) {
    var minBound = opts.minBound;
    var maxBound = opts.maxBound;
    var step = opts.step;
    var rawMin = opts.rawMin !== "" && opts.rawMin != null ? Number(opts.rawMin) : minBound;
    var rawMax = opts.rawMax !== "" && opts.rawMax != null ? Number(opts.rawMax) : maxBound;
    var curMin = Math.max(minBound, Math.min(maxBound, Number.isFinite(rawMin) ? rawMin : minBound));
    var curMax = Math.max(curMin, Math.min(maxBound, Number.isFinite(rawMax) ? rawMax : maxBound));
    var span = maxBound - minBound || 1;
    var leftPct = (((curMin - minBound) / span) * 100).toFixed(2);
    var widthPct = (((curMax - curMin) / span) * 100).toFixed(2);
    var ticks = (opts.ticks || [])
      .map(function (t) {
        return "<span>" + esc(t) + "</span>";
      })
      .join("");

    return (
      '<div class="wsc-dual-wrap" data-wsc-dual-key="' +
      esc(opts.key) +
      '" data-wsc-min-field="' +
      esc(opts.minKey) +
      '" data-wsc-max-field="' +
      esc(opts.maxKey) +
      '" data-wsc-min-bound="' +
      minBound +
      '" data-wsc-max-bound="' +
      maxBound +
      '" data-wsc-step="' +
      step +
      '">' +
      '<div class="wsc-dual-slider">' +
      '<span class="wsc-dual-track" aria-hidden="true">&#8203;</span>' +
      '<span class="wsc-dual-fill" aria-hidden="true" style="left:' +
      leftPct +
      "%;width:" +
      widthPct +
      '%;">&#8203;</span>' +
      '<input type="range" class="wsc-dual-input wsc-dual-input--min" min="' +
      minBound +
      '" max="' +
      maxBound +
      '" step="' +
      step +
      '" value="' +
      curMin +
      '" aria-label="Minimum ' +
      esc(opts.label) +
      '">' +
      '<input type="range" class="wsc-dual-input wsc-dual-input--max" min="' +
      minBound +
      '" max="' +
      maxBound +
      '" step="' +
      step +
      '" value="' +
      curMax +
      '" aria-label="Maximum ' +
      esc(opts.label) +
      '">' +
      "</div>" +
      (ticks ? '<div class="wsc-range-ticks">' + ticks + "</div>" : "") +
      "</div>"
    );
  }

  function buildDiscreteDualHtml(opts) {
    var grades = opts.grades || [];
    if (!grades.length) return "";
    if (grades.length === 1) {
      return buildSingleChipHtml(opts.field, grades[0], opts.value);
    }
    var spanPair = csvToSpan(grades, opts.value);
    var curMin = spanPair[0];
    var curMax = spanPair[1];
    var totalSteps = grades.length - 1;
    var leftPct = ((curMin / totalSteps) * 100).toFixed(2);
    var widthPct = (((curMax - curMin) / totalSteps) * 100).toFixed(2);
    var isChampagne = opts.warmTrack ? " is-warm" : "";

    var labelsHtml = grades
      .map(function (g, i) {
        var display = i === totalSteps && opts.plusLast && String(g).slice(-1) !== "+" ? g + "+" : g;
        var active = Boolean(opts.value) && i >= curMin && i <= curMax;
        return (
          '<button type="button" class="wsc-grade-tick' +
          (active ? " is-active" : "") +
          '" data-wsc-grade-pick="' +
          esc(opts.field) +
          '" data-wsc-grade-idx="' +
          i +
          '">' +
          esc(display) +
          "</button>"
        );
      })
      .join("");

    return (
      '<div class="wsc-dual-wrap" data-wsc-disc-field="' +
      esc(opts.field) +
      '" data-wsc-grades="' +
      esc(grades.join(",")) +
      '">' +
      '<div class="wsc-dual-slider' +
      isChampagne +
      '">' +
      '<span class="wsc-dual-track' +
      isChampagne +
      '" aria-hidden="true">&#8203;</span>' +
      '<span class="wsc-dual-fill" aria-hidden="true" style="left:' +
      leftPct +
      "%;width:" +
      widthPct +
      '%;">&#8203;</span>' +
      '<input type="range" class="wsc-dual-input wsc-dual-input--disc-min" min="0" max="' +
      totalSteps +
      '" step="1" value="' +
      curMin +
      '" aria-label="Minimum ' +
      esc(opts.label) +
      '">' +
      '<input type="range" class="wsc-dual-input wsc-dual-input--disc-max" min="0" max="' +
      totalSteps +
      '" step="1" value="' +
      curMax +
      '" aria-label="Maximum ' +
      esc(opts.label) +
      '">' +
      "</div>" +
      '<div class="wsc-grade-ticks">' +
      labelsHtml +
      "</div></div>"
    );
  }

  function buildSteppedQualityHtml(field, grades, value, label) {
    var list = grades || [];
    if (!list.length) return "";
    if (list.length === 1) {
      return buildSingleChipHtml(field, list[0], value);
    }
    var curIdx = csvToSteppedMaxIdx(list, value);
    var totalSteps = list.length - 1;
    var widthPct = ((curIdx / totalSteps) * 100).toFixed(2);

    var labelsHtml = list
      .map(function (g, i) {
        var isOn = Boolean(value) && i <= curIdx;
        return (
          '<button type="button" class="wsc-grade-tick' +
          (isOn ? " is-active" : "") +
          '" data-wsc-step-pick="' +
          esc(field) +
          '" data-wsc-step-idx="' +
          i +
          '">' +
          esc(g) +
          "</button>"
        );
      })
      .join("");

    return (
      '<div class="wsc-dual-wrap" data-wsc-step-field="' +
      esc(field) +
      '" data-wsc-grades="' +
      esc(list.join(",")) +
      '">' +
      '<div class="wsc-dual-slider">' +
      '<span class="wsc-dual-track" aria-hidden="true">&#8203;</span>' +
      '<span class="wsc-dual-fill" aria-hidden="true" style="left:0%;width:' +
      widthPct +
      '%;">&#8203;</span>' +
      '<input type="range" class="wsc-dual-input wsc-dual-input--step" min="0" max="' +
      totalSteps +
      '" step="1" value="' +
      curIdx +
      '" aria-label="' +
      esc(label) +
      '">' +
      "</div>" +
      '<div class="wsc-grade-ticks">' +
      labelsHtml +
      "</div></div>"
    );
  }

  function getPricePresetsList(pr) {
    if (!pr || !pr.hasData || pr.max >= 25000) return PRICE_PRESETS;
    var lo = pr.min || 0;
    var hi = pr.max || 12000;
    var span = Math.max(400, hi - lo);
    var roundNice = function (v) {
      return v >= 1000 ? Math.round(v / 500) * 500 : Math.round(v / 100) * 100;
    };
    var q1 = Math.max(lo + 200, roundNice(lo + span * 0.2));
    var q2 = Math.max(q1 + 200, roundNice(lo + span * 0.45));
    var q3 = Math.max(q2 + 200, roundNice(lo + span * 0.72));
    var fmt = function (n) {
      return n >= 1000 ? (n % 1000 === 0 ? n / 1000 + "K" : (n / 1000).toFixed(1) + "K") : "$" + n;
    };
    return [
      { label: "Under " + fmt(q1), min: "", max: String(q1) },
      { label: fmt(q1) + " - " + fmt(q2), min: String(q1), max: String(q2) },
      { label: fmt(q2) + " - " + fmt(q3), min: String(q2), max: String(q3) },
      { label: fmt(q3) + "+", min: String(q3), max: "" },
    ];
  }

  function getCaratPresetsList(cr) {
    if (!cr || !cr.hasData || (cr.min <= 0.5 && cr.max <= 5.5)) return CARAT_PRESETS;
    var lo = Math.max(0.25, Math.floor(cr.min * 2) / 2);
    var hi = Math.ceil(cr.max);
    var span = Math.max(2, hi - lo);
    var c1 = Number((lo + span * 0.15).toFixed(1));
    var c2 = Number((lo + span * 0.35).toFixed(1));
    var c3 = Number((lo + span * 0.65).toFixed(1));
    if (hi >= 8) {
      c1 = Math.max(lo + 0.5, 2);
      c2 = Math.max(c1 + 1, 4);
      c3 = Math.max(c2 + 2, 7);
    }
    return [
      { label: String(lo) + " - " + String(c1), min: String(lo), max: String(c1) },
      { label: String(c1) + " - " + String(c2), min: String(c1), max: String(c2) },
      { label: String(c2) + " - " + String(c3), min: String(c2), max: String(c3) },
      { label: String(c3) + "+", min: String(c3), max: "" },
    ];
  }

  function buildPricePresetsHtml(state, priceRange) {
    var list = getPricePresetsList(priceRange);
    return (
      '<div class="wsc-preset-row">' +
      list.map(function (p) {
        var active =
          String(state.minPrice || "") === p.min && String(state.maxPrice || "") === p.max;
        return (
          '<button type="button" class="wsc-preset-chip' +
          (active ? " is-active" : "") +
          '" data-wsc-price-preset="' +
          esc(p.min + ":" + p.max) +
          '">' +
          esc(p.label) +
          "</button>"
        );
      }).join("") +
      "</div>"
    );
  }

  function buildCaratPresetsHtml(state, caratRange) {
    var list = getCaratPresetsList(caratRange);
    return (
      '<div class="wsc-preset-row">' +
      list.map(function (p) {
        var active =
          String(state.minCarat || "") === p.min && String(state.maxCarat || "") === p.max;
        return (
          '<button type="button" class="wsc-preset-chip' +
          (active ? " is-active" : "") +
          '" data-wsc-carat-preset="' +
          esc(p.min + ":" + p.max) +
          '">' +
          esc(p.label) +
          "</button>"
        );
      }).join("") +
      "</div>"
    );
  }

  function buildUpperMarkup(pageType, state, cfg, uiState) {
    var spec = resolveFilterSpec(pageType, uiState.facets);
    var pr = spec.priceRange;
    var cr = spec.caratRange;
    var colourMode =
      spec.colorMode === "white"
        ? "white"
        : spec.colorMode === "fancy"
        ? "fancy"
        : uiState.colourMode || spec.defaultColorMode || "white";
    var totalLabel =
      uiState.totalCount != null ? Number(uiState.totalCount).toLocaleString() : "0";
    var shapeTiles = spec.shapes
      .map(function (shape) {
        var active = hasCsvToken(state.shape, shape);
        return (
          '<button type="button" class="wsc-up-shape-item' +
          (active ? " is-active" : "") +
          '" data-wsc-shape="' +
          esc(shape) +
          '">' +
          getShapeSvg(shape, 24) +
          "<span>" +
          esc(shape) +
          "</span></button>"
        );
      })
      .join("");

    var priceInputs =
      '<div class="wsc-inline-pair">' +
      '<div class="wsc-inline-box"><span>$</span><input type="text" inputmode="numeric" data-wsc-num="minPrice" value="' +
      esc(formatPriceInputVal(state.minPrice)) +
      '" placeholder="' +
      esc(String(Math.round(pr.min || 0))) +
      '" aria-label="Minimum price"></div>' +
      '<span class="wsc-inline-dash">-</span>' +
      '<div class="wsc-inline-box"><span>$</span><input type="text" inputmode="numeric" data-wsc-num="maxPrice" value="' +
      esc(formatPriceInputVal(state.maxPrice)) +
      '" placeholder="' +
      esc(formatPriceInputVal(pr.max) + (pr.unboundedMax ? "+" : "")) +
      '" aria-label="Maximum price"></div></div>';

    var caratInputs =
      '<div class="wsc-inline-pair">' +
      '<div class="wsc-inline-box wsc-inline-box--carat"><input type="text" inputmode="decimal" data-wsc-num="minCarat" value="' +
      esc(formatCaratInputVal(state.minCarat)) +
      '" placeholder="' +
      esc(Number(cr.min).toFixed(2)) +
      '" aria-label="Minimum carat"></div>' +
      '<span class="wsc-inline-dash">-</span>' +
      '<div class="wsc-inline-box wsc-inline-box--carat"><input type="text" inputmode="decimal" data-wsc-num="maxCarat" value="' +
      esc(formatCaratInputVal(state.maxCarat)) +
      '" placeholder="' +
      esc(Number(cr.max).toFixed(2) + (cr.unboundedMax ? "+" : "")) +
      '" aria-label="Maximum carat"></div></div>';

    var colourBody = "";
    var colourSwitch = "";
    if (spec.colorMode !== "none") {
      colourBody =
        colourMode === "fancy"
          ? '<div class="wsc-fancy-pill-grid">' +
            spec.fancyColors
              .map(function (hue) {
                var on = hasCsvToken(state.color, hue);
                return (
                  '<button type="button" class="wsc-fancy-chip' +
                  (on ? " is-active" : "") +
                  '" data-wsc-multi="color" data-wsc-val="' +
                  esc(hue) +
                  '">' +
                  esc(hue) +
                  "</button>"
                );
              })
              .join("") +
            "</div>"
          : buildDiscreteDualHtml({
              field: "color",
              label: "Color",
              grades: spec.whiteColors,
              value: state.color,
              plusLast: !spec.hasInventory,
              warmTrack: true,
            });
      if (spec.colorMode === "both") {
        colourSwitch =
          '<div class="wsc-colour-mode-switch">' +
          '<button type="button" class="wsc-colour-mode-btn' +
          (colourMode === "white" ? " is-active" : "") +
          '" data-wsc-colour-mode="white">White</button>' +
          '<button type="button" class="wsc-colour-mode-btn' +
          (colourMode === "fancy" ? " is-active" : "") +
          '" data-wsc-colour-mode="fancy">Fancy</button>' +
          "</div>";
      }
    }

    var row2Cards = [];
    row2Cards.push(
      '<div class="wsc-up-card">' +
        '<div class="wsc-up-card-head"><span class="wsc-up-card-label">Carat (ct)</span>' +
        caratInputs +
        "</div>" +
        buildDualRangeHtml({
          key: "carat",
          label: "Carat",
          minKey: "minCarat",
          maxKey: "maxCarat",
          minBound: cr.min,
          maxBound: cr.max,
          step: cr.step || 0.05,
          rawMin: state.minCarat,
          rawMax: state.maxCarat,
          ticks: buildDynamicCaratTicks(cr),
        }) +
        buildCaratPresetsHtml(state, cr) +
        "</div>"
    );

    if (spec.colorMode !== "none") {
      row2Cards.push(
        '<div class="wsc-up-card">' +
          '<div class="wsc-up-card-head"><span class="wsc-up-card-label">Color ' +
          infoIconHtml(
            colourMode === "fancy"
              ? "Select gemstone or fancy stone color hues available in our catalog."
              : "Color grades D (colorless) through faint or fancy colors."
          ) +
          "</span>" +
          (state.color
            ? '<button type="button" class="wsc-sec-clear" data-wsc-clear-field="color">Clear</button>'
            : "") +
          "</div>" +
          colourBody +
          colourSwitch +
          "</div>"
      );
    }

    if (spec.clarities.length) {
      row2Cards.push(
        '<div class="wsc-up-card">' +
          '<div class="wsc-up-card-head"><span class="wsc-up-card-label">Clarity ' +
          infoIconHtml("Flawless (FL) through Included grades.") +
          "</span>" +
          (state.clarity
            ? '<button type="button" class="wsc-sec-clear" data-wsc-clear-field="clarity">Clear</button>'
            : "") +
          "</div>" +
          buildDiscreteDualHtml({
            field: "clarity",
            label: "Clarity",
            grades: spec.clarities,
            value: state.clarity,
            plusLast: !spec.hasInventory,
            warmTrack: false,
          }) +
          "</div>"
      );
    }

    var moreCards = [];
    if (spec.cuts.length) {
      moreCards.push(
        '<div class="wsc-up-card wsc-up-card--sub"><div class="wsc-up-card-head"><span class="wsc-up-card-label">Cut ' +
          infoIconHtml("Brilliance and light performance grade.") +
          "</span></div>" +
          buildSteppedQualityHtml("cut", spec.cuts, state.cut, "Cut") +
          "</div>"
      );
    }
    if (spec.polishes.length) {
      moreCards.push(
        '<div class="wsc-up-card wsc-up-card--sub"><div class="wsc-up-card-head"><span class="wsc-up-card-label">Polish ' +
          infoIconHtml("Surface smoothness on stone facets.") +
          "</span></div>" +
          buildSteppedQualityHtml("polish", spec.polishes, state.polish, "Polish") +
          "</div>"
      );
    }
    if (spec.symmetries.length) {
      moreCards.push(
        '<div class="wsc-up-card wsc-up-card--sub"><div class="wsc-up-card-head"><span class="wsc-up-card-label">Symmetry ' +
          infoIconHtml("Precision of facet alignment.") +
          "</span></div>" +
          buildSteppedQualityHtml("symmetry", spec.symmetries, state.symmetry, "Symmetry") +
          "</div>"
      );
    }
    if (spec.fluorescences.length) {
      moreCards.push(
        '<div class="wsc-up-card wsc-up-card--sub"><div class="wsc-up-card-head"><span class="wsc-up-card-label">Fluorescence ' +
          infoIconHtml("UV light glow strength.") +
          "</span></div>" +
          buildSteppedQualityHtml("fluorescence", spec.fluorescences, state.fluorescence, "Fluorescence") +
          "</div>"
      );
    }
    if (spec.tableRange) {
      var tr = spec.tableRange;
      var tableInputs =
        '<div class="wsc-inline-pair">' +
        '<div class="wsc-inline-box wsc-inline-box--sm"><input type="number" min="' + tr.min + '" max="' + tr.max + '" step="1" data-wsc-num="minTable" value="' + esc(state.minTable || "") + '" placeholder="' + tr.min + '"></div>' +
        '<span class="wsc-inline-dash">-</span>' +
        '<div class="wsc-inline-box wsc-inline-box--sm"><input type="number" min="' + tr.min + '" max="' + tr.max + '" step="1" data-wsc-num="maxTable" value="' + esc(state.maxTable || "") + '" placeholder="' + tr.max + '"></div></div>';
      moreCards.push(
        '<div class="wsc-up-card wsc-up-card--sub"><div class="wsc-up-card-head"><span class="wsc-up-card-label">Table (%)</span>' +
          tableInputs +
          "</div>" +
          buildDualRangeHtml({
            key: "table",
            label: "Table %",
            minKey: "minTable",
            maxKey: "maxTable",
            minBound: tr.min,
            maxBound: tr.max,
            step: 1,
            rawMin: state.minTable,
            rawMax: state.maxTable,
            ticks: buildNumericTicks(tr, 0),
          }) +
          "</div>"
      );
    }
    if (spec.depthRange) {
      var dr = spec.depthRange;
      var depthInputs =
        '<div class="wsc-inline-pair">' +
        '<div class="wsc-inline-box wsc-inline-box--sm"><input type="number" min="' + dr.min + '" max="' + dr.max + '" step="1" data-wsc-num="minDepth" value="' + esc(state.minDepth || "") + '" placeholder="' + dr.min + '"></div>' +
        '<span class="wsc-inline-dash">-</span>' +
        '<div class="wsc-inline-box wsc-inline-box--sm"><input type="number" min="' + dr.min + '" max="' + dr.max + '" step="1" data-wsc-num="maxDepth" value="' + esc(state.maxDepth || "") + '" placeholder="' + dr.max + '"></div></div>';
      moreCards.push(
        '<div class="wsc-up-card wsc-up-card--sub"><div class="wsc-up-card-head"><span class="wsc-up-card-label">Depth (%)</span>' +
          depthInputs +
          "</div>" +
          buildDualRangeHtml({
            key: "depth",
            label: "Depth %",
            minKey: "minDepth",
            maxKey: "maxDepth",
            minBound: dr.min,
            maxBound: dr.max,
            step: 1,
            rawMin: state.minDepth,
            rawMax: state.maxDepth,
            ticks: buildNumericTicks(dr, 0),
          }) +
          "</div>"
      );
    }
    if (spec.lwRatioRange) {
      var lr = spec.lwRatioRange;
      var lwInputs =
        '<div class="wsc-inline-pair">' +
        '<div class="wsc-inline-box wsc-inline-box--sm"><input type="number" min="' + lr.min + '" max="' + lr.max + '" step="0.05" data-wsc-num="minLwRatio" value="' + esc(state.minLwRatio || "") + '" placeholder="' + lr.min.toFixed(2) + '"></div>' +
        '<span class="wsc-inline-dash">-</span>' +
        '<div class="wsc-inline-box wsc-inline-box--sm"><input type="number" min="' + lr.min + '" max="' + lr.max + '" step="0.05" data-wsc-num="maxLwRatio" value="' + esc(state.maxLwRatio || "") + '" placeholder="' + lr.max.toFixed(2) + '"></div></div>';
      moreCards.push(
        '<div class="wsc-up-card wsc-up-card--sub"><div class="wsc-up-card-head"><span class="wsc-up-card-label">Length / Width Ratio ' +
          infoIconHtml("Ratio of stone length divided by width.") +
          "</span>" +
          lwInputs +
          "</div>" +
          buildDualRangeHtml({
            key: "lwRatio",
            label: "Length / Width Ratio",
            minKey: "minLwRatio",
            maxKey: "maxLwRatio",
            minBound: lr.min,
            maxBound: lr.max,
            step: 0.05,
            rawMin: state.minLwRatio,
            rawMax: state.maxLwRatio,
            ticks: buildNumericTicks(lr, 2),
          }) +
          "</div>"
      );
    }
    if (spec.gemTypes && spec.gemTypes.length) {
      moreCards.push(
        '<div class="wsc-up-card wsc-up-card--sub"><div class="wsc-up-card-head"><span class="wsc-up-card-label">Gem Type</span>' +
          (state.gemType
            ? '<button type="button" class="wsc-sec-clear" data-wsc-clear-field="gemType">Clear</button>'
            : "") +
          "</div>" +
          '<div class="wsc-cert-pill-grid">' +
          spec.gemTypes.map(function (gt) {
            var on = hasCsvToken(state.gemType, gt);
            return '<button type="button" class="wsc-cert-chip' + (on ? " is-active" : "") + '" data-wsc-multi="gemType" data-wsc-val="' + esc(gt) + '">' + esc(gt) + "</button>";
          }).join("") +
          "</div></div>"
      );
    }
    if (spec.intensities && spec.intensities.length) {
      moreCards.push(
        '<div class="wsc-up-card wsc-up-card--sub"><div class="wsc-up-card-head"><span class="wsc-up-card-label">Color Intensity</span>' +
          (state.intensity
            ? '<button type="button" class="wsc-sec-clear" data-wsc-clear-field="intensity">Clear</button>'
            : "") +
          "</div>" +
          '<div class="wsc-cert-pill-grid">' +
          spec.intensities.map(function (iv) {
            var on = hasCsvToken(state.intensity, iv);
            return '<button type="button" class="wsc-cert-chip' + (on ? " is-active" : "") + '" data-wsc-multi="intensity" data-wsc-val="' + esc(iv) + '">' + esc(iv) + "</button>";
          }).join("") +
          "</div></div>"
      );
    }
    if (spec.treatments && spec.treatments.length) {
      moreCards.push(
        '<div class="wsc-up-card wsc-up-card--sub"><div class="wsc-up-card-head"><span class="wsc-up-card-label">Treatment</span>' +
          (state.treatment
            ? '<button type="button" class="wsc-sec-clear" data-wsc-clear-field="treatment">Clear</button>'
            : "") +
          "</div>" +
          '<div class="wsc-cert-pill-grid">' +
          spec.treatments.map(function (trItem) {
            var on = hasCsvToken(state.treatment, trItem);
            return '<button type="button" class="wsc-cert-chip' + (on ? " is-active" : "") + '" data-wsc-multi="treatment" data-wsc-val="' + esc(trItem) + '">' + esc(trItem) + "</button>";
          }).join("") +
          "</div></div>"
      );
    }
    if (spec.certificates.length) {
      var certGrid =
        '<div class="wsc-cert-pill-grid">' +
        spec.certificates.map(function (lab) {
          var on = hasCsvToken(state.certificate, lab);
          return (
            '<button type="button" class="wsc-cert-chip' +
            (on ? " is-active" : "") +
            '" data-wsc-multi="certificate" data-wsc-val="' +
            esc(lab) +
            '">' +
            esc(lab) +
            "</button>"
          );
        }).join("") +
        "</div>";
      moreCards.push(
        '<div class="wsc-up-card wsc-up-card--sub"><div class="wsc-up-card-head"><span class="wsc-up-card-label">Certificate</span>' +
          (state.certificate
            ? '<button type="button" class="wsc-sec-clear" data-wsc-clear-field="certificate">Clear</button>'
            : "") +
          "</div>" +
          certGrid +
          "</div>"
      );
    }

    var moreWrapHtml = moreCards.length
      ? '<div class="wsc-up-more-wrap">' +
        '<button type="button" class="wsc-up-more-head" data-wsc-toggle-more="1" aria-expanded="' +
        (uiState.upperMoreOpen ? "true" : "false") +
        '">' +
        '<span class="wsc-up-more-title">' +
        '<svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" viewBox="0 0 24 24"><line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="17" x2="20" y2="17"/><circle cx="9" cy="7" r="2" fill="#fff"/><circle cx="15" cy="12" r="2" fill="#fff"/><circle cx="10" cy="17" r="2" fill="#fff"/></svg>' +
        "<span>More Filters</span></span>" +
        '<svg class="wsc-acc-chev' +
        (uiState.upperMoreOpen ? " is-open" : "") +
        '" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg>' +
        "</button>" +
        (uiState.upperMoreOpen
          ? '<div class="wsc-up-more-body"><div class="wsc-up-more-grid">' + moreCards.join("") + "</div></div>"
          : "") +
        "</div>"
      : "";

    return (
      '<div class="wsc-upper-board">' +
      '<div class="wsc-up-row-1">' +
      '<div class="wsc-up-card wsc-up-card--shape">' +
      '<div class="wsc-up-card-head"><span class="wsc-up-card-label">Shape</span>' +
      (state.shape
        ? '<button type="button" class="wsc-sec-clear" data-wsc-clear-field="shape">Clear</button>'
        : "") +
      "</div>" +
      '<div class="wsc-up-shape-carousel">' +
      '<button type="button" class="wsc-up-scroll-btn" data-wsc-scroll-shapes="-1" aria-label="Scroll shapes left">&lsaquo;</button>' +
      '<div class="wsc-up-shape-track" id="wsc-up-shape-track">' +
      shapeTiles +
      "</div>" +
      '<button type="button" class="wsc-up-scroll-btn" data-wsc-scroll-shapes="1" aria-label="Scroll shapes right">&rsaquo;</button>' +
      "</div></div>" +
      '<div class="wsc-up-card">' +
      '<div class="wsc-up-card-head"><span class="wsc-up-card-label">Price (USD)</span>' +
      priceInputs +
      "</div>" +
      buildDualRangeHtml({
        key: "price",
        label: "Price",
        minKey: "minPrice",
        maxKey: "maxPrice",
        minBound: pr.min,
        maxBound: pr.max,
        step: pr.step || 250,
        rawMin: state.minPrice,
        rawMax: state.maxPrice,
        ticks: buildDynamicPriceTicks(pr),
      }) +
      buildPricePresetsHtml(state, pr) +
      "</div></div>" +
      '<div class="wsc-up-row-2" style="--wsc-row2-cols:' + Math.max(1, row2Cards.length) + '">' +
      row2Cards.join("") +
      "</div>" +
      moreWrapHtml +
      '<div class="wsc-up-footer">' +
      '<button type="button" class="wsc-up-reset" data-wsc-reset="1">&#8635; Reset All</button>' +
      '<div class="wsc-up-footer-right">' +
      '<span class="wsc-up-match-count">' +
      esc(totalLabel) +
      " stones match your filters</span>" +
      '<button type="button" class="wsc-view-diamonds-btn' +
      (uiState.totalCount === 0 ? " wsc-hidden-control" : "") +
      '" data-wsc-apply="1">View Results &rarr;</button>' +
      "</div></div></div>"
    );
  }

  function buildSideSectionHtml(id, title, bodyHtml, isOpen, clearField, extraRightHtml) {
    return (
      '<div class="wsc-filter-sec">' +
      '<button type="button" class="wsc-side-sec-head" data-wsc-side-sec="' +
      esc(id) +
      '" aria-expanded="' +
      (isOpen ? "true" : "false") +
      '">' +
      '<span class="wsc-sec-label">' +
      esc(title) +
      "</span>" +
      '<span class="wsc-side-sec-right">' +
      (extraRightHtml || "") +
      (clearField ? '<span class="wsc-sec-clear-inline" data-wsc-clear-field="' + esc(clearField) + '">Clear</span>' : "") +
      '<svg class="wsc-acc-chev' +
      (isOpen ? " is-open" : "") +
      '" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg>' +
      "</span></button>" +
      (isOpen ? '<div class="wsc-side-sec-body">' + bodyHtml + "</div>" : "") +
      "</div>"
    );
  }

  function buildSideMarkup(pageType, state, cfg, uiState) {
    var spec = resolveFilterSpec(pageType, uiState.facets);
    var pr = spec.priceRange;
    var cr = spec.caratRange;
    var colourMode =
      spec.colorMode === "white"
        ? "white"
        : spec.colorMode === "fancy"
        ? "fancy"
        : uiState.colourMode || spec.defaultColorMode || "white";
    var totalLabel =
      uiState.totalCount != null ? Number(uiState.totalCount).toLocaleString() : "";

    var shapeTiles = spec.shapes
      .map(function (shape) {
        var active = hasCsvToken(state.shape, shape);
        return (
          '<button type="button" class="wsc-shape-tile' +
          (active ? " is-active" : "") +
          '" data-wsc-shape="' +
          esc(shape) +
          '">' +
          getShapeSvg(shape, 20) +
          '<span class="wsc-shape-tile-label">' +
          esc(shape) +
          "</span></button>"
        );
      })
      .join("");

    var priceHtml =
      '<div class="wsc-num-pair">' +
      '<div class="wsc-currency-box"><span>$</span><input type="text" inputmode="numeric" class="wsc-currency-input" data-wsc-num="minPrice" value="' +
      esc(formatPriceInputVal(state.minPrice)) +
      '" placeholder="' +
      esc(String(Math.round(pr.min || 0))) +
      '" aria-label="Minimum price"></div>' +
      '<span class="wsc-range-sep">-</span>' +
      '<div class="wsc-currency-box"><span>$</span><input type="text" inputmode="numeric" class="wsc-currency-input" data-wsc-num="maxPrice" value="' +
      esc(formatPriceInputVal(state.maxPrice)) +
      '" placeholder="' +
      esc(formatPriceInputVal(pr.max) + (pr.unboundedMax ? "+" : "")) +
      '" aria-label="Maximum price"></div></div>' +
      buildDualRangeHtml({
        key: "price",
        label: "Price",
        minKey: "minPrice",
        maxKey: "maxPrice",
        minBound: pr.min,
        maxBound: pr.max,
        step: pr.step || 250,
        rawMin: state.minPrice,
        rawMax: state.maxPrice,
        ticks: buildDynamicPriceTicks(pr),
      });

    var caratHtml =
      '<div class="wsc-num-pair">' +
      '<input type="text" inputmode="decimal" class="wsc-num-input" data-wsc-num="minCarat" value="' +
      esc(formatCaratInputVal(state.minCarat)) +
      '" placeholder="' +
      esc(Number(cr.min).toFixed(2)) +
      '" aria-label="Minimum carat">' +
      '<span class="wsc-range-sep">-</span>' +
      '<input type="text" inputmode="decimal" class="wsc-num-input" data-wsc-num="maxCarat" value="' +
      esc(formatCaratInputVal(state.maxCarat)) +
      '" placeholder="' +
      esc(Number(cr.max).toFixed(2) + (cr.unboundedMax ? "+" : "")) +
      '" aria-label="Maximum carat"></div>' +
      buildDualRangeHtml({
        key: "carat",
        label: "Carat",
        minKey: "minCarat",
        maxKey: "maxCarat",
        minBound: cr.min,
        maxBound: cr.max,
        step: cr.step || 0.05,
        rawMin: state.minCarat,
        rawMax: state.maxCarat,
        ticks: buildDynamicCaratTicks(cr),
      });

    var colorItems = colourMode === "fancy" ? spec.fancyColors : spec.whiteColors;
    var colorScrollHtml =
      spec.colorMode === "none"
        ? ""
        : (spec.colorMode === "both"
            ? '<div class="wsc-side-mode-row">' +
              '<button type="button" class="wsc-side-mode-pill' +
              (colourMode === "white" ? " is-active" : "") +
              '" data-wsc-colour-mode="white">White</button>' +
              '<button type="button" class="wsc-side-mode-pill' +
              (colourMode === "fancy" ? " is-active" : "") +
              '" data-wsc-colour-mode="fancy">Fancy</button>' +
              "</div>"
            : "") +
          '<div class="wsc-side-scroll-wrap">' +
          '<div class="wsc-side-scroll-row" data-wsc-scroll-row="color">' +
          colorItems
            .map(function (c) {
              var active = hasCsvToken(state.color, c);
              return (
                '<button type="button" class="wsc-pill-choice' +
                (colourMode === "fancy" || String(c).length > 2 ? " wsc-pill-choice--wide" : "") +
                (active ? " is-active" : "") +
                '" data-wsc-multi="color" data-wsc-val="' +
                esc(c) +
                '">' +
                esc(c) +
                "</button>"
              );
            })
            .join("") +
          "</div>" +
          (colorItems.length > 5
            ? '<button type="button" class="wsc-side-scroll-next" data-wsc-scroll-row-next="color" aria-label="Scroll colors">&rsaquo;</button>'
            : "") +
          "</div>";

    var clarityScrollHtml =
      spec.clarities.length === 0
        ? ""
        : '<div class="wsc-side-scroll-wrap">' +
          '<div class="wsc-side-scroll-row" data-wsc-scroll-row="clarity">' +
          spec.clarities.map(function (cl) {
            var active = hasCsvToken(state.clarity, cl);
            return (
              '<button type="button" class="wsc-pill-choice wsc-pill-choice--wide' +
              (active ? " is-active" : "") +
              '" data-wsc-multi="clarity" data-wsc-val="' +
              esc(cl) +
              '">' +
              esc(cl) +
              "</button>"
            );
          }).join("") +
          "</div>" +
          (spec.clarities.length > 5
            ? '<button type="button" class="wsc-side-scroll-next" data-wsc-scroll-row-next="clarity" aria-label="Scroll clarity">&rsaquo;</button>'
            : "") +
          "</div>";

    var MORE_SIDE_ITEMS = [];
    if (spec.cuts.length) MORE_SIDE_ITEMS.push({ id: "cut", label: "Cut", type: "stepped", grades: spec.cuts });
    if (spec.polishes.length) MORE_SIDE_ITEMS.push({ id: "polish", label: "Polish", type: "stepped", grades: spec.polishes });
    if (spec.symmetries.length) MORE_SIDE_ITEMS.push({ id: "symmetry", label: "Symmetry", type: "stepped", grades: spec.symmetries });
    if (spec.fluorescences.length) MORE_SIDE_ITEMS.push({ id: "fluorescence", label: "Fluorescence", type: "stepped", grades: spec.fluorescences });
    if (spec.tableRange) {
      MORE_SIDE_ITEMS.push({
        id: "table",
        label: "Table (%)",
        type: "dual",
        minKey: "minTable",
        maxKey: "maxTable",
        minBound: spec.tableRange.min,
        maxBound: spec.tableRange.max,
        step: 1,
        ticks: buildNumericTicks(spec.tableRange, 0),
      });
    }
    if (spec.depthRange) {
      MORE_SIDE_ITEMS.push({
        id: "depth",
        label: "Depth (%)",
        type: "dual",
        minKey: "minDepth",
        maxKey: "maxDepth",
        minBound: spec.depthRange.min,
        maxBound: spec.depthRange.max,
        step: 1,
        ticks: buildNumericTicks(spec.depthRange, 0),
      });
    }
    if (spec.lwRatioRange) {
      MORE_SIDE_ITEMS.push({
        id: "lwRatio",
        label: "Length / Width Ratio",
        type: "dual",
        minKey: "minLwRatio",
        maxKey: "maxLwRatio",
        minBound: spec.lwRatioRange.min,
        maxBound: spec.lwRatioRange.max,
        step: 0.05,
        ticks: buildNumericTicks(spec.lwRatioRange, 2),
      });
    }
    if (spec.gemTypes && spec.gemTypes.length) {
      MORE_SIDE_ITEMS.push({ id: "gemType", label: "Gem Type", type: "chips", items: spec.gemTypes });
    }
    if (spec.intensities && spec.intensities.length) {
      MORE_SIDE_ITEMS.push({ id: "intensity", label: "Color Intensity", type: "chips", items: spec.intensities });
    }
    if (spec.treatments && spec.treatments.length) {
      MORE_SIDE_ITEMS.push({ id: "treatment", label: "Treatment", type: "chips", items: spec.treatments });
    }
    if (spec.certificates.length) {
      MORE_SIDE_ITEMS.push({ id: "certificate", label: "Certificate", type: "chips", items: spec.certificates });
    }

    var moreItemsHtml = MORE_SIDE_ITEMS.map(function (item) {
      var isOpen = uiState.expandedAccordions.has(item.id);
      var hasVal =
        item.type === "dual"
          ? Boolean(state[item.minKey] || state[item.maxKey])
          : Boolean(state[item.id]);
      var body = "";
      if (isOpen) {
        if (item.type === "stepped") {
          body = '<div class="wsc-acc-body">' + buildSteppedQualityHtml(item.id, item.grades, state[item.id], item.label) + "</div>";
        } else if (item.type === "dual") {
          body =
            '<div class="wsc-acc-body">' +
            '<div class="wsc-num-pair">' +
            '<input type="number" step="' + item.step + '" min="' + item.minBound + '" max="' + item.maxBound + '" class="wsc-num-input" data-wsc-num="' + esc(item.minKey) + '" value="' + esc(state[item.minKey] || "") + '" placeholder="' + item.minBound + '">' +
            '<span class="wsc-range-sep">-</span>' +
            '<input type="number" step="' + item.step + '" min="' + item.minBound + '" max="' + item.maxBound + '" class="wsc-num-input" data-wsc-num="' + esc(item.maxKey) + '" value="' + esc(state[item.maxKey] || "") + '" placeholder="' + item.maxBound + '">' +
            "</div>" +
            buildDualRangeHtml({
              key: item.id,
              label: item.label,
              minKey: item.minKey,
              maxKey: item.maxKey,
              minBound: item.minBound,
              maxBound: item.maxBound,
              step: item.step,
              rawMin: state[item.minKey],
              rawMax: state[item.maxKey],
              ticks: item.ticks,
            }) +
            "</div>";
        } else {
          body =
            '<div class="wsc-acc-body"><div class="wsc-cert-pill-grid wsc-cert-pill-grid--side">' +
            (item.items || CERTIFICATE_LABS).map(function (chip) {
              var on = hasCsvToken(state[item.id], chip);
              return (
                '<button type="button" class="wsc-cert-chip' +
                (on ? " is-active" : "") +
                '" data-wsc-multi="' +
                esc(item.id) +
                '" data-wsc-val="' +
                esc(chip) +
                '">' +
                esc(chip) +
                "</button>"
              );
            }).join("") +
            "</div></div>";
        }
      }

      return (
        '<div class="wsc-acc-item">' +
        '<button type="button" class="wsc-acc-trigger" data-wsc-acc="' +
        esc(item.id) +
        '" aria-expanded="' +
        (isOpen ? "true" : "false") +
        '">' +
        "<span>" +
        esc(item.label) +
        (hasVal ? '<span class="wsc-acc-dot" aria-hidden="true">&#8203;</span>' : "") +
        "</span>" +
        '<svg class="wsc-acc-chev' +
        (isOpen ? " is-open" : "") +
        '" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg>' +
        "</button>" +
        body +
        "</div>"
      );
    }).join("");

    return (
      '<div class="wsc-side-board">' +
      '<div class="wsc-filter-head-row">' +
      '<div class="wsc-filter-head-title">' +
      '<svg width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="17" x2="20" y2="17"/><circle cx="9" cy="7" r="2" fill="#fff"/><circle cx="15" cy="12" r="2" fill="#fff"/></svg>' +
      "<span>Filter Diamonds</span>" +
      "</div>" +
      '<button type="button" class="wsc-reset-btn" data-wsc-reset="1">Reset All &#8635;</button>' +
      "</div>" +
      buildSideSectionHtml("shape", "Shape", '<div class="wsc-shape-grid wsc-shape-grid--side">' + shapeTiles + "</div>", !uiState.closedSections.has("shape"), state.shape ? "shape" : "") +
      buildSideSectionHtml("price", "Price (USD)", priceHtml, !uiState.closedSections.has("price")) +
      buildSideSectionHtml("carat", "Carat (ct)", caratHtml, !uiState.closedSections.has("carat")) +
      (colorScrollHtml
        ? buildSideSectionHtml("colour", "Color", colorScrollHtml, !uiState.closedSections.has("colour"), state.color ? "color" : "")
        : "") +
      (clarityScrollHtml
        ? buildSideSectionHtml("clarity", "Clarity", clarityScrollHtml, !uiState.closedSections.has("clarity"), state.clarity ? "clarity" : "")
        : "") +
      (MORE_SIDE_ITEMS.length
        ? '<div class="wsc-more-sec"><p class="wsc-more-heading">More Filters</p>' + moreItemsHtml + "</div>"
        : "") +
      '<div class="wsc-filter-sticky-apply">' +
      '<button type="button" class="wsc-apply-btn" data-wsc-apply="1">Apply Filters' +
      (totalLabel ? " (" + totalLabel + ")" : "") +
      " &rsaquo;</button></div></div>"
    );
  }

  function wireDualAndDiscreteInteractions(container, pageType, state, onChange) {
    // 1. Dual Continuous Range Sliders (Price, Carat, Table, Depth, L/W)
    container.querySelectorAll("[data-wsc-dual-key]").forEach(function (wrap) {
      var minKey = wrap.getAttribute("data-wsc-min-field");
      var maxKey = wrap.getAttribute("data-wsc-max-field");
      var minBound = Number(wrap.getAttribute("data-wsc-min-bound"));
      var maxBound = Number(wrap.getAttribute("data-wsc-max-bound"));
      var step = Number(wrap.getAttribute("data-wsc-step")) || 1;
      var minSlider = wrap.querySelector(".wsc-dual-input--min");
      var maxSlider = wrap.getAttribute && wrap.querySelector(".wsc-dual-input--max");
      var fill = wrap.querySelector(".wsc-dual-fill");
      if (!minSlider || !maxSlider || !fill) return;

      var minInput = container.querySelector('[data-wsc-num="' + minKey + '"]');
      var maxInput = container.querySelector('[data-wsc-num="' + maxKey + '"]');

      var syncFill = function () {
        var span = maxBound - minBound || 1;
        var v1 = Number(minSlider.value);
        var v2 = Number(maxSlider.value);
        fill.style.left = (((v1 - minBound) / span) * 100).toFixed(2) + "%";
        fill.style.width = (((v2 - v1) / span) * 100).toFixed(2) + "%";
        if (minInput) {
          minInput.value =
            v1 <= minBound
              ? ""
              : minKey === "minPrice"
              ? formatPriceInputVal(v1)
              : step < 1
              ? v1.toFixed(2)
              : String(v1);
        }
        if (maxInput) {
          maxInput.value =
            v2 >= maxBound
              ? ""
              : maxKey === "maxPrice"
              ? formatPriceInputVal(v2)
              : step < 1
              ? v2.toFixed(2)
              : String(v2);
        }
      };

      minSlider.addEventListener("input", function () {
        if (Number(minSlider.value) > Number(maxSlider.value)) {
          minSlider.value = maxSlider.value;
        }
        syncFill();
      });

      maxSlider.addEventListener("input", function () {
        if (Number(maxSlider.value) < Number(minSlider.value)) {
          maxSlider.value = minSlider.value;
        }
        syncFill();
      });

      var commit = function () {
        var v1 = Number(minSlider.value);
        var v2 = Number(maxSlider.value);
        var patch = { page: 1 };
        patch[minKey] = v1 <= minBound ? "" : String(v1);
        patch[maxKey] = v2 >= maxBound ? "" : String(v2);
        onChange(patch);
      };

      minSlider.addEventListener("change", commit);
      maxSlider.addEventListener("change", commit);
    });

    // 2. Discrete Grade Dual Sliders (Color, Clarity)
    container.querySelectorAll("[data-wsc-disc-field]").forEach(function (wrap) {
      var field = wrap.getAttribute("data-wsc-disc-field");
      var gradesAttr = wrap.getAttribute("data-wsc-grades");
      var grades = gradesAttr
        ? gradesAttr.split(",").filter(Boolean)
        : field === "color"
        ? WHITE_COLOR_GRADES
        : CLARITY_GRADES;
      var extras = field === "clarity" && grades[grades.length - 1] === "I1" ? ["I2", "I3"] : null;
      var minSlider = wrap.querySelector(".wsc-dual-input--disc-min");
      var maxSlider = wrap.querySelector(".wsc-dual-input--disc-max");
      var fill = wrap.querySelector(".wsc-dual-fill");
      if (!minSlider || !maxSlider || !fill || grades.length < 2) return;

      var totalSteps = grades.length - 1;
      var syncTicks = function () {
        var i1 = Number(minSlider.value);
        var i2 = Number(maxSlider.value);
        fill.style.left = ((i1 / totalSteps) * 100).toFixed(2) + "%";
        fill.style.width = (((i2 - i1) / totalSteps) * 100).toFixed(2) + "%";
        wrap.querySelectorAll("[data-wsc-grade-idx]").forEach(function (btn) {
          var idx = Number(btn.getAttribute("data-wsc-grade-idx"));
          var full = i1 <= 0 && i2 >= totalSteps;
          btn.classList.toggle("is-active", !full && idx >= i1 && idx <= i2);
        });
      };

      minSlider.addEventListener("input", function () {
        if (Number(minSlider.value) > Number(maxSlider.value)) minSlider.value = maxSlider.value;
        syncTicks();
      });
      maxSlider.addEventListener("input", function () {
        if (Number(maxSlider.value) < Number(minSlider.value)) maxSlider.value = minSlider.value;
        syncTicks();
      });

      var commit = function () {
        var patch = { page: 1 };
        patch[field] = spanToCsv(grades, Number(minSlider.value), Number(maxSlider.value), extras);
        onChange(patch);
      };
      minSlider.addEventListener("change", commit);
      maxSlider.addEventListener("change", commit);

      wrap.querySelectorAll("[data-wsc-grade-pick]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var idx = Number(btn.getAttribute("data-wsc-grade-idx"));
          var i1 = Number(minSlider.value);
          var i2 = Number(maxSlider.value);
          var full = i1 <= 0 && i2 >= totalSteps;
          var patch = { page: 1 };
          if (!full && i1 === idx && i2 === idx) {
            patch[field] = "";
          } else {
            patch[field] = grades[idx] + (idx === totalSteps && extras ? "," + extras.join(",") : "");
          }
          onChange(patch);
        });
      });
    });

    // 3. Stepped Quality Sliders (Cut, Polish, Symmetry, Fluorescence)
    container.querySelectorAll("[data-wsc-step-field]").forEach(function (wrap) {
      var field = wrap.getAttribute("data-wsc-step-field");
      var gradesAttr = wrap.getAttribute("data-wsc-grades");
      var grades = gradesAttr
        ? gradesAttr.split(",").filter(Boolean)
        : field === "fluorescence"
        ? FLUORESCENCE_GRADES
        : QUALITY_GRADES;
      var slider = wrap.querySelector(".wsc-dual-input--step");
      var fill = wrap.querySelector(".wsc-dual-fill");
      if (!slider || !fill || grades.length < 2) return;
      var totalSteps = grades.length - 1;

      var syncTicks = function () {
        var cur = Number(slider.value);
        fill.style.width = ((cur / totalSteps) * 100).toFixed(2) + "%";
        wrap.querySelectorAll("[data-wsc-step-idx]").forEach(function (btn) {
          var idx = Number(btn.getAttribute("data-wsc-step-idx"));
          btn.classList.toggle("is-active", cur < totalSteps && idx <= cur);
        });
      };

      slider.addEventListener("input", syncTicks);
      slider.addEventListener("change", function () {
        var patch = { page: 1 };
        patch[field] = steppedMaxIdxToCsv(grades, Number(slider.value));
        onChange(patch);
      });

      wrap.querySelectorAll("[data-wsc-step-pick]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var idx = Number(btn.getAttribute("data-wsc-step-idx"));
          var currentCsv = steppedMaxIdxToCsv(grades, idx);
          var patch = { page: 1 };
          patch[field] = state[field] === currentCsv && currentCsv ? "" : currentCsv;
          onChange(patch);
        });
      });
    });
  }

  var shapeResizeBound = false;

  function syncShapeCarouselUi() {
    var track = document.getElementById("wsc-up-shape-track");
    var btns = document.querySelectorAll("[data-wsc-scroll-shapes]");
    if (!track || !btns.length) return;
    var maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
    var overflows = maxScroll > 4;
    btns.forEach(function (btn) {
      var dir = Number(btn.getAttribute("data-wsc-scroll-shapes")) || 1;
      btn.classList.toggle("wsc-hidden-control", !overflows);
      btn.disabled =
        !overflows ||
        (dir < 0 ? track.scrollLeft <= 2 : track.scrollLeft >= maxScroll - 2);
    });
  }

  function renderFilterBar(container, pageType, state, onChange, cfg, uiState) {
    if (!container) return;
    var config = CATEGORY_CONFIGS[pageType] || CATEGORY_CONFIGS.natural;
    var resolvedUi = uiState || {
      layout: (cfg && cfg.customization && cfg.customization.filterLayout) || "upper",
      expandedAccordions: new Set(),
      closedSections: new Set(),
      colourMode: config.defaultColourMode || "white",
      mobileOpen: false,
      upperMoreOpen: false,
      totalCount: null,
    };
    if (!resolvedUi.closedSections) resolvedUi.closedSections = new Set();
    if (!resolvedUi.colourMode) resolvedUi.colourMode = config.defaultColourMode || "white";

    var layout = resolvedUi.layout === "side" ? "side" : "upper";
    var activeCount = countActiveFilters(state);

    var mobileTrigger =
      '<button type="button" class="wsc-mobile-filter-toggle" data-wsc-mobile-toggle="1">' +
      "<span>Filter Diamonds" +
      (activeCount ? " · " + activeCount + " Active" : "") +
      "</span><span>" +
      (resolvedUi.mobileOpen ? "Hide −" : "Show +") +
      "</span></button>";

    var innerMarkup =
      layout === "side"
        ? buildSideMarkup(pageType, state, cfg, resolvedUi)
        : buildUpperMarkup(pageType, state, cfg, resolvedUi);

    var mobileSidebarFallback =
      layout === "upper"
        ? '<div class="wsc-mobile-only-side">' + buildSideMarkup(pageType, state, cfg, resolvedUi) + "</div>"
        : "";

    container.innerHTML =
      mobileTrigger +
      '<div class="wsc-filters-panel-box wsc-filters-panel-box--' +
      esc(layout) +
      (resolvedUi.mobileOpen ? " is-mobile-open" : "") +
      '">' +
      (layout === "upper"
        ? '<div class="wsc-desktop-only-upper">' + innerMarkup + "</div>" + mobileSidebarFallback
        : innerMarkup) +
      "</div>";

    wireDualAndDiscreteInteractions(container, pageType, state, onChange);

    var mobileBtn = container.querySelector("[data-wsc-mobile-toggle]");
    if (mobileBtn) {
      mobileBtn.addEventListener("click", function () {
        resolvedUi.mobileOpen = !resolvedUi.mobileOpen;
        renderFilterBar(container, pageType, state, onChange, cfg, resolvedUi);
      });
    }

    var upperMoreBtn = container.querySelector("[data-wsc-toggle-more]");
    if (upperMoreBtn) {
      upperMoreBtn.addEventListener("click", function () {
        resolvedUi.upperMoreOpen = !resolvedUi.upperMoreOpen;
        renderFilterBar(container, pageType, state, onChange, cfg, resolvedUi);
      });
    }

    container.querySelectorAll("[data-wsc-side-sec]").forEach(function (btn) {
      btn.addEventListener("click", function (e) {
        if (e.target.closest("[data-wsc-clear-field]")) return;
        var sec = btn.getAttribute("data-wsc-side-sec");
        if (resolvedUi.closedSections.has(sec)) resolvedUi.closedSections.delete(sec);
        else resolvedUi.closedSections.add(sec);
        renderFilterBar(container, pageType, state, onChange, cfg, resolvedUi);
      });
    });

    container.querySelectorAll("[data-wsc-acc]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var key = btn.getAttribute("data-wsc-acc");
        if (resolvedUi.expandedAccordions.has(key)) resolvedUi.expandedAccordions.delete(key);
        else resolvedUi.expandedAccordions.add(key);
        renderFilterBar(container, pageType, state, onChange, cfg, resolvedUi);
      });
    });

    container.querySelectorAll("[data-wsc-colour-mode]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var nextMode = btn.getAttribute("data-wsc-colour-mode");
        if (resolvedUi.colourMode === nextMode) return;
        resolvedUi.colourMode = nextMode;
        onChange({ color: "", page: 1 });
      });
    });

    var shapeTrack = container.querySelector("#wsc-up-shape-track");
    if (shapeTrack) {
      shapeTrack.addEventListener("scroll", syncShapeCarouselUi, { passive: true });
      if (typeof window.requestAnimationFrame === "function") {
        window.requestAnimationFrame(syncShapeCarouselUi);
      } else {
        syncShapeCarouselUi();
      }
      if (!shapeResizeBound) {
        shapeResizeBound = true;
        window.addEventListener("resize", syncShapeCarouselUi);
      }
    }

    container.querySelectorAll("[data-wsc-scroll-shapes]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var track = document.getElementById("wsc-up-shape-track");
        if (!track) return;
        var dir = Number(btn.getAttribute("data-wsc-scroll-shapes")) || 1;
        track.scrollBy({ left: dir * 240, behavior: "smooth" });
      });
    });

    container.querySelectorAll("[data-wsc-scroll-row-next]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var rowKey = btn.getAttribute("data-wsc-scroll-row-next");
        var rowEl = container.querySelector('[data-wsc-scroll-row="' + rowKey + '"]');
        if (rowEl) rowEl.scrollBy({ left: 120, behavior: "smooth" });
      });
    });

    container.querySelectorAll("[data-wsc-shape]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var s = btn.getAttribute("data-wsc-shape");
        onChange({ shape: toggleCsvToken(state.shape, s), page: 1 });
      });
    });

    container.querySelectorAll("[data-wsc-multi]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var field = btn.getAttribute("data-wsc-multi");
        var val = btn.getAttribute("data-wsc-val");
        var patch = { page: 1 };
        patch[field] = toggleCsvToken(state[field], val);
        onChange(patch);
      });
    });

    container.querySelectorAll("[data-wsc-clear-field]").forEach(function (btn) {
      btn.addEventListener("click", function (e) {
        e.stopPropagation();
        var field = btn.getAttribute("data-wsc-clear-field");
        var patch = { page: 1 };
        patch[field] = "";
        onChange(patch);
      });
    });

    container.querySelectorAll("[data-wsc-price-preset]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var parts = btn.getAttribute("data-wsc-price-preset").split(":");
        var isSame =
          String(state.minPrice || "") === parts[0] && String(state.maxPrice || "") === parts[1];
        onChange({
          minPrice: isSame ? "" : parts[0],
          maxPrice: isSame ? "" : parts[1],
          page: 1,
        });
      });
    });

    container.querySelectorAll("[data-wsc-carat-preset]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var parts = btn.getAttribute("data-wsc-carat-preset").split(":");
        var isSame =
          String(state.minCarat || "") === parts[0] && String(state.maxCarat || "") === parts[1];
        onChange({
          minCarat: isSame ? "" : parts[0],
          maxCarat: isSame ? "" : parts[1],
          page: 1,
        });
      });
    });

    container.querySelectorAll("[data-wsc-num]").forEach(function (input) {
      input.addEventListener("focus", function () {
        if (input.type === "text" && input.value.indexOf(",") !== -1) {
          input.value = input.value.replace(/,/g, "");
        }
      });
      input.addEventListener("change", function () {
        var field = input.getAttribute("data-wsc-num");
        var boundWrap =
          container.querySelector('[data-wsc-min-field="' + field + '"]') ||
          container.querySelector('[data-wsc-max-field="' + field + '"]');
        var minB = boundWrap ? Number(boundWrap.getAttribute("data-wsc-min-bound")) : null;
        var maxB = boundWrap ? Number(boundWrap.getAttribute("data-wsc-max-bound")) : null;
        var patch = { page: 1 };
        patch[field] = parseRangeInputVal(field, input.value, minB, maxB);
        onChange(patch);
      });
    });

    container.querySelectorAll("[data-wsc-apply]").forEach(function (applyBtn) {
      applyBtn.addEventListener("click", function () {
        resolvedUi.mobileOpen = false;
        onChange({ page: 1 }, { closeMobile: true, scrollResults: true });
      });
    });

    container.querySelectorAll("[data-wsc-reset]").forEach(function (resetBtn) {
      resetBtn.addEventListener("click", function () {
        onChange(
          {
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
            page: 1,
          },
          { toast: "All diamond filters reset" }
        );
      });
    });
  }

  window.WscDiamondFilters = {
    CATEGORY_CONFIGS: CATEGORY_CONFIGS,
    COMMON_SHAPES: COMMON_SHAPES,
    esc: esc,
    getShapeSvg: getShapeSvg,
    getFacetedDiamondSvg: getFacetedDiamondSvg,
    resolveFilterSpec: resolveFilterSpec,
    renderCategoryTabs: renderCategoryTabs,
    renderFilterBar: renderFilterBar,
  };
})();
