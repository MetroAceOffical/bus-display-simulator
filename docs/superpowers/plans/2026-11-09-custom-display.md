# Custom display editor implementation plan

Goal: Editable non-overlapping rectangular LED regions on a pixel-sized screen, with transparent unused area, 124 preset, and local configuration files.

Architecture: Model owns pixel geometry, validation and preset; renderer paints independent region grids to an export canvas; app presents a selectable draggable overlay and form controls. No server, packaged fonts, or dependencies.

1. Test geometry, non-overlap, expansion, fit, snapping and configuration validation before implementing model.
2. Render each region separately with independently configured grid, shape, colors and text; preserve the 124 preset's glyph rasterization and geometry.
3. Add region editor, pointer drag/resize, keyboard movement, edge snap, dimensions and explicit overflow resolution dialog.
4. Add JSON save/load and transparent PNG export, then verify model and browser interactions and document limits.
