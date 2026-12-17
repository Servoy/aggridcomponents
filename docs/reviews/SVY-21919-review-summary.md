# Review Summary: SVY-21919

NG Grids groupingtable, multiselect: a queued Shift-click is applied after a later plain click and re-adds its range.

**Risk: LOW.** The plain-click prune addresses the reported symptom and is contained to the Data Grid multiRow selection queue. The other two edits carry no known risk. Nothing was run in a browser.

Scope: `aggridcomponents`, cherry-picks `267b9d2e` (master), `6aa8cb90` (2026.3) and `c7fc4f53` (2025.3). The `datagrid.ts` hunks are logically identical (+15 lines). Only the spec differs, per branch test framework.

## Manual test plan

Setup: multiselect foundset on `aggrid-groupingtable` with a slow `onRecordSelection` (for example `application.sleep(500)`).

**Verifying the fix**
1. Click row 1, Shift-click row 4, then plain-click row 6 within about 100 ms. Only row 6 should be selected, in the grid and in `foundset.selectedRecords`. Repeat 100+ times, because the original failure rate was 1 in 25 to 1 in 130.
2. Repeat step 1 with the browser network throttled to "Slow 3G".
3. Click row 1, Shift-click row 4 and wait. Rows 1 to 4 must still be selected.
4. Count `requestSelectionUpdate` messages for step 3 in the dev tools network log. There should be no extras.

**Regression checks**
1. Ctrl-click rows 2, 4 and 6 quickly. All three must stay selected.
2. Shift-click, then Ctrl-click quickly. Both must be applied.
3. Plain-click, then plain-click again quickly. Only the last row stays selected.
4. Right-click an unselected row after a queued Shift-click. Only that row ends up selected.
5. Space-bar toggle and the checkbox column in multiselect.
6. While a Ctrl-click is pending, trigger a filter or reload from `onSelectedRowsChanged`. The grid should end in the server's selection with no errors.
7. Grouped Data Grid in multiselect, and `singleRow` mode. Selection must be unchanged from before.

Automated, from `aggrid/`: `npm run build`, `npm run lint`, `npx ng test --no-watch --include "**/datagrid.spec.ts"`. These were not run during the review.

## Possible improvements / follow-ups

- **The hide/restore of `selectionEvent` around the shift-range loop has no effect with real ag-grid.** The edit is at `datagrid.ts:4052-4061`. ag-grid 36.3.0 dispatches `selectionChanged` to API listeners through a `setTimeout(0)` batch. The loop and the restore run synchronously, so every event raised by `setSelected` reaches `onSelectionChanged` after `selectionEvent` is restored. New test 3 only passes because its fake nodes call the handler synchronously. The extra queued copies are idempotent: a plain-click copy re-reads the grid's selected nodes and the request is skipped when nothing changed. So there is no wrong selection, only a few spare queue entries. The plain-click prune is what fixes the symptom. Consider removing the hide/restore or replacing it with per-event capture, as the reporter proposed. The test also needs an async version. ag-grid 35.0.1 (2026.3) and 33.1.1 (2025.3) were not inspected.
- A queued Ctrl/Shift click is dropped when the foundset is replaced server side (`datagrid.ts:4681-4682`). This is arguably correct, since the row index refers to the old content, but nothing tests it.
- The legacy AngularJS `groupingtable.js` still has the defect (checked by grep on `origin/2025.3` only). It is a support-policy decision whether older-runtime customers need the fix.
- A `null` can be queued into `multipleSelectionEvents` when `selectionEvent` is hidden. `onSelectionChangedEx(null)` handles it, but it is worth confirming that it is intended.
- The null/restore is not in a `try/finally`. This is a corner case only.
