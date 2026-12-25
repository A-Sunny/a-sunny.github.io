/* Graph Paper Studio - geometry generators (no DOM dependencies).
   All coordinates are in millimetres with the origin at the top-left of the page. */
(function (root) {
  'use strict';

  const PAPER = {
    a4: [210, 297],
    a3: [297, 420],
    a5: [148, 210],
    letter: [215.9, 279.4],
  };

  const THEMES = {
    white:     { bgColor: '#ffffff', minorColor: '#c7c7c7', majorColor: '#595959', borderColor: '#1a1a1a' },
    blueprint: { bgColor: '#0f3d6e', minorColor: '#5f8fc4', majorColor: '#d7e8fa', borderColor: '#ffffff' },
    cream:     { bgColor: '#fbf6e9', minorColor: '#d9cfb8', majorColor: '#8a7a5c', borderColor: '#3b3226' },
    dark:      { bgColor: '#1b1b1f', minorColor: '#3a3a42', majorColor: '#7a7a86', borderColor: '#e6e6e6' },
  };

  const DEFAULTS = {
    type: 'isometric',
    paper: 'a4',
    orientation: 'portrait',
    margin: 10,
    spacing: 5,
    majorEvery: 5,
    theme: 'white',
    bgColor: '#ffffff',
    minorColor: '#c7c7c7',
    majorColor: '#595959',
    borderColor: '#1a1a1a',
    minorWidth: 0.15,
    majorWidth: 0.32,
    borderWidth: 0.45,
    showBorder: true,
    // type specific
    dotRadius: 0.3,
    hexOrientation: 'pointy',
    spokes: 24,
    logMode: 'semilog',
    decades: 3,
    projection: 'first',
    layout: 'quad',
    headerHeight: 7,
    showLabels: true,
    labelXY: 'XY VIEW (FRONT)',
    labelYZ: 'YZ VIEW (SIDE)',
    labelZX: 'ZX VIEW (TOP)',
    labelIso: 'ISOMETRIC VIEW',
    showTitleBlock: false,
    titleText: 'UNTITLED DRAWING',
    scaleText: '1:1',
    authorText: '',
    dateText: '',
    showAxes: false,
  };

  function pageSize(state) {
    const pair = PAPER[state.paper] || PAPER.a4;
    return state.orientation === 'landscape'
      ? { w: pair[1], h: pair[0] }
      : { w: pair[0], h: pair[1] };
  }

  /* Clip an infinite line (point px,py + t*dx,dy) to a rectangle. */
  function clipLine(px, py, dx, dy, x0, y0, x1, y1) {
    let tmin = -Infinity, tmax = Infinity;
    const axes = [[px, dx, x0, x1], [py, dy, y0, y1]];
    for (const [o, d, lo, hi] of axes) {
      if (Math.abs(d) < 1e-12) {
        if (o < lo || o > hi) return null;
        continue;
      }
      let ta = (lo - o) / d, tb = (hi - o) / d;
      if (ta > tb) { const tmp = ta; ta = tb; tb = tmp; }
      if (ta > tmin) tmin = ta;
      if (tb < tmax) tmax = tb;
    }
    if (tmin > tmax) return null;
    return [px + tmin * dx, py + tmin * dy, px + tmax * dx, py + tmax * dy];
  }

  /* Clip a finite segment to a rectangle (Liang-Barsky). */
  function clipSeg(xa, ya, xb, yb, x0, y0, x1, y1) {
    const dx = xb - xa, dy = yb - ya;
    let tmin = 0, tmax = 1;
    const p = [-dx, dx, -dy, dy];
    const q = [xa - x0, x1 - xa, ya - y0, y1 - ya];
    for (let i = 0; i < 4; i++) {
      if (Math.abs(p[i]) < 1e-12) { if (q[i] < 0) return null; continue; }
      const t = q[i] / p[i];
      if (p[i] < 0) { if (t > tmin) tmin = t; }
      else { if (t < tmax) tmax = t; }
    }
    if (tmin > tmax) return null;
    return [xa + tmin * dx, ya + tmin * dy, xa + tmax * dx, ya + tmax * dy];
  }

  function addLine(els, x1, y1, x2, y2, color, width, clip) {
    const el = { t: 'l', x1, y1, x2, y2, c: color, w: width };
    if (clip) el.clip = clip;
    els.push(el);
  }

  /* Square grid anchored at the top-left of r. */
  function rectGrid(els, r, spacing, majorEvery, P) {
    const nx = Math.floor(r.w / spacing + 1e-9);
    const ny = Math.floor(r.h / spacing + 1e-9);
    for (let i = 0; i <= nx; i++) {
      const x = r.x + i * spacing;
      const maj = majorEvery > 1 && i % majorEvery === 0;
      addLine(els, x, r.y, x, r.y + r.h, maj ? P.major : P.minor, maj ? P.wMajor : P.wMinor);
    }
    for (let j = 0; j <= ny; j++) {
      const y = r.y + j * spacing;
      const maj = majorEvery > 1 && j % majorEvery === 0;
      addLine(els, r.x, y, r.x + r.w, y, maj ? P.major : P.minor, maj ? P.wMajor : P.wMinor);
    }
  }

  /* Triangular lattice: three line families at the given angles (degrees). */
  function triangleGrid(els, r, side, majorEvery, angles, P) {
    const spacing = side * Math.sqrt(3) / 2;
    const corners = [[0, 0], [r.w, 0], [0, r.h], [r.w, r.h]];
    for (const deg of angles) {
      const th = deg * Math.PI / 180;
      const dx = Math.cos(th), dy = Math.sin(th);
      const nx = -dy, ny = dx;
      const projs = corners.map(([cx, cy]) => nx * cx + ny * cy);
      const kmin = Math.floor(Math.min.apply(null, projs) / spacing);
      const kmax = Math.ceil(Math.max.apply(null, projs) / spacing);
      for (let k = kmin; k <= kmax; k++) {
        const off = k * spacing;
        const seg = clipLine(r.x + nx * off, r.y + ny * off, dx, dy,
          r.x, r.y, r.x + r.w, r.y + r.h);
        if (!seg) continue;
        const maj = majorEvery > 1 && ((k % majorEvery) + majorEvery) % majorEvery === 0;
        addLine(els, seg[0], seg[1], seg[2], seg[3],
          maj ? P.major : P.minor, maj ? P.wMajor : P.wMinor);
      }
    }
  }

  function dotGrid(els, r, spacing, majorEvery, dotR, P) {
    const nx = Math.floor(r.w / spacing + 1e-9);
    const ny = Math.floor(r.h / spacing + 1e-9);
    for (let i = 0; i <= nx; i++) {
      for (let j = 0; j <= ny; j++) {
        const maj = majorEvery > 1 && i % majorEvery === 0 && j % majorEvery === 0;
        els.push({
          t: 'c', cx: r.x + i * spacing, cy: r.y + j * spacing,
          r: maj ? dotR * 1.8 : dotR, c: maj ? P.major : P.minor, fill: true,
        });
      }
    }
  }

  function hexGrid(els, r, side, orientation, P) {
    const rt3 = Math.sqrt(3), s = side;
    const centers = [];
    if (orientation === 'flat') {
      const dx = 1.5 * s, dy = rt3 * s;
      const cols = Math.ceil(r.w / dx) + 2, rows = Math.ceil(r.h / dy) + 2;
      for (let i = -1; i < cols; i++) {
        for (let j = -1; j < rows; j++) {
          centers.push([r.x + i * dx, r.y + j * dy + ((i & 1) ? dy / 2 : 0)]);
        }
      }
    } else {
      const dx = rt3 * s, dy = 1.5 * s;
      const cols = Math.ceil(r.w / dx) + 2, rows = Math.ceil(r.h / dy) + 2;
      for (let j = -1; j < rows; j++) {
        for (let i = -1; i < cols; i++) {
          centers.push([r.x + i * dx + ((j & 1) ? dx / 2 : 0), r.y + j * dy]);
        }
      }
    }
    const base = orientation === 'flat' ? 0 : -90;
    const seen = new Set();
    const key = (x, y) => Math.round(x * 100) + ',' + Math.round(y * 100);
    for (const [cx, cy] of centers) {
      const v = [];
      for (let k = 0; k < 6; k++) {
        const a = (base + 60 * k) * Math.PI / 180;
        v.push([cx + s * Math.cos(a), cy + s * Math.sin(a)]);
      }
      for (let k = 0; k < 6; k++) {
        const a = v[k], b = v[(k + 1) % 6];
        const seg = clipSeg(a[0], a[1], b[0], b[1], r.x, r.y, r.x + r.w, r.y + r.h);
        if (!seg) continue;
        const ka = key(seg[0], seg[1]), kb = key(seg[2], seg[3]);
        const edgeKey = ka < kb ? ka + '|' + kb : kb + '|' + ka;
        if (seen.has(edgeKey)) continue;
        seen.add(edgeKey);
        addLine(els, seg[0], seg[1], seg[2], seg[3], P.minor, P.wMinor);
      }
    }
  }

  function polarGrid(els, r, spacing, majorEvery, spokes, P) {
    const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
    const maxR = Math.hypot(r.w / 2, r.h / 2);
    const clip = { x: r.x, y: r.y, w: r.w, h: r.h };
    let k = 1;
    for (let rad = spacing; rad <= maxR + 1e-6; rad += spacing, k++) {
      const maj = majorEvery > 1 && k % majorEvery === 0;
      els.push({
        t: 'c', cx, cy, r: rad, c: maj ? P.major : P.minor,
        w: maj ? P.wMajor : P.wMinor, fill: false, clip,
      });
    }
    const n = Math.max(3, Math.round(spokes));
    for (let i = 0; i < n; i++) {
      const a = (2 * Math.PI * i) / n;
      const seg = clipLine(cx, cy, Math.cos(a), Math.sin(a), r.x, r.y, r.x + r.w, r.y + r.h);
      if (seg) addLine(els, seg[0], seg[1], seg[2], seg[3], P.minor, P.wMinor);
    }
  }

  function logGrid(els, r, state, P) {
    const mode = state.logMode === 'loglog' ? 'loglog' : 'semilog';
    const decades = Math.max(1, Math.min(8, Math.round(+state.decades || 3)));
    const spacing = Math.max(0.5, +state.spacing || 5);
    const majorEvery = Math.max(1, Math.round(+state.majorEvery || 1));

    const dw = r.w / decades;
    for (let d = 0; d <= decades; d++) {
      for (let m = 1; m <= 9; m++) {
        if (d === decades && m > 1) continue;
        const x = r.x + (d + Math.log10(m)) * dw;
        if (x > r.x + r.w + 1e-6) continue;
        const maj = m === 1;
        addLine(els, x, r.y, x, r.y + r.h, maj ? P.major : P.minor, maj ? P.wMajor : P.wMinor);
      }
    }
    if (mode === 'loglog') {
      const dh = r.h / decades;
      for (let d = 0; d <= decades; d++) {
        for (let m = 1; m <= 9; m++) {
          if (d === decades && m > 1) continue;
          const y = r.y + (d + Math.log10(m)) * dh;
          if (y > r.y + r.h + 1e-6) continue;
          const maj = m === 1;
          addLine(els, r.x, y, r.x + r.w, y, maj ? P.major : P.minor, maj ? P.wMajor : P.wMinor);
        }
      }
    } else {
      const ny = Math.floor(r.h / spacing + 1e-9);
      for (let j = 0; j <= ny; j++) {
        const y = r.y + j * spacing;
        const maj = majorEvery > 1 && j % majorEvery === 0;
        addLine(els, r.x, y, r.x + r.w, y, maj ? P.major : P.minor, maj ? P.wMajor : P.wMinor);
      }
    }
  }

  function addAxes(els, r, P) {
    const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
    const w = Math.max(P.wMajor, 0.25);
    addLine(els, r.x, cy, r.x + r.w, cy, P.border, w);
    addLine(els, cx, r.y, cx, r.y + r.h, P.border, w);
    els.push({ t: 't', x: r.x + r.w - 4.5, y: cy - 1.6, text: 'X', size: 7, c: P.border, bold: true });
    els.push({ t: 't', x: cx + 1.6, y: r.y + 4.5, text: 'Y', size: 7, c: P.border, bold: true });
  }

  function engineering(els, state, P, r) {
    const first = state.projection !== 'third';
    const layout = state.layout === 'miter' ? 'miter' : 'quad';
    const hh = Math.max(2, +state.headerHeight || 7);
    const spacing = Math.max(0.5, +state.spacing || 5);
    const majorEvery = Math.max(1, Math.round(+state.majorEvery || 1));
    const midX = r.x + r.w / 2, midY = r.y + r.h / 2;

    const rect = (x, y, w, h) => ({ x, y, w, h });
    let panels, miterCell = null, dividers = [];

    if (layout === 'quad') {
      const TL = rect(r.x, r.y, midX - r.x, midY - r.y);
      const TR = rect(midX, r.y, r.x + r.w - midX, midY - r.y);
      const BL = rect(r.x, midY, midX - r.x, r.y + r.h - midY);
      const BR = rect(midX, midY, r.x + r.w - midX, r.y + r.h - midY);
      if (first) panels = { XY: TL, YZ: TR, ZX: BL, ISO: BR };
      else panels = { ZX: TL, ISO: TR, XY: BL, YZ: BR };
      dividers = [
        [midX, r.y, midX, r.y + r.h],
        [r.x, midY, r.x + r.w, midY],
      ];
    } else {
      const orthoW = r.w * 0.60;
      const ox1 = r.x + orthoW;
      const omx = r.x + orthoW / 2;
      const TL = rect(r.x, r.y, omx - r.x, midY - r.y);
      const TR = rect(omx, r.y, ox1 - omx, midY - r.y);
      const BL = rect(r.x, midY, omx - r.x, r.y + r.h - midY);
      const BR = rect(omx, midY, ox1 - omx, r.y + r.h - midY);
      const iso = rect(ox1, r.y, r.x + r.w - ox1, r.h);
      if (first) { panels = { XY: TL, YZ: TR, ZX: BL, ISO: iso }; miterCell = BR; }
      else { panels = { ZX: TL, XY: BL, YZ: BR, ISO: iso }; miterCell = TR; }
      dividers = [
        [ox1, r.y, ox1, r.y + r.h],
        [r.x, midY, ox1, midY],
        [omx, r.y, omx, r.y + r.h],
      ];
    }

    const labelKeys = { XY: 'labelXY', YZ: 'labelYZ', ZX: 'labelZX', ISO: 'labelIso' };
    for (const key of ['XY', 'YZ', 'ZX', 'ISO']) {
      const p = panels[key];
      const grid = rect(p.x, p.y + hh, p.w, Math.max(1, p.h - hh));
      if (key === 'ISO') triangleGrid(els, grid, spacing, majorEvery, [90, 30, 150], P);
      else rectGrid(els, grid, spacing, majorEvery, P);
      if (state.showLabels) {
        const text = String(state[labelKeys[key]] || '').trim();
        if (text) {
          els.push({ t: 't', x: p.x + 3, y: p.y + hh * 0.68, text, size: 8.5, c: P.border, bold: true });
        }
      }
    }
    if (miterCell) {
      addLine(els, miterCell.x, miterCell.y, miterCell.x + miterCell.w, miterCell.y + miterCell.h,
        P.major, P.wMajor);
    }
    for (const [xa, ya, xb, yb] of dividers) addLine(els, xa, ya, xb, yb, P.border, P.wBorder);
  }

  function titleBlock(els, r, state, P) {
    const W = Math.min(88, r.w * 0.45), H = 20;
    const x = r.x + r.w - W, y = r.y + r.h - H;
    els.push({ t: 'r', x, y, w: W, h: H, fill: P.bg, stroke: P.border, sw: P.wBorder });
    const split = y + H * 0.55;
    addLine(els, x, split, x + W, split, P.border, P.wBorder * 0.6);
    els.push({
      t: 't', x: x + 3, y: y + H * 0.55 * 0.68,
      text: String(state.titleText || 'UNTITLED DRAWING'), size: 9.5, c: P.border, bold: true,
    });
    const parts = [];
    if (state.scaleText) parts.push('SCALE: ' + state.scaleText);
    if (state.dateText) parts.push('DATE: ' + state.dateText);
    if (state.authorText) parts.push('DRAWN: ' + state.authorText);
    if (parts.length) {
      els.push({
        t: 't', x: x + 3, y: split + (H * 0.45) * 0.68,
        text: parts.join('   '), size: 6.5, c: P.border, bold: false,
      });
    }
  }

  function buildScene(state) {
    const { w, h } = pageSize(state);
    const margin = Math.max(0, +state.margin || 0);
    const r = { x: margin, y: margin, w: w - 2 * margin, h: h - 2 * margin };
    const P = {
      bg: state.bgColor,
      minor: state.minorColor,
      major: state.majorColor,
      border: state.borderColor,
      wMinor: Math.max(0.02, +state.minorWidth || 0.15),
      wMajor: Math.max(0.02, +state.majorWidth || 0.32),
      wBorder: Math.max(0.02, +state.borderWidth || 0.45),
    };
    const spacing = Math.max(0.5, +state.spacing || 5);
    const majorEvery = Math.max(1, Math.round(+state.majorEvery || 1));
    const els = [];
    const type = state.type;

    if (type === 'isometric') {
      triangleGrid(els, r, spacing, majorEvery, [90, 30, 150], P);
    } else if (type === 'triangular') {
      triangleGrid(els, r, spacing, majorEvery, [0, 60, 120], P);
    } else if (type === 'square') {
      rectGrid(els, r, spacing, majorEvery, P);
      if (state.showAxes) addAxes(els, r, P);
    } else if (type === 'dot') {
      dotGrid(els, r, spacing, majorEvery, Math.max(0.05, +state.dotRadius || 0.3), P);
      if (state.showAxes) addAxes(els, r, P);
    } else if (type === 'hex') {
      hexGrid(els, r, spacing, state.hexOrientation, P);
    } else if (type === 'polar') {
      polarGrid(els, r, spacing, majorEvery, state.spokes, P);
    } else if (type === 'semilog' || type === 'loglog') {
      logGrid(els, r, Object.assign({}, state, {
        logMode: type === 'loglog' ? 'loglog' : 'semilog',
      }), P);
    } else if (type === 'engineering') {
      engineering(els, state, P, r);
      if (state.showTitleBlock) titleBlock(els, r, state, P);
    }

    if (state.showBorder) {
      addLine(els, r.x, r.y, r.x + r.w, r.y, P.border, P.wBorder);
      addLine(els, r.x + r.w, r.y, r.x + r.w, r.y + r.h, P.border, P.wBorder);
      addLine(els, r.x + r.w, r.y + r.h, r.x, r.y + r.h, P.border, P.wBorder);
      addLine(els, r.x, r.y + r.h, r.x, r.y, P.border, P.wBorder);
    }

    return { w, h, bg: P.bg, elements: els };
  }

  root.GraphGen = { PAPER, THEMES, DEFAULTS, pageSize, buildScene };
})(typeof window !== 'undefined' ? window : globalThis);
