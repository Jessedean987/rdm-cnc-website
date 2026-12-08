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
    finishMarkup: 1.25,
    // Adjustments read from the customer's print and 3D model
    adjust: {
      tol: [  // tightest tolerance found on the print (inches, ± value)
        { max: 0.00051, name: "Very tight tolerance", mult: 1.5,  setup: 300 },
        { max: 0.00101, name: "Tight tolerance",      mult: 1.25, setup: 150 },
        { max: 0.00201, name: "Moderate tolerance",   mult: 1.1,  setup: 50 }
      ],
      threadMinutes: 0.75,     // added cycle minutes per threaded hole
      gdtSetup: 150,           // one-time, GD&T callouts on the print
      fineFinishRa: 32,        // surface finish this fine (µin Ra) or finer...
      fineFinishMult: 1.15,    // ...adds this much machining time
      inspectionSetup: 250,    // one-time, FAI / CMM / inspection report notes
      thinWall: [              // thinnest wall found in the 3D model (inches)
        { max: 0.020, name: "Very thin walls", mult: 1.4 },
        { max: 0.040, name: "Thin walls",      mult: 1.2 }
      ]
    }
  };

  // ---------------- 3D printing (edit these) ----------------
  // Price per part = material cost x markup (+ optional handling per part), never less than minPerPart.
  // Resin "waste" covers supports, base and tank waste. Calibrated Dec 2026 on a real job: 4 parts of ~195 mL solid
  // each used $266 of Tough 1500 with supports (about 2.3x the part volume). That job now quotes ~$535 (Xometry paid $450).
  var PRINT = {
    markup: 2,
    handlingPerPart: 0,
    minPerPart: 50,
    sla: {
      name: "3D Print – Resin (Form 4L)", envelopeMm: [353, 350, 196], waste: 2.3, minWallMm: 0.5, leadDays: 3,
      optLabel: "Finish",
      options: { std: { name: "Standard (supports removed, cured)" } },
      materials: {   // $ per liter
        grey: { name: "Grey Resin V5", perL: 79 }, black: { name: "Black Resin V5", perL: 79 },
        white: { name: "White Resin V5", perL: 79 }, clear: { name: "Clear Resin V5", perL: 79 },
        tough1500: { name: "Tough 1500 Resin V2", perL: 149 }, tough2000: { name: "Tough 2000 Resin V2", perL: 149 },
        rigid4000: { name: "Rigid 4000 Resin", perL: 229 }, rigid10k: { name: "Rigid 10K Resin", perL: 299 }
      }
    },
    fdm: {
      name: "3D Print – FDM (Bambu H2D)", envelopeMm: [325, 325, 320], wallMm: 1.2, supportWaste: 1.1, minWallMm: 0.8, leadDays: 3,
      optLabel: "Infill",
      options: { std: { name: "Standard (15% infill)", v: 0.15 }, strong: { name: "Strong (40% infill)", v: 0.4 }, solid: { name: "Solid (100% infill)", v: 1 } },
      materials: {   // $ per kg, density g/cm3
        pla: { name: "PLA", perKg: 20, density: 1.24 }, petg: { name: "PETG", perKg: 20, density: 1.27 },
        abs: { name: "ABS", perKg: 20, density: 1.04 }, asa: { name: "ASA (UV resistant)", perKg: 30, density: 1.07 },
        pc: { name: "PC (polycarbonate)", perKg: 40, density: 1.2 }, tpu: { name: "TPU 95A (flexible)", perKg: 42, density: 1.22 },
        placf: { name: "PLA-CF (carbon fiber)", perKg: 32, density: 1.26 }, petgcf: { name: "PETG-CF (carbon fiber)", perKg: 32, density: 1.29 },
        pa6cf: { name: "PA6-CF (nylon carbon fiber)", perKg: 43, density: 1.2 }, pahtcf: { name: "PAHT-CF (high-temp nylon CF)", perKg: 50, density: 1.2 },
        pa6gf: { name: "PA6-GF (nylon glass fiber)", perKg: 60, density: 1.35 }
      }
    }
  };

  var OCCT_URL = "https://cdn.jsdelivr.net/npm/occt-import-js@0.0.23/dist/";
  function fmtIn(v) { return v >= 0.001 ? v.toFixed(3).replace(/^0/, "") : v.toFixed(4).replace(/^0/, ""); }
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

  // ---------------- Wall thickness (from the 3D model) ----------------
  // Shoots rays straight into the material from sample points on the surface and
  // measures how far it is to the opposite face. Runs in small chunks so the page stays responsive.
  function minWallThickness(meshes, done) {
    var tris = [];
    meshes.forEach(function (m) {
      var p = m.position, idx = m.index, n = idx ? idx.length : p.length / 3;
      for (var t = 0; t < n; t += 3) {
        var a = (idx ? idx[t] : t) * 3, b = (idx ? idx[t + 1] : t + 1) * 3, c = (idx ? idx[t + 2] : t + 2) * 3;
        tris.push(p[a], p[a + 1], p[a + 2], p[b], p[b + 1], p[b + 2], p[c], p[c + 1], p[c + 2]);
      }
    });
    var N = tris.length / 9;
    if (!N || N > 400000) return done(null);
    var T = new Float64Array(tris), NRM = new Float64Array(N * 3), cum = new Float64Array(N), vol = 0, total = 0;
    for (var i = 0; i < N; i++) {
      var o = i * 9, ux = T[o + 3] - T[o], uy = T[o + 4] - T[o + 1], uz = T[o + 5] - T[o + 2], vx = T[o + 6] - T[o], vy = T[o + 7] - T[o + 1], vz = T[o + 8] - T[o + 2];
      var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, len = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      NRM[i * 3] = nx / len; NRM[i * 3 + 1] = ny / len; NRM[i * 3 + 2] = nz / len;
      total += len / 2; cum[i] = total;
      vol += T[o] * (T[o + 4] * T[o + 8] - T[o + 5] * T[o + 7]) - T[o + 1] * (T[o + 3] * T[o + 8] - T[o + 5] * T[o + 6]) + T[o + 2] * (T[o + 3] * T[o + 7] - T[o + 4] * T[o + 6]);
    }
    var sgn = vol < 0 ? -1 : 1;   // make normals point out of the material
    var S = Math.max(Math.min(1500, N, Math.floor(6e7 / N)), Math.min(200, N)), k = 0, found = [];
    function sampleTri(u) { var lo = 0, hi = N - 1; while (lo < hi) { var mid = (lo + hi) >> 1; if (cum[mid] < u) lo = mid + 1; else hi = mid; } return lo; }
    function chunk() {
      var end = Math.min(k + 60, S);
      for (; k < end; k++) {
        var i = sampleTri((k + 0.5) / S * total), o = i * 9;
        var nx = NRM[i * 3] * sgn, ny = NRM[i * 3 + 1] * sgn, nz = NRM[i * 3 + 2] * sgn;
        var ox = (T[o] + T[o + 3] + T[o + 6]) / 3 - nx * 1e-4, oy = (T[o + 1] + T[o + 4] + T[o + 7]) / 3 - ny * 1e-4, oz = (T[o + 2] + T[o + 5] + T[o + 8]) / 3 - nz * 1e-4;
        var dx = -nx, dy = -ny, dz = -nz, best = Infinity;
        for (var j = 0; j < N; j++) {
          if (j === i) continue;
          var q = j * 9, e1x = T[q + 3] - T[q], e1y = T[q + 4] - T[q + 1], e1z = T[q + 5] - T[q + 2], e2x = T[q + 6] - T[q], e2y = T[q + 7] - T[q + 1], e2z = T[q + 8] - T[q + 2];
          var px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz;
          if (det > -1e-12 && det < 1e-12) continue;
          var inv = 1 / det, sx = ox - T[q], sy = oy - T[q + 1], sz = oz - T[q + 2], u = (sx * px + sy * py + sz * pz) * inv;
          if (u < 0 || u > 1) continue;
          var qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, v = (dx * qx + dy * qy + dz * qz) * inv;
          if (v < 0 || u + v > 1) continue;
          var t = (e2x * qx + e2y * qy + e2z * qz) * inv;
          if (t > 0.02 && t < best && (NRM[j * 3] * nx + NRM[j * 3 + 1] * ny + NRM[j * 3 + 2] * nz) * sgn < -0.5) best = t;
        }
        if (best < Infinity) found.push(best);
      }
      if (k < S) return setTimeout(chunk, 0);
      found.sort(function (a, b) { return a - b; });
      done(found.length ? found[Math.min(2, found.length - 1)] : null);  // 3rd-smallest, so one stray sample can't decide it
    }
    setTimeout(chunk, 0);
  }

  // ---------------- Print (drawing) reader ----------------
  // The PDF is read in the customer's browser; nothing is sent until they request a firm quote.
  var PDFJS_URL = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/";
  var pdfPromise = null;
  function loadPdfjs() {
    if (pdfPromise) return pdfPromise;
    pdfPromise = new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = PDFJS_URL + "pdf.min.js";
      s.onload = function () { var lib = window.pdfjsLib; lib.GlobalWorkerOptions.workerSrc = PDFJS_URL + "pdf.worker.min.js"; resolve(lib); };
      s.onerror = function () { pdfPromise = null; reject(new Error("Couldn't load the print reader.")); };
      document.head.appendChild(s);
    });
    return pdfPromise;
  }

  // Rebuild readable lines from the PDF's text pieces, using their positions on the sheet.
  function readPrintText(file) {
    return Promise.all([loadPdfjs(), file.arrayBuffer()]).then(function (a) {
      return a[0].getDocument({ data: new Uint8Array(a[1]) }).promise;
    }).then(function (pdf) {
      var pages = [];
      for (var i = 1; i <= Math.min(pdf.numPages, 6); i++) pages.push(pdf.getPage(i).then(function (pg) { return pg.getTextContent(); }));
      return Promise.all(pages);
    }).then(function (contents) {
      var lines = [], pos = [];
      contents.forEach(function (tc, pg) {
        var rows = [];
        tc.items.forEach(function (it) {
          if (!it.str || !it.str.trim()) return;
          var h = Math.abs(it.transform[3]) || Math.abs(it.transform[0]) || 8, y = it.transform[5];
          var row = rows.filter(function (r) { return Math.abs(r.y - y) < Math.max(1.5, h * 0.45); })[0];
          if (!row) { row = { y: y, h: h, items: [] }; rows.push(row); }
          row.items.push({ x: it.transform[4], s: it.str, w: it.width || it.str.length * h * 0.5 });
        });
        rows.sort(function (a, b) { return b.y - a.y; });
        rows.forEach(function (r) {
          r.items.sort(function (a, b) { return a.x - b.x; });
          var line = "", end = null, x0 = null;
          r.items.forEach(function (it) {
            var gap = end === null ? 0 : it.x - end;
            if (end !== null && gap > Math.max(14, r.h * 3)) { if (line.trim()) { lines.push(line.replace(/\s+/g, " ").trim()); pos.push({ pg: pg, x: x0, y: r.y, h: r.h }); } line = ""; x0 = null; }   // far apart: separate callout
            else if (end !== null && gap > r.h * 0.15) line += " ";
            if (x0 === null) x0 = it.x;
            line += it.s; end = it.x + it.w;
          });
          if (line.trim()) { lines.push(line.replace(/\s+/g, " ").trim()); pos.push({ pg: pg, x: x0, y: r.y, h: r.h }); }
        });
      });
      lines.pos = pos;
      return lines;
    });
  }

  // ---- Scanned prints: read the picture with text recognition (OCR), still on the customer's computer ----
  var TESS_URL = "https://cdn.jsdelivr.net/npm/tesseract.js@7.0.0/dist/tesseract.min.js";
  var tessPromise = null;
  function loadTesseract() {
    if (tessPromise) return tessPromise;
    tessPromise = new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = TESS_URL;
      s.onload = function () { resolve(window.Tesseract); };
      s.onerror = function () { tessPromise = null; reject(new Error("Couldn't load the text reader.")); };
      document.head.appendChild(s);
    });
    return tessPromise;
  }

  // Common OCR slips on drawings
  function ocrFix(s) {
    return s.replace(/\+\s*[£€t]\s*(?=[.\d])/g, "±").replace(/\+\s*\/\s*-\s*/g, "±")
      .replace(/\bTYPE\s+[Il1|]{3}\b/gi, "TYPE III").replace(/\bTYPE\s+[Il1|]{2}\b/gi, "TYPE II")
      .replace(/(\d)\s*[Xx×]\s*(?=[Ø⌀@]|\.\d|\d)/g, "$1X ");
  }

  // Turn OCR results into lines (split where words are far apart, like separate callouts) with positions
  function ocrToLines(res, pg, lines) {
    (res.data.blocks || []).forEach(function (b) { b.paragraphs.forEach(function (para) { para.lines.forEach(function (ln) {
      var words = (ln.words || []).filter(function (w) { return w.text && w.text.trim(); }).sort(function (a, c) { return a.bbox.x0 - c.bbox.x0; });
      var h = Math.max(4, ln.bbox.y1 - ln.bbox.y0), seg = [], x0 = null, end = null;
      function flush() { if (seg.length) { lines.push(ocrFix(seg.join(" "))); lines.pos.push({ pg: pg, x: x0, y: -ln.bbox.y0, h: h }); } seg = []; x0 = null; }
      words.forEach(function (w) {
        if (end !== null && w.bbox.x0 - end > h * 3) flush();
        if (x0 === null) x0 = w.bbox.x0;
        seg.push(w.text.trim()); end = w.bbox.x1;
      });
      if (!words.length && ln.text.trim()) { seg.push(ln.text.trim()); x0 = ln.bbox.x0; }
      flush();
    }); }); });
  }

  // OCR a scanned PDF (first 2 pages, rendered sharp) or an image print
  function ocrPrint(file, onProgress) {
    var isPdf = /\.pdf$/i.test(file.name);
    var images = isPdf
      ? Promise.all([loadPdfjs(), file.arrayBuffer()]).then(function (a) { return a[0].getDocument({ data: new Uint8Array(a[1]) }).promise; }).then(function (pdf) {
          var jobs = [];
          for (var i = 1; i <= Math.min(pdf.numPages, 2); i++) jobs.push(pdf.getPage(i).then(function (page) {
            var v1 = page.getViewport({ scale: 1 }), sc = Math.min(300 / 72, 5000 / Math.max(v1.width, v1.height));
            var vp = page.getViewport({ scale: sc }), c = document.createElement("canvas");
            c.width = Math.round(vp.width); c.height = Math.round(vp.height);
            var g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
            return page.render({ canvasContext: g, viewport: vp }).promise.then(function () { return c; });
          }));
          return Promise.all(jobs);
        })
      : Promise.resolve([file]);
    return Promise.all([loadTesseract(), images]).then(function (a) {
      var n = a[1].length;
      return a[0].createWorker("eng", 1, { logger: function (m) { if (m.status === "recognizing text" && onProgress) onProgress(m.progress); } }).then(function (worker) {
        var lines = []; lines.pos = [];
        return a[1].reduce(function (chain, img, pg) {
          return chain.then(function () { return worker.recognize(img, {}, { blocks: true, text: true }).then(function (res) { ocrToLines(res, pg, lines); }); });
        }, Promise.resolve()).then(function () { worker.terminate(); lines.ocr = true; lines.pages = n; return lines; }, function (e) { worker.terminate(); throw e; });
      });
    });
  }

  var MAT_RULES = [
    { key: "ti64",   re: /\bTI[- ]?6AL[- ]?4V\b|\b6AL[- ]?4V\b/ },
    { key: "al7075", re: /\b7075(?:-T\d+)?\b/ },
    { key: "al6061", re: /\b6061(?:-T\d+)?\b/ },
    { key: "ss316",  re: /\b316L?\b/, ctx: true },
    { key: "ss304",  re: /\b304L?\b/, ctx: true },
    { key: "st4140", re: /\b4140\b/, ctx: true },
    { key: "delrin", re: /\bDELRIN\b|\bACETAL\b|\bPOM\b/ }
  ];
  var MAT_CTX = /MATERIAL|MATL|MAT'L|STAINLESS|\bSS\b|CRES|AISI|ASTM|\bAMS\b|STEEL/;
  var OTHER_MAT = /\b17-4\s*(?:PH)?|\b15-5\s*(?:PH)?|\b303\b|\b2024\b|\b6063\b|\b5052\b|\b1018\b|\b1045\b|\b4340\b|\bA2\b|\bD2\b|BRASS|\bC360\b|BRONZE|COPPER|\bC110\b|\bPEEK\b|ULTEM|NYLON|INCONEL|\b718\b|HASTELLOY|TITANIUM|UHMW|POLYCARBONATE|ACRYLIC|PTFE|TEFLON/;
  var OTHER_FIN = [[/PASSIVAT/, "Passivation"], [/CHEM(?:ICAL)?\s*FILM|ALODINE|IRIDITE|MIL-DTL-5541|MIL-C-5541/, "Chem film"], [/BLACK\s*OXIDE/, "Black oxide"], [/POWDER\s*COAT/, "Powder coat"], [/ELECTROLESS|NICKEL\s*PLAT/, "Nickel plating"], [/ZINC\s*PLAT/, "Zinc plating"], [/ELECTROPOLISH/, "Electropolish"], [/\bPAINT\b|\bPRIMER?\b/, "Paint"]];
  var TPI = { 80: 1, 72: 1, 64: 1, 56: 1, 48: 1, 44: 1, 40: 1, 36: 1, 32: 1, 28: 1, 24: 1, 20: 1, 18: 1, 16: 1, 14: 1, 13: 1, 12: 1, 11: 1, 10: 1, 9: 1, 8: 1 };

  function analyzePrint(lines) {
    var U = lines.map(function (l) { return l.toUpperCase().replace(/[“”]/g, '"'); }), all = U.join("\n");
    var out = { hasText: all.replace(/\s/g, "").length > 25, material: null, materialText: "", otherMaterial: "", finish: null, otherFinish: [],
      threads: [], threadCount: 0, tightestIn: null, gdt: false, roughness: null, inspection: false, certs: false, flags: [], notes: [], exportMarked: false, metric: false };
    if (!out.hasText) return out;
    var metric = out.metric = /MILLIMET|DIMENSIONS ARE IN MM|DIMENSIONS IN MM|\[MM\]|\(MM\)/.test(all) && !/DIMENSIONS ARE IN INCH|DIMENSIONS IN INCH|INCHES/.test(all);

    // Material: prefer the title-block "MATERIAL" line (and the line under it)
    var matText = [];
    U.forEach(function (l, i) { if (/MATERIAL|MATL|MAT'L/.test(l)) { matText.push(l); if (U[i + 1]) matText.push(U[i + 1]); } });
    var mt = matText.join(" | ");
    MAT_RULES.some(function (r) { var m = mt.match(r.re); if (m) { out.material = r.key; out.materialText = m[0]; } return !!m; });
    if (!out.material) U.some(function (l) {
      return MAT_RULES.some(function (r) { var m = l.match(r.re); if (m && (!r.ctx || MAT_CTX.test(l))) { out.material = r.key; out.materialText = m[0]; } return !!out.material; });
    });
    var om = mt.match(OTHER_MAT);
    if (om && !(out.material && mt.indexOf(out.materialText) < mt.indexOf(om[0]))) { out.otherMaterial = om[0].trim(); if (!out.material || mt.indexOf(om[0]) < mt.indexOf(out.materialText)) { out.material = null; out.materialText = ""; } }

    // Finish
    if (/ANODIZ|MIL-A-8625|MIL-PRF-8625|HARD\s*COAT/.test(all)) out.finish = /TYPE\s*(?:III|3)\b|HARD\s*(?:COAT|ANOD)/.test(all) ? "anoIII" : "anoII";
    else if (/BEAD\s*BLAST|GLASS\s*BEAD/.test(all)) out.finish = "bead";
    OTHER_FIN.forEach(function (f) { if (f[0].test(all)) out.otherFinish.push(f[1]); });

    // Threads
    function countBefore(line, idx) { var pre = line.slice(Math.max(0, idx - 40), idx), m, last = null, re = /(\d{1,3})\s*X\b/g; while ((m = re.exec(pre))) last = m; return last ? +last[1] : 0; }
    function countAfter(line, idx) { var m = line.slice(idx, idx + 50).match(/(\d{1,3})\s*(?:PLACES|PLCS|PL)\b/); return m ? +m[1] : 0; }
    U.forEach(function (l, li) {
      var m, re, prev = U[li - 1] || "", P = lines.pos;
      if (P && P[li]) {   // the line directly above this one on the sheet, not just the previous line read
        prev = "";
        for (var k = li - 1; k >= 0; k--) { var a0 = P[k], b0 = P[li]; if (a0.pg === b0.pg && a0.y > b0.y && a0.y - b0.y < b0.h * 2.5 && Math.abs(a0.x - b0.x) < b0.h * 4) { prev = U[k]; break; } }
      }
      var prevCount = /^(\d{1,3})\s*X\b/.test(prev) && /Ø|⌀|DIA|DRILL|THRU|TAP DRILL|C'?BORE|CSK/.test(prev) ? +prev.match(/^(\d{1,3})/)[1] : 0;
      function cnt(i) { return countBefore(l, i) || countAfter(l, i) || prevCount || 1; }
      re = /(?<![\d.\/])((?:#\s*)?\d{1,2}(?:\/\d{1,2})?)\s*-\s*(\d{1,2})(?!\d)\s*(UNC|UNF|UNEF|UNS|UN)?(?:\s*-\s*([123])\s*B)?/g;
      while ((m = re.exec(l))) {
        var after = l.slice(m.index + m[0].length, m.index + m[0].length + 30);
        if (/^\s*NPT/.test(after) || !TPI[+m[2]]) continue;
        if (!(m[3] || m[4] || /^\s*(?:TAP|THD|THREAD|THRU|X\s*\.?\d)/.test(after))) continue;
        out.threads.push({ callout: m[0].replace(/\s+/g, ""), count: cnt(m.index) });
      }
      re = /(?<![A-Z0-9])M(\d{1,2}(?:\.\d)?)\s*[X×]\s*(\d(?:\.\d{1,2})?)(?![\d.])/g;
      while ((m = re.exec(l))) out.threads.push({ callout: "M" + m[1] + "x" + m[2], count: cnt(m.index) });
      re = /(?<![A-Z0-9])M(\d{1,2})(?=\s*(?:-?\s*6H|TAP|THD|THREAD))/g;
      while ((m = re.exec(l))) out.threads.push({ callout: "M" + m[1], count: cnt(m.index) });
      re = /(\d{1,2}\/\d{1,2}|\d)\s*-\s*(\d{1,2}(?:\.\d)?)\s*NPTF?/g;
      while ((m = re.exec(l))) out.threads.push({ callout: m[0].replace(/\s+/g, ""), count: cnt(m.index) });
    });
    out.threadCount = out.threads.reduce(function (s, t) { return s + t.count; }, 0);

    // Tolerances (± and +/-), ignoring angles; the title-block defaults count too
    var tols = [], m2, re2 = /(?:±|\+\/-|\+-)\s*(\d*\.\d+|\d+)(?!\s*(?:°|DEG|\d))/g;
    while ((m2 = re2.exec(all))) tols.push(+m2[1]);
    re2 = /\+\s*(\d*\.\d+)\s*\/?\s*-\s*(\d*\.\d+)/g;
    while ((m2 = re2.exec(all))) { var band = (+m2[1] + +m2[2]) / 2; if (band) tols.push(band); }
    tols = tols.filter(function (v) { return v > 0 && v < (metric ? 1 : 0.06); }).map(function (v) { return metric ? v / MM_PER_IN : v; });
    if (tols.length) out.tightestIn = Math.min.apply(null, tols);

    out.gdt = /TRUE\s*POSITION|FLATNESS|PERPENDICULAR|PARALLELISM|CONCENTRICITY|CYLINDRICITY|CIRCULARITY|PROFILE OF A|RUNOUT|\bDATUM\b|[⌖⏥⊥∥◎⌭⌒⌓↗]/.test(all);

    // Surface finish (Ra)
    var ras = [], re3 = /(\d+(?:\.\d+)?)[ \t]*(?:µ|U|MICRO)[ \t]*-?[ \t]*IN\b|\bRA[ \t]*(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)[ \t]*RA\b|√[ \t]*(\d+(?:\.\d+)?)/g, m3;
    while ((m3 = re3.exec(all))) { var v = +(m3[1] || m3[2] || m3[3] || m3[4]); if (v > 0) ras.push(v < 8 ? v * 39.37 : v); }
    if (ras.length) out.roughness = Math.min.apply(null, ras);

    out.inspection = /FIRST\s*ARTICLE|\bFAI\b|AS9102|\bCMM\b|INSPECTION\s*REPORT|\bPPAP\b|100%\s*INSPECT/.test(all);
    out.certs = /\bCERT|C\s*OF\s*C\b|\bCOC\b|CERTIFICATE OF CONFORM/.test(all);
    out.exportMarked = /\bITAR\b|EXPORT[- ]CONTROL|22\s*CFR|INTERNATIONAL TRAFFIC IN ARMS|EXPORT ADMINISTRATION REG|\bECCN\b|\bEAR\s*99\b/.test(all);
    [[/HEAT\s*TREAT|HARDEN|\bHRC\b|\bRC\s*\d{2}\b/, "Heat treat"], [/HELI-?COIL|KEENSERT|THREAD(?:ED)?\s*INSERT/, "Thread inserts"],
     [/ENGRAV|LASER\s*MARK|PART\s*MARK|MIL-STD-130|IDENTIFY\s*PER/, "Part marking"], [/\bWELD/, "Welding"], [/\bGRIND|\bLAPP?ED?\b|\bHONE/, "Grinding / lapping"]
    ].forEach(function (f) { if (f[0].test(all)) out.flags.push(f[1]); });

    // Notes block
    var start = -1;
    U.some(function (l, i) { if (/^(?:GENERAL\s+)?NOTES?\s*:?(?:\s|$)/.test(l)) { start = i; return true; } return false; });
    if (start >= 0) {
      for (var i = start + 1; i < U.length && out.notes.length < 15; i++) {
        var raw = lines[i].trim();
        if (/^\d{1,2}\s*[.)]\s*\S/.test(raw)) out.notes.push(raw);
        else if (out.notes.length && raw.length > 2 && !/UNLESS OTHERWISE|^DRAWN|^CHECKED|^SCALE|^SHEET|^REV\b|^TITLE|^DWG|^SIZE\b/i.test(raw) && out.notes[out.notes.length - 1].length < 300) out.notes[out.notes.length - 1] += " " + raw;
        else if (out.notes.length) break;
      }
    }
    return out;
  }

  // ---------------- Pricing ----------------
  // One part line. Finishing lot charges are added once per finish type at the order level.
  function estimatePart(geo, matKey, finKey, qty, extra) {
    var P = PRICING, mat = P.materials[matKey], fin = P.finishes[finKey];
    var A = P.adjust, x = extra || {}, adj = [], timeMult = 1, extraSetup = 0, extraMin = 0;
    if (x.tolIn) { var tb = A.tol.filter(function (t) { return x.tolIn <= t.max; })[0]; if (tb) { timeMult *= tb.mult; extraSetup += tb.setup; adj.push(tb.name + " (±" + fmtIn(x.tolIn) + "\")"); } }
    if (x.threads) { extraMin += x.threads * A.threadMinutes; adj.push(x.threads + " threaded hole" + (x.threads > 1 ? "s" : "")); }
    if (x.gdt) { extraSetup += A.gdtSetup; adj.push("GD&T callouts"); }
    if (x.roughness && x.roughness <= A.fineFinishRa) { timeMult *= A.fineFinishMult; adj.push("Fine surface finish (" + Math.round(x.roughness) + " Ra)"); }
    if (x.inspection) { extraSetup += A.inspectionSetup; adj.push("Inspection / FAI requirements"); }
    if (x.minWallIn) { var tw = A.thinWall.filter(function (t) { return x.minWallIn <= t.max; })[0]; if (tw) { timeMult *= tw.mult; adj.push(tw.name + " (≈" + x.minWallIn.toFixed(3) + "\")"); } }
    var dimsIn = geo.size.map(function (d) { return d / MM_PER_IN; });
    var stockIn = geo.size.map(function (d) { return (d + 2 * P.stockAllowanceMm) / MM_PER_IN; });
    var stockVol = stockIn[0] * stockIn[1] * stockIn[2];
    var partVol = geo.volume / MM3_PER_IN3, areaIn2 = geo.area / MM2_PER_IN2;
    var removed = Math.max(stockVol - partVol, 0);
    var tier = P.complexity.filter(function (c) { return geo.faces <= c.maxFaces; })[0];
    if (!geo.faces) tier = partVol / stockVol > 0.6 ? P.complexity[0] : P.complexity[1]; // STL: no face data
    var cycle = Math.max((removed / mat.mrr + areaIn2 * mat.finish) * tier.timeFactor * timeMult, P.minCycleMinutes) + P.loadMinutes + extraMin;
    var run = cycle / 60 * P.shopRate;
    var brk = P.qtyBreaks.filter(function (b) { return qty >= b.qty; })[0];
    run *= brk ? brk.factor : 1;
    var material = Math.max(stockVol * mat.density * mat.perLb * P.materialMarkup, 5);
    var finishing = fin.lot ? fin.perIn2 * areaIn2 * qty * P.finishMarkup : 0;
    var setup = tier.setup + extraSetup;
    var subtotal = setup + qty * (run + material) + finishing;
    var sorted = dimsIn.slice().sort(function (a, b) { return b - a; });
    var tooBig = sorted.some(function (d, i) { return d > P.maxEnvelopeIn[i]; });
    return {
      dimsIn: dimsIn, partVol: partVol, areaIn2: areaIn2, removed: removed, tier: tier, cycle: cycle,
      setup: setup, runEach: run, materialEach: material, finishing: finishing,
      subtotal: subtotal, each: subtotal / qty, tooBig: tooBig, finKey: finKey, adj: adj,
      adjAmount: adj.length ? subtotal - estimatePart(geo, matKey, finKey, qty, null).subtotal : 0,
      leadDays: P.leadDays + (fin.lot ? P.finishLeadDays : 0)
    };
  }

  // One 3D-printed part line.
  function estimatePrintPart(geo, proc, matKey, optKey, qty) {
    var C = PRINT[proc], m = C.materials[matKey];
    var sorted = geo.size.slice().sort(function (a, b) { return b - a; });
    var r = {
      proc: proc, dimsIn: geo.size.map(function (d) { return d / MM_PER_IN; }), partVol: geo.volume / MM3_PER_IN3, areaIn2: geo.area / MM2_PER_IN2,
      tooBig: sorted.some(function (d, i) { return d > C.envelopeMm[i]; }), finKey: optKey, leadDays: C.leadDays, adj: [], adjAmount: 0
    };
    if (proc === "sla") { r.amount = geo.volume / 1000 * C.waste; r.unit = "mL resin"; r.matCost = r.amount / 1000 * m.perL; }
    else {
      var shell = Math.min(geo.volume, geo.area * C.wallMm), fill = C.options[optKey].v;
      r.amount = (shell + (geo.volume - shell) * fill) * C.supportWaste / 1000 * m.density; r.unit = "g filament"; r.matCost = r.amount / 1000 * m.perKg;
    }
    var raw = r.matCost * PRINT.markup + PRINT.handlingPerPart;
    r.each = Math.max(raw, PRINT.minPerPart); r.minApplied = raw < PRINT.minPerPart; r.subtotal = r.each * qty;
    return r;
  }

  function estimateOrder(lines) {
    var P = PRICING, priced = lines.filter(function (r) { return !r.tooBig; });
    var cnc = priced.filter(function (r) { return (r.proc || "cnc") === "cnc"; });
    var parts = priced.reduce(function (s, r) { return s + r.subtotal; }, 0);
    var lots = {};
    cnc.forEach(function (r) { var f = P.finishes[r.finKey]; if (f.lot) lots[r.finKey] = f.lot * P.finishMarkup; });
    var lotTotal = Object.keys(lots).reduce(function (s, k) { return s + lots[k]; }, 0);
    var cncTotal = cnc.reduce(function (s, r) { return s + r.subtotal; }, 0) + lotTotal;
    var minAdj = cnc.length ? Math.max(0, P.minimumOrder - cncTotal) : 0;   // the order minimum applies to machined parts
    var total = priced.length ? parts + lotTotal + minAdj : 0;
    return {
      parts: parts, lots: lots, lotTotal: lotTotal, total: total, minAdj: minAdj,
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
      '.q-opts{display:grid;grid-template-columns:1.6fr 2fr 2fr 1fr;gap:12px;margin-top:12px}.q-opts.stl{grid-template-columns:1.6fr 2fr 2fr 1fr 1.3fr}' +
      '.q-procs{display:inline-flex;gap:4px;padding:4px;margin:0 auto 18px;border-radius:10px;background:rgba(0,0,0,.35);border:1px solid var(--line)}' +
      '.q-procs button{border:0;background:none;color:var(--muted);font:inherit;font-weight:600;padding:9px 18px;border-radius:7px;cursor:pointer}.q-procs button.on{background:var(--accent);color:#fff}' +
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
      '.q-ana{margin-top:12px;padding:12px 14px;border-radius:10px;background:rgba(47,191,113,.07);border:1px solid rgba(47,191,113,.35);font-size:14px}.q-ana h4{margin:0 0 6px;font-size:14px;color:#6fe0a3}' +
      '.q-ana ul{margin:0;padding-left:18px}.q-ana li{margin:2px 0}.q-ana .warn{color:#f0c060}.q-ana details{margin-top:6px}.q-ana summary{cursor:pointer;color:var(--accent2)}' +
      '.q-adj{display:block;font-size:13px;color:#f0c060;margin-top:2px}' +
      '.q-err{color:#ff8a8a}.q-hidden{display:none}@media(max-width:700px){.q-opts,.q-opts.stl{grid-template-columns:1fr 1fr}.q-procs button{padding:8px 12px}}' +
      '</style>' +
      '<div class="q-card"><div class="q-procs" role="group" aria-label="What are you making?"><button type="button" data-proc="cnc" class="on">CNC Machining</button><button type="button" data-proc="sla">3D Printing</button></div>' +
      '<label class="q-drop" id="q-drop"><input type="file" id="q-file" accept=".step,.stp,.stl" multiple hidden>' +
      '<span class="q-upload"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3M7 8l5-5 5 5"/><path d="M4 14v5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5"/></svg>Get an Instant Quote</span>' +
      '<span class="q-formats">STEP &bull; STP &bull; STL files &nbsp;·&nbsp; one or many parts &nbsp;·&nbsp; tap to choose or drag &amp; drop</span></label>' +
      '<p class="q-lock">🔒 Your 3D models never leave your computer. They\'re read in your browser, not uploaded.</p>' +
      '<div class="q-badges"><span>ITAR Registered</span><span>CMMC Level 1</span><span>5-Axis CNC</span><span>Resin &amp; FDM 3D Printing</span><span>Murrieta, CA</span></div></div>' +
      '<p id="q-status" class="q-muted"></p>' +
      '<div id="q-body" class="q-hidden">' +
      '<h2 id="q-count" style="margin-bottom:14px"></h2>' +
      '<label class="q-itar"><input type="checkbox" id="q-itar" name="export_controlled" value="YES - ITAR/EAR controlled" form="q-form"><span><strong>This order includes export-controlled (ITAR/EAR) parts or drawings.</strong><br><span class="q-muted">Check this before attaching anything. Your instant price still works because your 3D models stay on your computer.</span></span></label>' +
      '<div id="q-itar-ask" class="q-itar-note q-hidden"><strong>Your print has export-control (ITAR/EAR) markings,</strong> so we took it out of your request and turned on export-controlled mode. If you\'re sure this part and its drawings are <strong>not</strong> export-controlled, you can keep your print attached. Controlled technical data must not be sent through this form.' +
      '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:10px"><button type="button" class="btn ghost" id="q-itar-yes" style="padding:8px 16px">It\'s not controlled, keep my print</button><button type="button" class="btn" id="q-itar-no" style="padding:8px 16px">It is controlled, leave it off</button></div></div>' +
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

    var parts = [], nextId = 1, busy = Promise.resolve(), wallQueue = Promise.resolve();
    var itarAuto = false, itarOverride = false;   // auto-turned-on by a marked print / customer chose to turn it off anyway
    var drop = $("#q-drop", app), input = $("#q-file", app), status = $("#q-status", app), list = $("#q-parts", app);

    function setStatus(t, err) { status.textContent = t; status.className = err ? "q-err" : "q-muted"; }

    function itarOn() { return $("#q-itar", app).checked; }
    function applyItar(el) {
      var on = itarOn(), f = el.querySelector(".q-printfile");
      if (on) f.value = "";
      f.disabled = on;
      el.querySelector(".q-print").classList.toggle("off", on);
    }

    function showAna(p, html) { var a = p.el.querySelector(".q-ana"); a.innerHTML = html || ""; a.classList.toggle("q-hidden", !html); }

    function readPrint(p, file) {
      p.print = null; p.printToken = (p.printToken || 0) + 1;
      var token = p.printToken;
      if (!file) { showAna(p, ""); recompute(); return; }
      showAna(p, '<h4>📄 Reading your print…</h4>');
      function progress(f) { if (token === p.printToken) showAna(p, '<h4>📄 Your print is a scan, so we\'re reading the image… ' + Math.round(f * 100) + '%</h4>This takes 10–30 seconds and still happens on your computer.'); }
      var isPdf = /\.pdf$/i.test(file.name);
      (isPdf ? readPrintText(file) : Promise.resolve(null)).then(function (lines) {
        // Real text that looks like a drawing (plenty of dimensions)? Use it. Otherwise the drawing is a picture,
        // maybe with a stamp on top (e.g. a marketplace header or export banner), so read the picture too.
        var dims = lines ? lines.filter(function (l) { return /(^|[^\d])\d*\.\d{2,4}(?!\d)/.test(l); }).length : 0;
        if (lines && lines.join("").replace(/\s/g, "").length > 25 && dims >= 6) return lines;
        if (token !== p.printToken) return null;
        progress(0);
        return ocrPrint(file, progress).then(function (o) {
          if (!lines || !lines.length) return o;
          var merged = lines.concat(o);
          merged.pos = (lines.pos || []).concat(o.pos.map(function (q) { return { pg: q.pg + 100, x: q.x, y: q.y, h: q.h }; }));
          merged.ocr = true;
          return merged;
        });
      }).then(function (lines) {
        if (!lines || token !== p.printToken) return null;
        var res = analyzePrint(lines); res.ocr = !!lines.ocr; return res;
      }).then(function (a) {
        if (!a) return;
        if (token !== p.printToken) return;
        p.print = a;
        if (a.exportMarked && !itarOverride) {
          var cb = $("#q-itar", app);
          itarAuto = true; p.heldPrint = file;   // kept on the customer's computer in case they say it's not controlled
          if (!cb.checked) { cb.checked = true; cb.dispatchEvent(new Event("change")); } else applyItar(p.el);
          $("#q-itar-ask", app).classList.remove("q-hidden");
          $("#q-itar-ask", app).scrollIntoView({ block: "center", behavior: "smooth" });
        }
        var el = p.el, matSel = el.querySelector(".q-mat"), finSel = el.querySelector(".q-fin");
        if (a.material && p.proc === "cnc") matSel.value = a.material;
        if (a.finish && p.proc === "cnc" && !(PRICING.finishes[a.finish].aluminumOnly && !PRICING.materials[matSel.value].aluminum)) finSel.value = a.finish;
        recompute();
      }).catch(function () {
        if (token !== p.printToken) return;
        showAna(p, '<h4>📄 Print attached</h4>We couldn\'t read this PDF automatically. We\'ll review it by hand.');
      });
    }

    function anaHtml(p) {
      var a = p.print;
      if (!a) return "";
      if (!a.hasText) return '<h4>📄 Print attached</h4>We couldn\'t make out the text on this print (it may be blurry or very small). We\'ll review it by hand.';
      var li = [];
      if (a.material) li.push("<li>Material: <strong>" + esc(a.materialText) + "</strong> → set to " + esc(PRICING.materials[a.material].name) + "</li>");
      else if (a.otherMaterial) li.push('<li class="warn">Material: <strong>' + esc(a.otherMaterial) + "</strong> isn't in our online pricing yet. Price shown uses the material selected; we'll confirm.</li>");
      else li.push('<li class="warn">No material callout found. Please choose it above.</li>');
      if (a.finish) li.push("<li>Finish: <strong>" + esc(PRICING.finishes[a.finish].name) + "</strong> → selected</li>");
      if (a.otherFinish.length) li.push('<li class="warn">Also calls for: ' + esc(a.otherFinish.join(", ")) + " (priced on review)</li>");
      if (a.threadCount) {
        var grp = {}; a.threads.forEach(function (t) { grp[t.callout] = (grp[t.callout] || 0) + t.count; });
        li.push("<li>Threads: <strong>" + a.threadCount + " threaded hole" + (a.threadCount > 1 ? "s" : "") + "</strong> (" + Object.keys(grp).map(function (k) { return grp[k] + "× " + esc(k); }).join(", ") + ")</li>");
      } else li.push("<li>Threads: none found</li>");
      if (a.tightestIn) {
        var tb = PRICING.adjust.tol.filter(function (t) { return a.tightestIn <= t.max; })[0];
        li.push("<li>Tightest tolerance: <strong>±" + fmtIn(a.tightestIn) + '"</strong>' + (a.metric ? " (converted from mm)" : "") + (tb ? " · " + tb.name.toLowerCase() : " · standard") + "</li>");
      }
      if (a.gdt) li.push("<li>GD&amp;T callouts found</li>");
      if (a.roughness) li.push("<li>Surface finish: <strong>" + Math.round(a.roughness) + " Ra</strong>" + (a.roughness <= PRICING.adjust.fineFinishRa ? " · fine" : "") + "</li>");
      if (a.inspection) li.push("<li>Inspection requirements found (FAI / CMM / report)</li>");
      if (a.certs) li.push("<li>Certifications requested</li>");
      if (a.flags.length) li.push('<li class="warn">Also noted: ' + esc(a.flags.join(", ")) + " (priced on review)</li>");
      if (a.exportMarked) li.push(itarOverride && !itarOn()
        ? '<li class="warn"><strong>Export-control marking found.</strong> You confirmed this part is not export-controlled.</li>'
        : '<li class="warn"><strong>Export-control marking found.</strong> The print was removed; we\'ll arrange a secure transfer. If this part is not export-controlled, you can uncheck the box above.</li>');
      return '<h4>📄 Here\'s what we read from your print' + (a.ocr ? ' (scanned print, please double-check)' : '') + '</h4><ul>' + li.join("") + "</ul>" +
        (a.notes.length ? "<details><summary>Notes on the print (" + a.notes.length + ")</summary><ol>" + a.notes.map(function (n) { return "<li>" + esc(n.replace(/^\d{1,2}\s*[.)]\s*/, "")) + "</li>"; }).join("") + "</ol></details>" : "") +
        '<p class="q-muted" style="margin:6px 0 0">Read automatically. Please check it. You can change material and finish above.</p>';
    }

    var defaultProc = app.getAttribute("data-process") || "cnc";
    function setProc(p, proc) {
      var el = p.el, mat = el.querySelector(".q-mat"), fin = el.querySelector(".q-fin");
      if (proc === p.proc && p.procSet) return;
      p.proc = proc; p.procSet = true;
      el.querySelector(".q-proc").value = proc;
      if (proc === "cnc") { mat.innerHTML = matOpts; fin.innerHTML = finOpts; el.querySelector(".q-fin-label").textContent = "Finish"; }
      else {
        var C = PRINT[proc];
        mat.innerHTML = Object.keys(C.materials).map(function (k) { return '<option value="' + k + '">' + C.materials[k].name + "</option>"; }).join("");
        fin.innerHTML = Object.keys(C.options).map(function (k) { return '<option value="' + k + '">' + C.options[k].name + "</option>"; }).join("");
        el.querySelector(".q-fin-label").textContent = C.optLabel;
      }
    }

    function addPart(p) {
      p.id = nextId++;
      var el = document.createElement("div");
      el.className = "q-part";
      el.innerHTML =
        '<div class="q-part-head"><div><h3>' + esc(p.name) + '</h3><p class="q-muted q-dims" style="margin:0"></p></div>' +
        '<button type="button" class="q-x" title="Remove this part" aria-label="Remove ' + esc(p.name) + '">×</button></div>' +
        '<div class="q-opts' + (p.units === "stl" ? " stl" : "") + '">' +
        '<label>Process<select class="q-proc"><option value="cnc">CNC Machining</option><option value="sla">3D Print – Resin (SLA)</option><option value="fdm">3D Print – FDM</option></select></label>' +
        '<label>Material<select class="q-mat">' + matOpts + '</select></label>' +
        '<label><span class="q-fin-label">Finish</span><select class="q-fin">' + finOpts + '</select></label>' +
        '<label>Quantity<input class="q-qty" type="number" min="1" value="' + p.count + '"></label>' +
        (p.units === "stl" ? '<label>File units<select class="q-units"><option value="mm">Millimeters</option><option value="in">Inches</option></select></label>' : "") +
        '</div><label class="q-print"><span>📄 Print / drawing (PDF, optional):</span><input type="file" class="q-printfile" form="q-form" name="print_part_' + p.id + '" accept=".pdf,.png,.jpg,.jpeg,.tif,.tiff"></label>' +
        '<div class="q-ana q-hidden"></div>' +
        '<div class="q-line"><span class="q-muted"><span class="q-each"></span><span class="q-adj"></span></span><strong class="q-sub"></strong></div>';
      p.el = el;
      p.proc = "cnc";
      setProc(p, defaultProc);
      el.querySelector(".q-proc").addEventListener("change", function () { setProc(p, this.value); recompute(); });
      applyItar(el);
      el.querySelector(".q-printfile").addEventListener("change", function () {
        var f = this.files[0];
        if (f && f.size > MAX_PRINT_MB * 1048576) { alert(f.name + " is over " + MAX_PRINT_MB + " MB. Please email it instead."); this.value = ""; f = null; }
        readPrint(p, f);
      });
      wallQueue = wallQueue.then(function () {
        return new Promise(function (res) { minWallThickness(p.meshes, function (v) { p.minWallMm = v; p.wallDone = true; recompute(); res(); }); });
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

    function printLine(p, geo, scale) {
      var el = p.el, C = PRINT[p.proc], matKey = el.querySelector(".q-mat").value, optKey = el.querySelector(".q-fin").value;
      var qty = Math.max(1, Math.floor(+el.querySelector(".q-qty").value || 1));
      var r = estimatePrintPart(geo, p.proc, matKey, optKey, qty);
      var wallIn = p.minWallMm ? p.minWallMm * scale / MM_PER_IN : null;
      r.p = p; r.geo = geo; r.qty = qty; r.mat = C.materials[matKey]; r.wallIn = wallIn;
      var thin = wallIn && wallIn * MM_PER_IN < C.minWallMm;
      el.querySelector(".q-dims").textContent = r.dimsIn.map(f2).join(" × ") + " in  ·  " + f2(r.partVol) + " in³  ·  ≈ " + Math.round(r.amount) + " " + r.unit +
        (p.wallDone ? (wallIn ? "  ·  thinnest wall ≈ " + wallIn.toFixed(3) + " in" + (thin ? " ⚠ may be too thin to print" : "") : "") : "  ·  checking wall thickness…");
      var ah = anaHtml(p); if (ah) showAna(p, ah);
      el.querySelector(".q-adj").textContent = r.minApplied && !r.tooBig ? "Includes our " + money(PRINT.minPerPart) + " minimum per part" : "";
      if (r.tooBig) {
        el.querySelector(".q-each").textContent = "Too big for this printer (max " + C.envelopeMm.map(function (d) { return (d / MM_PER_IN).toFixed(1); }).join(" × ") + " in). Try the other 3D print process, or we'll price it by hand.";
        el.querySelector(".q-sub").textContent = "Call us";
      } else {
        el.querySelector(".q-each").textContent = money(r.each) + " each × " + qty;
        el.querySelector(".q-sub").textContent = money(r.subtotal);
      }
      return r;
    }

    function recompute() {
      $("#q-body", app).classList.toggle("q-hidden", !parts.length);
      if (!parts.length) { $("#q-details", app).value = ""; return; }
      var lines = parts.map(function (p) {
        var el = p.el, unitsSel = el.querySelector(".q-units");
        var scale = unitsSel && unitsSel.value === "in" ? MM_PER_IN : 1;
        var meshes = scale === 1 ? p.meshes : p.meshes.map(function (m) { return { position: Array.prototype.map.call(m.position, function (v) { return v * scale; }), index: m.index, faces: m.faces }; });
        var geo = measureMeshes(meshes);
        if (p.proc !== "cnc") return printLine(p, geo, scale);
        var matKey = el.querySelector(".q-mat").value, finSel = el.querySelector(".q-fin");
        var mat = PRICING.materials[matKey];
        Array.prototype.forEach.call(finSel.options, function (o) { o.disabled = !!(PRICING.finishes[o.value].aluminumOnly && !mat.aluminum); });
        if (finSel.selectedOptions[0].disabled) finSel.value = "none";
        var qty = Math.max(1, Math.floor(+el.querySelector(".q-qty").value || 1));
        var a = p.print && p.print.hasText ? p.print : null;
        var wallIn = p.minWallMm ? p.minWallMm * scale / MM_PER_IN : null;
        var r = estimatePart(geo, matKey, finSel.value, qty, {
          tolIn: a && a.tightestIn, threads: a && a.threadCount, gdt: a && a.gdt, roughness: a && a.roughness, inspection: a && a.inspection, minWallIn: wallIn
        });
        r.p = p; r.geo = geo; r.qty = qty; r.mat = mat; r.wallIn = wallIn; r.proc = "cnc";
        el.querySelector(".q-dims").textContent = r.dimsIn.map(f2).join(" × ") + " in  ·  " + f2(r.partVol) + " in³  ·  " + r.tier.name + " part" +
          (p.wallDone ? (wallIn ? "  ·  thinnest wall ≈ " + wallIn.toFixed(3) + " in" : "") : "  ·  checking wall thickness…");
        var ah = anaHtml(p); if (ah) showAna(p, ah);
        el.querySelector(".q-adj").textContent = r.adj.length && !r.tooBig ? "Includes +" + money(r.adjAmount) + " for: " + r.adj.join(", ") : "";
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
      var cncN = lines.filter(function (r) { return !r.tooBig && r.proc === "cnc"; }).length, prN = lines.filter(function (r) { return !r.tooBig && r.proc !== "cnc"; }).length;
      var cncSum = lines.reduce(function (s, r) { return s + (!r.tooBig && r.proc === "cnc" ? r.subtotal : 0); }, 0);
      var rows = (cncN ? "<tr><td>CNC machined parts (" + cncN + " line" + (cncN === 1 ? "" : "s") + ", includes setup &amp; material)</td><td>" + money(cncSum) + "</td></tr>" : "") +
        (prN ? "<tr><td>3D printed parts (" + prN + " line" + (prN === 1 ? "" : "s") + ")</td><td>" + money(o.parts - cncSum) + "</td></tr>" : "");
      Object.keys(o.lots).forEach(function (k) { rows += "<tr><td>" + PRICING.finishes[k].name + " batch charge</td><td>" + money(o.lots[k]) + "</td></tr>"; });
      if (o.minAdj > 0.005) rows += "<tr><td>Minimum order adjustment</td><td>" + money(o.minAdj) + "</td></tr>";
      if (o.unpriced) rows += "<tr><td>" + o.unpriced + " oversized part" + (o.unpriced > 1 ? "s" : "") + "</td><td>quoted by hand</td></tr>";
      $("#q-break", app).innerHTML = rows;
      $("#q-note", app).textContent = (o.minAdj > 0.005 ? "Our minimum for machined parts is " + money(PRICING.minimumOrder) + ". " : "") +
        (cncN ? "Machined parts without a print are priced at standard tolerances (±0.005\"); prices for parts with prints include what we read from them. " : "") +
        (prN ? "3D printed parts have a " + money(PRINT.minPerPart) + " minimum per part. " : "") + "Final price confirmed after review.";
      $("#q-details", app).value = lines.map(function (r, i) {
        if (r.proc !== "cnc") return [
          "PART " + (i + 1) + ": " + r.p.name + "  [" + PRINT[r.proc].name + "]",
          "  Size (in): " + r.dimsIn.map(f2).join(" x ") + " | Volume (in3): " + f2(r.partVol) + " | Est. material: " + Math.round(r.amount) + " " + r.unit,
          "  Material: " + r.mat.name + " | " + PRINT[r.proc].optLabel + ": " + PRINT[r.proc].options[r.finKey].name + " | Qty: " + r.qty,
          "  Estimate: " + (r.tooBig ? "too big for printer" : money(r.subtotal) + " (" + money(r.each) + " each" + (r.minApplied ? ", $" + PRINT.minPerPart + " min applied" : "") + ")"),
          "  Print: " + (function () { var f = r.p.el.querySelector(".q-printfile").files[0]; return f ? "attached (" + f.name + ")" : (itarOn() ? "export-controlled, arrange secure transfer" : "none attached"); })(),
          "  Thinnest wall (from model): " + (r.wallIn ? r.wallIn.toFixed(3) + " in" : "n/a")
        ].join("\n");
        return [
          "PART " + (i + 1) + ": " + r.p.name + "  [CNC Machining]",
          "  Size (in): " + r.dimsIn.map(f2).join(" x ") + " | Volume (in3): " + f2(r.partVol) + " | Area (in2): " + f2(r.areaIn2) + " | CAD faces: " + r.geo.faces,
          "  Complexity: " + r.tier.name + " | Est. cycle: " + Math.round(r.cycle) + " min",
          "  Material: " + r.mat.name + " | Finish: " + PRICING.finishes[r.finKey].name + " | Qty: " + r.qty,
          "  Estimate: " + (r.tooBig ? "over online size limit" : money(r.subtotal) + " (" + money(r.each) + " each)"),
          "  Print: " + (function () { var f = r.p.el.querySelector(".q-printfile").files[0]; return f ? "attached (" + f.name + ")" : (itarOn() ? "export-controlled, arrange secure transfer" : "none attached"); })(),
          "  Thinnest wall (from model): " + (r.wallIn ? r.wallIn.toFixed(3) + " in" : "n/a"),
          "  Price adjustments: " + (r.adj.length ? r.adj.join("; ") + " (+" + money(r.adjAmount) + ")" : "none")
        ].concat(itarOn() || !r.p.print || !r.p.print.hasText ? [] : (function (a) {
          return ["  Read from print: material " + (a.materialText || a.otherMaterial || "not found") + " | finish " + (a.finish ? PRICING.finishes[a.finish].name : "none found") + (a.otherFinish.length ? " + " + a.otherFinish.join(", ") : "") +
            " | threads " + a.threads.map(function (t) { return t.count + "x " + t.callout; }).join(", ") + " | tightest tol " + (a.tightestIn ? "±" + fmtIn(a.tightestIn) : "n/a") +
            (a.gdt ? " | GD&T" : "") + (a.roughness ? " | " + Math.round(a.roughness) + " Ra" : "") + (a.inspection ? " | inspection reqs" : "") + (a.flags.length ? " | " + a.flags.join(", ") : "")]
            .concat(a.notes.map(function (n) { return "    NOTE " + n; }));
        })(r.p.print)).join("\n");
      }).join("\n") + (itarOverride && !itarOn() ? "\n*** NOTE: export-control markings were found on a print, and the customer turned OFF export-controlled mode, confirming the part is not controlled. Verify before reviewing. ***" : "") + (itarOn() ? "\n*** EXPORT-CONTROLLED (ITAR/EAR): customer says this order includes controlled data. No drawings were uploaded. ***" : "") + "\nORDER TOTAL: " + (o.total ? money(o.total) : "n/a") + (o.unpriced ? " + " + o.unpriced + " part(s) to quote by hand" : "") +
        (o.lotTotal ? " (incl. finishing batch charges " + money(o.lotTotal) + ")" : "") + (o.minAdj > 0.005 ? " (incl. minimum order adjustment)" : "");
    }

    input.addEventListener("change", function () { handleFiles(input.files); input.value = ""; });
    function setDefault(proc) {
      defaultProc = proc;
      Array.prototype.forEach.call(app.querySelectorAll(".q-procs button"), function (b) { b.classList.toggle("on", (b.getAttribute("data-proc") === "cnc") === (proc === "cnc")); });
      parts.forEach(function (p) { setProc(p, proc); });
      recompute();
    }
    Array.prototype.forEach.call(app.querySelectorAll(".q-procs button"), function (b) { b.addEventListener("click", function () { setDefault(b.getAttribute("data-proc")); }); });
    if (defaultProc !== "cnc") setDefault(defaultProc);
    $("#q-itar", app).addEventListener("change", function () {
      if (!itarOn() && itarAuto && !itarOverride) {   // ask on the page first
        this.checked = true;
        $("#q-itar-ask", app).classList.remove("q-hidden");
        $("#q-itar-ask", app).scrollIntoView({ block: "nearest" });
        return;
      }
      $("#q-itar-ask", app).classList.add("q-hidden");
      parts.forEach(function (p) { applyItar(p.el); });
      $("#q-itar-note", app).classList.toggle("q-hidden", !itarOn());
      $("#q-subject", app).value = (itarOn() ? "ITAR/EXPORT-CONTROLLED " : "") + "Instant quote request – rdm-cnc.com";
      recompute();
    });
    $("#q-itar-yes", app).addEventListener("click", function () {
      itarOverride = true;
      var cb = $("#q-itar", app); cb.checked = false; cb.dispatchEvent(new Event("change"));
      var restored = 0;
      parts.forEach(function (p) {
        if (!p.heldPrint) return;
        try { var dt = new DataTransfer(); dt.items.add(p.heldPrint); p.el.querySelector(".q-printfile").files = dt.files; restored++; } catch (e) {}
        p.heldPrint = null;
      });
      recompute();
      setStatus(restored ? "Export-controlled mode is off and your print is attached." : "Export-controlled mode is off. You can attach your print again.");
    });
    $("#q-itar-no", app).addEventListener("click", function () {
      $("#q-itar-ask", app).classList.add("q-hidden");
      parts.forEach(function (p) { p.heldPrint = null; });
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
  window.RDMQuote = { PRICING: PRICING, PRINT: PRINT, estimatePrintPart: estimatePrintPart, measureMeshes: measureMeshes, estimate: estimate, estimatePart: estimatePart, estimateOrder: estimateOrder, splitParts: splitParts, parseSTL: parseSTL, analyzePrint: analyzePrint, minWallThickness: minWallThickness };
  var app = document.getElementById("quote-app");
  if (app) mount(app);
})();
