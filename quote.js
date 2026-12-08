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
      if (ext !== "step" && ext !== "stp") throw new Error(file.name + ": please use a STEP (.step / .stp) or STL file.");
      return loadOcct().then(function (occt) {
        var r = occt.ReadStepFile(new Uint8Array(buf), { linearUnit: "millimeter", linearDeflectionType: "bounding_box_ratio", linearDeflection: 0.001, angularDeflection: 0.5 });
        if (!r.success || !r.meshes.length) throw new Error(file.name + ": couldn't read that STEP file. Try exporting it again as STEP AP214 or AP242.");
        return {
          units: "mm",
          meshes: r.meshes.map(function (m) {
            return { name: m.name || "", position: m.attributes.position.array, index: m.index ? m.index.array : null, faces: (m.brep_faces || []).length };
          })
        };
      });
    });
  }

  // Split a file into parts: one per solid body, identical bodies grouped together.
  function splitParts(fileName, res) {
    if (res.units === "stl" || res.meshes.length === 1) return [{ name: fileName, meshes: res.meshes, units: res.units, count: 1 }];
    var groups = [], byKey = {};
    res.meshes.forEach(function (m) {
      var g = measureMeshes([m]);
      var key = [Math.round(g.volume), Math.round(g.area)].concat(g.size.slice().sort(function (a, b) { return a - b; }).map(function (d) { return Math.round(d * 10); })).join("|");
      if (byKey[key]) { byKey[key].count++; return; }
      byKey[key] = { meshes: [m], units: res.units, count: 1, label: m.name };
      groups.push(byKey[key]);
    });
    if (groups.length === 1) { groups[0].name = fileName; return groups; }
    groups.forEach(function (g, i) { g.name = fileName + " – " + (g.label || "part " + (i + 1)); });
    return groups;
  }

  // ---------------- Pricing ----------------
  // One part line. Finishing lot charges are added once per finish type at the order level.
  function estimatePart(geo, matKey, finKey, qty) {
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
    var finishing = fin.lot ? fin.perIn2 * areaIn2 * qty * P.finishMarkup : 0;
    var subtotal = tier.setup + qty * (run + material) + finishing;
    var sorted = dimsIn.slice().sort(function (a, b) { return b - a; });
    var tooBig = sorted.some(function (d, i) { return d > P.maxEnvelopeIn[i]; });
    return {
      dimsIn: dimsIn, partVol: partVol, areaIn2: areaIn2, removed: removed, tier: tier, cycle: cycle,
      setup: tier.setup, runEach: run, materialEach: material, finishing: finishing,
      subtotal: subtotal, each: subtotal / qty, tooBig: tooBig, finKey: finKey,
      leadDays: P.leadDays + (fin.lot ? P.finishLeadDays : 0)
    };
  }

  function estimateOrder(lines) {
    var P = PRICING, priced = lines.filter(function (r) { return !r.tooBig; });
    var parts = priced.reduce(function (s, r) { return s + r.subtotal; }, 0);
    var lots = {};
    priced.forEach(function (r) { var f = P.finishes[r.finKey]; if (f.lot) lots[r.finKey] = f.lot * P.finishMarkup; });
    var lotTotal = Object.keys(lots).reduce(function (s, k) { return s + lots[k]; }, 0);
    var subtotal = parts + lotTotal;
    var total = priced.length ? Math.max(subtotal, P.minimumOrder) : 0;
    return {
      parts: parts, lots: lots, lotTotal: lotTotal, total: total, minAdj: total - subtotal,
      leadDays: priced.reduce(function (m, r) { return Math.max(m, r.leadDays); }, 0),
      unpriced: lines.length - priced.length
    };
  }

  // Single-part convenience (kept for testing).
  function estimate(geo, matKey, finKey, qty) {
    var r = estimatePart(geo, matKey, finKey, qty), o = estimateOrder([r]);
    r.total = o.total; r.minApplied = o.minAdj > 0; return r;
  }

  // ---------------- UI ----------------
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var money = function (n) { return "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  var f2 = function (n) { return n.toFixed(2); };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var MAX_PARTS = 25, MAX_PRINTS = 10, MAX_PRINT_MB = 25;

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
      '#q-status{text-align:center}#q-body{text-align:left;max-width:980px;margin:28px auto 0}' +
      '.q-part{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:18px 20px;margin-bottom:14px}' +
      '.q-part-head{display:flex;justify-content:space-between;gap:12px;align-items:flex-start}.q-part-head h3{margin:0 0 4px;font-size:1.1rem;word-break:break-word}' +
      '.q-x{background:none;border:1px solid var(--line);color:var(--muted);border-radius:6px;width:32px;height:32px;flex:none;cursor:pointer;font-size:18px;line-height:1}.q-x:hover{color:#ff8a8a;border-color:#ff8a8a}' +
      '.q-opts{display:grid;grid-template-columns:2fr 2fr 1fr;gap:12px;margin-top:12px}.q-opts.stl{grid-template-columns:2fr 2fr 1fr 1.3fr}' +
      '.q-opts label{display:block;color:var(--muted);font-size:14px}' +
      '.q-opts select,.q-opts input{display:block;width:100%;margin-top:5px;padding:10px;background:var(--bg);border:1px solid var(--line);border-radius:6px;color:var(--text);font:inherit}' +
      '.q-line{display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:6px;margin-top:12px;padding-top:12px;border-top:1px solid var(--line)}.q-line strong{font-size:1.25rem;color:var(--accent2)}' +
      '.q-add{display:block;text-align:center;padding:14px;border:2px dashed var(--line);border-radius:12px;color:var(--accent2);font-weight:600;cursor:pointer;margin-bottom:22px}.q-add:hover{border-color:var(--accent)}' +
      '.q-sum{background:var(--card);border:1px solid rgba(156,136,255,.35);border-radius:12px;padding:20px 22px}' +
      '.q-price{font-size:2.4rem;font-weight:700;color:var(--accent2);margin:2px 0}.q-table{width:100%;border-collapse:collapse;font-size:15px;margin-top:8px}' +
      '.q-table td{padding:6px 0;border-bottom:1px solid var(--line)}.q-table td:last-child{text-align:right}.q-muted{color:var(--muted);font-size:14px}' +
      '.q-print{display:flex;align-items:center;flex-wrap:wrap;gap:8px 12px;margin-top:12px;font-size:14px;color:var(--muted)}.q-print input{font-size:14px;color:var(--text);max-width:100%}.q-print.off{opacity:.45}' +
      '.q-itar{display:flex;gap:12px;align-items:flex-start;background:var(--card);border:1px solid var(--line);border-left:4px solid #e0a43a;border-radius:10px;padding:14px 16px;margin-bottom:16px;cursor:pointer;font-size:15px}.q-itar input{width:20px;height:20px;margin-top:2px;flex:none;accent-color:#e0a43a}' +
      '.q-itar-note{background:rgba(224,164,58,.12);border:1px solid rgba(224,164,58,.5);border-radius:10px;padding:12px 16px;margin:-6px 0 16px;font-size:14px}' +
      '.q-err{color:#ff8a8a}.q-hidden{display:none}@media(max-width:700px){.q-opts,.q-opts.stl{grid-template-columns:1fr 1fr}}' +
      '</style>' +
      '<div class="q-card"><label class="q-drop" id="q-drop"><input type="file" id="q-file" accept=".step,.stp,.stl" multiple hidden>' +
      '<span class="q-upload"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3M7 8l5-5 5 5"/><path d="M4 14v5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5"/></svg>Get an Instant Quote</span>' +
      '<span class="q-formats">STEP &bull; STP &bull; STL files &nbsp;·&nbsp; one or many parts &nbsp;·&nbsp; tap to choose or drag &amp; drop</span></label>' +
      '<p class="q-lock">🔒 Your 3D models never leave your computer. They\'re read in your browser, not uploaded.</p>' +
      '<div class="q-badges"><span>ITAR Registered</span><span>CMMC Level 1</span><span>5-Axis CNC</span><span>Murrieta, CA</span></div></div>' +
      '<p id="q-status" class="q-muted"></p>' +
      '<div id="q-body" class="q-hidden">' +
      '<h2 id="q-count" style="margin-bottom:14px"></h2>' +
      '<label class="q-itar"><input type="checkbox" id="q-itar" name="export_controlled" value="YES - ITAR/EAR controlled" form="q-form"><span><strong>This order includes export-controlled (ITAR/EAR) parts or drawings.</strong><br><span class="q-muted">Check this before attaching anything. Your instant price still works because your 3D models stay on your computer.</span></span></label>' +
      '<div id="q-itar-note" class="q-itar-note q-hidden">Export-controlled: <strong>do not attach drawings here.</strong> Print uploads are turned off. Submit your request below and we\'ll contact you to arrange a secure transfer of your technical data.</div>' +
      '<div id="q-parts"></div>' +
      '<label class="q-add" for="q-file">+ Add more parts</label>' +
      '<div class="q-sum"><p class="q-muted" style="margin:0">Estimated order total</p><div class="q-price" id="q-total"></div><p id="q-lead" class="q-muted" style="margin:0"></p>' +
      '<table class="q-table" id="q-break"></table><p id="q-note" class="q-muted"></p></div>' +
      '<div class="card" style="margin-top:28px"><h3>Get a firm quote</h3>' +
      '<p class="q-muted">This is an estimate. Send it to us and we\'ll review your parts and confirm price and lead time, usually within one business day. Prints you attached above are sent with this request. We\'ll follow up for your STEP files, or you can email them to <a href="mailto:' + email + '">' + email + '</a> (not for export-controlled data).</p>' +
      '<form class="form" id="q-form" action="' + action + '" method="POST" enctype="multipart/form-data"><input type="hidden" name="_subject" id="q-subject" value="Instant quote request – rdm-cnc.com"><input type="hidden" name="estimate_details" id="q-details">' +
      '<div class="cols2"><label>Name<input name="name" required></label><label>Email<input name="email" type="email" required></label>' +
      '<label>Company<input name="company"></label><label>Phone<input name="phone" type="tel"></label></div>' +
      '<label>Tolerances, threads, notes<textarea name="notes" rows="3"></textarea></label>' +
      '<button class="btn" type="submit">Request Firm Quote</button></form></div></div>';

    var parts = [], nextId = 1, busy = Promise.resolve();
    var drop = $("#q-drop", app), input = $("#q-file", app), status = $("#q-status", app), list = $("#q-parts", app);

    function setStatus(t, err) { status.textContent = t; status.className = err ? "q-err" : "q-muted"; }

    function itarOn() { return $("#q-itar", app).checked; }
    function applyItar(el) {
      var on = itarOn(), f = el.querySelector(".q-printfile");
      if (on) f.value = "";
      f.disabled = on;
      el.querySelector(".q-print").classList.toggle("off", on);
    }

    function addPart(p) {
      p.id = nextId++;
      var el = document.createElement("div");
      el.className = "q-part";
      el.innerHTML =
        '<div class="q-part-head"><div><h3>' + esc(p.name) + '</h3><p class="q-muted q-dims" style="margin:0"></p></div>' +
        '<button type="button" class="q-x" title="Remove this part" aria-label="Remove ' + esc(p.name) + '">×</button></div>' +
        '<div class="q-opts' + (p.units === "stl" ? " stl" : "") + '">' +
        '<label>Material<select class="q-mat">' + matOpts + '</select></label>' +
        '<label>Finish<select class="q-fin">' + finOpts + '</select></label>' +
        '<label>Quantity<input class="q-qty" type="number" min="1" value="' + p.count + '"></label>' +
        (p.units === "stl" ? '<label>File units<select class="q-units"><option value="mm">Millimeters</option><option value="in">Inches</option></select></label>' : "") +
        '</div><label class="q-print"><span>📄 Print / drawing (PDF, optional):</span><input type="file" class="q-printfile" form="q-form" name="print_part_' + p.id + '" accept=".pdf,.png,.jpg,.jpeg"></label>' +
        '<div class="q-line"><span class="q-muted q-each"></span><strong class="q-sub"></strong></div>';
      p.el = el;
      applyItar(el);
      el.querySelector(".q-printfile").addEventListener("change", function () {
        var f = this.files[0];
        if (f && f.size > MAX_PRINT_MB * 1048576) { alert(f.name + " is over " + MAX_PRINT_MB + " MB. Please email it instead."); this.value = ""; }
        recompute();
      });
      el.querySelector(".q-x").addEventListener("click", function () {
        parts = parts.filter(function (x) { return x !== p; }); el.remove(); recompute();
      });
      Array.prototype.forEach.call(el.querySelectorAll("select,input"), function (c) { c.addEventListener("input", recompute); });
      list.appendChild(el);
      parts.push(p);
    }

    function handleFiles(files) {
      files = Array.prototype.slice.call(files || []);
      if (!files.length) return;
      busy = busy.then(function () {
        var errors = [];
        return files.reduce(function (chain, file, i) {
          return chain.then(function () {
            if (parts.length >= MAX_PARTS) { errors.push("Online quotes are limited to " + MAX_PARTS + " parts. Email us for larger orders."); return; }
            setStatus("Reading " + file.name + (files.length > 1 ? " (" + (i + 1) + " of " + files.length + ")" : "") + "…" + (/\.stl$/i.test(file.name) ? "" : " (first file takes a few seconds)"));
            return readFile(file).then(function (res) {
              splitParts(file.name, res).forEach(function (p) { if (parts.length < MAX_PARTS) addPart(p); });
            }).catch(function (e) { errors.push(e.message || String(e)); });
          });
        }, Promise.resolve()).then(function () {
          recompute();
          setStatus(errors.filter(function (e, i, a) { return a.indexOf(e) === i; }).join(" "), errors.length > 0);
          if (parts.length) { $("#q-body", app).classList.remove("q-hidden"); }
        });
      });
    }

    function recompute() {
      $("#q-body", app).classList.toggle("q-hidden", !parts.length);
      if (!parts.length) { $("#q-details", app).value = ""; return; }
      var lines = parts.map(function (p) {
        var el = p.el, unitsSel = el.querySelector(".q-units");
        var scale = unitsSel && unitsSel.value === "in" ? MM_PER_IN : 1;
        var meshes = scale === 1 ? p.meshes : p.meshes.map(function (m) { return { position: Array.prototype.map.call(m.position, function (v) { return v * scale; }), index: m.index, faces: m.faces }; });
        var geo = measureMeshes(meshes);
        var matKey = el.querySelector(".q-mat").value, finSel = el.querySelector(".q-fin");
        var mat = PRICING.materials[matKey];
        Array.prototype.forEach.call(finSel.options, function (o) { o.disabled = !!(PRICING.finishes[o.value].aluminumOnly && !mat.aluminum); });
        if (finSel.selectedOptions[0].disabled) finSel.value = "none";
        var qty = Math.max(1, Math.floor(+el.querySelector(".q-qty").value || 1));
        var r = estimatePart(geo, matKey, finSel.value, qty);
        r.p = p; r.geo = geo; r.qty = qty; r.mat = mat;
        el.querySelector(".q-dims").textContent = r.dimsIn.map(f2).join(" × ") + " in  ·  " + f2(r.partVol) + " in³  ·  " + r.tier.name + " part";
        if (r.tooBig) {
          el.querySelector(".q-each").textContent = "Larger than we quote online. We'll price this one by hand.";
          el.querySelector(".q-sub").textContent = "Call us";
        } else {
          el.querySelector(".q-each").textContent = money(r.each) + " each × " + qty;
          el.querySelector(".q-sub").textContent = money(r.subtotal);
        }
        return r;
      });
      var o = estimateOrder(lines);
      var n = parts.length;
      $("#q-count", app).textContent = "Your parts (" + n + ")";
      $("#q-total", app).textContent = o.total ? money(o.total) + (o.unpriced ? " +" : "") : "Call us";
      $("#q-lead", app).textContent = o.leadDays ? "Ships in about " + o.leadDays + " business days" : "";
      var rows = "<tr><td>Parts (" + lines.filter(function (r) { return !r.tooBig; }).length + " line" + (lines.length === 1 ? "" : "s") + ", includes setup &amp; material)</td><td>" + money(o.parts) + "</td></tr>";
      Object.keys(o.lots).forEach(function (k) { rows += "<tr><td>" + PRICING.finishes[k].name + " batch charge</td><td>" + money(o.lots[k]) + "</td></tr>"; });
      if (o.minAdj > 0.005) rows += "<tr><td>Minimum order adjustment</td><td>" + money(o.minAdj) + "</td></tr>";
      if (o.unpriced) rows += "<tr><td>" + o.unpriced + " oversized part" + (o.unpriced > 1 ? "s" : "") + "</td><td>quoted by hand</td></tr>";
      $("#q-break", app).innerHTML = rows;
      $("#q-note", app).textContent = (o.minAdj > 0.005 ? "Our minimum order is " + money(PRICING.minimumOrder) + ". " : "") +
        "Estimate assumes standard tolerances (±0.005\") and no special threads or inspection. Final price confirmed after review.";
      $("#q-details", app).value = lines.map(function (r, i) {
        return [
          "PART " + (i + 1) + ": " + r.p.name,
          "  Size (in): " + r.dimsIn.map(f2).join(" x ") + " | Volume (in3): " + f2(r.partVol) + " | Area (in2): " + f2(r.areaIn2) + " | CAD faces: " + r.geo.faces,
          "  Complexity: " + r.tier.name + " | Est. cycle: " + Math.round(r.cycle) + " min",
          "  Material: " + r.mat.name + " | Finish: " + PRICING.finishes[r.finKey].name + " | Qty: " + r.qty,
          "  Estimate: " + (r.tooBig ? "over online size limit" : money(r.subtotal) + " (" + money(r.each) + " each)"),
          "  Print: " + (function () { var f = r.p.el.querySelector(".q-printfile").files[0]; return f ? "attached (" + f.name + ")" : (itarOn() ? "export-controlled, arrange secure transfer" : "none attached"); })()
        ].join("\n");
      }).join("\n") + (itarOn() ? "\n*** EXPORT-CONTROLLED (ITAR/EAR): customer says this order includes controlled data. No drawings were uploaded. ***" : "") + "\nORDER TOTAL: " + (o.total ? money(o.total) : "n/a") + (o.unpriced ? " + " + o.unpriced + " part(s) to quote by hand" : "") +
        (o.lotTotal ? " (incl. finishing batch charges " + money(o.lotTotal) + ")" : "") + (o.minAdj > 0.005 ? " (incl. minimum order adjustment)" : "");
    }

    input.addEventListener("change", function () { handleFiles(input.files); input.value = ""; });
    $("#q-itar", app).addEventListener("change", function () {
      parts.forEach(function (p) { applyItar(p.el); });
      $("#q-itar-note", app).classList.toggle("q-hidden", !itarOn());
      $("#q-subject", app).value = (itarOn() ? "ITAR/EXPORT-CONTROLLED " : "") + "Instant quote request – rdm-cnc.com";
      recompute();
    });
    $("#q-form", app).addEventListener("submit", function (e) {
      recompute();
      var n = Array.prototype.filter.call(app.querySelectorAll(".q-printfile"), function (f) { return !f.disabled && f.files.length; }).length;
      if (n > MAX_PRINTS) { e.preventDefault(); alert("You can attach up to " + MAX_PRINTS + " prints per request. Please remove some and email the rest."); }
    });
    ["dragover", "dragenter"].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add("over"); }); });
    ["dragleave", "drop"].forEach(function (ev) { drop.addEventListener(ev, function () { drop.classList.remove("over"); }); });
    drop.addEventListener("drop", function (e) { e.preventDefault(); handleFiles(e.dataTransfer.files); });
  }

  // exposed for testing
  window.RDMQuote = { PRICING: PRICING, measureMeshes: measureMeshes, estimate: estimate, estimatePart: estimatePart, estimateOrder: estimateOrder, splitParts: splitParts, parseSTL: parseSTL };
  var app = document.getElementById("quote-app");
  if (app) mount(app);
})();
