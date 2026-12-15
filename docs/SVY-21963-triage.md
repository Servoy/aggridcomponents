# Triage Report — SVY-21963
**Verdict:** PROCEED

## Reported problem
In the Data Grid, when `onColumnDataChange` returns `false`, the client throws `TypeError: ...api.getValue is not a function`. The invalid-cell state and the restart of editing are skipped, so the user gets no feedback that the value was rejected. Reported on aggrid package 2026.3.3 with the Titanium NG Client.

## Root-cause assessment
Confirmed. `aggrid/projects/nggrids/src/datagrid/datagrid.ts:2728` calls `_this.agGrid().api.getValue(colId, params.node)`. In the installed ag-grid-community (35.0.1), `GridApi` has no `getValue`. The only match in `gridApi.d.ts` is `getValueColumns`. The replacement is `getCellValue({ colKey, rowNode })`.

The Power Grid already uses the new API (`powergrid/powergrid.ts:2371`: `api.getCellValue({colKey: colId, rowNode: params.node})`). No other `api.getValue` call exists in `projects/nggrids/src`. The other `getValue(` matches are editor class methods, which are unrelated.

The call compiled without a type error, which suggests `agGrid()` or `api` is typed loosely (`any`). That is why the build did not catch it.

The throw happens inside the `.then` callback, before the `invalidCellDataIndex` update and the `stopEditing`/`startEditingCell` restart. This matches the reported symptom exactly.

## Ticket premise check
The premise is correct and the suggested fix is right. The bug is in Servoy component code, not in user code or in ag-grid. `getValue` was removed in a newer AG Grid major (the project went through v33 and now v35). Power Grid was migrated, but Data Grid was missed.

I did not run the app to reproduce it. The conclusion comes from code reading and the installed type definitions.

The legacy AngularJS `groupingtable.js` is not part of the Angular bundle in the report. I did not check it, but it uses an older AG Grid. The implementer should grep it to confirm.

## Approaches considered
1. **No code change needed.** Not viable. It is a real regression on the AG Grid 35 upgrade, and no user-side workaround exists.
   - Pro: nothing to do.
   - Con: the feature stays broken.
2. **Replace the call with `api.getCellValue({ colKey: colId, rowNode: params.node })`**, matching Power Grid. One line, and the semantics are the same as the old call.
   - Pro: tiny, consistent, low risk.
   - Con: none significant. The existing `realValue` handling that follows stays valid.
3. **Fix it, and also type `agGrid()`'s api strictly** so that removed APIs are caught at compile time.
   - Pro: prevents this class of bug.
   - Con: a large refactor with a wide blast radius, out of scope for this ticket.

## Recommendation
PROCEED with approach 2.
- Change the single line in `datagrid.ts:2728`.
- Check `getCellValue` returns the same raw value shape as before, including the `realValue` unwrapping. `getCellValue` may apply the value formatter only if `useFormatter` is set, which is off by default.
- Add a test if feasible: `onColumnDataChange` returns false, then `invalidCellDataIndex` is set and editing restarts.
- Optionally follow up on typing as a separate case.

## Git history findings
- `git blame` on line 2728 points to 14fd09e "SVY-20819 use signals instead of @input in our components" (2026-02-06). That commit only re-touched the line. The `api.getValue` call dates back to ba4c082 (2021, SVY-16137, repo split).
- The AG Grid 33 upgrade was c60205a (SVY-19919). The package is now on 35.0.1.
- `powergrid.ts` already uses `getCellValue`, so it was migrated while datagrid was not.
