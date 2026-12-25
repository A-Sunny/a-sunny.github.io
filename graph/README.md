# Graph Paper Studio

A static, zero-build web app that generates printable graph paper and engineering drawing sheets. Everything runs in the browser - no server, no dependencies, no tracking.

## Features

**Graph types**
- Isometric (vertical + 30 degree isometric axes)
- Engineering 4-view sheet: XY (front), YZ (side), ZX (top) orthographic grids + isometric panel
  - First-angle (ISO) and third-angle (ASME) placement
  - 2x2 quadrant layout, or orthographic block + 45 degree miter cell + full-height isometric column
  - Editable panel labels, optional title block
- Square grid (optional X / Y axes)
- Dot grid
- Triangular grid (0 / 60 / 120 degrees)
- Hex grid (pointy-top or flat-top)
- Polar grid (configurable spokes)
- Semi-log and log-log paper

**Customization**
- Paper: A4, A3, A5, Letter; portrait or landscape
- Margin, spacing, major-line interval
- Line colors and widths for minor lines, major lines and border; background color
- Themes: White (print), Blueprint, Cream, Dark, or Custom
- Border, labels, axes and title block toggles

**Preview**
- Zoom controls: buttons, slider (25% - 400%), Ctrl/Cmd + wheel, pan by scrolling when zoomed
- **Actual size**: shows the sheet at true physical size (100%) for print preview
- **Calibrate**: match the on-screen 100 mm bar to a real ruler once; the scale is saved in `localStorage` and normalised against `devicePixelRatio`, so actual size stays correct when browser zoom or display scaling changes

**Export**
- Print (exact-size `@page`, print at 100% / Actual size)
- Vector PDF (generated client-side, no libraries)
- SVG and 300 dpi PNG
- Copy share link (settings encoded in the URL)
- Starter presets, personal presets saved in `localStorage`, JSON import / export

**Shortcuts** (when not typing in a field): `P` print, `S` SVG, `D` PDF, `N` PNG, `+` / `-` zoom, `0` fit, `1` actual size.

## Run locally

Open `index.html` directly in a browser, or serve this folder:

```bash
python3 -m http.server 8000
# http://localhost:8000
```

Or serve the repository root and open `http://localhost:8000/graph/`.

## Hosting

This folder is part of the `a-sunny.github.io` repository, so GitHub Pages publishes it automatically at:

**https://a-sunny.github.io/graph/**

To update the live site, commit and push to `main`:

```bash
git add graph
git commit -m "Update graph paper studio"
git push origin main
```

No build step, no GitHub Actions workflow and no `.nojekyll` file are required: all paths are relative, so the app works from the `/graph/` subpath.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Page layout and controls |
| `style.css` | UI styles (dark / light) and print CSS |
| `generators.js` | Geometry generators, paper sizes, themes, defaults |
| `exporters.js` | Canvas preview, SVG, PDF, PNG and print output |
| `presets.js` | Starter presets |
| `app.js` | State, UI wiring, exports, presets, share links |
