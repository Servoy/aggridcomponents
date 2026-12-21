# Review Summary — SVY-21681: NG-grid not in sync with foundset.getSelectedIndexes()

**Risk: MODERATE.** The code change is small and contained, but `origin/2026.6` has neither fix and `origin/2025.3` has only the second one, so delivery to the other maintenance lines is unresolved.

## Scope reviewed
Repository `aggridcomponents`, file `aggrid/projects/nggrids/src/datagrid/datagrid.ts` plus specs.

| Branch | Commits |
|---|---|
| master | `ad0740f` (re-sync after multiSelect change), `10b2854` (consume the handled click) |
| origin/2026.3 | `6eef020`, `452d276` (same two fixes, in tag `v2026.3.3`) |
| origin/2025.3 | `16caa63` (second fix only) |

## Release-target check: INDETERMINATE
- Jira Fix Version `2026.3.3 LTS` uses core numbering. This is an extension package, so it was not compared with `Bundle-Version`, and no issue comment names an aggrid package version.
- Tag `v2026.3.3` already contains both 2026.3 commits, while Jira still shows the version as unreleased. The Jira flag may be stale.
- `origin/2026.6`, `origin/2025.12` and `origin/2025.9` carry neither fix. `origin/2025.3` carries only the second.

## Manual test plan
**Verifying the fix**
1. Multiselect foundset: select rows 1-5, run a script that reads `foundset.getSelectedIndexes()` and calls `foundset.setSelectedIndex(last + 1)`. Expect exactly one row selected in the grid and in the foundset.
2. Select row 1, shift-click row 4, release shift, ctrl-click row 2. Expect row 2 deselected. Repeat several times.
3. Select rows, then set `foundset.multiSelect` to false then true in a script, with and without `application.updateUI` between. Expect the grid to match the foundset after each step.

**Regression checks**
1. Plain, ctrl and shift click in multiselect, including quick successive clicks.
2. Single-select mode: quick clicks, then change the selection from a script.
3. Keyboard navigation in single and multi mode.
4. Grouped grid and group-checkbox mode, including toggling `multiSelect`.
5. Double click on a row.
6. Power Grid selection smoke test (untouched).

Automated checks, from `aggrid/`: `npm run test_headless`, `npm run lint`, `npm run build`.

The test plan was posted to the Jira issue as comment 236060.

## Possible improvements / follow-ups
- **2026.6 has the same bug.** Its `onSelectionChangedEx` does not consume the click, and its `multiSelectChanged` block has no nulling or re-sync. Both hunks look independent of master-only work. Decide whether to cherry-pick them.
- **2025.3 is partly fixed.** Its `multiSelectChanged` block lacks the nulling and re-sync. The commit message does not say whether this is deliberate.
- **2025.12 and 2025.9 were not read directly.** The regression report expects the mode-switch symptom to reproduce there and the `setSelectedIndex` symptom to be masked.
- **Re-sync timing is unverified (Low).** It is unknown whether AG Grid 36 clears the selection synchronously inside `setGridOption('rowSelection')`. If not, the new `selectedRowIndexesChanged()` call may be redundant, and the existing null-event path still re-syncs. A browser test that toggles `multiSelect` with rows selected would settle it.
- **A pending click can be dropped (Low).** A click still in the 250 ms debounce loses its ctrl/shift meaning if `multiSelect` changes in that window.
- **The reporter's sample solution was not run.** The attachment `svyMultiselectSample.servoy` was not opened by any phase.
- **Documentation drift:** `AGENTS.md` says version 2026.9.0, but master is 2026.9.3-pre. `.opencode/sdd/project-context.md` still describes Cypress tests and `NGGridComponent` instead of Vitest and `NGGridDirective`.

## Open questions for the author
1. Was the re-sync after a `multiSelect` change left out of 2025.3 on purpose?
2. Are backports to 2026.6 (and 2025.12 and 2025.9, if wanted) planned?
3. Which aggrid package release does Fix Version `2026.3.3 LTS` map to, given that `v2026.3.3` already contains both commits?
4. Is dropping a click still inside the 250 ms debounce acceptable when `multiSelect` changes?

## Proof tests
None run.
