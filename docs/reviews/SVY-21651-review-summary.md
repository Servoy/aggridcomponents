# Review Summary: SVY-21651 AG Grid 36 selected row color override

**Risk: MODERATE.** The fix pins `--ag-selected-row-background-color` to `transparent` on every selected row, so a solution or theme that colours selected rows through that variable is now ignored.

**Scope reviewed:** `aggridcomponents`, commit `d98847d` on `master` (`ag-grid-custom.css`, new `selectionoverlay.browser.spec.ts`, `typings.d.ts`).

## Release target: INDETERMINATE
- Fix Version `2026.9.0` is no longer a supported line (confirmed by the reviewer), so the tag mismatch (`v2026.9.0` lacks the fix, `v2026.9.2` has it) is not a finding.
- The reviewer states the current release is 2026.12 and master is 2027.03. After `git fetch`, `origin/master` still reads `Bundle-Version 2026.9.3-pre`, and there is no `2026.12` or `2027.03` branch or tag. Whether the fix reached the 2026.12 release line could not be confirmed from the repository.

## Automated check run after the review
- `selectionoverlay.browser.spec.ts` in chromium (Playwright headless shell): 5 of 5 tests passed. This covers the transparent overlay in alpine and the simulated servoy theme, the exact gold row colour, and a popup keeping its theme colour. It does not use the shipped Servoy theme.

## Manual test plan
**Verifying the fix**
1. Run a solution with `ag-theme-servoy` and a style class that sets `.ag-row-selected { background-color: <gold> }`. A selected row must show exactly the gold, not an olive blend.
2. Repeat in a datagrid and a powergrid, in NG Client and TiNG.
3. Repeat with `ag-theme-alpine`.

**Regression checks**
1. No custom colour: the selected row shows the default `rgba(33,150,243,0.3)` blue.
2. Hover over a selected row: the background stays valid and the hover layer is visible.
3. Solution that sets `--ag-selected-row-background-color` on `.ag-table` or the theme: expected to be ignored (default blue).
4. Alpine grid with a rich-select or autocomplete editor, and the aggregation-function list: popup highlight is visible in the theme colour.
5. Selected row containing an in-cell list editor, and row dragging onto a selected row, if the solution uses them.

Automated: `cd aggrid; npx ng run @servoy/nggrids:test-browser --no-watch --include projects/nggrids/src/selectionoverlay.browser.spec.ts` (needs `npx playwright install chromium` once), then `npm run lint` and `npm run build`. Only the browser spec was run (passed); lint and build were not.

## Possible improvements and follow-ups
- Decide whether ignoring the variable on selected rows is the supported behaviour, with `background-color` on `.ag-row-selected` as the only route. Customer solutions cannot be searched from the repo.
- The spec simulates `ag-theme-servoy` with one inline rule and loads the alpine theme. It does not use the shipped Servoy theme. Check the result against the real theme and AG Grid 36.3.0.
- The hovered-and-selected state, and a selected row that is a row-drag target (`.ag-row-highlight-inside`), were not checked visually.
- Anything rendered inside a selected row that reads the variable (inline editors, master-detail) loses its selected colour. The spec only tests popups attached to the grid root.
- `typings.d.ts` declares `*.css?raw`, but the spec imports CSS with `?inline`, so the declaration is unused.
- Alpine popups (rich select, autocomplete, agg-func list) now get a real highlight where they had none. This is probably intended and the spec asserts it.
- Security: no relevance.
