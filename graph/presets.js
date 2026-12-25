/* Graph Paper Studio - starter presets. */
(function (root) {
  'use strict';

  const STARTER_PRESETS = [
    { id: 'iso-5', name: 'Isometric 5 mm', patch: { type: 'isometric', paper: 'a4', orientation: 'portrait', spacing: 5, majorEvery: 5 } },
    { id: 'iso-10', name: 'Isometric 10 mm', patch: { type: 'isometric', spacing: 10, majorEvery: 5 } },
    { id: 'eng-first', name: 'Engineering - First angle', patch: { type: 'engineering', paper: 'a4', orientation: 'landscape', projection: 'first', layout: 'quad', spacing: 5, majorEvery: 5, showLabels: true, showTitleBlock: false } },
    { id: 'eng-third', name: 'Engineering - Third angle', patch: { type: 'engineering', paper: 'a4', orientation: 'landscape', projection: 'third', layout: 'quad', spacing: 5, majorEvery: 5, showLabels: true, showTitleBlock: false } },
    { id: 'eng-miter', name: 'Engineering - Miter layout', patch: { type: 'engineering', paper: 'a4', orientation: 'landscape', projection: 'first', layout: 'miter', spacing: 5, majorEvery: 5, showLabels: true, showTitleBlock: false } },
    { id: 'eng-title', name: 'Engineering - Title block', patch: { type: 'engineering', paper: 'a4', orientation: 'landscape', projection: 'first', layout: 'quad', spacing: 5, majorEvery: 5, showLabels: true, showTitleBlock: true, titleText: 'PROJECT TITLE', scaleText: '1:1' } },
    { id: 'square-5', name: 'Square grid 5 mm', patch: { type: 'square', orientation: 'portrait', spacing: 5, majorEvery: 5 } },
    { id: 'dot-5', name: 'Dot grid 5 mm', patch: { type: 'dot', orientation: 'portrait', spacing: 5, majorEvery: 5, dotRadius: 0.3 } },
    { id: 'tri-5', name: 'Triangular 5 mm', patch: { type: 'triangular', orientation: 'portrait', spacing: 5, majorEvery: 5 } },
    { id: 'hex-8', name: 'Hex grid 8 mm', patch: { type: 'hex', orientation: 'portrait', spacing: 8, hexOrientation: 'pointy' } },
    { id: 'polar', name: 'Polar grid', patch: { type: 'polar', orientation: 'portrait', spacing: 10, majorEvery: 5, spokes: 24 } },
    { id: 'semilog', name: 'Semi-log paper', patch: { type: 'semilog', orientation: 'portrait', spacing: 5, majorEvery: 5, decades: 3 } },
    { id: 'loglog', name: 'Log-log paper', patch: { type: 'loglog', orientation: 'portrait', decades: 3 } },
    { id: 'blueprint-iso', name: 'Blueprint isometric', patch: { type: 'isometric', orientation: 'portrait', spacing: 5, majorEvery: 5, theme: 'blueprint' } },
    { id: 'blueprint-eng', name: 'Blueprint engineering', patch: { type: 'engineering', orientation: 'landscape', spacing: 5, majorEvery: 5, theme: 'blueprint' } },
  ];

  root.GraphPresets = { STARTER_PRESETS };
})(typeof window !== 'undefined' ? window : globalThis);
