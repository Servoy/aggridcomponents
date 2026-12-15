# Spec: SVY-21963 — NG Data Grid: TypeError api.getValue is not a function when onColumnDataChange returns false

## 1. Goal

1. Fix the Data Grid so that when `onColumnDataChange` returns `false`, the invalid-cell state is updated and editing restarts without a `TypeError`.
2. Make `api` calls in the Angular grids type-checked, so removed or renamed AG Grid APIs fail at compile time instead of at runtime.

Scope is bounded by the approved approach (triage "Approach 3"): the one-line fix plus strict typing, with any compile errors it surfaces fixed.

## 2. Background

### 2.1 The reported bug

Jira SVY-21963 has no comments or attachments. Reported on aggrid package 2026.3.3 with the Titanium NG Client. When `onColumnDataChange` returns `false`, the client throws `TypeError: ...api.getValue is not a function`.

At `aggrid/projects/nggrids/src/datagrid/datagrid.ts:2728`:

```ts
_this.onColumnDataChangePromise.then((r: any) => {
    if (r === false) {
        let currentValue = _this.agGrid().api.getValue(colId, params.node);   // throws
        ...
        // never reached: invalidCellDataIndex update, stopEditing/startEditingCell
```

`GridApi.getValue` no longer exists in AG Grid (only `getValueColumns` matches). The replacement is `getCellValue({ colKey, rowNode })`. `powergrid/powergrid.ts:2371` already uses it. A grep confirms there is no other `api.getValue` call in `projects/nggrids/src`. The other `getValue(` matches are editor class methods.

### 2.2 Why the compiler did not catch it (investigated for this spec)

The triage report guessed that `agGrid()` or `api` is typed as `any`. That is not the case:

- `nggrid.ts:23` declares `readonly agGrid = viewChild<AgGridAngular>('element');`. `AgGridAngular.api` is `GridApi<TData>` (`ag-grid-angular/index.d.ts:61`). Calling `api.getValue` on it would be a compile error.
- The loose typing comes from the receiver. `datagrid.ts:2651` has `const _this = params.context.componentParent;`. `params.context` is `any` in AG Grid callbacks, so `_this` is `any` and every `_this.agGrid().api....` call is unchecked. The same pattern is at `datagrid.ts:3057` and `datagrid.ts:3628`.
- `powergrid.ts:1998` already has `const _this: PowerGrid = this;`, which is typed.

So the strict-typing work is mostly about typing `_this` (the `context.componentParent` receivers), not about `agGrid()` itself. Direct `this.agGrid().api` calls, which are most of the roughly 194 `agGrid()` usages, are already checked.

Remaining loose spots:
- `powergrid.spec.ts:125` stubs `(component as any).agGrid`. That is test code and does not affect the build.
- `datagrid.ts` has a few `_this`-style receivers and `params: any` callbacks. Calls on `params.api` (`any`) are also unchecked. These need to be inventoried during implementation.

### 2.3 Version drift (to verify)

`package.json` pins `ag-grid-angular` and `ag-grid-enterprise` at 35.0.1. The installed `node_modules/ag-grid-community` and `ag-grid-angular` report 36.3.0. `npx ng build @servoy/nggrids --configuration production` currently produces 0 errors. The implementer must run `npm ci` (or confirm the lockfile) so that type-checking runs against 35.0.1, the version actually shipped. Removed-API findings may differ between 35 and 36.

### 2.4 Value semantics

`getCellValue({colKey, rowNode})` returns the raw value and does not apply the formatter unless `useFormatter` is set (default off). The `realValue` unwrapping that follows the call stays valid.

## 3. Design

### 3.1 Part A: the fix

In `datagrid.ts` (about line 2728):

```ts
let currentValue = _this.agGrid().api.getCellValue({ colKey: colId, rowNode: params.node });
```

This matches `powergrid.ts:2371`. Keep the `realValue` unwrapping and the rest of the logic unchanged.

### 3.2 Part B: strict typing

Approach:
1. Type the `componentParent` receivers: `const _this: DataGrid = params.context.componentParent;` (at least lines 2651, 3057 and 3628). This mirrors the `powergrid.ts` pattern. Use the narrowest cast that works, and add no new abstractions.
2. Type callback parameters where the `api` is read from `params`. Use the AG Grid event and param types (`CellValueChangedEvent`, `GridReadyEvent`, `ICellRendererParams`, and so on) instead of `any` where it exposes `api` calls. Do this only where it exposes `api` or `agGrid()` usage.
3. Do not enable global `strict` or `noImplicitAny`. That would touch hundreds of unrelated `any`s (`nggrid.ts` alone has many) and is out of scope. The goal is limited to making the grid API surface checked.
4. Fix every new compile error that surfaces. If a surfaced error shows a genuinely removed or changed AG Grid API, fix it like Part A, using the installed `.d.ts` as the source of truth. Do not silence it with `as any`.
5. Optional guard: add a small compile-time or Vitest/Karma check, or a comment, showing that `agGrid().api` is `GridApi`. A lint rule is unnecessary.

### 3.3 Blast radius

- Files touched: `datagrid/datagrid.ts` (mainly), possibly `powergrid/powergrid.ts`, `nggrid.ts` and `editors/*.ts` (`formeditor`, `selecteditor`, `texteditor` and `typeaheadeditor` use `agGrid()`).
- Number of unchecked sites: about 103 `_this` references in `datagrid.ts`, about 2 in `powergrid.ts`, plus `params.api` usages. The exact count of new errors is unknown until `_this` is typed. Expect more than 0, because the typed `DataGrid` will also expose member accesses that were previously unchecked, not only API calls.
- Runtime behaviour must not change. Everything except Part A is type-only.
- The legacy AngularJS `datasettable.js`/`groupingtable.js` are untouched. The implementer should grep them for `getValue` only to confirm they are unaffected, because they use an older AG Grid.

### 3.4 Risks

- Typing `_this` as `DataGrid` may surface private/protected member access errors (`_this` is used from static or standalone callbacks). Resolve by making the minimum members public or by using a narrow interface. Do not reach for `any`.
- A large number of errors could make this change big. Mitigation: do Part A as a separate commit, then Part B in steps. Check with the human if Part B grows beyond `datagrid.ts` plus a handful of edits.
- Version drift (2.3) could hide or invent errors.
- Surfaced removed APIs would change behaviour. These need a test or manual check each.

### 3.5 Git history

- `git blame` of line 2728 gives 14fd09e "SVY-20819 use signals instead of @input in our components" (2026-02-06). That commit only re-touched the line (it changed `this.agGrid.api` to `this.agGrid().api`).
- The `api.getValue` call came from ba4c082 (2021, SVY-16137, repo split).
- The AG Grid 33 upgrade was c60205a (SVY-19919). `powergrid.ts` was migrated to `getCellValue`, and `datagrid.ts` was missed because the `any` receiver hid it.
- `git blame` of `const _this = params.context.componentParent` was not examined in depth. Only the changed lines were checked.

## 4. Implementation plan

1. Run `npm ci` in `aggrid/` and check `node_modules/ag-grid-community/package.json` shows 35.0.1. Run `npm run build` as a baseline (expect 0 errors).
2. Part A: replace `api.getValue(colId, params.node)` at `datagrid.ts:2728` with `api.getCellValue({ colKey: colId, rowNode: params.node })`.
3. Add a unit test for the `onColumnDataChange` returning `false` path (see section 5). Check how `datagrid.spec.ts` stubs `agGrid()` (`powergrid.spec.ts:125` uses `(component as any).agGrid = () => ({api: {...}})`) and follow that pattern. Assert that `getCellValue` is called, `invalidCellDataIndex` is set and `startEditingCell` is called.
4. Part B: type `_this` at `datagrid.ts:2651`, `3057` and `3628` (and any other `context.componentParent` receivers found with `grep -n "componentParent"` in `datagrid/`, `powergrid/` and `editors/`).
5. Run `npm run build`. Fix each error. For each error that points at a removed or changed AG Grid API, replace it using the installed `.d.ts`. For each error that only reflects member visibility or types, fix it minimally.
6. Replace `any` on callback params that expose `api` with AG Grid types, where needed to catch API misuse (review `params: any` where `params.api` is used).
7. Grep `projects/nggrids/src` for remaining `api.` calls on `any` receivers (`as any).api`, `params.api` on `any`) and decide per site. Per the human reviewer: type `_this` everywhere it is an `any` receiver, and actively search for other places where similar loose typing hides AG Grid API usage (other `context.componentParent`/`params.context` receivers, `any`-typed callback params, editors, filters, `nggrid.ts`). Fix or list each one found in the final report.
8. Run `npm run build`, `npm run lint`, `npm run test_headless`.
9. Commit in two commits if practical: fix (Part A and test), then typing (Part B). Use the commit format `SVY-21963 <description> [ai]`.

## 5. Acceptance criteria

- [ ] `datagrid.ts` no longer calls `api.getValue`. It uses `api.getCellValue({ colKey: colId, rowNode: params.node })`.
- [ ] `grep -rn "api.getValue(" aggrid/projects/nggrids/src` returns no matches.
- [ ] When `onColumnDataChange` returns `false`, no `TypeError` is thrown. `invalidCellDataIndex` is updated (reset to `-1`/`''` when the cell value equals `oldValue`, otherwise set to the row index and `colId`), and `stopEditing` and `startEditingCell` are called when the edited cell is not the current editing cell.
- [ ] A unit test covers that path and fails when `api.getValue` is used instead of `getCellValue`.
- [ ] `_this` receivers from `context.componentParent` in `datagrid.ts` are typed, so a call to a non-existent `GridApi` method (for example `_this.agGrid().api.getValue(...)`) is a compile error. Verify by temporarily reintroducing the old call and confirming `npm run build` fails, then reverting.
- [ ] No `as any` or `// @ts-ignore` is added to bypass the new checks.
- [ ] `npm run build` has 0 errors, `npm run lint` shows no new warnings and `npm run test_headless` passes.
- [ ] `node_modules` ag-grid version matches `package.json` (35.0.1) when the build and tests are run.
- [ ] Powergrid behaviour is unchanged, and the test in `powergrid.spec.ts` still passes.

## 6. Out of scope

- Enabling global `strict` / `noImplicitAny` in tsconfig.
- Upgrading AG Grid, or changing the pinned 35.0.1 versions.
- Changing the legacy AngularJS `datasettable` / `groupingtable` implementations.
- Refactoring the `_this` pattern into arrow functions or other restructuring.
- Changes to `.spec` or `_doc.js` files (no property, handler or API change).
- Adding `useFormatter` or changing value semantics.

## 7. Open questions

| Question | Owner | Status |
|----------|-------|--------|
| Is the installed ag-grid 36.3.0 (vs 35.0.1 in `package.json`) only a local drift, or does the lockfile also differ? | Implementer | Open: verify with `npm ci` |
| How many additional compile errors does typing `_this` surface? Should Part B be split into a separate Jira case if it grows large? | Implementer / Human | Open |
| Should the reported package version 2026.3.3 (the repo shows 2026.3.2 in AGENTS.md) matter for the fix version? | PM | Assumed no, fix goes in the next release |
| Does the legacy `groupingtable.js` use `api.getValue` (older AG Grid, so likely valid there)? | Implementer | Open: grep to confirm, assume untouched |
| Can the Jira reporter confirm the expected UX (invalid-cell highlight, editing restarted) for the fix? | Reporter | Assumed yes, per the existing code intent |
