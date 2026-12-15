import { TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ServoyPublicTestingModule, ServoyApiTesting } from '@servoy/public';
import { DataGrid, DataGridColumn } from './datagrid';
import { SortChangedEvent } from 'ag-grid-community';
import { AgGridModule } from 'ag-grid-angular';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

describe('DataGrid - onShow foundset.sort crash & init ordering (SVY-21479)', () => {
    let component: DataGrid;
    let fixture: ReturnType<typeof TestBed.createComponent<DataGrid>>;

    function makeFoundset(overrides: Record<string, any> = {}): any {
        return {
            foundsetId: 1,
            serverSize: 10,
            sortColumns: '',
            viewPort: { size: 10, startIndex: 0, rows: [] },
            addChangeListener: vi.fn().mockReturnValue(() => {}),
            removeChangeListener: vi.fn(),
            getSortColumns() { return this.sortColumns; },
            ...overrides
        };
    }

    function makeColumn(overrides: Record<string, any> = {}): DataGridColumn {
        return {
            columnid: 'col_' + Math.random().toString(36).slice(2, 8),
            ...overrides
        } as unknown as DataGridColumn;
    }

    function fakeAgGrid(): any {
        return {
            api: {
                setGridOption: vi.fn(),
                setRowCount: vi.fn(),
                applyColumnState: vi.fn(),
                getEditingCells: vi.fn().mockReturnValue([]),
                getRowGroupColumns: vi.fn().mockReturnValue([])
            },
            gridOptions: {}
        };
    }

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [ServoyPublicTestingModule, FormsModule, AgGridModule, DataGrid],
            schemas: [NO_ERRORS_SCHEMA],
            teardown: { destroyAfterEach: false }
        }).compileComponents();

        fixture = TestBed.createComponent(DataGrid);
        component = fixture.componentInstance;
        fixture.componentRef.setInput('servoyApi', new ServoyApiTesting() as any);
        component.agGridOptions = component.agGridOptions || {} as any;
    });

    describe('AC3 - getSortModel does not throw when foundset is undefined', () => {
        it('returns an empty sort model instead of dereferencing undefined this.foundset', () => {
            expect(component.foundset).toBeUndefined();

            let result: any;
            expect(() => { result = component.getSortModel(); }).not.toThrow();
            expect(result).toEqual([]);
        });
    });

    describe('AC1 - changeListener does not crash on sortColumnsChanged with undefined foundset', () => {
        it('does not throw when isRootFoundsetLoaded is true but this.foundset is undefined and grid is not ready', () => {
            component.isRootFoundsetLoaded = true;
            component.isGridReady = false;
            component.foundset = undefined as any;

            expect(() => {
                component.changeListener({ sortColumnsChanged: { newValue: 'created_at desc', oldValue: '' } } as any);
            }).not.toThrow();
        });

        it('returns harmlessly (does not init) when grid is not ready', () => {
            const initSpy = vi.spyOn(component, 'initRootFoundset');
            component.isRootFoundsetLoaded = true;
            component.isGridReady = false;
            component.foundset = undefined as any;

            component.changeListener({ sortColumnsChanged: { newValue: 'created_at desc', oldValue: '' } } as any);

            expect(initSpy).not.toHaveBeenCalled();
            expect(component.foundset).toBeUndefined();
        });
    });

    describe('AC4 - invariant: isRootFoundsetLoaded === true implies this.foundset defined', () => {
        it('myFoundset change handler keeps isRootFoundsetLoaded false while grid not ready (this.foundset stays undefined)', () => {
            const myFoundset = makeFoundset({ viewPort: { size: 10, startIndex: 0, rows: [] } });
            fixture.componentRef.setInput('myFoundset', myFoundset);
            component.isGridReady = false;

            component.svyOnChanges({ myFoundset: { currentValue: myFoundset, previousValue: undefined } } as any);

            expect(component.foundset).toBeUndefined();
            expect(component.isRootFoundsetLoaded).toBe(!!component.foundset);
            expect(component.isRootFoundsetLoaded).toBe(false);
        });

        it('myFoundset change handler sets isRootFoundsetLoaded true once grid is ready (this.foundset assigned)', () => {
            const myFoundset = makeFoundset({ viewPort: { size: 10, startIndex: 0, rows: [] } });
            fixture.componentRef.setInput('myFoundset', myFoundset);
            (component as any).agGrid = () => fakeAgGrid();
            component.isGridReady = true;

            component.svyOnChanges({ myFoundset: { currentValue: myFoundset, previousValue: undefined } } as any);

            expect(component.foundset).toBeDefined();
            expect(component.isRootFoundsetLoaded).toBe(!!component.foundset);
            expect(component.isRootFoundsetLoaded).toBe(true);
        });
    });

    describe('AC2 - onShow sort applied after render (not just crash suppression)', () => {
        it('once the grid becomes ready and initRootFoundset runs, getSortModel returns the real (non-empty) sort model', () => {
            fixture.componentRef.setInput('columns', [
                makeColumn({ id: 'created_at', dataprovider: { idForFoundset: 'created_at' } })
            ]);
            const myFoundset = makeFoundset({ sortColumns: 'created_at desc' });
            fixture.componentRef.setInput('myFoundset', myFoundset);
            (component as any).agGrid = () => fakeAgGrid();

            expect(component.getSortModel()).toEqual([]);

            component.isGridReady = true;
            component.initRootFoundset();

            expect(component.foundset).toBeDefined();
            expect(component.getSortModel()).toEqual([{ colId: 'created_at', sort: 'desc' }]);
        });

        it('applies the foundset sort to the grid once ready (initRootFoundset pushes the model via applySortModel)', () => {
            fixture.componentRef.setInput('columns', [
                makeColumn({ id: 'created_at', dataprovider: { idForFoundset: 'created_at' } })
            ]);
            const myFoundset = makeFoundset({ sortColumns: 'created_at desc' });
            fixture.componentRef.setInput('myFoundset', myFoundset);
            (component as any).agGrid = () => fakeAgGrid();
            vi.spyOn(component, 'onSort').mockReturnValue((() => {}) as any);
            const applySortModelSpy = vi.spyOn(component, 'applySortModel').mockImplementation(() => {});

            component.isGridReady = true;
            component.initRootFoundset();

            expect(component.foundset).toBeDefined();
            expect(applySortModelSpy).toHaveBeenCalledWith([{ colId: 'created_at', sort: 'desc' }]);
        });
    });

    describe('AC4 - changeListener lazily re-inits when foundset missing but grid ready', () => {
        it('assigns this.foundset and restores the invariant when a change arrives after the grid is ready', () => {
            fixture.componentRef.setInput('columns', [
                makeColumn({ id: 'created_at', dataprovider: { idForFoundset: 'created_at' } })
            ]);
            const myFoundset = makeFoundset({ sortColumns: 'created_at desc' });
            fixture.componentRef.setInput('myFoundset', myFoundset);
            (component as any).agGrid = () => fakeAgGrid();

            component.isRootFoundsetLoaded = true;
            component.foundset = undefined as any;
            component.isGridReady = true;

            component.changeListener({ sortColumnsChanged: { newValue: 'created_at desc', oldValue: '' } } as any);

            expect(component.foundset).toBeDefined();
            expect(component.isRootFoundsetLoaded).toBe(!!component.foundset);
            expect(component.isRootFoundsetLoaded).toBe(true);
        });
    });

    describe('AC5 - ee508d76 preserved: initRootFoundset returns early when grid not ready', () => {
        it('does not assign this.foundset and does not call AG Grid API when isGridReady is false', () => {
            const grid = fakeAgGrid();
            (component as any).agGrid = () => grid;
            const myFoundset = makeFoundset();
            fixture.componentRef.setInput('myFoundset', myFoundset);
            component.isGridReady = false;

            component.initRootFoundset();

            expect(component.foundset).toBeUndefined();
            expect(grid.api.setGridOption).not.toHaveBeenCalled();
        });
    });

    describe('Non-regression - empty / newly-set foundset', () => {
        it('leaves isRootFoundsetLoaded false and this.foundset undefined for an empty foundset', () => {
            const myFoundset = makeFoundset({ serverSize: 0, viewPort: { size: 0, startIndex: 0, rows: [] } });
            fixture.componentRef.setInput('myFoundset', myFoundset);
            (component as any).agGrid = () => fakeAgGrid();
            component.isGridReady = true;

            component.svyOnChanges({ myFoundset: { currentValue: myFoundset, previousValue: undefined } } as any);

            expect(component.isRootFoundsetLoaded).toBe(false);
            expect(component.foundset).toBeUndefined();
        });
    });

    describe('AC4 - isRootFoundsetLoaded set when foundset loaded via onGridReady (grid ready after model)', () => {
        it('initRootFoundset sets isRootFoundsetLoaded true whenever this.foundset is assigned', () => {
            const myFoundset = makeFoundset({ viewPort: { size: 10, startIndex: 0, rows: [] } });
            fixture.componentRef.setInput('myFoundset', myFoundset);
            (component as any).agGrid = () => fakeAgGrid();

            component.isGridReady = false;
            component.svyOnChanges({ myFoundset: { currentValue: myFoundset, previousValue: undefined } } as any);
            expect(component.foundset).toBeUndefined();
            expect(component.isRootFoundsetLoaded).toBe(false);

            component.isGridReady = true;
            component.initRootFoundset();

            expect(component.foundset).toBeDefined();
            expect(component.isRootFoundsetLoaded).toBe(true);
        });

        it('a subsequent foundset change is processed (not dropped) after onGridReady loads the foundset', () => {
            const myFoundset = makeFoundset({ viewPort: { size: 10, startIndex: 0, rows: [] } });
            fixture.componentRef.setInput('myFoundset', myFoundset);
            (component as any).agGrid = () => fakeAgGrid();

            component.isGridReady = false;
            component.svyOnChanges({ myFoundset: { currentValue: myFoundset, previousValue: undefined } } as any);

            component.isGridReady = true;
            component.initRootFoundset();
            expect(component.isRootFoundsetLoaded).toBe(true);

            const isTableGroupedSpy = vi.spyOn(component, 'isTableGrouped').mockReturnValue(false);
            const refreshDatasourceSpy = vi.spyOn(component, 'refreshDatasource').mockImplementation(() => {});

            component.changeListener({ foundsetDefinitionChanged: { newValue: {} as any, oldValue: {} as any } } as any);

            expect(refreshDatasourceSpy).toHaveBeenCalled();
            isTableGroupedSpy.mockRestore();
            refreshDatasourceSpy.mockRestore();
        });
    });
});

describe('DataGrid - onSortChanged source guard (SVY-21291)', () => {
    let component: DataGrid;
    let onSortChanged: (event: SortChangedEvent) => void;
    let onSortHandlerSpy: ReturnType<typeof vi.spyOn>;
    let storeColumnsStateSpy: ReturnType<typeof vi.spyOn>;
    let isTableGroupedSpy: ReturnType<typeof vi.spyOn>;
    let refreshAgGridServerSideSpy: ReturnType<typeof vi.spyOn>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [ServoyPublicTestingModule, FormsModule, AgGridModule, DataGrid],
            schemas: [NO_ERRORS_SCHEMA],
            teardown: { destroyAfterEach: false }
        }).compileComponents();

        const fixture = TestBed.createComponent(DataGrid);
        component = fixture.componentInstance;
        fixture.componentRef.setInput('servoyApi', new ServoyApiTesting() as any);

        component.agGridOptions = component.agGridOptions || {} as any;

        onSortHandlerSpy = vi.spyOn(component, 'onSortHandler').mockImplementation(() => {});
        storeColumnsStateSpy = vi.spyOn(component, 'storeColumnsState').mockImplementation(() => {});
        isTableGroupedSpy = vi.spyOn(component, 'isTableGrouped').mockReturnValue(false);
        refreshAgGridServerSideSpy = vi.spyOn(component, 'refreshAgGridServerSide').mockImplementation(() => {});

        component.agGridOptions.onSortChanged = function(this: DataGrid, event: SortChangedEvent) {
            const source = (event as any).source;
            if (source === 'gridInitializing') return;

            this.storeColumnsState();

            if (this.isTableGrouped()) {
                this.removeAllFoundsetRef = true;
                this.refreshAgGridServerSide();
            }

            if (source !== 'api') {
                this.isSortModelApplied = true;
                if ((this as any).onSort?.()) {
                    this.onSortHandler();
                }
            }
        };

        onSortChanged = component.agGridOptions.onSortChanged as (event: SortChangedEvent) => void;
    });

    function enableOnSort(handler?: () => Promise<unknown>) {
        const h = handler ?? (() => Promise.resolve());
        Object.defineProperty(component, 'onSort', {
            value: () => h,
            configurable: true
        });
    }

    describe('onSortHandler guard by event.source', () => {
        it('should NOT call onSortHandler when event.source is api', () => {
            enableOnSort();

            onSortChanged.call(component, { source: 'api' } as any);

            expect(onSortHandlerSpy).not.toHaveBeenCalled();
        });

        it('should call onSortHandler when event.source is uiColumnSorted', () => {
            enableOnSort();

            onSortChanged.call(component, { source: 'uiColumnSorted' } as any);

            expect(onSortHandlerSpy).toHaveBeenCalledTimes(1);
        });

        it('should call onSortHandler when event.source is columnMenu', () => {
            enableOnSort();

            onSortChanged.call(component, { source: 'columnMenu' } as any);

            expect(onSortHandlerSpy).toHaveBeenCalledTimes(1);
        });

        it('should NOT call onSortHandler when onSort handler is not defined', () => {
            onSortChanged.call(component, { source: 'uiColumnSorted' } as any);

            expect(onSortHandlerSpy).not.toHaveBeenCalled();
        });

        it('should NOT call onSortHandler when event.source is gridInitializing', () => {
            enableOnSort();

            onSortChanged.call(component, { source: 'gridInitializing' } as any);

            expect(onSortHandlerSpy).not.toHaveBeenCalled();
        });
    });

    describe('storeColumnsState fires for all sources', () => {
        it('should call storeColumnsState when event.source is api', () => {
            onSortChanged.call(component, { source: 'api' } as any);

            expect(storeColumnsStateSpy).toHaveBeenCalledTimes(1);
        });

        it('should call storeColumnsState when event.source is uiColumnSorted', () => {
            enableOnSort();

            onSortChanged.call(component, { source: 'uiColumnSorted' } as any);

            expect(storeColumnsStateSpy).toHaveBeenCalledTimes(1);
        });

        it('should call storeColumnsState when event.source is columnMenu', () => {
            enableOnSort();

            onSortChanged.call(component, { source: 'columnMenu' } as any);

            expect(storeColumnsStateSpy).toHaveBeenCalledTimes(1);
        });
    });

    describe('grouped table refresh fires for all sources', () => {
        it('should call refreshAgGridServerSide when grouped and event.source is api', () => {
            isTableGroupedSpy.mockReturnValue(true);

            onSortChanged.call(component, { source: 'api' } as any);

            expect(refreshAgGridServerSideSpy).toHaveBeenCalledTimes(1);
            expect(component.removeAllFoundsetRef).toBe(true);
        });

        it('should call refreshAgGridServerSide when grouped and event.source is uiColumnSorted', () => {
            enableOnSort();
            isTableGroupedSpy.mockReturnValue(true);

            onSortChanged.call(component, { source: 'uiColumnSorted' } as any);

            expect(refreshAgGridServerSideSpy).toHaveBeenCalledTimes(1);
            expect(component.removeAllFoundsetRef).toBe(true);
        });

        it('should NOT call refreshAgGridServerSide when not grouped', () => {
            isTableGroupedSpy.mockReturnValue(false);

            onSortChanged.call(component, { source: 'api' } as any);

            expect(refreshAgGridServerSideSpy).not.toHaveBeenCalled();
        });
    });

    describe('isSortModelApplied flag', () => {
        it('should set isSortModelApplied to true when event.source is uiColumnSorted', () => {
            enableOnSort();
            component.isSortModelApplied = false;

            onSortChanged.call(component, { source: 'uiColumnSorted' } as any);

            expect(component.isSortModelApplied).toBe(true);
        });

        it('should set isSortModelApplied to true when event.source is columnMenu', () => {
            enableOnSort();
            component.isSortModelApplied = false;

            onSortChanged.call(component, { source: 'columnMenu' } as any);

            expect(component.isSortModelApplied).toBe(true);
        });

        it('should NOT set isSortModelApplied when event.source is api', () => {
            component.isSortModelApplied = false;

            onSortChanged.call(component, { source: 'api' } as any);

            expect(component.isSortModelApplied).toBe(false);
        });
    });

    describe('sortHandlerPromises queue integrity', () => {
        it('should not grow sortHandlerPromises when sort triggered by api source', () => {
            enableOnSort();
            component.sortHandlerPromises = [];

            onSortChanged.call(component, { source: 'api' } as any);

            expect(component.sortHandlerPromises.length).toBe(0);
        });

        it('should only add to sortHandlerPromises for UI sort, not API sort', () => {
            const sortPromise = Promise.resolve();
            enableOnSort(() => sortPromise);
            component.sortHandlerPromises = [];

            onSortHandlerSpy.mockImplementation(function(this: DataGrid) {
                this.sortHandlerPromises.push(sortPromise);
            });

            onSortChanged.call(component, { source: 'api' } as any);
            expect(component.sortHandlerPromises.length).toBe(0);

            onSortChanged.call(component, { source: 'uiColumnSorted' } as any);
            expect(component.sortHandlerPromises.length).toBe(1);
        });

        it('should keep sortHandlerPromises empty when multiple api-source events fire in rapid succession', () => {
            enableOnSort();
            component.sortHandlerPromises = [];

            onSortChanged.call(component, { source: 'api' } as any);
            onSortChanged.call(component, { source: 'api' } as any);
            onSortChanged.call(component, { source: 'api' } as any);
            onSortChanged.call(component, { source: 'api' } as any);
            onSortChanged.call(component, { source: 'api' } as any);

            expect(component.sortHandlerPromises.length).toBe(0);
            expect(onSortHandlerSpy).not.toHaveBeenCalled();
        });

        it('should not corrupt the queue when interleaved api sorts precede a single UI sort (foundset-change scenario)', () => {
            const sortPromise = Promise.resolve();
            enableOnSort(() => sortPromise);
            component.sortHandlerPromises = [];

            onSortHandlerSpy.mockImplementation(function(this: DataGrid) {
                this.sortHandlerPromises.push(sortPromise);
            });

            onSortChanged.call(component, { source: 'api' } as any);
            onSortChanged.call(component, { source: 'api' } as any);
            onSortChanged.call(component, { source: 'api' } as any);

            expect(component.sortHandlerPromises.length).toBe(0);
            expect(onSortHandlerSpy).not.toHaveBeenCalled();

            onSortChanged.call(component, { source: 'uiColumnSorted' } as any);

            expect(component.sortHandlerPromises.length).toBe(1);
            expect(onSortHandlerSpy).toHaveBeenCalledTimes(1);
        });
    });

    describe('sortHandlerPromises out-of-order resolution', () => {
        let logErrorSpy: ReturnType<typeof vi.fn>;

        function removeSortHandlerPromise(promise: unknown) {
            (component as any).removeSortHandlerPromise(promise);
        }

        beforeEach(() => {
            logErrorSpy = vi.fn();
            Object.defineProperty(component.log, 'error', { configurable: true, get: () => logErrorSpy });
            component.sortHandlerPromises = [];
        });

        it('should drain the queue without error when promises resolve out of order', () => {
            const first = Promise.resolve();
            const second = Promise.resolve();
            component.sortHandlerPromises.push(first, second);

            removeSortHandlerPromise(second);
            removeSortHandlerPromise(first);

            expect(component.sortHandlerPromises.length).toBe(0);
            expect(logErrorSpy).not.toHaveBeenCalled();
        });

        it('should drain the queue without error when a reject settles before an earlier resolve', () => {
            const first = Promise.resolve();
            const second = Promise.reject().catch(() => undefined);
            component.sortHandlerPromises.push(first, second);

            removeSortHandlerPromise(second);
            removeSortHandlerPromise(first);

            expect(component.sortHandlerPromises.length).toBe(0);
            expect(logErrorSpy).not.toHaveBeenCalled();
        });

        it('should log out of sync when a settling promise is not in the queue', () => {
            const known = Promise.resolve();
            const stray = Promise.resolve();
            component.sortHandlerPromises.push(known);

            removeSortHandlerPromise(stray);

            expect(logErrorSpy).toHaveBeenCalledWith('sortHandlerPromises out of sync');
            expect(component.sortHandlerPromises.length).toBe(1);
        });
    });
});

describe('DataGrid - restoreColumnsState multi-column sort priority (SVY-21644)', () => {
    let component: DataGrid;
    let fixture: ReturnType<typeof TestBed.createComponent<DataGrid>>;
    let appliedColumnState: any[];

    function makeColumn(overrides: Record<string, any> = {}): DataGridColumn {
        return {
            id: 'col_' + Math.random().toString(36).slice(2, 8),
            ...overrides
        } as unknown as DataGridColumn;
    }

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [ServoyPublicTestingModule, FormsModule, AgGridModule, DataGrid],
            schemas: [NO_ERRORS_SCHEMA],
            teardown: { destroyAfterEach: false }
        }).compileComponents();

        fixture = TestBed.createComponent(DataGrid);
        component = fixture.componentInstance;
        fixture.componentRef.setInput('servoyApi', new ServoyApiTesting() as any);
        fixture.componentRef.setInput('columns', [
            makeColumn({ id: 'data' }),
            makeColumn({ id: 'id' })
        ]);

        appliedColumnState = [];
        // stub the AG Grid api signal; restoreColumnsState/applySortModel only need applyColumnState and friends
        (component as any).agGrid = () => ({
            api: {
                applyColumnState: (params: any) => {
                    appliedColumnState = params.state;
                },
                setRowGroupColumns: () => { /* no-op */ },
                setFilterModel: () => { /* no-op */ }
            }
        });
    });

    function sortEntryFor(colId: string): any {
        return appliedColumnState.find(s => s.colId === colId);
    }

    it('keeps the saved sort priority when the sortIndex order differs from the columnState column order', () => {
        // column "id" appears first in columnState but was sorted *second* (sortIndex 1);
        // column "data" appears second but was sorted *first* (sortIndex 0)
        const savedState = {
            columnState: [
                { colId: 'id', sort: 'desc', sortIndex: 1 },
                { colId: 'data', sort: 'desc', sortIndex: 0 }
            ]
        };
        (component as any)._columnState.set(JSON.stringify(savedState));

        component.restoreColumnsState({ columns: true, filter: false, sort: true });

        expect(sortEntryFor('data').sortIndex).toBe(0);
        expect(sortEntryFor('id').sortIndex).toBe(1);
    });

    it('preserves sort priority already matching columnState order', () => {
        const savedState = {
            columnState: [
                { colId: 'data', sort: 'desc', sortIndex: 0 },
                { colId: 'id', sort: 'desc', sortIndex: 1 }
            ]
        };
        (component as any)._columnState.set(JSON.stringify(savedState));

        component.restoreColumnsState({ columns: true, filter: false, sort: true });

        expect(sortEntryFor('data').sortIndex).toBe(0);
        expect(sortEntryFor('id').sortIndex).toBe(1);
    });
});

describe('DataGrid - headerGroupKeepColumnsTogether -> marryChildren (SVYX-1144)', () => {
    let component: DataGrid;
    let fixture: ReturnType<typeof TestBed.createComponent<DataGrid>>;

    function makeColumn(overrides: Record<string, any> = {}): DataGridColumn {
        return {
            columnid: 'col_' + Math.random().toString(36).slice(2, 8),
            ...overrides
        } as unknown as DataGridColumn;
    }

    function findGroupDef(colDefs: any[], headerName: string): any {
        return colDefs.find(def => def && def.children && def.headerName === headerName);
    }

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [ServoyPublicTestingModule, FormsModule, AgGridModule, DataGrid],
            schemas: [NO_ERRORS_SCHEMA],
            teardown: { destroyAfterEach: false }
        }).compileComponents();

        fixture = TestBed.createComponent(DataGrid);
        component = fixture.componentInstance;
        fixture.componentRef.setInput('servoyApi', new ServoyApiTesting() as any);
    });

    it('sets marryChildren=true on the synthesized group def when the first column of the group has headerGroupKeepColumnsTogether=true', () => {
        fixture.componentRef.setInput('columns', [
            makeColumn({ columnid: 'a', headerGroup: 'G1', headerGroupKeepColumnsTogether: true }),
            makeColumn({ columnid: 'b', headerGroup: 'G1' })
        ]);

        const colDefs = component.getColumnDefs();
        const group = findGroupDef(colDefs, 'G1');

        expect(group).toBeDefined();
        expect(group.marryChildren).toBe(true);
        expect(group.children.length).toBe(2);
    });

    it('leaves marryChildren falsy when the flag is unset on the establishing column', () => {
        fixture.componentRef.setInput('columns', [
            makeColumn({ columnid: 'a', headerGroup: 'G1' }),
            makeColumn({ columnid: 'b', headerGroup: 'G1' })
        ]);

        const colDefs = component.getColumnDefs();
        const group = findGroupDef(colDefs, 'G1');

        expect(group).toBeDefined();
        expect(group.marryChildren).toBeFalsy();
    });

    it('leaves marryChildren false when the flag is explicitly false on the establishing column', () => {
        fixture.componentRef.setInput('columns', [
            makeColumn({ columnid: 'a', headerGroup: 'G1', headerGroupKeepColumnsTogether: false }),
            makeColumn({ columnid: 'b', headerGroup: 'G1' })
        ]);

        const colDefs = component.getColumnDefs();
        const group = findGroupDef(colDefs, 'G1');

        expect(group.marryChildren).toBe(false);
    });

    it('first-column-wins: a later member column setting the flag does NOT enable marryChildren', () => {
        fixture.componentRef.setInput('columns', [
            makeColumn({ columnid: 'a', headerGroup: 'G1', headerGroupKeepColumnsTogether: false }),
            makeColumn({ columnid: 'b', headerGroup: 'G1', headerGroupKeepColumnsTogether: true })
        ]);

        const colDefs = component.getColumnDefs();
        const group = findGroupDef(colDefs, 'G1');

        expect(group.marryChildren).toBe(false);
    });

    it('first-column-wins: a later member column clearing the flag does NOT disable marryChildren', () => {
        fixture.componentRef.setInput('columns', [
            makeColumn({ columnid: 'a', headerGroup: 'G1', headerGroupKeepColumnsTogether: true }),
            makeColumn({ columnid: 'b', headerGroup: 'G1', headerGroupKeepColumnsTogether: false })
        ]);

        const colDefs = component.getColumnDefs();
        const group = findGroupDef(colDefs, 'G1');

        expect(group.marryChildren).toBe(true);
    });

    it('resolves the flag independently per header group', () => {
        fixture.componentRef.setInput('columns', [
            makeColumn({ columnid: 'a', headerGroup: 'G1', headerGroupKeepColumnsTogether: true }),
            makeColumn({ columnid: 'b', headerGroup: 'G2', headerGroupKeepColumnsTogether: false })
        ]);

        const colDefs = component.getColumnDefs();

        expect(findGroupDef(colDefs, 'G1').marryChildren).toBe(true);
        expect(findGroupDef(colDefs, 'G2').marryChildren).toBe(false);
    });
});

describe('DataGrid - headerIconStyleClass survives column hide/show (SVYX-1146)', () => {
    let component: DataGrid;
    let fixture: ReturnType<typeof TestBed.createComponent<DataGrid>>;

    function makeColumn(overrides: Record<string, any> = {}): DataGridColumn {
        return {
            columnid: 'col_' + Math.random().toString(36).slice(2, 8),
            ...overrides
        } as unknown as DataGridColumn;
    }

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [ServoyPublicTestingModule, FormsModule, AgGridModule, DataGrid],
            schemas: [NO_ERRORS_SCHEMA],
            teardown: { destroyAfterEach: false }
        }).compileComponents();

        fixture = TestBed.createComponent(DataGrid);
        component = fixture.componentInstance;
        fixture.componentRef.setInput('servoyApi', new ServoyApiTesting() as any);
    });

    describe('hasHeaderIconStyleClassColumn', () => {
        it('returns false when there are no columns', () => {
            expect((component as any).hasHeaderIconStyleClassColumn()).toBeFalsy();
        });

        it('returns false when no column declares headerIconStyleClass', () => {
            fixture.componentRef.setInput('columns', [makeColumn({ columnid: 'a' })]);

            expect((component as any).hasHeaderIconStyleClassColumn()).toBeFalsy();
        });

        it('returns true when a column declares headerIconStyleClass', () => {
            fixture.componentRef.setInput('columns', [
                makeColumn({ columnid: 'a' }),
                makeColumn({ columnid: 'b', headerIconStyleClass: 'fa fa-star' })
            ]);

            expect((component as any).hasHeaderIconStyleClassColumn()).toBeTruthy();
        });
    });

    describe('setupHeaderIconStyleClass', () => {
        let headerEl: HTMLElement;
        let labelEl: HTMLElement;

        beforeEach(() => {
            headerEl = document.createElement('div');
            headerEl.setAttribute('col-id', 'iconCol');
            labelEl = document.createElement('div');
            labelEl.setAttribute('class', 'ag-header-cell-label');
            headerEl.appendChild(labelEl);
            document.body.appendChild(headerEl);
            (component as any).doc = document;
        });

        afterEach(() => {
            headerEl.remove();
        });

        it('adds the configured class to the header label element', () => {
            fixture.componentRef.setInput('columns', [
                makeColumn({ columnid: 'iconCol', id: 'iconCol', headerIconStyleClass: 'fa fa-star' })
            ]);

            (component as any).setupHeaderIconStyleClass();

            expect(labelEl.getAttribute('class')).toBe('ag-header-cell-label fa fa-star');
        });

        it('re-applies the class after the header DOM element is recreated (simulating hide/show)', () => {
            fixture.componentRef.setInput('columns', [
                makeColumn({ columnid: 'iconCol', id: 'iconCol', headerIconStyleClass: 'fa fa-star' })
            ]);

            (component as any).setupHeaderIconStyleClass();
            expect(labelEl.getAttribute('class')).toBe('ag-header-cell-label fa fa-star');

            // simulate ag-Grid tearing down and recreating the header cell
            // (e.g. column hidden then shown again, or scrolled back into the virtualised viewport)
            headerEl.remove();
            headerEl = document.createElement('div');
            headerEl.setAttribute('col-id', 'iconCol');
            labelEl = document.createElement('div');
            labelEl.setAttribute('class', 'ag-header-cell-label');
            headerEl.appendChild(labelEl);
            document.body.appendChild(headerEl);

            expect(labelEl.getAttribute('class')).toBe('ag-header-cell-label');

            (component as any).setupHeaderIconStyleClass();

            expect(labelEl.getAttribute('class')).toBe('ag-header-cell-label fa fa-star');
        });

        it('does nothing when no column declares headerIconStyleClass', () => {
            fixture.componentRef.setInput('columns', [makeColumn({ columnid: 'iconCol', id: 'iconCol' })]);

            expect(() => (component as any).setupHeaderIconStyleClass()).not.toThrow();
            expect(labelEl.getAttribute('class')).toBe('ag-header-cell-label');
        });
    });

    describe('suppressColumnVirtualisation', () => {
        it('is enabled when a column declares headerIconStyleClass', () => {
            fixture.componentRef.setInput('columns', [
                makeColumn({ columnid: 'a', headerIconStyleClass: 'fa fa-star' })
            ]);
            fixture.componentRef.setInput('myFoundset', { multiSelect: false, viewPort: { size: 0 }, addChangeListener: () => undefined } as any);

            component.ngOnInit();

            expect(component.agGridOptions.suppressColumnVirtualisation).toBeTruthy();
        });

        it('is disabled when no column declares headerIconStyleClass or headerCheckbox', () => {
            fixture.componentRef.setInput('columns', [makeColumn({ columnid: 'a' })]);
            fixture.componentRef.setInput('myFoundset', { multiSelect: false, viewPort: { size: 0 }, addChangeListener: () => undefined } as any);

            component.ngOnInit();

            expect(component.agGridOptions.suppressColumnVirtualisation).toBeFalsy();
        });
    });
});

describe('DataGrid - foundset multiSelect change re-applies the selection (SVY-21681)', () => {
    let component: DataGrid;
    let setGridOptionSpy: ReturnType<typeof vi.fn>;
    let selectedRowIndexesChangedSpy: ReturnType<typeof vi.spyOn>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [ServoyPublicTestingModule, FormsModule, AgGridModule, DataGrid],
            schemas: [NO_ERRORS_SCHEMA],
            teardown: { destroyAfterEach: false }
        }).compileComponents();

        const fixture = TestBed.createComponent(DataGrid);
        component = fixture.componentInstance;
        fixture.componentRef.setInput('servoyApi', new ServoyApiTesting() as any);
        fixture.componentRef.setInput('myFoundset', { multiSelect: true, viewPort: { size: 0 }, addChangeListener: () => undefined } as any);
        component.ngOnInit();

        setGridOptionSpy = vi.fn();
        // any other api call (e.g. from the async onGridReady of the rendered grid) is a no-op
        const fakeApi = new Proxy({ setGridOption: setGridOptionSpy } as Record<string, any>, {
            get: (target, prop: string) => (prop in target ? target[prop] : vi.fn())
        });
        (component as any).agGrid = () => ({ api: fakeApi });
        vi.spyOn(component, 'isTableGrouped').mockReturnValue(false);
        selectedRowIndexesChangedSpy = vi.spyOn(component, 'selectedRowIndexesChanged').mockReturnValue(false);
    });

    it('switches ag-grid to singleRow and re-applies the foundset selection', () => {
        component.isRootFoundsetLoaded = true;

        component.changeListener({ multiSelectChanged: { oldValue: true, newValue: false } } as any);

        expect((component.agGridOptions.rowSelection as any)['mode']).toBe('singleRow');
        expect(setGridOptionSpy).toHaveBeenCalledWith('rowSelection', component.agGridOptions.rowSelection);
        expect(selectedRowIndexesChangedSpy).toHaveBeenCalledTimes(1);
    });

    it('switches ag-grid to multiRow and re-applies the foundset selection', () => {
        component.isRootFoundsetLoaded = true;

        component.changeListener({ multiSelectChanged: { oldValue: false, newValue: true } } as any);

        expect((component.agGridOptions.rowSelection as any)['mode']).toBe('multiRow');
        expect(selectedRowIndexesChangedSpy).toHaveBeenCalledTimes(1);
    });

    it('drops a stale user selection event so it is not replayed for the selection reset', () => {
        component.isRootFoundsetLoaded = true;
        component.selectionEvent = { type: 'click', event: { ctrlKey: true, shiftKey: false }, rowIndex: 3 };

        component.changeListener({ multiSelectChanged: { oldValue: true, newValue: false } } as any);

        expect(component.selectionEvent).toBeNull();
    });

    it('does not touch the selection while the root foundset is not loaded yet', () => {
        component.isRootFoundsetLoaded = false;

        component.changeListener({ multiSelectChanged: { oldValue: true, newValue: false } } as any);

        expect(selectedRowIndexesChangedSpy).not.toHaveBeenCalled();
    });
});

describe('DataGrid - queued multi select clicks (SVY-21919)', () => {
    let component: DataGrid;
    let requestSelectionUpdateSpy: any;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [ServoyPublicTestingModule, FormsModule, AgGridModule, DataGrid],
            schemas: [NO_ERRORS_SCHEMA],
            teardown: { destroyAfterEach: false }
        }).compileComponents();

        const fixture = TestBed.createComponent(DataGrid);
        component = fixture.componentInstance;
        fixture.componentRef.setInput('servoyApi', new ServoyApiTesting() as any);
        requestSelectionUpdateSpy = vi.fn().mockReturnValue(new Promise(() => { /* pending server round trip */ }));
        component.foundset = { foundset: { multiSelect: true, selectedRowIndexes: [0], requestSelectionUpdate: requestSelectionUpdateSpy } } as any;
        component.agGridOptions = { rowSelection: { mode: 'multiRow' } } as any;
        // a request is in flight, so queued events are not processed yet
        component.requestSelectionPromises.push(Promise.resolve());
    });

    it('a plain click supersedes queued shift/ctrl clicks', () => {
        const shiftClick = { type: 'click', event: { ctrlKey: false, shiftKey: true }, rowIndex: 3 };
        const ctrlClick = { type: 'click', event: { ctrlKey: true, shiftKey: false }, rowIndex: 4 };
        const plainClick = { type: 'click', event: { ctrlKey: false, shiftKey: false }, rowIndex: 5 };

        component.selectionEvent = shiftClick;
        component.onSelectionChanged({} as any);
        component.selectionEvent = ctrlClick;
        component.onSelectionChanged({} as any);
        component.selectionEvent = plainClick;
        component.onSelectionChanged({} as any);

        expect(component.multipleSelectionEvents).toEqual([plainClick]);
    });

    it('keeps queued shift clicks when a later click is also modified', () => {
        const shiftClick = { type: 'click', event: { ctrlKey: false, shiftKey: true }, rowIndex: 3 };
        const ctrlClick = { type: 'click', event: { ctrlKey: true, shiftKey: false }, rowIndex: 5 };

        component.selectionEvent = shiftClick;
        component.onSelectionChanged({} as any);
        component.selectionEvent = ctrlClick;
        component.onSelectionChanged({} as any);

        expect(component.multipleSelectionEvents).toEqual([shiftClick, ctrlClick]);
    });

    it('does not queue copies of the latest click while a shift range is applied', () => {
        component.requestSelectionPromises.length = 0;
        const shiftClick = { type: 'click', event: { ctrlKey: false, shiftKey: true }, rowIndex: 3 };
        const laterPlainClick = { type: 'click', event: { ctrlKey: false, shiftKey: false }, rowIndex: 5 };
        vi.spyOn(component, 'isTableGrouped').mockReturnValue(false);
        vi.spyOn(component, 'selectedRowIndexesChanged').mockReturnValue(false);
        const nodes = [0, 1, 2, 3].map(rowIndex => ({
            rowIndex, isSelected: () => false,
            // ag-grid reports a selectionChanged per node while the later click is the current selectionEvent
            setSelected: () => component.onSelectionChanged({} as any)
        }));
        const api = new Proxy({ forEachNode: (cb: any) => nodes.forEach(cb) } as Record<string, any>, { get: (t, p: string) => (p in t ? t[p] : () => undefined) });
        (component as any).agGrid = () => ({ api });

        component.selectionEvent = laterPlainClick;
        component.onSelectionChangedEx(shiftClick, {} as any);

        // none of the setSelected-triggered events queued the later click
        expect(component.multipleSelectionEvents.filter(e => e === laterPlainClick).length).toBe(0);
        expect(component.selectionEvent).toBe(laterPlainClick);
    });
});

describe('DataGrid - updateFoundsetRecord when onColumnDataChange returns false (SVY-21963)', () => {
    let component: DataGrid;
    let api: Record<string, ReturnType<typeof vi.fn>>;
    let node: any;
    let params: any;
    let currentValue: unknown;
    let editingCells: any[];

    // the stub api intentionally has NO getValue: the removed AG Grid API must not be called
    async function runUpdate(columnDataChangeResult: unknown) {
        const result = Promise.resolve(columnDataChangeResult);
        fixture.componentRef.setInput('onColumnDataChange', () => result);
        component.updateFoundsetRecord(params);
        await result;
        await Promise.resolve();
    }

    let fixture: ReturnType<typeof TestBed.createComponent<DataGrid>>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [ServoyPublicTestingModule, FormsModule, AgGridModule, DataGrid],
            schemas: [NO_ERRORS_SCHEMA],
            teardown: { destroyAfterEach: false }
        }).compileComponents();

        fixture = TestBed.createComponent(DataGrid);
        component = fixture.componentInstance;
        fixture.componentRef.setInput('servoyApi', new ServoyApiTesting() as any);

        currentValue = 'old';
        editingCells = [];
        node = { rowIndex: 2, setSelected: vi.fn() };
        api = {
            getCellValue: vi.fn(() => currentValue),
            getEditingCells: vi.fn(() => editingCells),
            stopEditing: vi.fn(),
            startEditingCell: vi.fn(),
            forEachNode: vi.fn()
        };
        // other api calls (from the grid lifecycle of the rendered fixture) are no-ops,
        // except the removed getValue, which stays undefined so calling it throws a TypeError
        const safeApi = new Proxy(api, {
            get: (target, prop: string) => (prop in target ? target[prop] : prop === 'getValue' ? undefined : () => undefined)
        });
        Object.defineProperty(component, 'agGrid', { value: () => ({ api: safeApi }), configurable: true });

        const foundsetManager = { isRoot: true, foundset: { viewPort: { startIndex: 0 } }, getRowIndex: () => 2 };
        vi.spyOn(component, 'getFoundsetManagerByFoundsetUUID').mockReturnValue(foundsetManager as any);
        vi.spyOn(component, 'getColumn').mockReturnValue({ dataprovider: { idForFoundset: 'x' } } as any);
        vi.spyOn(component, 'getColumnIndex').mockReturnValue(0);
        vi.spyOn(component, 'getFoundsetIndexFromEvent').mockReturnValue(2);
        vi.spyOn(component, 'getRecord').mockReturnValue({} as any);
        vi.spyOn(component, 'createJSEvent').mockReturnValue({} as any);
        vi.spyOn(component, 'setTimeout').mockReturnValue(0 as any);
        (component.servoyApi as any).apply = vi.fn();
        component.isRenderedAndSelectionReady = true;

        params = {
            context: { componentParent: component },
            node,
            column: { colId: 'colA' },
            colDef: { field: 'colA' },
            data: { _svyFoundsetUUID: 'u' },
            oldValue: 'old',
            newValue: 'new'
        };
    });

    it('reads the current cell value with getCellValue({colKey, rowNode}) without throwing', async () => {
        await runUpdate(false);

        expect(api.getCellValue).toHaveBeenCalledWith({ colKey: 'colA', rowNode: node });
        expect(component.onColumnDataChangePromise).toBeNull();
    });

    it('resets invalidCellDataIndex when the current value equals oldValue', async () => {
        currentValue = 'old';
        component.invalidCellDataIndex = { rowIndex: 2, colKey: 'colA' };

        await runUpdate(false);

        expect(component.invalidCellDataIndex).toEqual({ rowIndex: -1, colKey: '' });
    });

    it('sets invalidCellDataIndex to the row and column when the current value differs from oldValue', async () => {
        currentValue = 'new';

        await runUpdate(false);

        expect(component.invalidCellDataIndex).toEqual({ rowIndex: 2, colKey: 'colA' });
    });

    it('unwraps a realValue/displayValue object before comparing with oldValue', async () => {
        currentValue = { realValue: 'old', displayValue: 'Old label' };
        component.invalidCellDataIndex = { rowIndex: 2, colKey: 'colA' };

        await runUpdate(false);

        expect(component.invalidCellDataIndex).toEqual({ rowIndex: -1, colKey: '' });
    });

    it('sets invalid state when the unwrapped realValue differs from oldValue', async () => {
        currentValue = { realValue: 'new', displayValue: 'New label' };

        await runUpdate(false);

        expect(component.invalidCellDataIndex).toEqual({ rowIndex: 2, colKey: 'colA' });
    });

    it('restarts editing on the edited cell when no cell is currently being edited', async () => {
        editingCells = [];

        await runUpdate(false);

        expect(api.stopEditing).toHaveBeenCalledTimes(1);
        expect(api.startEditingCell).toHaveBeenCalledWith({ rowIndex: 2, colKey: 'colA' });
    });

    it('restarts editing when a different column is being edited (uses EditingCellPosition.colId)', async () => {
        editingCells = [{ rowIndex: 2, colId: 'colB' }];

        await runUpdate(false);

        expect(api.startEditingCell).toHaveBeenCalledWith({ rowIndex: 2, colKey: 'colA' });
    });

    it('restarts editing when a different row is being edited', async () => {
        editingCells = [{ rowIndex: 5, colId: 'colA' }];

        await runUpdate(false);

        expect(api.stopEditing).toHaveBeenCalledTimes(1);
        expect(api.startEditingCell).toHaveBeenCalledWith({ rowIndex: 2, colKey: 'colA' });
    });

    it('does not restart editing when the edited cell is already the current editing cell', async () => {
        editingCells = [{ rowIndex: 2, colId: 'colA' }];

        await runUpdate(false);

        expect(api.stopEditing).not.toHaveBeenCalled();
        expect(api.startEditingCell).not.toHaveBeenCalled();
    });

    it('does not restart editing when the grid is not rendered and selection ready', async () => {
        component.isRenderedAndSelectionReady = false;

        await runUpdate(false);

        expect(api.startEditingCell).not.toHaveBeenCalled();
    });

    it('does not read the cell value and clears the invalid state when the handler resolves true', async () => {
        component.invalidCellDataIndex = { rowIndex: 2, colKey: 'colA' };

        await runUpdate(true);

        expect(api.getCellValue).not.toHaveBeenCalled();
        expect(component.invalidCellDataIndex).toEqual({ rowIndex: -1, colKey: '' });
    });

    it('restores a previous editing cell via its colId when the handler resolves true and editing was lost', async () => {
        const previous = [{ rowIndex: 2, colId: 'colA' }];
        let call = 0;
        api['getEditingCells'].mockImplementation(() => (call++ === 0 ? previous : []));

        await runUpdate(true);

        expect(api.startEditingCell).toHaveBeenCalledWith({ rowIndex: 2, colKey: 'colA' });
    });
});
