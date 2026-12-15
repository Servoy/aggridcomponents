# Review Summary — SVY-21908: NG Grids: a COMBOBOX cell value reaches the server after the onAction of a button outside the grid

**Risk: MODERATE.** Every COMBOBOX edit in both grids now commits on the native `change` event. Arrow-key browsing, `onColumnDataChange` and Enter/Tab navigation were not run in any browser.

**Reviewed scope:** `aggridcomponents`, `3bf5aa5` (origin/2026.3), `0028beb` and `9c408ad` (master). Only `aggrid/projects/nggrids/src/editors/selecteditor.ts` changed.

## Release target: INDETERMINATE

Fix Versions are `2026.3.3 LTS` and `2027.3`. This is an extension package, so the core Jira versions are not compared with its own versions, and the only issue comment names commits but no package version.

- `origin/2026.3` (2026.3.4-pre) has the fix.
- Tag `v2026.3.3` (2026-11-10) predates the fix and does not contain it.
- `master` (2026.9.3-pre) has the fix. No live branch reports 2027.3.
- `origin/2026.6` (2026.6.1) does not have the fix. Moving from 2026.3.4 to 2026.6.x brings the bug back.

## Manual test plan

**Verifying the fix**
1. Data Grid (`aggrid-groupingtable`) with a COMBOBOX column on a valuelist, a button outside the grid whose onAction logs the selected record's dataprovider, and an `onColumnDataChange` that logs `_newValue`.
2. In Safari (the reported browser), pick a value in the combobox cell of an empty row. Do not press Enter or Tab. Click the button at once. Expect onAction to see the new value, with `onColumnDataChange` firing before it.
3. Repeat in Chrome and Firefox.
4. Repeat on a Power Grid COMBOBOX column.

**Regression checks**
1. Press Escape to close the picker, then ArrowDown/ArrowUp on the focused select. Record whether the editor closes and what is sent to the server.
2. Open the picker, highlight an option, press Enter, then Tab. Expect one `onColumnDataChange` per pick and no flicker of the next cell.
3. With `editNextCellOnEnter=true` and adjacent COMBOBOX cells, press Enter on an open picker. Expect the next cell in edit mode, not closed.
4. A column whose `onColumnDataChange` returns `false`. Expect the editor to re-open on the rejected cell, with no loop.
5. A column whose `onColumnDataChange` resolves normally. Expect the editor to stay closed after the pick (see follow-up 2).
6. Pick the value that is already selected. Expect no server call.
7. A valuelist with real and display values. Expect the real value on the server and the display value in the cell.
8. Click another cell, or press Escape without picking. Expect unchanged behaviour.

Automated checks, from `aggrid/`: `pnpm run build`, `pnpm run lint`, `pnpm run test_headless`.

## Possible improvements / follow-ups

1. **Arrow keys in a closed select.** `onKeyDown` (`selecteditor.ts:30-39`) does not stop the native `change`, and the listener has no filter. In Chromium and Firefox the first arrow press can commit an intermediate value and close the editor.
2. **Editor re-opening after a pick.** `datagrid.ts:2857-2861` and `powergrid.ts:2476-2522` restart editing when `getEditingCells()` is empty after `onColumnDataChange` resolves but was not empty before. In AG Grid 36.3.0, `stopEditing` runs `processEdits` and `rowNode.setDataValue`, which dispatches `cellValueChanged` while the edit entry is still in the edit model. `currentEditCells` is therefore most likely non-empty, and the combobox (and its auto-open picker) may re-open after the pick. This comes from reading the source only. Check in a browser whether a blur commit behaves the same today.
3. **No test for the listener.** `selecteditor.spec.ts` has no `stopEditing` in `makeParams` and no `change` test. A spec should dispatch `change` and assert that `params.stopEditing` is called once.
4. **No opt-out.** Comboboxes always close on pick, so `stopEditingOnChange` no longer matters for them, and `onCellEditingStopped` fires on the pick instead of on blur. Confirm with the product owner and mention it in the release notes.
5. **No `isDestroyed` guard.** `datepicker.ts:156` defers `params.stopEditing()` with `setTimeout` and an `isDestroyed` guard. The new listener does neither. AG Grid scopes `stopEditing` to the cell position, so a stale call is unlikely to cancel the next cell's edit.
6. **`origin/2026.6` does not have the fix.** Decide whether it should get the cherry-pick.
7. **Verification.** The author did not reproduce the symptom in Chrome, and the fix was verified manually in an unstated environment. Safari 27.2 is the reported browser.

## Proof status

No proof tests were run. No findings were dropped through proof.
