(() => {
  "use strict";
  const root = document.getElementById("stochasticity-note");
  if (!root) return;
  const byId = id => document.getElementById(id);
  const ns = "http://www.w3.org/2000/svg";
  const teal = "#006c66", orange = "#a64b2b", muted = "#78939a";
  const grid = "#dae3e5", axis = "#85989e";
  const mean = values => values.reduce((a, b) => a + b, 0) / values.length;
  const sq = x => x * x;
  const variance = values => {
    const center = mean(values);
    return mean(values.map(v => sq(v - center)));
  };
  const numbers = cell => cell.textContent.trim().split(/,\s*/).map(Number);
  const number = value => value.toLocaleString("en-US");
  const signed = value => (value > 0 ? "+" : "") + value.toFixed(4).replace("-", "−");
  const reveal = id => { byId(id).hidden = false; };
  function svg(parent, name, attrs, text) {
    const node = document.createElementNS(ns, name);
    for (const [attr, value] of Object.entries(attrs)) node.setAttribute(attr, value);
    if (text !== undefined) node.textContent = text;
    parent.appendChild(node);
    return node;
  }
  function addOption(select, label, value) {
    select.add(new Option(label, value));
  }
  function readyFigure(id) {
    byId(id).querySelectorAll(".st-controls,.st-axis,.st-y,.st-read,.st-legend").forEach(el => { el.hidden = false; });
  }
  function scale([lo, hi], a, b, log = false) {
    const transform = log ? Math.log10 : x => x;
    return v => a + (transform(v) - transform(lo)) * (b - a) / (transform(hi) - transform(lo));
  }
  function frame(id, opts) {
    const box = byId(id);
    const w = Math.max(190, Math.round(box.getBoundingClientRect().width));
    const h = opts.height || 200, left = opts.left || 47, right = w - (opts.right || 20);
    const top = 12, bottom = h - 25;
    const x = scale(opts.xdomain, left, right, opts.xlog);
    const y = scale(opts.ydomain, bottom, top, opts.ylog);
    box.replaceChildren();
    const plot = svg(box, "svg", {viewBox: "0 0 " + w + " " + h, role: "img", "aria-label": opts.label});
    for (const v of opts.yticks) {
      svg(plot, "line", {x1: left, x2: right, y1: y(v), y2: y(v), stroke: grid});
      svg(plot, "text", {x: left - 7, y: y(v) + 4, "text-anchor": "end"}, opts.yfmt(v));
    }
    svg(plot, "line", {x1: left, x2: right, y1: bottom, y2: bottom, stroke: axis});
    for (const v of opts.xticks) {
      svg(plot, "line", {x1: x(v), x2: x(v), y1: bottom, y2: bottom + 4, stroke: axis});
      svg(plot, "text", {x: x(v), y: bottom + 18, "text-anchor": "middle"}, opts.xfmt(v));
    }
    return {plot, x, y, bottom};
  }
  function onWidthChange(id, draw) {
    const box = byId(id);
    let previous = box.clientWidth;
    function changed() {
      if (box.clientWidth === previous) return;
      previous = box.clientWidth;
      draw();
    }
    if (window.ResizeObserver) new ResizeObserver(changed).observe(box);
    else window.addEventListener("resize", changed);
  }
  function populateRows(id, rows) {
    const fragment = document.createDocumentFragment();
    for (const values of rows) {
      const row = document.createElement("tr");
      for (const value of values) row.insertCell().textContent = value;
      fragment.appendChild(row);
    }
    byId(id).replaceChildren(fragment);
  }

  function seedFigure() {
    const groups = Array.from(byId("st-seed-data").tBodies[0].rows, r =>
      ({label: r.cells[0].textContent, data: numbers(r.cells[1])}));
    const select = byId("st-seed-group");
    groups.forEach((g, i) => addOption(select, g.label, i));
    function draw() {
      const selected = Number(select.value);
      const small = byId("st-seed-plot").clientWidth < 430;
      const f = frame("st-seed-plot", {label: "Dots show individual final validation losses in five repeat conditions.",
        xdomain: [2.9237, 2.9341], xticks: small ? [2.925, 2.929, 2.933] : [2.924, 2.926, 2.928, 2.930, 2.932, 2.934], xfmt: v => v.toFixed(3),
        ydomain: [-.65, 4.7], yticks: [4, 3, 2, 1, 0], yfmt: v => groups[4-v].label,
        height: 205, left: 79});
      groups.forEach((group, i) => {
        const placed = [];
        for (const val of group.data) {
          const px = f.x(val);
          let offset = 0;
          for (const candidate of [0, -8, 8, -16, 16]) {
            if (placed.every(([a, b]) => Math.hypot(px - a, candidate - b) >= 8)) {
              offset = candidate;
              break;
            }
          }
          placed.push([px, offset]);
          const dot = svg(f.plot, "circle", {cx:px, cy:f.y(4-i)+offset, r:4,
            fill: i === selected ? teal : muted, stroke:"white", "stroke-width":.8});
          svg(dot, "title", {}, group.label + " · " + val.toFixed(i === 4 ? 6 : 4));
        }
      });
      const group = groups[selected], values = group.data, n = values.length;
      const sd = Math.sqrt(variance(values) * n / (n-1));
      byId("st-seed-read").textContent = group.label + " · " + n + " runs · mean " + mean(values).toFixed(4)
        + " · sample SD " + sd.toFixed(4) + " (from the tabulated endpoints).";
    }
    readyFigure("st-seed-figure");
    select.addEventListener("change", draw);
    draw(); onWidthChange("st-seed-plot", draw);
  }

  function editFigure() {
    const rows = Array.from(byId("st-edit-data").tBodies[0].rows, r => ({xs: numbers(r.cells[1]), ys: numbers(r.cells[2])}));
    const messages = [
      "A step-0 edit left a gap of 0.00231. A step-1,000 edit left 0.00005. The step-3,000 gap was slightly larger than the step-1,000 gap.",
      "At step 0 the one-token gap was 0.00231. Targeting 59,136 positions gave a gap of 0.00025 on this seed.",
      "At step 6,000 the reported gaps ranged from 0.00002 for one position to 0.000001 for 59,136 positions."
    ];
    const select = byId("st-edit-mode");
    function draw() {
      const idx = select.selectedIndex, {xs, ys} = rows[idx], timed = idx === 0;
      const powers = ["10⁻⁶", "10⁻⁵", "10⁻⁴", "10⁻³", "10⁻²"];
      const f = frame("st-edit-plot", {label: select.value + ", measured absolute validation-loss gap on a logarithmic scale.",
        xdomain: timed ? [-250, 9450] : [.65, 95000], xticks: timed ? [0, 3000, 6000, 9000] : xs,
        xfmt: v => v >= 1000 ? (v === 59136 ? "59,136" : (v/1000) + "k") : v,
        ydomain: [7e-7, .011], yticks:[1e-6,1e-5,1e-4,.001,.01], yfmt:v => powers[Math.round(Math.log10(v))+6],
        height:199, left:42, right:28, xlog:!timed, ylog:true});
      xs.forEach((v, i) => {
        const dot = svg(f.plot, "circle", {cx:f.x(v), cy:f.y(ys[i]), r:5, fill:teal});
        svg(dot, "title", {}, number(v) + " · absolute gap " + ys[i]);
      });
      byId("st-edit-axis").textContent = timed ? "Optimizer step at which one token was changed" : "Token positions targeted (log scale)";
      byId("st-edit-read").textContent = messages[idx];
    }
    readyFigure("st-edit-figure");
    select.addEventListener("change", draw);
    draw(); onWidthChange("st-edit-plot", draw);
  }

  async function loadHistories() {
    const response = await fetch(root.dataset.history);
    if (!response.ok) throw new Error("The run histories could not be loaded.");
    const lines = (await response.text()).trim().split(/\r?\n/);
    const [index, ...rates] = lines.shift().split(",");
    if (index !== "optimizer_step" || rates.length !== 5 || lines.length !== 2000) throw new Error("Incomplete CSV");
    const steps = [], histories = rates.map(() => []);
    lines.forEach((line, i) => {
      const values = line.split(",").map(Number);
      if (values.length !== 6 || values[0] !== 7375+i || !values.every(Number.isFinite)) throw new Error("Invalid row");
      steps.push(values[0]);
      histories.forEach((h, j) => h.push(values[j+1]));
    });
    return rates.map((lr, i) => {
      const raw = histories[i], residual = [];
      for (let t = 25; t < raw.length - 25; t++) residual.push(raw[t] - mean(raw.slice(t-25, t+26)));
      return {lr, raw, residual, start:steps[0], sd:Math.sqrt(variance(residual))};
    });
  }
  function quantile(sorted, p) {
    const i = (sorted.length - 1) * p, lo = Math.floor(i);
    return sorted[lo] + (i-lo) * (sorted[Math.ceil(i)]-sorted[lo]);
  }
  function histogram(runs) {
    const select = byId("st-hist-lr");
    runs.forEach((r, i) => addOption(select, r.lr, i));
    select.value = String(runs.findIndex(r => r.lr === "0.003"));
    function draw() {
      const run = runs[Number(select.value)], values = run.residual;
      const counts = Array(18).fill(0);
      for (const v of values) counts[Math.floor((v+.18)/.02)]++;
      const f = frame("st-hist-plot", {label: "Histogram of 1,950 late training-loss fluctuations at peak LR " + run.lr,
        xdomain:[-.18,.18], xticks:[-.16,-.08,0,.08,.16], xfmt:v => v.toFixed(2),
        ydomain:[0,410], yticks:[0,100,200,300,400], yfmt:v => v, height:200});
      const dataRows = counts.map((count, i) => {
        const left = (i-9)/50, right = (i-8)/50;
        const bin = "[" + left.toFixed(2) + ", " + right.toFixed(2) + ")";
        const bar = svg(f.plot, "rect", {x:f.x(left)+.5, y:f.y(count),
          width:Math.max(0,f.x(right)-f.x(left)-1), height:f.bottom-f.y(count), fill:teal});
        svg(bar,"title",{},bin + " · " + count + " updates");
        return [bin, count];
      });
      const sorted = [...values].sort((a, b) => a-b);
      byId("st-hist-read").textContent = "SD " + run.sd.toFixed(5) + " · central 95% from "
        + signed(quantile(sorted,.025)) + " to " + signed(quantile(sorted,.975)) + " nats/token · 1,950 updates.";
      populateRows("st-bin-rows", dataRows);
    }
    readyFigure("st-hist-figure"); reveal("st-bin-details");
    select.addEventListener("change",draw);
    draw(); onWidthChange("st-hist-plot",draw);
  }
  function pairedFigure(runs) {
    const select = byId("st-pair-choice"), metric = byId("st-pair-metric"), windowStart = byId("st-window");
    const pairs = [];
    for (const [i, a] of runs.entries()) {
      for (const b of runs.slice(i+1)) {
        const difference = a.residual.map((v, j) => v - b.residual[j]);
        const matched = Math.sqrt(variance(difference)), independent = Math.hypot(a.sd,b.sd);
        const correlation = (independent**2 - matched**2)/(2*a.sd*b.sd);
        addOption(select,a.lr + " and " + b.lr,pairs.length);
        pairs.push({a,b,matched,independent,correlation});
      }
    }
    select.value = String(pairs.findIndex(p => p.a.lr === "0.003" && p.b.lr === "0.006"));
    function draw() {
      const p = pairs[Number(select.value)], start = Number(windowStart.value), end = start + 23;
      const field = metric.value, from = start-p.a.start-(field === "residual" ? 25 : 0);
      const av = p.a[field].slice(from, from+24), bv = p.b[field].slice(from, from+24);
      const lo = Math.floor((Math.min(...av,...bv)-.008)/.02)*.02;
      const hi = Math.ceil((Math.max(...av,...bv)+.008)/.02)*.02;
      const f = frame("st-pair-plot", {label: metric.selectedOptions[0].text + " for the two selected runs, steps " + start + " through " + end,
        xdomain:[start,end], xticks:[start,start+8,start+16,end], xfmt:number,
        ydomain:[lo,hi], yticks:[lo,(lo+hi)/2,hi], yfmt:v => v.toFixed(2), height:187, left:43, right:24});
      for (const [values,color,dash] of [[av,teal,""],[bv,orange,"5 3"]]) {
        const points = values.map((v,i) => f.x(start+i)+","+f.y(v)).join(" ");
        svg(f.plot,"polyline",{points,fill:"none",stroke:color,"stroke-width":2.1,"stroke-dasharray":dash,"stroke-linejoin":"round"});
      }
      const labels = [p.a.lr,p.b.lr].map(lr => {const span = document.createElement("span"); span.textContent = "LR " + lr; return span;});
      byId("st-pair-legend").replaceChildren(...labels);
      byId("st-window-number").textContent = number(start);
      byId("st-pair-y").textContent = (field === "raw" ? "Training loss" : "Loss minus the 51-step mean") + " (nats per token)";
      byId("st-pair-read").textContent = "Matched SD " + p.matched.toFixed(5) + " · independently paired SD " + p.independent.toFixed(5)
        + " · " + (p.independent/p.matched).toFixed(2) + "× reduction · correlation " + p.correlation.toFixed(5) + ".";
      byId("st-window-a").textContent = "LR " + p.a.lr; byId("st-window-b").textContent = "LR " + p.b.lr;
      populateRows("st-window-rows",av.map((v,i) => [number(start+i),v.toFixed(5),bv[i].toFixed(5)]));
    }
    readyFigure("st-pair-figure"); reveal("st-window-details");
    select.addEventListener("change",draw); metric.addEventListener("change",draw); windowStart.addEventListener("input",draw);
    draw(); onWidthChange("st-pair-plot",draw);
  }

  seedFigure(); editFigure();
  loadHistories().then(runs => { histogram(runs); pairedFigure(runs); }).catch(() => {
    for (const id of ["st-hist-plot","st-pair-plot"]) byId(id).textContent = "The interactive data could not load. The CSV and the reported measurements are available below.";
  });
})();
