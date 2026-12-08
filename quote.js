/* R&D Machine LLC – instant CNC estimate.
 * The customer's STEP/STL file is read in their own browser and never uploaded.
 * Only the measurements (size, volume, surface area, face count) are used and,
 * if they ask for a firm quote, emailed along with their contact details.
 * Edit the numbers in PRICING to change how jobs are priced.
 */
(function () {
  "use strict";

  // ---------------- Pricing (edit these) ----------------
  var PRICING = {
    shopRate: 150,            // $/hr
    minimumOrder: 500,        // $ per order
    loadMinutes: 3,           // load/unload/deburr per part
    minCycleMinutes: 5,       // shortest cycle we'll ever price
    stockAllowanceMm: 3,      // extra stock per side
    materialMarkup: 1.3,      // saw cut, scrap, handling
    leadDays: 10,             // business days, standard
    finishLeadDays: 5,        // extra days when finishing is chosen
    maxEnvelopeIn: [20, 14, 12], // largest part we quote online (sorted L,W,H)
    complexity: [             // picked by number of CAD faces
      { name: "Simple",  maxFaces: 30,       setup: 300,  timeFactor: 1.0 },
      { name: "Medium",  maxFaces: 120,      setup: 750,  timeFactor: 1.25 },
      { name: "Complex", maxFaces: Infinity, setup: 1500, timeFactor: 1.6 }
    ],
    qtyBreaks: [ { qty: 100, factor: 0.9 }, { qty: 25, factor: 0.95 } ],
    // density lb/in³, $/lb stock, removal rate in³/min, finishing min per in² of surface
    materials: {
      al6061: { name: "Aluminum 6061-T6",  density: 0.0975, perLb: 5,  mrr: 3.0,  finish: 0.02,  aluminum: true },
      al7075: { name: "Aluminum 7075-T6",  density: 0.101,  perLb: 9,  mrr: 2.5,  finish: 0.02,  aluminum: true },
      ss304:  { name: "Stainless 304",     density: 0.289,  perLb: 6,  mrr: 0.5,  finish: 0.05 },
      ss316:  { name: "Stainless 316",     density: 0.289,  perLb: 7,  mrr: 0.45, finish: 0.05 },
      st4140: { name: "Steel 4140",        density: 0.284,  perLb: 3.5, mrr: 0.7, finish: 0.04 },
      ti64:   { name: "Titanium 6Al-4V",   density: 0.16,   perLb: 35, mrr: 0.2,  finish: 0.08 },
      delrin: { name: "Delrin (acetal)",   density: 0.051,  perLb: 8,  mrr: 4.0,  finish: 0.015 }
    },
    // plater cost: lot charge + $ per in² of surface; we add finishMarkup
    finishes: {
      none:   { name: "As machined",              lot: 0,   perIn2: 0 },
      bead:   { name: "Bead blast",               lot: 50,  perIn2: 0.03 },
      anoII:  { name: "Anodize Type II (color)",  lot: 175, perIn2: 0.12, aluminumOnly: true },
      anoIII: { name: "Anodize Type III (hard)",  lot: 250, perIn2: 0.25, aluminumOnly: true }
    },
    finishMarkup: 1.25
  };

  var OCCT_URL = "https://cdn.jsdelivr.net/npm/occt-import-js@0.0.23/dist/";
  var MM3_PER_IN3 = 16387.064, MM2_PER_IN2 = 645.16, MM_PER_IN = 25.4;

  // ---------------- Geometry ----------------
  function measureMeshes(meshes) {
    var vol = 0, area = 0, faces = 0;
    var min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    meshes.forEach(function (m) {
      var p = m.position, idx = m.index;
      for (var i = 0; i < p.length; i += 3) {
        for (var k = 0; k < 3; k++) { if (p[i + k] < min[k]) min[k] = p[i + k]; if (p[i + k] > max[k]) max[k] = p[i + k]; }
      }
      var n = idx ? idx.length : p.length / 3;
      for (var t = 0; t < n; t += 3) {
        var a = (idx ? idx[t] : t) * 3, b = (idx ? idx[t + 1] : t + 1) * 3, c = (idx ? idx[t + 2] : t + 2) * 3;
        var ax = p[a], ay = p[a + 1], az = p[a + 2], bx = p[b], by = p[b + 1], bz = p[b + 2], cx = p[c], cy = p[c + 1], cz = p[c + 2];
        vol += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
        var ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az;
        var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        area += Math.sqrt(nx * nx + ny * ny + nz * nz) / 2;
      }
      faces += m.faces || 0;
    });
    return { size: [max[0] - min[0], max[1] - min[1], max[2] - min[2]], volume: Math.abs(vol), area: area, faces: faces, bodies: meshes.length };
  }

  function parseSTL(buf) {
    var dv = new DataView(buf);
    var count = buf.byteLength >= 84 ? dv.getUint32(80, true) : 0;
    var pos = [];
    if (buf.byteLength === 84 + count * 50) {
      for (var i = 0; i < count; i++) {
        var o = 84 + i * 50 + 12;
        for (var j = 0; j < 9; j++) pos.push(dv.getFloat32(o + j * 4, true));
      }
    } else {
      var txt = new TextDecoder().decode(buf), re = /vertex\s+(\S+)\s+(\S+)\s+(\S+)/g, mt;
      while ((mt = re.exec(txt))) pos.push(+mt[1], +mt[2], +mt[3]);
    }
    if (!pos.length) throw new Error("Couldn't read that STL file.");
    return [{ position: pos, index: null, faces: 0 }];
  }

  var occtPromise = null;
  function loadOcct() {
    if (occtPromise) return occtPromise;
    occtPromise = new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = OCCT_URL + "occt-import-js.js";
      s.onload = function () {
        window.occtimportjs({ locateFile: function (f) { return OCCT_URL + f; } }).then(resolve, reject);
      };
      s.onerror = function () { reject(new Error("Couldn't load the STEP reader. Check your connection and try again.")); };
      document.head.appendChild(s);
    });
    return occtPromise;
  }

  function readFile(file) {
    return file.arrayBuffer().then(function (buf) {
      var ext = file.name.split(".").pop().toLowerCase();
      if (ext === "stl") return { meshes: parseSTL(buf), units: "stl" };
      if (ext !== "step" && ext !== "stp") throw new Error("Please use a STEP (.step / .stp) or STL file.");
      return loadOcct().then(function (occt) {
        var r = occt.ReadStepFile(new Uint8Array(buf), { linearUnit: "millimeter", linearDeflectionType: "bounding_box_ratio", linearDeflection: 0.001, angularDeflection: 0.5 });
        if (!r.success || !r.meshes.length) throw new Error("Couldn't read that STEP file. Try exporting it again as STEP AP214 or AP242.");
        return {
          units: "mm",
          meshes: r.meshes.map(function (m) {
            return { position: m.attributes.position.array, index: m.index ? m.index.array : null, faces: (m.brep_faces || []).length };
          })
        };
      });
    });
  }

  // ---------------- Pricing ----------------
  function estimate(geo, matKey, finKey, qty) {
    var P = PRICING, mat = P.materials[matKey], fin = P.finishes[finKey];
    var dimsIn = geo.size.map(function (d) { return d / MM_PER_IN; });
    var stockIn = geo.size.map(function (d) { return (d + 2 * P.stockAllowanceMm) / MM_PER_IN; });
    var stockVol = stockIn[0] * stockIn[1] * stockIn[2];
    var partVol = geo.volume / MM3_PER_IN3, areaIn2 = geo.area / MM2_PER_IN2;
    var removed = Math.max(stockVol - partVol, 0);
    var tier = P.complexity.filter(function (c) { return geo.faces <= c.maxFaces; })[0];
    if (!geo.faces) tier = partVol / stockVol > 0.6 ? P.complexity[0] : P.complexity[1]; // STL: no face data
    var cycle = Math.max((removed / mat.mrr + areaIn2 * mat.finish) * tier.timeFactor, P.minCycleMinutes) + P.loadMinutes;
    var run = cycle / 60 * P.shopRate;
    var brk = P.qtyBreaks.filter(function (b) { return qty >= b.qty; })[0];
    run *= brk ? brk.factor : 1;
    var material = Math.max(stockVol * mat.density * mat.perLb * P.materialMarkup, 5);
    var finishing = fin.lot ? (fin.lot + fin.perIn2 * areaIn2 * qty) * P.finishMarkup : 0;
    var subtotal = tier.setup + qty * (run + material) + finishing;
    var total = Math.max(subtotal, P.minimumOrder);
    var sorted = dimsIn.slice().sort(function (a, b) { return b - a; });
    var tooBig = sorted.some(function (d, i) { return d > P.maxEnvelopeIn[i]; });
    return {
      dimsIn: dimsIn, partVol: partVol, areaIn2: areaIn2, removed: removed, tier: tier, cycle: cycle,
      setup: tier.setup, runEach: run, materialEach: material, finishing: finishing,
      total: total, each: total / qty, minApplied: subtotal < P.minimumOrder, tooBig: tooBig,
      leadDays: P.leadDays + (fin.lot ? P.finishLeadDays : 0)
    };
  }

  // ---------------- UI ----------------
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var money = function (n) { return "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  var f2 = function (n) { return n.toFixed(2); };

  function mount(app) {
    var action = app.getAttribute("data-action"), email = app.getAttribute("data-email");
    var matOpts = Object.keys(PRICING.materials).map(function (k) { return '<option value="' + k + '">' + PRICING.materials[k].name + "</option>"; }).join("");
    var finOpts = Object.keys(PRICING.finishes).map(function (k) { return '<option value="' + k + '">' + PRICING.finishes[k].name + "</option>"; }).join("");
    app.innerHTML =
      '<style>' +
      '.q-card{max-width:760px;margin:0 auto;padding:32px 28px;border-radius:16px;background:rgba(123,97,255,.10);border:1px solid rgba(156,136,255,.35);text-align:center}' +
      '.q-drop{display:block;border:2px dashed transparent;border-radius:12px;padding:6px;cursor:pointer;transition:.15s}.q-drop.over{border-color:var(--accent2);background:rgba(123,97,255,.12)}' +
      '.q-upload{display:flex;align-items:center;justify-content:center;gap:12px;width:100%;max-width:560px;margin:0 auto;padding:20px 24px;border-radius:10px;background:var(--accent);color:#fff;font-size:clamp(1.25rem,3.4vw,1.7rem);font-weight:600;box-shadow:0 6px 24px rgba(123,97,255,.35)}' +
      '.q-drop:hover .q-upload{background:var(--accent2)}.q-upload svg{width:1.1em;height:1.1em;flex:none}' +
      '.q-formats{display:block;margin-top:16px;color:var(--text);opacity:.85;font-size:15px;letter-spacing:.3px}' +
      '.q-lock{margin:18px 0 0;color:var(--text);font-size:15px}' +
      '.q-badges{display:flex;flex-wrap:wrap;justify-content:center;gap:10px 22px;margin-top:22px;font-size:15px;color:var(--text)}.q-badges span::before{content:"\\2713";display:inline-grid;place-items:center;width:20px;height:20px;margin-right:7px;border-radius:50%;background:#2fbf71;color:#fff;font-size:12px;font-weight:700}' +
      '#q-status{text-align:center}#q-body{text-align:left}' +
      '.q-grid{display:grid;grid-template-columns:1fr 1fr;gap:32px;margin-top:28px}.q-opts label{display:block;margin-bottom:14px;color:var(--muted);font-size:15px}' +
      '.q-opts select,.q-opts input{display:block;width:100%;margin-top:6px;padding:10px;background:var(--bg);border:1px solid var(--line);border-radius:6px;color:var(--text);font:inherit}' +
      '.q-price{font-size:2.4rem;font-weight:700;color:var(--accent2);margin:4px 0}.q-table{width:100%;border-collapse:collapse;font-size:15px}' +
      '.q-table td{padding:6px 0;border-bottom:1px solid var(--line)}.q-table td:last-child{text-align:right}.q-muted{color:var(--muted);font-size:14px}' +
      '.q-err{color:#ff8a8a}.q-hidden{display:none}@media(max-width:900px){.q-grid{grid-template-columns:1fr}}' +
      '</style>' +
      '<div class="q-card"><label class="q-drop" id="q-drop"><input type="file" id="q-file" accept=".step,.stp,.stl" hidden>' +
      '<span class="q-upload"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3M7 8l5-5 5 5"/><path d="M4 14v5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5"/></svg>Get an Instant Quote</span>' +
      '<span class="q-formats">STEP &bull; STP &bull; STL files &nbsp;·&nbsp; tap to choose or drag &amp; drop</span></label>' +
      '<p class="q-lock">🔒 Your file never leaves your computer. It\'s read in your browser, not uploaded.</p>' +
      '<div class="q-badges"><span>ITAR Registered</span><span>CMMC Level 1</span><span>5-Axis CNC</span><span>Murrieta, CA</span></div></div>' +
      '<p id="q-status" class="q-muted"></p>' +
      '<div id="q-body" class="q-hidden"><div class="q-grid"><div class="q-opts">' +
      '<h3 id="q-name"></h3><p id="q-dims" class="q-muted"></p>' +
      '<label id="q-units-wrap" class="q-hidden">STL units<select id="q-units"><option value="mm">Millimeters</option><option value="in">Inches</option></select></label>' +
      '<label>Material<select id="q-mat">' + matOpts + '</select></label>' +
      '<label>Finish<select id="q-fin">' + finOpts + '</select></label>' +
      '<label>Quantity<input id="q-qty" type="number" min="1" value="1"></label>' +
      '</div><div><p class="q-muted">Estimated total</p><div class="q-price" id="q-total"></div><p id="q-each" class="q-muted"></p>' +
      '<table class="q-table" id="q-break"></table><p id="q-note" class="q-muted"></p></div></div>' +
      '<div class="card" style="margin-top:28px"><h3>Get a firm quote</h3>' +
      '<p class="q-muted">This is an estimate. Send it to us and we\'ll review the part and confirm price and lead time, usually within one business day. Please email your STEP file and drawing to <a href="mailto:' + email + '">' + email + '</a> (for export-controlled/ITAR data, contact us first and we\'ll arrange a secure transfer).</p>' +
      '<form class="form" id="q-form" action="' + action + '" method="POST"><input type="hidden" name="_subject" value="Instant quote request – rdm-cnc.com"><input type="hidden" name="estimate_details" id="q-details">' +
      '<div class="cols2"><label>Name<input name="name" required></label><label>Email<input name="email" type="email" required></label>' +
      '<label>Company<input name="company"></label><label>Phone<input name="phone" type="tel"></label></div>' +
      '<label>Tolerances, threads, notes<textarea name="notes" rows="3"></textarea></label>' +
      '<button class="btn" type="submit">Request Firm Quote</button></form></div></div>';

    var geo = null, raw = null, fileName = "";
    var drop = $("#q-drop", app), input = $("#q-file", app), status = $("#q-status", app);

    function setStatus(t, err) { status.textContent = t; status.className = err ? "q-err" : "q-muted"; }

    function handle(file) {
      if (!file) return;
      fileName = file.name;
      setStatus("Reading " + file.name + "…" + (/\.stl$/i.test(file.name) ? "" : " (first time takes a few seconds)"));
      readFile(file).then(function (res) {
        raw = res;
        $("#q-units-wrap", app).classList.toggle("q-hidden", res.units !== "stl");
        recompute();
        setStatus("");
        $("#q-body", app).classList.remove("q-hidden");
      }).catch(function (e) { setStatus(e.message || String(e), true); });
    }

    function recompute() {
      if (!raw) return;
      var scale = raw.units === "stl" && $("#q-units", app).value === "in" ? MM_PER_IN : 1;
      var meshes = scale === 1 ? raw.meshes : raw.meshes.map(function (m) { return { position: Array.prototype.map.call(m.position, function (v) { return v * scale; }), index: m.index, faces: m.faces }; });
      geo = measureMeshes(meshes);
      var matKey = $("#q-mat", app).value, finSel = $("#q-fin", app);
      var mat = PRICING.materials[matKey];
      Array.prototype.forEach.call(finSel.options, function (o) {
        o.disabled = !!(PRICING.finishes[o.value].aluminumOnly && !mat.aluminum);
      });
      if (finSel.selectedOptions[0].disabled) finSel.value = "none";
      var qty = Math.max(1, Math.floor(+$("#q-qty", app).value || 1));
      var r = estimate(geo, matKey, finSel.value, qty);
      $("#q-name", app).textContent = fileName;
      $("#q-dims", app).textContent = r.dimsIn.map(f2).join(" × ") + " in  ·  " + f2(r.partVol) + " in³  ·  " + r.tier.name + " part" + (geo.bodies > 1 ? "  ·  ⚠ file has " + geo.bodies + " bodies; quote each part separately for best accuracy" : "");
      if (r.tooBig) {
        $("#q-total", app).textContent = "Call us";
        $("#q-each", app).textContent = "This part is larger than we quote online. Request a firm quote below.";
        $("#q-break", app).innerHTML = ""; $("#q-note", app).textContent = "";
      } else {
        $("#q-total", app).textContent = money(r.total);
        $("#q-each", app).textContent = money(r.each) + " each × " + qty + "  ·  ships in about " + r.leadDays + " business days";
        $("#q-break", app).innerHTML =
          "<tr><td>Setup &amp; programming (one time)</td><td>" + money(r.setup) + "</td></tr>" +
          "<tr><td>Machining (" + Math.round(r.cycle) + " min/part)</td><td>" + money(r.runEach * qty) + "</td></tr>" +
          "<tr><td>Material (" + mat.name + ")</td><td>" + money(r.materialEach * qty) + "</td></tr>" +
          (r.finishing ? "<tr><td>" + PRICING.finishes[finSel.value].name + "</td><td>" + money(r.finishing) + "</td></tr>" : "");
        $("#q-note", app).textContent = (r.minApplied ? "Includes our " + money(PRICING.minimumOrder) + " minimum order. " : "") +
          "Estimate assumes standard tolerances (±0.005\") and no special threads or inspection. Final price confirmed after review.";
      }
      $("#q-details", app).value = [
        "File: " + fileName,
        "Size (in): " + r.dimsIn.map(f2).join(" x "),
        "Part volume (in3): " + f2(r.partVol) + " | Surface area (in2): " + f2(r.areaIn2) + " | CAD faces: " + geo.faces + " | Bodies: " + geo.bodies,
        "Complexity: " + r.tier.name + " | Est. cycle: " + Math.round(r.cycle) + " min",
        "Material: " + mat.name + " | Finish: " + PRICING.finishes[finSel.value].name + " | Qty: " + qty,
        "Estimate: " + (r.tooBig ? "over online size limit" : money(r.total) + " total (" + money(r.each) + " each)")
      ].join("\n");
    }

    input.addEventListener("change", function () { handle(input.files[0]); });
    ["dragover", "dragenter"].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add("over"); }); });
    ["dragleave", "drop"].forEach(function (ev) { drop.addEventListener(ev, function () { drop.classList.remove("over"); }); });
    drop.addEventListener("drop", function (e) { e.preventDefault(); handle(e.dataTransfer.files[0]); });
    ["q-mat", "q-fin", "q-qty", "q-units"].forEach(function (id) { $("#" + id, app).addEventListener("input", recompute); });
  }

  // exposed for testing
  window.RDMQuote = { PRICING: PRICING, measureMeshes: measureMeshes, estimate: estimate, parseSTL: parseSTL };
  var app = document.getElementById("quote-app");
  if (app) mount(app);
})();
