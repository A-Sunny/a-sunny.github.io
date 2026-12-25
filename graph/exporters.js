/* Graph Paper Maker - renderers and exporters (canvas preview, SVG, PDF, PNG, print). */
(function (root) {
  'use strict';

  const MM_TO_PT = 72 / 25.4;
  const PT_TO_MM = 25.4 / 72;

  function hexToRgb(hex) {
    let h = String(hex || '#000000').replace('#', '').trim();
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    const n = parseInt(h, 16);
    if (isNaN(n)) return [0, 0, 0];
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }

  function fmt(v) {
    return (Math.round(v * 1000) / 1000).toString();
  }

  function xmlEscape(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function pdfEscape(s) {
    return String(s).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)')
      .replace(/[\r\n]/g, ' ');
  }

  /* ---------------------------------------------------------------- canvas */

  function drawScene(canvas, scene, cssW, dpr) {
    const scale = cssW / scene.w;
    const cssH = scene.h * scale;
    canvas.width = Math.max(1, Math.round(cssW * dpr));
    canvas.height = Math.max(1, Math.round(cssH * dpr));
    canvas.style.width = cssW + 'px';
    canvas.style.height = cssH + 'px';
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
    ctx.fillStyle = scene.bg;
    ctx.fillRect(0, 0, scene.w, scene.h);
    ctx.lineJoin = 'miter';
    ctx.lineCap = 'butt';
    // Keep hairlines visible on low-zoom previews (never thinner than 0.5 device px).
    const minLine = 0.5 / Math.max(1e-6, scale * dpr);

    for (const el of scene.elements) {
      if (el.clip) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(el.clip.x, el.clip.y, el.clip.w, el.clip.h);
        ctx.clip();
      }
      if (el.t === 'l') {
        ctx.strokeStyle = el.c;
        ctx.lineWidth = Math.max(el.w, minLine);
        ctx.beginPath();
        ctx.moveTo(el.x1, el.y1);
        ctx.lineTo(el.x2, el.y2);
        ctx.stroke();
      } else if (el.t === 'c') {
        ctx.beginPath();
        ctx.arc(el.cx, el.cy, el.r, 0, Math.PI * 2);
        if (el.fill) {
          ctx.fillStyle = el.c;
          ctx.fill();
        } else {
          ctx.strokeStyle = el.c;
          ctx.lineWidth = Math.max(el.w, minLine);
          ctx.stroke();
        }
      } else if (el.t === 'r') {
        if (el.fill) {
          ctx.fillStyle = el.fill;
          ctx.fillRect(el.x, el.y, el.w, el.h);
        }
        if (el.stroke) {
          ctx.strokeStyle = el.stroke;
          ctx.lineWidth = Math.max(el.sw, minLine);
          ctx.strokeRect(el.x, el.y, el.w, el.h);
        }
      } else if (el.t === 't') {
        ctx.fillStyle = el.c;
        ctx.font = (el.bold ? '700 ' : '400 ') + (el.size * PT_TO_MM) + 'px Helvetica, Arial, sans-serif';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(el.text, el.x, el.y);
      }
      if (el.clip) ctx.restore();
    }
  }

  /* ------------------------------------------------------------------- SVG */

  function toSVG(scene) {
    const w = scene.w, h = scene.h;
    const defs = [];
    const clipIds = new Map();
    let clipSeq = 0;

    function clipId(c) {
      const k = [c.x, c.y, c.w, c.h].join(',');
      if (clipIds.has(k)) return clipIds.get(k);
      const id = 'clip' + (++clipSeq);
      clipIds.set(k, id);
      defs.push('<clipPath id="' + id + '"><rect x="' + fmt(c.x) + '" y="' + fmt(c.y) +
        '" width="' + fmt(c.w) + '" height="' + fmt(c.h) + '"/></clipPath>');
      return id;
    }

    const body = [];
    for (const el of scene.elements) {
      let s = '';
      if (el.t === 'l') {
        s = '<line x1="' + fmt(el.x1) + '" y1="' + fmt(el.y1) + '" x2="' + fmt(el.x2) +
          '" y2="' + fmt(el.y2) + '" stroke="' + el.c + '" stroke-width="' + fmt(el.w) +
          '" stroke-linecap="butt"/>';
      } else if (el.t === 'c') {
        if (el.fill) {
          s = '<circle cx="' + fmt(el.cx) + '" cy="' + fmt(el.cy) + '" r="' + fmt(el.r) +
            '" fill="' + el.c + '"/>';
        } else {
          s = '<circle cx="' + fmt(el.cx) + '" cy="' + fmt(el.cy) + '" r="' + fmt(el.r) +
            '" fill="none" stroke="' + el.c + '" stroke-width="' + fmt(el.w) + '"/>';
        }
      } else if (el.t === 'r') {
        s = '<rect x="' + fmt(el.x) + '" y="' + fmt(el.y) + '" width="' + fmt(el.w) +
          '" height="' + fmt(el.h) + '" fill="' + (el.fill || 'none') + '"' +
          (el.stroke ? ' stroke="' + el.stroke + '" stroke-width="' + fmt(el.sw) + '"' : '') + '/>';
      } else if (el.t === 't') {
        s = '<text x="' + fmt(el.x) + '" y="' + fmt(el.y) + '" font-family="Helvetica, Arial, sans-serif" ' +
          'font-size="' + fmt(el.size * PT_TO_MM) + '"' + (el.bold ? ' font-weight="700"' : '') +
          ' fill="' + el.c + '">' + xmlEscape(el.text) + '</text>';
      }
      if (!s) continue;
      if (el.clip) s = '<g clip-path="url(#' + clipId(el.clip) + ')">' + s + '</g>';
      body.push(s);
    }

    const parts = [
      '<svg xmlns="http://www.w3.org/2000/svg" width="' + fmt(w) + 'mm" height="' + fmt(h) +
      'mm" viewBox="0 0 ' + fmt(w) + ' ' + fmt(h) + '">',
      defs.length ? '<defs>' + defs.join('') + '</defs>' : '',
      '<rect width="' + fmt(w) + '" height="' + fmt(h) + '" fill="' + scene.bg + '"/>',
      body.join('\n'),
      '</svg>',
    ];
    return parts.filter(Boolean).join('\n');
  }

  /* ------------------------------------------------------------------- PDF */

  function toPDF(scene) {
    const enc = new TextEncoder();
    const chunks = [];
    let total = 0;
    const put = (u8) => { chunks.push(u8); total += u8.length; };
    const putStr = (s) => put(enc.encode(s));

    const n = (v) => (v * MM_TO_PT).toFixed(3);
    const yPdf = (v) => n(scene.h - v);
    const rgb = (hex) => hexToRgb(hex).map((c) => c.toFixed(3)).join(' ');

    const ops = [];
    ops.push('q ' + rgb(scene.bg) + ' rg 0 0 ' + n(scene.w) + ' ' + n(scene.h) + ' re f Q');

    for (const el of scene.elements) {
      if (el.clip) {
        ops.push('q ' + n(el.clip.x) + ' ' + yPdf(el.clip.y + el.clip.h) + ' ' +
          n(el.clip.w) + ' ' + n(el.clip.h) + ' re W n');
      }
      if (el.t === 'l') {
        ops.push('q ' + rgb(el.c) + ' RG ' + (el.w * MM_TO_PT).toFixed(3) + ' w ' +
          n(el.x1) + ' ' + yPdf(el.y1) + ' m ' + n(el.x2) + ' ' + yPdf(el.y2) + ' l S Q');
      } else if (el.t === 'c') {
        const cx = el.cx, cy = scene.h - el.cy, r = el.r;
        const k = 0.5522847498 * r;
        const segs = [
          [cx + r, cy - k, cx + k, cy - r, cx, cy - r],
          [cx - k, cy - r, cx - r, cy - k, cx - r, cy],
          [cx - r, cy + k, cx - k, cy + r, cx, cy + r],
          [cx + k, cy + r, cx + r, cy + k, cx + r, cy],
        ];
        let s = 'q ' + rgb(el.c) + ' ';
        s += el.fill ? 'rg ' : 'RG ' + (el.w * MM_TO_PT).toFixed(3) + ' w ';
        s += n(cx + r) + ' ' + n(cy) + ' m ';
        for (const g of segs) {
          s += n(g[0]) + ' ' + n(g[1]) + ' ' + n(g[2]) + ' ' + n(g[3]) + ' ' +
            n(g[4]) + ' ' + n(g[5]) + ' c ';
        }
        s += el.fill ? 'f Q' : 'S Q';
        ops.push(s);
      } else if (el.t === 'r') {
        let s = 'q ';
        if (el.fill) s += rgb(el.fill) + ' rg ';
        if (el.stroke) s += rgb(el.stroke) + ' RG ' + (el.sw * MM_TO_PT).toFixed(3) + ' w ';
        s += n(el.x) + ' ' + yPdf(el.y + el.h) + ' ' + n(el.w) + ' ' + n(el.h) + ' re ';
        if (el.fill && el.stroke) s += 'B';
        else if (el.fill) s += 'f';
        else if (el.stroke) s += 'S';
        else s += 'n';
        s += ' Q';
        ops.push(s);
      } else if (el.t === 't') {
        const font = el.bold ? '/F2' : '/F1';
        ops.push('BT ' + font + ' ' + el.size.toFixed(2) + ' Tf ' + rgb(el.c) +
          ' rg 1 0 0 1 ' + n(el.x) + ' ' + yPdf(el.y) + ' Tm (' + pdfEscape(el.text) + ') Tj ET');
      }
      if (el.clip) ops.push('Q');
    }

    const content = enc.encode(ops.join('\n'));
    const W = scene.w * MM_TO_PT, H = scene.h * MM_TO_PT;

    putStr('%PDF-1.4\n');
    put(new Uint8Array([0x25, 0xE2, 0xE3, 0xCF, 0xD3, 0x0A]));

    const offsets = [];
    offsets.push(total);
    putStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
    offsets.push(total);
    putStr('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');
    offsets.push(total);
    putStr('3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + W.toFixed(3) + ' ' +
      H.toFixed(3) + '] /Resources << /Font << /F1 << /Type /Font /Subtype /Type1 ' +
      '/BaseFont /Helvetica /Encoding /WinAnsiEncoding >> /F2 << /Type /Font ' +
      '/Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >> >> >> ' +
      '/Contents 4 0 R >>\nendobj\n');
    offsets.push(total);
    putStr('4 0 obj\n<< /Length ' + content.length + ' >>\nstream\n');
    put(content);
    putStr('\nendstream\nendobj\n');

    const xref = total;
    putStr('xref\n0 5\n0000000000 65535 f \n');
    for (const off of offsets) putStr(String(off).padStart(10, '0') + ' 00000 n \n');
    putStr('trailer\n<< /Size 5 /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n');

    const out = new Uint8Array(total);
    let p = 0;
    for (const c of chunks) { out.set(c, p); p += c.length; }
    return out;
  }

  /* ------------------------------------------------------------------- PNG */

  function toPNG(scene, dpi) {
    return new Promise((resolve, reject) => {
      try {
        const c = document.createElement('canvas');
        const cssW = scene.w * (dpi / 25.4);
        drawScene(c, scene, cssW, 1);
        c.toBlob((blob) => {
          if (blob) resolve(blob);
          else reject(new Error('PNG encoding failed'));
        }, 'image/png');
      } catch (err) {
        reject(err);
      }
    });
  }

  /* ----------------------------------------------------------------- print */

  function printScene(scene) {
    const root = document.getElementById('print-root');
    const pageStyle = document.getElementById('page-style');
    if (!root) return;
    root.innerHTML = toSVG(scene);
    if (pageStyle) {
      pageStyle.textContent = '@page { size: ' + fmt(scene.w) + 'mm ' + fmt(scene.h) +
        'mm; margin: 0; }';
    }
    requestAnimationFrame(() => {
      requestAnimationFrame(() => window.print());
    });
  }

  root.GraphExport = { MM_TO_PT, drawScene, toSVG, toPDF, toPNG, printScene };
})(typeof window !== 'undefined' ? window : globalThis);
