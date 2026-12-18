# Review Summary — SVY-21908: NG Grids: a COMBOBOX cell value reaches the server after the onAction of a button outside the grid

**Risk: MODERATE.** Every COMBOBOX edit in both grids now commits on the native `change` event. The first re-review closed the arrow-key concern in code, but the keyboard flows are still unverified in a browser.

**Reviewed scope:** `aggridcomponents`, `selecteditor.ts` (and its spec) only.

| Review | Commit | Branch |
|---|---|---|
| 1st | `3bf5aa5` | origin/2026.3 |
| 1st | `0028beb`, `9c408ad` | master |
| 2nd (2026-12-18) | `55a9e54c` | origin/2026.3 |
| 2nd (2026-12-18) | `3d17186a` | master (cherry-pick of `55a9e54c`) |

## Where the fix is (package versions)

No release tag contains any of these commits yet.

| Line | Source version | Has fix | Notes |
|---|---|---|---|
| `origin/2026.3` | 2026.3.4-pre | yes (`3bf5aa5`, `55a9e54c`) | `v2026.3.3` (2026-11-10) predates the fix |
| `master` | 2026.9.3-pre | yes (`0028beb`, `9c408ad`, `3d17186a`) | `v2026.9.2` (2026-11-10) predates the fix |
| `origin/2026.6` | 2026.6.1 | **no** | the combobox listener is absent |

Jira Fix Versions `2026.3.3 LTS` and `2027.3` are core-product versions and do not map to package versions. Release-target check: INDETERMINATE.

## Re-review 2026-12-18

- **Arrow-key concern (former follow-up 1): addressed in code.** `onKeyDown` sets `arrowKeyDown` for ArrowUp/ArrowDown, `onKeyUp` clears it, and the `change` listener skips `stopEditing()` while it is set. `55a9e54c` and `3d17186a` have the same logic. The master spec has three new tests (commit on pick, no commit on an arrow-key change, commit again after release). `selecteditor.spec.ts` passes with 18 tests, and the full suite passes with 815 tests across 53 files. ESLint reports 0 errors.
- **Editor re-opening after `onColumnDataChange` (former follow-up 2): the author checked it manually.** With `false` the editor re-opens on the rejected cell, as designed. With `true` it stays closed after the pick. This runs against my static reading of AG Grid 36.3.0, which suggested it might re-open. I accept the manual result, and manual test 5 stays in the plan.
- **Spec coverage (former follow-up 3): addressed.**
- **New commit `d4702c07` (SVY-21963) touches `datagrid.ts`.** It replaces the removed `api.getValue` with `getCellValue` and `editCells[0].column.colId` with `.colId` in the `onColumnDataChange` handler that this review relies on. It is a separate case. The tests it adds cover the `false`/`true` paths.

## Manual test plan

**Verifying the fix**
1. Data Grid (`aggrid-groupingtable`) with a COMBOBOX column on a valuelist, a button outside the grid whose onAction logs the selected record's dataprovider, and an `onColumnDataChange` that logs `_newValue`.
2. In Safari (the reported browser), pick a value in the combobox cell of an empty row. Do not press Enter or Tab. Click the button at once. Expect onAction to see the new value, with `onColumnDataChange` firing before it.
3. Repeat in Chrome and Firefox.
4. Repeat on a Power Grid COMBOBOX column.

**Regression checks**
1. **Enter on a closed select after arrow browsing (new, run this first).** Press Escape to close the picker, then ArrowDown/ArrowUp to a different option. Expect no commit and the editor still open. Press Enter. The commit comment says Enter commits.
   - The host's `onKeyDown` calls `stopPropagation()` on Enter, so AG Grid may never see the key, and the select's own Enter does not fire `change`. The value may then stay uncommitted until Tab or focus loss.
   - Record the result for Enter with `editNextCellOnEnter` off and on.
   - If Enter does nothing, or the commit lands later than expected, that is a problem. Reopen the case.
2. **Tab and click-away after arrow browsing.** Same setup as 1, then press Tab, or click outside the grid. Expect one commit of the chosen value, and the outside button's onAction to see it.
3. **Open picker, then arrow keys, then pick (new).** The flag is cleared on `keyup` of the host. While a native picker is open, the browser may take the `keyup`. Open the picker, press ArrowDown, then pick with the mouse or Enter. Expect a commit. If the pick does nothing, the flag is stuck and the pick is swallowed. Check Safari, Chrome and Firefox.
4. Open the picker, highlight an option, press Enter, then Tab. Expect one `onColumnDataChange` per pick and no flicker of the next cell.
5. With `editNextCellOnEnter=true` and adjacent COMBOBOX cells, press Enter on an open picker. Expect the next cell in edit mode, not closed.
6. A column whose `onColumnDataChange` returns `false`. Expect the editor to re-open on the rejected cell, with no loop. The author confirmed this manually.
7. A column whose `onColumnDataChange` resolves normally. Expect the editor to stay closed after the pick. The author confirmed this manually.
8. Pick the value that is already selected. Expect no server call.
9. A valuelist with real and display values. Expect the real value on the server and the display value in the cell.
10. Click another cell, or press Escape without picking. Expect unchanged behaviour.

Automated checks, from `aggrid/`: `pnpm run build`, `pnpm run lint`, `pnpm run test_headless`.

## Possible improvements / follow-ups

1. **Enter and the arrow-key flag are untested in a browser.** See regression checks 1 to 3. The unit tests dispatch `change` by hand and do not exercise real keyboard or picker behaviour.
2. **Stuck-flag edge case.** If `keyup` never reaches the host (the picker took it, or focus moved), `arrowKeyDown` stays `true` and later picks do not commit. This is a risk to check in test 3, not a confirmed bug.
3. **No opt-out.** Comboboxes always close on pick, so `stopEditingOnChange` no longer matters for them, and `onCellEditingStopped` fires on the pick instead of on blur. Confirm with the product owner and mention it in the release notes.
4. **No `isDestroyed` guard.** `datepicker.ts:156` defers `params.stopEditing()` with `setTimeout` and an `isDestroyed` guard. The new listener does neither. AG Grid scopes `stopEditing` to the cell position, so a stale call is unlikely to cancel the next cell's edit.
5. **`origin/2026.6` does not have the fix.** Decide whether it should get the cherry-pick. A user moving from 2026.3.4 to 2026.6.x gets the bug back.
6. **Safari 27.2 is the reported browser,** and the author did not reproduce the symptom in Chrome. Only Safari confirms the original failure is gone.

## Proof status

No proof tests were run. No findings were dropped through proof.
