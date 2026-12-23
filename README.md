# Maze Plot Studio v0.1.0

Original procedural maze artwork for pen plotters, inspired by the general idea of plotting map geometry. No game maps, graphics, music, or source data are bundled.

## Launch

For the portable single-file version, open `Maze-Plot-Studio.html` in a browser.
For the modular source, run `python3 -m http.server 8000` in this folder, then open http://localhost:8000. For GitHub Pages, publish the root of the main branch. No server or external dependencies are required.

## Features

- Text or numeric seed; reproducible DFS and randomised Prim mazes with optional loops.
- Single-line, architectural outline, and wall hatching.
- Shortest solution route using breadth-first search; animated preview.
- A4, A5 and A6, plus 6×4 inch index card, portrait or landscape.
- Actual size SVG in millimetres with no raster content, fills, or font dependencies.
- Single or two-pen exports; separately downloadable wall and route passes.
- Pen-down length, estimated inter-path travel, path count and feature-width warning.
- Embedded SVG settings, plus JSON settings save/reload.

The wall outline is the exact boundary of a union of rectangular wall tiles, rather than overlapping doubles at junctions. Collinear wall strokes are merged. Hatch segments are clipped within the wall tiles. Pen-up estimate excludes homing and is not a route optimisation. The optional loop parameter probabilistically removes a wall at each eligible dead end.

## Test

Run `npm test` (Node.js 20 or later). Tests cover deterministic connected mazes, loops, page dimensions, vector bounds, settings validation, separate passes and duplicate wall edges.

## Plotting 

Use actual-size import on your T-A4, verify origin and margins, and disable "fit to page" if size must be preserved. The default uses a nominal 0.36 mm EF nib. Start with the simpler wall pass on scrap paper before trying denser hatched styles. No physical plotter validation has been performed yet.
