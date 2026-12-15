import { TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ServoyPublicTestingModule, ServoyApiTesting } from '@servoy/public';
import { DataGrid, DataGridColumn } from './datagrid';
import { SortChangedEvent } from 'ag-grid-community';
import { AgGridModule } from 'ag-grid-angular';

describe('DataGrid - onSortChanged source guard (SVY-21291)', () => {
    let component: DataGrid;
    let onSortChanged: (event: SortChangedEvent) => void;
    let onSortHandlerSpy: jasmine.Spy;
    let storeColumnsStateSpy: jasmine.Spy;
    let isTableGroupedSpy: jasmine.Spy;
    let refreshAgGridServerSideSpy: jasmine.Spy;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            declarations: [DataGrid],
            imports: [ServoyPublicTestingModule, FormsModule, AgGridModule],
            schemas: [NO_ERRORS_SCHEMA],
            teardown: { destroyAfterEach: false }
        }).compileComponents();

        const fixture = TestBed.createComponent(DataGrid);
        component = fixture.componentInstance;
        component.servoyApi = new ServoyApiTesting() as any;

        component.ngOnInit();

        onSortHandlerSpy = spyOn(component, 'onSortHandler');
        storeColumnsStateSpy = spyOn(component, 'storeColumnsState');
        isTableGroupedSpy = spyOn(component, 'isTableGrouped').and.returnValue(false);
        refreshAgGridServerSideSpy = spyOn(component, 'refreshAgGridServerSide');

        onSortChanged = component.agGridOptions.onSortChanged! as (event: SortChangedEvent) => void;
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
            isTableGroupedSpy.and.returnValue(true);

            onSortChanged.call(component, { source: 'api' } as any);

            expect(refreshAgGridServerSideSpy).toHaveBeenCalledTimes(1);
            expect(component.removeAllFoundsetRef).toBeTrue();
        });

        it('should call refreshAgGridServerSide when grouped and event.source is uiColumnSorted', () => {
            enableOnSort();
            isTableGroupedSpy.and.returnValue(true);

            onSortChanged.call(component, { source: 'uiColumnSorted' } as any);

            expect(refreshAgGridServerSideSpy).toHaveBeenCalledTimes(1);
            expect(component.removeAllFoundsetRef).toBeTrue();
        });

        it('should NOT call refreshAgGridServerSide when not grouped', () => {
            isTableGroupedSpy.and.returnValue(false);

            onSortChanged.call(component, { source: 'api' } as any);

            expect(refreshAgGridServerSideSpy).not.toHaveBeenCalled();
        });
    });

    describe('isSortModelApplied flag', () => {
        it('should set isSortModelApplied to true when event.source is uiColumnSorted', () => {
            enableOnSort();
            component.isSortModelApplied = false;

            onSortChanged.call(component, { source: 'uiColumnSorted' } as any);

            expect(component.isSortModelApplied).toBeTrue();
        });

        it('should set isSortModelApplied to true when event.source is columnMenu', () => {
            enableOnSort();
            component.isSortModelApplied = false;

            onSortChanged.call(component, { source: 'columnMenu' } as any);

            expect(component.isSortModelApplied).toBeTrue();
        });

        it('should NOT set isSortModelApplied when event.source is api', () => {
            component.isSortModelApplied = false;

            onSortChanged.call(component, { source: 'api' } as any);

            expect(component.isSortModelApplied).toBeFalse();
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

            onSortHandlerSpy.and.callFake(function(this: DataGrid) {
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

            onSortHandlerSpy.and.callFake(function(this: DataGrid) {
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
        let logErrorSpy: jasmine.Spy;

        function removeSortHandlerPromise(promise: unknown) {
            (component as any).removeSortHandlerPromise(promise);
        }

        beforeEach(() => {
            logErrorSpy = spyOn(component.log, 'error');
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
            declarations: [DataGrid],
            imports: [ServoyPublicTestingModule, FormsModule, AgGridModule],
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
            declarations: [DataGrid],
            imports: [ServoyPublicTestingModule, FormsModule, AgGridModule],
            schemas: [NO_ERRORS_SCHEMA],
            teardown: { destroyAfterEach: false }
        }).compileComponents();

        fixture = TestBed.createComponent(DataGrid);
        component = fixture.componentInstance;
        fixture.componentRef.setInput('servoyApi', new ServoyApiTesting() as any);
    });

    describe('hasHeaderIconStyleClassColumn', () => {
        it('returns false when there are no columns', () => {
            expect((component as any).hasHeaderIconStyleClassColumn()).toBeFalse();
        });

        it('returns false when no column declares headerIconStyleClass', () => {
            fixture.componentRef.setInput('columns', [makeColumn({ columnid: 'a' })]);

            expect((component as any).hasHeaderIconStyleClassColumn()).toBeFalse();
        });

        it('returns true when a column declares headerIconStyleClass', () => {
            fixture.componentRef.setInput('columns', [
                makeColumn({ columnid: 'a' }),
                makeColumn({ columnid: 'b', headerIconStyleClass: 'fa fa-star' })
            ]);

            expect((component as any).hasHeaderIconStyleClassColumn()).toBeTrue();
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

            expect(component.agGridOptions.suppressColumnVirtualisation).toBeTrue();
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
    let setGridOptionSpy: jasmine.Spy;
    let selectedRowIndexesChangedSpy: jasmine.Spy;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            declarations: [DataGrid],
            imports: [ServoyPublicTestingModule, FormsModule, AgGridModule],
            schemas: [NO_ERRORS_SCHEMA],
            teardown: { destroyAfterEach: false }
        }).compileComponents();

        const fixture = TestBed.createComponent(DataGrid);
        component = fixture.componentInstance;
        fixture.componentRef.setInput('servoyApi', new ServoyApiTesting() as any);
        fixture.componentRef.setInput('myFoundset', { multiSelect: true, viewPort: { size: 0 }, addChangeListener: () => undefined } as any);
        component.ngOnInit();

        setGridOptionSpy = jasmine.createSpy('setGridOption');
        Object.defineProperty(component, 'agGrid', {
            value: () => ({ api: { setGridOption: setGridOptionSpy } }),
            configurable: true
        });
        spyOn(component, 'isTableGrouped').and.returnValue(false);
        selectedRowIndexesChangedSpy = spyOn(component, 'selectedRowIndexesChanged');
    });

    it('switches ag-grid to singleRow and re-applies the foundset selection', () => {
        component.isRootFoundsetLoaded = true;

        component.changeListener({ multiSelectChanged: { oldValue: true, newValue: false } } as any);

        expect(component.agGridOptions.rowSelection['mode']).toBe('singleRow');
        expect(setGridOptionSpy).toHaveBeenCalledWith('rowSelection', component.agGridOptions.rowSelection);
        expect(selectedRowIndexesChangedSpy).toHaveBeenCalledTimes(1);
    });

    it('switches ag-grid to multiRow and re-applies the foundset selection', () => {
        component.isRootFoundsetLoaded = true;

        component.changeListener({ multiSelectChanged: { oldValue: false, newValue: true } } as any);

        expect(component.agGridOptions.rowSelection['mode']).toBe('multiRow');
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

describe('DataGrid - user selection event is consumed (SVY-21681)', () => {
    let component: DataGrid;
    let foundsetManager: any;
    let requestSelectionUpdateSpy: jasmine.Spy;

    // any api call not given explicitly (e.g. from the async onGridReady of the rendered grid) is a no-op
    function stubGrid(api: Record<string, any>) {
        const safeApi = new Proxy(api, { get: (target, prop: string) => (prop in target ? target[prop] : () => undefined) });
        (component as any).agGrid = () => ({ api: safeApi });
    }

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            declarations: [DataGrid],
            imports: [ServoyPublicTestingModule, FormsModule, AgGridModule],
            schemas: [NO_ERRORS_SCHEMA],
            teardown: { destroyAfterEach: false }
        }).compileComponents();

        const fixture = TestBed.createComponent(DataGrid);
        component = fixture.componentInstance;
        fixture.componentRef.setInput('servoyApi', new ServoyApiTesting() as any);

        requestSelectionUpdateSpy = jasmine.createSpy('requestSelectionUpdate').and.callFake((idxs: number[]) => {
            foundsetManager.foundset.selectedRowIndexes = idxs;
            return Promise.resolve(idxs);
        });
        foundsetManager = { foundset: { multiSelect: true, selectedRowIndexes: [0, 1, 2], requestSelectionUpdate: requestSelectionUpdateSpy } };
        component.foundset = foundsetManager;
        component.agGridOptions = { rowSelection: { mode: 'multiRow' } } as any;
        spyOn(component, 'isTableGrouped').and.returnValue(false);
        spyOn(component, 'selectedRowIndexesChanged');
    });

    it('clears the handled click, so a later server side selection change is not treated as the same ctrl click', () => {
        const click = { type: 'click', event: { ctrlKey: true, shiftKey: false }, rowIndex: 3 };
        component.selectionEvent = click;
        // ag-grid has the clicked row selected, together with the previous ones
        stubGrid({ getSelectedNodes: () => [0, 1, 2, 3].map(rowIndex => ({ rowIndex })) });

        component.onSelectionChangedEx(click, {} as any);

        expect(component.selectionEvent).toBeNull();
        expect(requestSelectionUpdateSpy).toHaveBeenCalledWith([0, 1, 2, 3]);
    });

    it('does not add the old clicked row back when the server replaced the selection (foundset.setSelectedIndex)', () => {
        const click = { type: 'click', event: { ctrlKey: true, shiftKey: false }, rowIndex: 3 };
        component.selectionEvent = click;
        stubGrid({ getSelectedNodes: () => [0, 1, 2, 3].map(rowIndex => ({ rowIndex })) });
        component.onSelectionChangedEx(click, {} as any);
        requestSelectionUpdateSpy.calls.reset();

        // the script selects only record 5; ag-grid reports the change later, with the same (already handled) selectionEvent field
        foundsetManager.foundset.selectedRowIndexes = [4];
        stubGrid({ getSelectedNodes: () => [{ rowIndex: 4 }] });
        component.onSelectionChangedEx(component.selectionEvent, {} as any);

        expect(requestSelectionUpdateSpy).not.toHaveBeenCalledWith([3, 4]);
        expect(component.selectedRowIndexesChanged).toHaveBeenCalled();
    });
});

describe('DataGrid - queued multi select clicks (SVY-21919)', () => {
    let component: DataGrid;
    let requestSelectionUpdateSpy: jasmine.Spy;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            declarations: [DataGrid],
            imports: [ServoyPublicTestingModule, FormsModule, AgGridModule],
            schemas: [NO_ERRORS_SCHEMA],
            teardown: { destroyAfterEach: false }
        }).compileComponents();

        const fixture = TestBed.createComponent(DataGrid);
        component = fixture.componentInstance;
        fixture.componentRef.setInput('servoyApi', new ServoyApiTesting() as any);
        requestSelectionUpdateSpy = jasmine.createSpy('requestSelectionUpdate').and.returnValue(new Promise(() => { /* pending server round trip */ }));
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
        spyOn(component, 'isTableGrouped').and.returnValue(false);
        spyOn(component, 'selectedRowIndexesChanged');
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
    let api: Record<string, jasmine.Spy>;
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
            declarations: [DataGrid],
            imports: [ServoyPublicTestingModule, FormsModule, AgGridModule],
            schemas: [NO_ERRORS_SCHEMA],
            teardown: { destroyAfterEach: false }
        }).compileComponents();

        fixture = TestBed.createComponent(DataGrid);
        component = fixture.componentInstance;
        fixture.componentRef.setInput('servoyApi', new ServoyApiTesting() as any);

        currentValue = 'old';
        editingCells = [];
        node = { rowIndex: 2, setSelected: jasmine.createSpy('setSelected') };
        api = {
            getCellValue: jasmine.createSpy('getCellValue').and.callFake(() => currentValue),
            getEditingCells: jasmine.createSpy('getEditingCells').and.callFake(() => editingCells),
            stopEditing: jasmine.createSpy('stopEditing'),
            startEditingCell: jasmine.createSpy('startEditingCell'),
            forEachNode: jasmine.createSpy('forEachNode')
        };
        // other api calls (from the grid lifecycle of the rendered fixture) are no-ops,
        // except the removed getValue, which stays undefined so calling it throws a TypeError
        const safeApi = new Proxy(api, {
            get: (target, prop: string) => (prop in target ? target[prop] : prop === 'getValue' ? undefined : () => undefined)
        });
        Object.defineProperty(component, 'agGrid', { value: () => ({ api: safeApi }), configurable: true });

        const foundsetManager = { isRoot: true, foundset: { viewPort: { startIndex: 0 } }, getRowIndex: () => 2 };
        spyOn(component, 'getFoundsetManagerByFoundsetUUID').and.returnValue(foundsetManager as any);
        spyOn(component, 'getColumn').and.returnValue({ dataprovider: { idForFoundset: 'x' } } as any);
        spyOn(component, 'getColumnIndex').and.returnValue(0);
        spyOn(component, 'getFoundsetIndexFromEvent').and.returnValue(2);
        spyOn(component, 'getRecord').and.returnValue({} as any);
        spyOn(component, 'createJSEvent').and.returnValue({} as any);
        spyOn(component, 'setTimeout').and.returnValue(0 as any);
        (component.servoyApi as any).apply = jasmine.createSpy('apply');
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
        expect((component.agGrid().api as any).getValue).toBeUndefined();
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

    it('restarts editing when a different column is being edited (uses column.getColId())', async () => {
        editingCells = [{ rowIndex: 2, column: { getColId: () => 'colB' } }];

        await runUpdate(false);

        expect(api.startEditingCell).toHaveBeenCalledWith({ rowIndex: 2, colKey: 'colA' });
    });

    it('restarts editing when a different row is being edited', async () => {
        editingCells = [{ rowIndex: 5, column: { getColId: () => 'colA' } }];

        await runUpdate(false);

        expect(api.stopEditing).toHaveBeenCalledTimes(1);
        expect(api.startEditingCell).toHaveBeenCalledWith({ rowIndex: 2, colKey: 'colA' });
    });

    it('does not restart editing when the edited cell is already the current editing cell', async () => {
        editingCells = [{ rowIndex: 2, column: { getColId: () => 'colA' } }];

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

    it('restores a previous editing cell via getColId() when the handler resolves true and editing was lost', async () => {
        const previous = [{ rowIndex: 2, column: { getColId: () => 'colA' } }];
        let call = 0;
        api['getEditingCells'].and.callFake(() => (call++ === 0 ? previous : []));

        await runUpdate(true);

        expect(api.startEditingCell).toHaveBeenCalledWith({ rowIndex: 2, colKey: 'colA' });
    });
});
