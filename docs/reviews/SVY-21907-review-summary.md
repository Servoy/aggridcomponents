# Review Summary — SVY-21907: Resolve AG Grid deprecation warnings #306 (debug, tooltipValueGetter)

**Risk: LOW** — the deprecated options are gone and tooltips set the supported way (a column's tooltip dataprovider) work in both grids. Verified by hand in Servoy Developer.

Reviewed: `aggridcomponents`, commit `4dd1c5a` on `master` (3 files, +6/-7). Resolved after review.

## Release target
**INDETERMINATE.** Fix Version `2026.12` (unreleased). No remote branch reports source version 2026.12: `master` is 2026.9.3-pre and the latest tag is v2026.9.2. The commit is only on `master`.

## What was tested (manual, Servoy Developer, ag-grid 36.3.0, commit `4dd1c5a`)
Test forms `zz_svy21907_tooltip` (Data Grid on `example_data/employees`) and `zz_svy21907_power` (Power Grid, data from `renderData`) in the `closePopup` workspace solution. They are not in the repo.

**Data Grid**
1. Column with tooltip dataprovider `address`: hover shows the employee's address.
2. Column with the tooltip property set to another dataprovider in the column's properties: hover shows that value.
3. Columns without a tooltip dataprovider: no tooltip.
4. Browser and Developer console: no AG Grid warning #306 for `debug`, `tooltipValueGetter` or `tooltipField`.

**Power Grid**
1. Column with `tooltip` = another dataprovider: hover shows that row's value (e.g. `info for Azz`).
2. Mixed-case column dataprovider with `tooltip` = the lower-case data key: hover shows the value. `renderData` lower-cases the row keys, so the tooltip name must be lower case, same as with the old `tooltipField`.
3. Columns without `tooltip`: no tooltip.

**Automated:** the author reports build and 800 unit tests passing. Not re-run during review.

## Notes / follow-ups
- A solution that sets the deprecated `tooltipField` or `tooltipValueGetter` itself in a Data Grid `columnDef`/`columnOptions` no longer gets that tooltip, because the component now sets `colDef.tooltip`, which AG Grid 36.3 ranks first. The supported way is the column's tooltip dataprovider (or `columnDef.tooltip`, which also works). Worth a line in the release notes.
- Power Grid's tooltip callback uses lodash `get` (`powergrid.ts:978`): dotted or bracketed dataprovider names with `suppressFieldDotNotation` behave differently from `tooltipField`. Edge case only.
- The package needs ag-grid >= 36.2 for `colDef.tooltip`. `package.json` pins 36.3.0, but there is no package-lock, so stale local `node_modules` (36.1.0 was found) silently lose all tooltips. Reinstall before testing.
- Documentation drift: `.opencode/sdd/project-context.md` names `NGGridComponent` and Cypress tests; `AGENTS.md` lists version 2026.9.0, the MANIFEST says 2026.9.3-pre.
