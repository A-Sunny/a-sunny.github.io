/* Graph Paper Maker - starter presets (standard paper types). */
(function (root) {
  'use strict';

  const STARTER_PRESETS = [
    { id: 'iso-5', name: 'Isometric 5 mm', patch: { type: 'isometric', paper: 'a4', orientation: 'portrait', spacing: 5, majorEvery: 5 } },
    { id: 'iso-10', name: 'Isometric 10 mm', patch: { type: 'isometric', paper: 'a4', orientation: 'portrait', spacing: 10, majorEvery: 5 } },
    { id: 'eng-first', name: 'Engineering - First angle', patch: { type: 'engineering', paper: 'a4', orientation: 'landscape', margin: 10, projection: 'first', layout: 'quad', spacing: 2, majorEvery: 10, showLabels: true, showTitleBlock: false } },
    { id: 'eng-third', name: 'Engineering - Third angle', patch: { type: 'engineering', paper: 'a4', orientation: 'landscape', margin: 10, projection: 'third', layout: 'quad', spacing: 2, majorEvery: 10, showLabels: true, showTitleBlock: false } },
    { id: 'graph-5', name: 'Graph paper 5 mm', patch: { type: 'square', paper: 'a4', orientation: 'portrait', margin: 10, spacing: 5, majorEvery: 10, showAxes: false } },
    { id: 'graph-1', name: 'Graph paper 1 mm', patch: { type: 'square', paper: 'a4', orientation: 'portrait', margin: 10, spacing: 1, majorEvery: 10, showAxes: false } },
    { id: 'dot-5', name: 'Dot grid 5 mm', patch: { type: 'dot', paper: 'a4', orientation: 'portrait', spacing: 5, majorEvery: 5, dotRadius: 0.3 } },
    { id: 'tri-5', name: 'Triangular 5 mm', patch: { type: 'triangular', paper: 'a4', orientation: 'portrait', spacing: 5, majorEvery: 5 } },
    { id: 'hex-8', name: 'Hex grid 8 mm', patch: { type: 'hex', paper: 'a4', orientation: 'portrait', spacing: 8, hexOrientation: 'pointy' } },
    { id: 'polar', name: 'Polar grid', patch: { type: 'polar', paper: 'a4', orientation: 'portrait', spacing: 10, majorEvery: 5, spokes: 24 } },
    { id: 'semilog', name: 'Semi-log paper', patch: { type: 'semilog', paper: 'a4', orientation: 'portrait', spacing: 5, majorEvery: 5, decades: 3 } },
    { id: 'loglog', name: 'Log-log paper', patch: { type: 'loglog', paper: 'a4', orientation: 'portrait', spacing: 5, majorEvery: 5, decades: 3 } },
  ];

  root.GraphPresets = { STARTER_PRESETS };
})(typeof window !== 'undefined' ? window : globalThis);
