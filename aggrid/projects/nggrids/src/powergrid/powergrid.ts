import { GetRowIdParams, ColumnMenuTab, ColumnResizedEvent, ColDef, Column, IRowNode, IAggFunc, DisplayedColumnsChangedEvent } from 'ag-grid-community';
import { ChangeDetectionStrategy, Component, Inject, Renderer2, SecurityContext, SimpleChanges, DOCUMENT, input, output, signal } from '@angular/core';
import { AgGridModule } from 'ag-grid-angular';
import { FormattingService, ICustomArray, ServoyPublicService, PopupStateService, ServoyPublicModule } from '@servoy/public';
import { LoggerFactory } from '@servoy/public';
import { ColumnsAutoSizingOn, dataproviderToLowerCase, DragTransferData, getImageCellTag, getMediaImageCellTag, GRID_EVENT_TYPES, isUnsafeObjectKey, IconConfig, JSDNDEvent, MainMenuItemsConfig, NGGridDirective, ToolPanelConfig } from '../nggrid';
import { DatePicker } from '../editors/datepicker';
import { FormEditor } from '../editors/formeditor';
import { TextEditor } from '../editors/texteditor';
import { DomSanitizer } from '@angular/platform-browser';

import { CustomTooltip } from '../datagrid/commons/tooltip';
// @ts-ignore
import { get, isEqualWith } from 'lodash-es';
import { SelectEditor } from '../editors/selecteditor';
import { TypeaheadEditor } from '../editors/typeaheadeditor';
import { ValuelistFilter } from '../filters/valuelistfilter';
import { RadioFilter } from '../filters/radiofilter';
import { NgbTypeaheadConfig } from '@ng-bootstrap/ng-bootstrap';
import { RegistrationService } from '../datagrid/commons/registration.service';

const TABLE_PROPERTIES_DEFAULTS: Record<string, {gridOptionsProperty: string, default: any}> = {
    rowHeight: { gridOptionsProperty: 'rowHeight', default: 25 },
    headerHeight: { gridOptionsProperty: 'headerHeight', default: 33 },
    multiSelect: { gridOptionsProperty: 'rowSelection', default: false }
};

const COLUMN_PROPERTIES_DEFAULTS: Record<string, {colDefProperty: string, default: any}> = {
    id: { colDefProperty: 'colId', default: null },
    headerTitle: { colDefProperty: 'headerName', default: null },
    headerTooltip: { colDefProperty: 'headerTooltip', default: null },
    headerStyleClass: { colDefProperty: 'headerClass', default: null },
    tooltip: { colDefProperty: 'tooltip', default: null },
    styleClass: { colDefProperty: 'cellClass', default: null },
    enableRowGroup: { colDefProperty: 'enableRowGroup', default: true },
    rowGroupIndex: { colDefProperty: 'rowGroupIndex', default: -1 },
    enablePivot: { colDefProperty: 'enablePivot', default: false },
    pivotIndex: { colDefProperty: 'pivotIndex', default: -1 },
    aggFunc: { colDefProperty: 'aggFunc', default: '' },
    width: { colDefProperty: 'width', default: 0 },
    enableToolPanel: { colDefProperty: 'suppressToolPanel', default: true },
    maxWidth: { colDefProperty: 'maxWidth', default: null },
    minWidth: { colDefProperty: 'minWidth', default: null },
    visible: { colDefProperty: 'hide', default: true },
    enableResize: { colDefProperty: 'resizable', default: true },
    autoResize: { colDefProperty: 'suppressSizeToFit', default: true },
    enableSort: { colDefProperty: 'sortable', default: true },
    cellStyleClassFunc: { colDefProperty: 'cellClass', default: null },
    cellRendererFunc: { colDefProperty: 'cellRenderer', default: null },
    pivotComparatorFunc: { colDefProperty: 'pivotComparator', default: null },
    valueGetterFunc: { colDefProperty: 'valueGetter', default: null }
};

const COLUMN_KEYS_TO_CHECK_FOR_CHANGES = [
    'headerTitle',
    'headerStyleClass',
    'headerTooltip',
    'footerText',
    'headerText',
    'styleClass',
    'visible',
    'excluded',
    'width',
    'minWidth',
    'maxWidth',
    'enableRowGroup',
    'enableSort',
    'enableResize',
    'enableToolPanel',
    'autoResize',
    'editType',
    'id',
    'columnDef'
];

@Component({
    selector: 'aggrid-datasettable',
    templateUrl: './powergrid.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    standalone: true,
    imports: [AgGridModule, ServoyPublicModule]
})
export class PowerGrid extends NGGridDirective {

    readonly columns = input<PowerGridColumn[]>(undefined as any);
    readonly styleClass = input<string>(undefined as any);
    readonly tabSeq = input<number>(undefined as any);

    readonly toolPanelConfig = input<ToolPanelConfig>(undefined as any);
    readonly iconConfig = input<IconConfig>(undefined as any);
    readonly localeText = input<any>(undefined as any);
    readonly mainMenuItemsConfig = input<MainMenuItemsConfig>(undefined as any);
    readonly gridOptions = input<any>(undefined as any);
    readonly showColumnsMenuTab = input<any>(undefined as any);
    readonly multiSelect = input<boolean>(undefined as any);
    readonly checkboxSelection = input<boolean>(undefined as any);
    readonly enableSorting = input<boolean>(undefined as any);
    readonly enableColumnResize = input<boolean>(undefined as any);
    readonly rowHeight = input<number>(undefined as any);
    readonly headerHeight = input<number>(undefined as any);
    readonly pivotMode = input<boolean>(undefined as any);
    readonly useLazyLoading = input<boolean>(undefined as any);
    readonly data = input<any>(undefined as any);
    readonly dataChange = output<any>();
    readonly pks = input<string[]>(undefined as any);
    readonly updateData = input<any>(undefined as any);
    readonly lastRowIndex = input<number>(undefined as any);
    readonly readOnly = input<boolean>(undefined as any);
    readonly enabled = input<boolean>(undefined as any);
    readonly rowStyleClassFunc = input<any>(undefined as any);
    readonly isEditableFunc = input<any>(undefined as any);
    readonly groupStyleClass = input<any>(undefined as any);
    readonly groupWidth = input<number>(undefined as any);
    readonly groupMinWidth = input<number>(undefined as any);
    readonly groupMaxWidth = input<number>(undefined as any);
    readonly groupRowRendererFunc = input<any>(undefined as any);
    readonly columnsAutoSizing = input<string>(undefined as any);
    readonly columnsAutoSizingChange = output<string>();
    readonly continuousColumnsAutoSizing = input<boolean>(undefined as any);
    readonly columnsAutoSizingOn = input<ColumnsAutoSizingOn>(undefined as any);

    readonly _internalColumnState = input<any>(undefined as any);
    readonly _internalColumnStateChange = output<any>();
    readonly columnState = input<any>(undefined as any);
    readonly columnStateChange = output<any>();
    readonly _internalExpandedState = input<any>(undefined as any);
    readonly _internalExpandedStateChange = output<any>();

    readonly _internalResetLazyLoading = input<any>(undefined as any);
    readonly _internalResetLazyLoadingChange = output<any>();

    readonly onCellFocusGained = input<any>(undefined as any);
    readonly onCellClick = input<any>(undefined as any);
    readonly onCellDoubleClick = input<any>(undefined as any);
    readonly onCellRightClick = input<any>(undefined as any);
    readonly onColumnDataChange = input<any>(undefined as any);
    readonly onColumnFormEditStarted = input<any>(undefined as any);
    readonly onLazyLoadingGetRows = input<any>(undefined as any);
    readonly onRowGroupOpened = input<any>(undefined as any);
    readonly onRowSelected = input<any>(undefined as any);
    readonly onReady = input<any>(undefined as any);
    readonly onColumnStateChanged = input<any>(undefined as any);
    readonly onFooterClick = input<any>(undefined as any);
    readonly onHeaderTextClick = input<any>(undefined as any);
    readonly onHeaderClick = input<(columnindex: number, event: Event) => void>(undefined as any);
    readonly _internalAggCustomFuncs = input<AggFuncInfo[]>(undefined as any);
    
    _columnState = signal<any>(undefined);
    __internalColumnState = signal<any>(undefined);
    __internalResetLazyLoading = signal<any>(undefined);
    _checkboxSelection = signal<boolean>(undefined as any);
    _columnsAutoSizing = signal<string>(undefined as any);
    __internalExpandedState = signal<any>(undefined);
    _data = signal<any>(undefined);
    _lastRowIndex = signal<number>(undefined as any);

    agMainMenuItemsConfig: any;
    agContinuousColumnsAutoSizing = false;

    initialColumnsAutoSizing!: string;

    /**
     * Store the state of the table. TODO to be persisted
     * */
    state: State = new State();

    contextMenuItems: any = [];

    // set the true when the grid is ready
    isGridReady = false;

    // position of cell with invalid data as reported by the return of onColumnDataChange
    invalidCellDataIndex = { rowIndex: -1, colKey: '' };
    onColumnDataChangePromise: any = null;

    clickTimer: any = null;

    sizeColumnsToFitTimeout: any = null;


    isColumnsFirstChange = true;
    previousColumns!: any[];

    isEditableCallback: any;

    lazyLoadingRemoteDatasource!: RemoteDatasource;

    sideBar: any;

    constructor(logFactory: LoggerFactory,
        private servoyService: ServoyPublicService, public formattingService: FormattingService, public ngbTypeaheadConfig: NgbTypeaheadConfig,
        private sanitizer: DomSanitizer, @Inject(DOCUMENT) public doc: Document, private registrationService: RegistrationService, protected popupStateService: PopupStateService) {
        super();
        this.ngbTypeaheadConfig.container = 'body';
        this.log = logFactory.getLogger('PowerGrid');
    }

    ngOnInit() {
        super.ngOnInit();
        // Initialize signals from inputs early so they are available during ngOnInit
        this._columnState.set(this.columnState());
        this.__internalColumnState.set(this._internalColumnState());
        this.__internalResetLazyLoading.set(this._internalResetLazyLoading());
        this._checkboxSelection.set(this.checkboxSelection());
        this._columnsAutoSizing.set(this.columnsAutoSizing());
        this.__internalExpandedState.set(this._internalExpandedState());
        this._data.set(this.data());
        this._lastRowIndex.set(this.lastRowIndex());

        // if nggrids service is present read its defaults
        let toolPanelConfig = this.registrationService.powergridService.toolPanelConfig ? this.registrationService.powergridService.toolPanelConfig : null;
        let iconConfig = this.registrationService.powergridService.iconConfig ? this.registrationService.powergridService.iconConfig : null;
        let userGridOptions = this.registrationService.powergridService.gridOptions ? this.registrationService.powergridService.gridOptions : null;
        let localeText = this.registrationService.powergridService.localeText ? this.registrationService.powergridService.localeText : null;
        const mainMenuItemsConfig = this.registrationService.powergridService.mainMenuItemsConfig ? this.registrationService.powergridService.mainMenuItemsConfig : null;

        if (this.registrationService.powergridService.continuousColumnsAutoSizing) {
            this.agContinuousColumnsAutoSizing = this.registrationService.powergridService.continuousColumnsAutoSizing;
        }

        this.initialColumnsAutoSizing = this._columnsAutoSizing();

        toolPanelConfig = this.mergeConfig(toolPanelConfig, this.toolPanelConfig());
        iconConfig = this.mergeConfig(iconConfig, this.iconConfig());
        userGridOptions = this.mergeConfig(userGridOptions, this.gridOptions());
        localeText = this.mergeConfig(localeText, this.localeText());
        this.agMainMenuItemsConfig = this.mergeConfig(mainMenuItemsConfig, this.mainMenuItemsConfig());

        const continuousColumnsAutoSizing = this.continuousColumnsAutoSizing();
        if (continuousColumnsAutoSizing) {
            this.agContinuousColumnsAutoSizing = continuousColumnsAutoSizing;
        }
        
        const vMenuTabs = ['generalMenuTab', 'filterMenuTab'] as ColumnMenuTab[];

        if (this.showColumnsMenuTab()) vMenuTabs.push('columnsMenuTab');

        const columnDefs = this.getColumnDefs();

        if (toolPanelConfig && toolPanelConfig.suppressSideButtons === true) {
            this.sideBar = false;
        } else {
            this.sideBar = {
                toolPanels: [
                    {
                        id: 'columns',
                        labelDefault: 'Columns',
                        labelKey: 'columns',
                        iconKey: 'columns',
                        toolPanel: 'agColumnsToolPanel',
                        toolPanelParams: {
                            suppressRowGroups: toolPanelConfig ? toolPanelConfig.suppressRowGroups : false,
                            suppressValues: toolPanelConfig ? toolPanelConfig.suppressValues : false,
                            suppressPivots: toolPanelConfig ? toolPanelConfig.suppressPivots : false,
                            suppressPivotMode: toolPanelConfig ? toolPanelConfig.suppressPivotMode : false,
                            suppressSideButtons: toolPanelConfig ? toolPanelConfig.suppressSideButtons : false,
                            suppressFiltersToolPanel: toolPanelConfig ? toolPanelConfig.suppressColumnFilter : false,
                            suppressColumnSelectAll: toolPanelConfig ? toolPanelConfig.suppressColumnSelectAll : false,
                            suppressColumnExpandAll: toolPanelConfig ? toolPanelConfig.suppressColumnExpandAll : false
                        }
                    }
                ]
            };
            // check if we have filters
            for (let i = 0; i < columnDefs.length; i++) {
                if (columnDefs[i].filter) {
                    this.sideBar['toolPanels'].push({
                        id: 'filters',
                        labelDefault: 'Filters',
                        labelKey: 'filters',
                        iconKey: 'filter',
                        toolPanel: 'agFiltersToolPanel',
                    });
                    break;
                }
            }
        }

        // If any column declares `headerIconStyleClass`, force-disable column
        // virtualisation. The icon class is applied by patching the header
        // cell DOM directly (see `setupHeaderIconStyleClass`); if the column
        // is virtualised out of the horizontal viewport the header cell is
        // removed/recreated without the injected class. Disabling virtualisation
        // only when the feature is configured keeps the perf impact scoped to
        // grids that actually need it.
        const hasHeaderIconStyleClassColumn = this.hasHeaderIconStyleClassColumn();

        // setup grid options
        this.agGridOptions = {
            context: {
                componentParent: this
            },
            rowGroupPanelShow: 'always', // TODO expose property
            suppressColumnVirtualisation: hasHeaderIconStyleClassColumn,

            defaultColDef: {
                //                width: 0,
                filter: false,
                //                    valueFormatter: displayValueFormatter,
                menuTabs: vMenuTabs,
                sortable: this.enableSorting(),
                resizable: this.enableColumnResize(),
                tooltipComponent: CustomTooltip
            },
            excelStyles: [
                {
                    id: 'stringType',
                    dataType: 'String'
                }
            ],
            columnDefs,
            getMainMenuItems: (params) => this.getMainMenuItems(params),

            rowHeight: this.rowHeight(),
            // TODO enable it ?					rowClass: $scope.model.rowStyleClass,	// add the class to each row

            headerHeight: this.headerHeight(), // exposed property

            suppressContextMenu: false,
            suppressMovableColumns: false, // TODO persist column order changes
            suppressAutoSize: true,
            autoSizePadding: 25,
            suppressFieldDotNotation: true,

            // suppressMovingInCss: true,
            suppressColumnMoveAnimation: true,
            suppressAnimationFrame: false,

            rowSelection: {
                mode: this.multiSelect() === true ? 'multiRow' : 'singleRow',
                enableClickSelection: this.enabled(),
                checkboxes: this.enabled() && (this._checkboxSelection() || this.multiSelect()),
                headerCheckbox: false 
            },
			selectionColumnDef: {
				pinned: 'left',
				sortable: false,
				resizable: false,
				suppressHeaderMenuButton: true,
                suppressSizeToFit: true
			},
            //                suppressRowClickSelection: rowGroupColsDefault.length === 0 ? false : true,
            cellSelection: false,

            stopEditingWhenCellsLoseFocus: true,
            singleClickEdit: true,
            suppressClickEdit: false,
            enableGroupEdit: false,
            // groupUseEntireRow: false,
            // groupMultiAutoColumn: true,

            pivotMode: this.pivotMode(),

            animateRows: false,
            enableCellExpressions: true,

            onGridReady: (event) => {
                this.onGridReadyBase();
                this.log.debug('gridReady');
                this.isGridReady = true;

                // register listener for selection changed
                this.agGrid()!.api.addEventListener('rowSelected', (ev: any) => this.onRowSelectedHandler(ev));
                this.agGrid()!.api.addEventListener('cellClicked', (params: any) => this.cellClickHandler(params));
                this.agGrid()!.api.addEventListener('cellDoubleClicked', (params: any) => this.onCellDoubleClicked(params));
                this.agGrid()!.api.addEventListener('cellContextMenu', (params: any) => this.onCellContextMenu(params));
                this.agGrid()!.api.addEventListener('cellFocused', (params: any) => this.onCellFocusedHandler(params));
                this.agGrid()!.api.addEventListener('displayedColumnsChanged', () => {
                    this.svySizeColumnsToFit(GRID_EVENT_TYPES.DISPLAYED_COLUMNS_CHANGED);
                    this.setupHeaderIconStyleClass();
                });

                // listen to group changes
                this.agGrid()!.api.addEventListener('columnRowGroupChanged', (ev: any) => this.onColumnRowGroupChanged(ev));

                // listen to group collapsed
                this.agGrid()!.api.addEventListener('rowGroupOpened', (ev: any) => this.onRowGroupOpenedHandler(ev));

                // listen to header clicks on non-sortable columns
                this.agGrid()!.api.addEventListener('columnHeaderClicked', (params: any) => {
                    const onHeaderClick = this.onHeaderClick();
                    if (onHeaderClick && params.column && !params.column.isSortable()) {
                        const columnIndex = this.getColumnIndex(params.column.getId());
                        onHeaderClick(columnIndex, this.createJSEvent());
                    }
                });

                if (!this.servoyApi().isInDesigner() && this.useLazyLoading()) {
                    this.lazyLoadingRemoteDatasource = new RemoteDatasource(this);
                    this.agGrid()!.api.setGridOption('serverSideDatasource', this.lazyLoadingRemoteDatasource);
                }
                const emptyValue = '_empty';
                const _internalColumnState = this.__internalColumnState();
                if (_internalColumnState !== emptyValue) {
                    this._columnState.set(_internalColumnState);
                    // need to clear it, so the watch can be used, if columnState changes, and we want to apply the same _internalColumnState again
                    this.__internalColumnState.set(emptyValue);
                    this._internalColumnStateChange.emit(emptyValue);
                }
                if (this._columnState()) {
                    this.restoreColumnsState();
                } else {
                    this.storeColumnsState(true);
                }
                this.applyExpandedState();

                const onReady = this.onReady();
                if (onReady) {
                    onReady();
                }
                // without timeout the column don't fit automatically
                this.setTimeout(() => {
                    this.setupHeaderIconStyleClass();
                    this.svySizeColumnsToFit(GRID_EVENT_TYPES.GRID_READY);
                }, 150);
            },
            getContextMenuItems: () => this.contextMenuItems,

            autoGroupColumnDef: {
                //cellRenderer: DatasetTableGroupCellRenderer,
                cellRendererParams: { suppressCount: false },
                headerName: ' ',
                cellClass: this.groupStyleClass()
            },
            onGridSizeChanged: () => {
                this.setTimeout(() => {
                    // if not yet destroyed
                    if (this.agGrid()!.gridOptions!.onGridSizeChanged) {
                        this.svySizeColumnsToFit(GRID_EVENT_TYPES.GRID_SIZE_CHANGED);
                    }
                }, 150);
            },
            //                onColumnEverythingChanged: storeColumnsState,	// do we need that ?, when is it actually triggered ?
            onSortChanged: () => this.storeColumnsState(),
            onFilterChanged: () => this.storeColumnsState(),
            //                onColumnVisible: storeColumnsState,			 covered by onDisplayedColumnsChanged
            //                onColumnPinned: storeColumnsState,			 covered by onDisplayedColumnsChanged
            onColumnResized: (e: ColumnResizedEvent) => {   // NOT covered by onDisplayedColumnsChanged
                if (e.source === 'uiColumnResized') {
                    if (this.sizeColumnsToFitTimeout !== null) {
                        clearTimeout(this.sizeColumnsToFitTimeout);
                    }
                    this.sizeColumnsToFitTimeout = this.setTimeout(() => {
                        this.sizeColumnsToFitTimeout = null;
                        // agGrid.api.sizeColumnsToFit from sizeHeaderAndColumnsToFit uses the width from
                        // the column def instead of the actual width to calculate the layout, so set it
                        // during the call and then reset it at the end

                        let displayedColumns = this.agGrid()!.api.getAllDisplayedColumns();
                        let suppressSizeToFit: boolean | undefined, colDef: ColDef = undefined!;

                        if (e.column) {
                            //make sure this column is skipped when resizing, so it gets the exact size the user has dragged it to
                            colDef = e.column.getColDef();
                            suppressSizeToFit = colDef.suppressSizeToFit;
                            colDef.suppressSizeToFit = true;
                        }

                        let displayedColDef: ColDef = undefined!;
                        displayedColumns.forEach((displayedCol: Column) => {
                            displayedColDef = this.agGrid()!.api.getColumnDef(displayedCol.getColId())!;
                            displayedColDef.width = displayedCol.getActualWidth();
                            const column = this.getColumn(displayedColDef.field);
                            if(column) column.width = displayedColDef.width;                            
                        });

                        //let the grid resize to fill the viewport based on actual width
                        this.svySizeColumnsToFit(GRID_EVENT_TYPES.COLUMN_RESIZED);

                        if (colDef) {
                            //remove / restore original suppressSizeToFit setting of the column resized
                            if (suppressSizeToFit === undefined) {
                                delete colDef.suppressSizeToFit;
                            } else {
                                colDef.suppressSizeToFit = suppressSizeToFit;
                            }
                        }

                        this.storeColumnsState();
                    }, 500);
                } else {
                    this.sizeHeader();
                    this.storeColumnsState(e.source === 'api');
                }
            },
            onDisplayedColumnsChanged: (e: DisplayedColumnsChangedEvent) => {
                if(this.isGridReady) {
                    if(e.source === 'contextMenu') {
                        let column: any;
                        const columns = this.columns();
                        for (let i = 0; columns && i < columns.length; i++) {
                            column = columns[i];
                            if(column.initialWidth === -1) {
                                delete column.width;
                            } else {
                                column.width = column.initialWidth;
                            }
                        }                
                        this.updateColumnDefs();
                    }
                    this.svySizeColumnsToFit(GRID_EVENT_TYPES.DISPLAYED_COLUMNS_CHANGED);
                    this.storeColumnsState(e.source === 'api');
                }
            },
            //                onColumnRowGroupChanged: storeColumnsState,	 covered by onDisplayedColumnsChanged
            //                onColumnValueChanged: storeColumnsState,
            //                onColumnMoved: storeColumnsState,              covered by onDisplayedColumnsChanged
            //                onColumnGroupOpened: storeColumnsState		 i don't think we need that, it doesn't include the open group in column state

            navigateToNextCell: (params) => this.selectionChangeNavigation(params),
            tabToNextCell: (params) => this.tabSelectionChangeNavigation(params),
            sideBar: this.enabled() ? this.sideBar : false,
            enableBrowserTooltips: false,
            onToolPanelVisibleChanged: () => {
                this.svySizeColumnsToFit(GRID_EVENT_TYPES.TOOLPANEL_VISIBLE_CHANGE);
            },
            onCellEditingStopped: (event) => {
                this.popupStateService.deactivatePopup(this.agGridElementRef()!.nativeElement.parentNode!.id);
                // don't allow escape if cell data is invalid
                if (this.onColumnDataChangePromise == null) {
                    const rowIndex = event.rowIndex!;
                    const colId = event.column.getColId();
                    if (this.invalidCellDataIndex.rowIndex === rowIndex && this.invalidCellDataIndex.colKey === colId) {
                        this.agGrid()!.api.startEditingCell({
                            rowIndex,
                            colKey: colId
                        });
                    }
                }
            },
            onCellEditingStarted: (event) => {
                this.popupStateService.activatePopup(this.agGridElementRef()!.nativeElement.parentNode!.id);
                // don't allow editing another cell if we have an invalidCellData
                if (this.invalidCellDataIndex.rowIndex !== -1 && this.invalidCellDataIndex.colKey !== '') {
                    const rowIndex = event.rowIndex;
                    const colId = event.column.getColId();
                    if (this.invalidCellDataIndex.rowIndex !== rowIndex || this.invalidCellDataIndex.colKey !== colId) {
                        this.agGrid()!.api.stopEditing();
                        this.agGrid()!.api.startEditingCell({
                            rowIndex: this.invalidCellDataIndex.rowIndex,
                            colKey: this.invalidCellDataIndex.colKey
                        });
                    }
                }
            },
            getRowId: (param: GetRowIdParams) => {
                return this.generateRowId(param.data);
            },
            resetRowDataOnUpdate: true,
            components: {
                valuelistFilter: ValuelistFilter,
                radioFilter: RadioFilter
            }
        };

        const groupWidth = this.groupWidth();
        if (groupWidth || groupWidth === 0) this.agGridOptions.autoGroupColumnDef!.width = groupWidth;
        const groupMaxWidth = this.groupMaxWidth();
        if (groupMaxWidth) this.agGridOptions.autoGroupColumnDef!.maxWidth = groupMaxWidth;
        const groupMinWidth = this.groupMinWidth();
        if (groupMinWidth || groupMinWidth === 0) this.agGridOptions.autoGroupColumnDef!.minWidth = groupMinWidth;

        if (this.useLazyLoading()) {
            this.agGridOptions.rowModelType = 'serverSide';
        } else {
            this.agGridOptions.rowModelType = 'clientSide';
            this.agGridOptions.rowData = this._data();
        }

        const rowStyleClassFuncValue = this.rowStyleClassFunc();
        if (rowStyleClassFuncValue) {
            const rowStyleClassFunc = rowStyleClassFuncValue;
            this.agGridOptions.getRowClass =
                (params) => {
                    if (params.node.rowPinned) return '';
                    return rowStyleClassFunc(params.rowIndex, (params.data || Object.assign(params.node.groupData as any, params.node.aggData)), /* TODO CHECK params.event*/ null, params.node.group, params) as any;
                };
        }

        const isEditableFuncValue = this.isEditableFunc();
        if (isEditableFuncValue) {
            const isEditableFunc = isEditableFuncValue;
            this.isEditableCallback =
                (params: any) => isEditableFunc(params.node !== undefined ? params.node.rowIndex : params.rowIndex, params.data, params.colDef.colId !== undefined ?
                    params.colDef.colId : params.colDef.field);
        }

        if (this._internalAggCustomFuncs()) {
            this.agGridOptions.aggFuncs = this.getAggCustomFuncs();
        }

        const gridFooterData = this.getFooterData();
        if (gridFooterData) {
            this.agGridOptions.pinnedBottomRowData = gridFooterData;
        }

        const gridHeaderData = this.getHeaderData();
        if (gridHeaderData) {
            this.agGridOptions.pinnedTopRowData = gridHeaderData;
        }

        // set the icons
        if (iconConfig) {
            type FunctionType = () => string;
            const icons: { [key: string]: string | FunctionType } = {};

            for (const iconName in iconConfig) {
                if (iconName === 'iconRefreshData') continue;

                let aggridIcon = iconName.slice(4);
                aggridIcon = aggridIcon[0].toLowerCase() + aggridIcon.slice(1);
                icons[aggridIcon] = this.getIconElement(iconConfig[iconName]);
            }

            // TODO expose property
            //                icons.rowGroupPanel = " "
            //                icons.pivotPanel = " "
            //                icons.valuePanel = " "

            this.agGridOptions.icons = icons;
        }

        this.setHeight();

        // locale text
        if (localeText) {
            this.agGridOptions['localeText'] = localeText;
        }

        // fill user grid options properties
        if (userGridOptions) {
            const gridOptionsSetByComponent: Record<string, any> = {};
            for (const p in TABLE_PROPERTIES_DEFAULTS) {
                if (TABLE_PROPERTIES_DEFAULTS[p]['default'] !== (this as any)[p]()) {
                    gridOptionsSetByComponent[TABLE_PROPERTIES_DEFAULTS[p]['gridOptionsProperty']] = true;
                }
            }

            for (const property in userGridOptions) {
                if (userGridOptions.hasOwnProperty(property) && !gridOptionsSetByComponent.hasOwnProperty(property)) {
                    (this.agGridOptions as any)[property] = userGridOptions[property];
                }
            }

            // Honor user-provided gridOptions.sideBar override so that subsequent
            // setGridOption('sideBar', this.sideBar) calls (e.g. on `enabled` change
            // after a form re-show) do not revert to the default sideBar.
            if (Object.prototype.hasOwnProperty.call(userGridOptions, 'sideBar')) {
                this.sideBar = userGridOptions.sideBar;
            }
        }

        if (this.agGridOptions.groupDisplayType === 'groupRows') {
            let groupRowRendererFunc = this.groupRowInnerRenderer;
            const groupRowRendererFuncValue = this.groupRowRendererFunc();
            if (groupRowRendererFuncValue) {
                groupRowRendererFunc = groupRowRendererFuncValue;
            }
            //this.agGridOptions.groupRowRenderer = DatasetTableGroupCellRenderer;
            this.agGridOptions.groupRowRendererParams = {
                innerRenderer: groupRowRendererFunc
            };
        }

        // handle options that are dependent on gridOptions
        if (this.agGridOptions['enableCharts'] && this.agGridOptions['cellSelection']) {
            this.contextMenuItems.push('chartRange');
        }

        // show warnings
        if (this.styleClass() === 'ag-theme-fresh') {
            this.log.warn('ag-theme-fresh is deprecated, see: https://www.ag-grid.com/javascript-grid/themes-v23-migration/');
        }

        // Use Servoy's UI settings for tooltip delays, fallback to ag-Grid defaults if not present or invalid
        let tooltipInitialDelay = this.servoyService.getUIProperty?.('tooltipInitialDelay');
        let tooltipHideDelay = this.servoyService.getUIProperty?.('tooltipDismissDelay');

        // ag-Grid default: tooltipShowDelay = 200, tooltipHideDelay = 1000
        if (typeof tooltipInitialDelay === 'number' && !Number.isNaN(tooltipInitialDelay)) {
            this.agGridOptions.tooltipShowDelay = tooltipInitialDelay;
        }
        if (typeof tooltipHideDelay === 'number' && !Number.isNaN(tooltipHideDelay)) {
            this.agGridOptions.tooltipHideDelay = tooltipHideDelay;
        }
    }

    private setupHeaderIconStyleClass(): void {
        const columns = this.columns();
        if(columns) {
            for(let i = 0; i < columns.length; i++) {
                if(columns[i].headerIconStyleClass) {
                    const colId = columns[i].id;
                    const columnEl = this.doc.querySelector('[col-id="' + colId + '"]');
                    if(columnEl) {
                        const labelEl = columnEl.querySelector('.ag-header-cell-label');
                        if(labelEl) {
                            labelEl.setAttribute('class', labelEl.getAttribute('class') + ' ' + columns[i].headerIconStyleClass);
                        }
                    }
                }
            }
        }
    }

    /**
     * Returns true if any configured column has `headerIconStyleClass` set.
     * Used to decide whether to disable column virtualisation so the header
     * cell (and the class injected onto its label element) is always
     * materialised in the DOM, regardless of horizontal scroll position.
     */
    private hasHeaderIconStyleClassColumn(): boolean {
        const columns = this.columns();
        if (!columns) return false;
        for (let i = 0; i < columns.length; i++) {
            if (columns[i].headerIconStyleClass) return true;
        }
        return false;
    }

    private getColumnsAutoSizingOn(): unknown {
        const columnsAutoSizingOn = this.columnsAutoSizingOn();
        if(columnsAutoSizingOn) {
            return columnsAutoSizingOn;
        } else if(this.registrationService.powergridService.columnsAutoSizingOn) {
            return this.registrationService.powergridService.columnsAutoSizingOn
        }
        return null;
    }

    private generateRowId(rowData: any): string {
        let rowNodeId = null;
        const pks = this.pks();
        if (pks && pks.length > 0) {
            rowNodeId = '' + rowData[pks[0]];
            for (let i = 1; i < pks.length; i++) {
                rowNodeId += '_' + rowData[pks[i]];
            }
        } else {
            rowNodeId = JSON.stringify(rowData);
        }
        return rowNodeId;
    }

    svyOnInit() {
        super.svyOnInit();
        // TODO:
        // init the grid. If is in designer render a mocked grid
        if (this.servoyApi().isInDesigner()) {
            // $element.addClass("design-mode");
            // var designGridOptions = {
            //     rowModelType: 'clientSide',
            //     columnDefs: columnDefs,
            //     rowHeight: $scope.model.rowHeight,
            //     rowData: []
            // };
            return;
        }

        this.agGridElementRef()!.nativeElement.addEventListener('focus', (e: any) => {
            const agGrid = this.agGrid()!;
            if (agGrid.api) {
                const allDisplayedColumns = agGrid.api.getAllDisplayedColumns();
                if (allDisplayedColumns && allDisplayedColumns.length) {
                    const focuseFromEl = e.relatedTarget;
                    if (focuseFromEl && (focuseFromEl.classList.contains('ag-cell') || focuseFromEl.classList.contains('ag-header-cell'))) { // focuse out from the grid
                        agGrid.api.clearFocusedCell();
                    } else if (this.agGridOptions.groupDisplayType !== 'groupRows') {
                        const selectedRows = agGrid.api.getSelectedNodes();
                        let selectedRowIdx = 0;
                        if(selectedRows && selectedRows.length > 0) {
                            selectedRowIdx = selectedRows[0].rowIndex!;
                        } else {
                            this.setSelectedRows([0]);
                        }
                        agGrid.api.ensureColumnVisible(allDisplayedColumns[0]);
                        agGrid.api.setFocusedCell(selectedRowIdx, allDisplayedColumns[0]);
                    }
                }
            }
        });
    }

    svyOnChanges(changes: SimpleChanges) {
        if (changes) {
            // Sync internal signals from inputs
            if (changes['columnState']) this._columnState.set(this.columnState());
            if (changes['columnsAutoSizing']) this._columnsAutoSizing.set(this.columnsAutoSizing());
            if (changes['checkboxSelection']) this._checkboxSelection.set(this.checkboxSelection());
            if (changes['_internalExpandedState']) this.__internalExpandedState.set(this._internalExpandedState());
            if (changes['lastRowIndex']) this._lastRowIndex.set(this.lastRowIndex());

            for (const property of Object.keys(changes)) {
                const change = changes[property];
                const agGrid = this.agGrid();
                const agGridValue = this.agGrid();
                switch (property) {
                    case 'responsiveHeight':
                        this.setHeight();
                        break;
                    case 'data':
                        this._data.set(this.data());
                        if (agGrid?.api && !this.useLazyLoading()) {
                            agGrid.api.setGridOption('rowData', this._data())
                            this.applyExpandedState();
                        }
                        break;
                    case 'updateData':
                        if (change.currentValue && this.agGrid()?.api) {
                            this.agGrid()!.api.applyTransaction(change.currentValue);
                            if(change.currentValue.update) {
                                const rowNodes = [];
                                for (const rowData of change.currentValue.update) {
                                    const rowId = this.generateRowId(rowData);
                                    const rowNode = this.agGrid()!.api.getRowNode(rowId);
                                    if (rowNode) {
                                        rowNodes.push(rowNode);
                                    }
                                }
                                if (rowNodes.length > 0) {
                                    this.agGrid()!.api.refreshCells({force: true, rowNodes: rowNodes});
                                }
                            }
                            this.servoyApi().callServerSideApi('clearUpdateData', []);
                        }
                        break;
                    case 'columns':
                        if (!this.isColumnsFirstChange) {
                            if (!isEqualWith(change.currentValue, change.previousValue, (objValue: any, othValue: any, key: any) => {
                                if (key === 'visible' || key === 'width') {
                                    return true;
                                }
                                return undefined;
                            }) ||
                                (change.currentValue && this.previousColumns && change.currentValue.length !== this.previousColumns.length)) {
                                this.updateColumnDefs();
                            } else {
                                for (let i = 0; i < this.columns().length; i++) {
                                    for (const prop of COLUMN_KEYS_TO_CHECK_FOR_CHANGES) {
                                        const oldPropertyValue = this.previousColumns &&
                                            i < this.previousColumns.length ? this.previousColumns[i][prop] : null;
                                        const newPropertyValue = change.currentValue[i][prop];
                                        if (newPropertyValue !== oldPropertyValue) {
                                            this.log.debug('column property changed');
                                            if (this.isGridReady) {
                                                if (prop !== "headerTooltip" && prop !== 'footerText' && prop !== 'headerText' && prop !== 'headerTitle' && prop !== 'visible' && prop !== 'width') {
                                                    this.updateColumnDefs();
                                                    if (prop !== 'enableToolPanel' && prop !== 'excluded') {
                                                        this.restoreColumnsState();
                                                    }
                                                }
                                            }

                                            if (prop === 'headerTitle') {
                                                this.handleColumnHeader(i, 'headerName', newPropertyValue);
                                            } else if (prop === 'headerTitle') {
                                                this.handleColumnHeader(i, prop, newPropertyValue);
                                            } else if (prop === 'footerText') {
                                                this.handleColumnFooterText();
                                            } else if (prop === 'headerText') {
                                                this.handleColumnHeaderText();
                                            } else if (prop === 'visible' || prop === 'width') {
                                                // column id is either the id of the column
                                                const column = this.columns()[i];
                                                let colId = column.id;
                                                if (!colId) {
                                                    colId = dataproviderToLowerCase(column);
                                                }
                                                if (!colId) {
                                                    this.log.warn('cannot update "' + property + '" property on column at position index ' + i);
                                                    return;
                                                }

                                                if (prop === 'visible') {
                                                    this.agGrid()!.api.setColumnsVisible([colId], newPropertyValue as boolean);
                                                } else {
                                                    const actualWidth = this.agGrid()!.api.getColumn(colId)!.getActualWidth();
                                                    if(actualWidth !== newPropertyValue as number) {                                                    
                                                        this.agGrid()!.api.setColumnWidths([{ key: colId, newWidth:newPropertyValue as number}]);
                                                        this.svySizeColumnsToFit(GRID_EVENT_TYPES.DISPLAYED_COLUMNS_CHANGED);
                                                    }
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        } else {
                            this.isColumnsFirstChange = false;
                        }
                        if (change.currentValue) {
                            this.previousColumns = [];
                            for (const column of change.currentValue) {
                                this.previousColumns.push(Object.assign({}, column));
                            }
                        } else {
                            this.previousColumns = null as any;
                        }
                        break;
                    case '_internalColumnState':
                        this.__internalColumnState.set(this._internalColumnState());
                        if (this.isGridReady && (change.currentValue !== '_empty')) {
                            this._columnState.set(change.currentValue);
                            const columnState = this._columnState();
                            // need to clear it, so the watch can be used, if columnState changes, and we want to apply the same _internalColumnState again
                            this.__internalColumnState.set('_empty');
                            // the outputs write the model of the parent form, so they must not be emitted while the parent is being checked (NG0100)
                            const appliedInternalColumnState = change.currentValue;
                            this.setTimeout(() => {
                                // a newer state was pushed in the meantime, it will report and clear itself
                                if (this._internalColumnState() !== appliedInternalColumnState) return;
                                this.columnStateChange.emit(columnState);
                                this._internalColumnStateChange.emit('_empty');
                            }, 0);
                            if (columnState) {
                                this.restoreColumnsState();
                            } else {
                                this.agGrid()!.api.resetColumnState();
                            }
                        }
                        break;
                    case '_internalAggCustomFuncs':
                        if (agGridValue && this._internalAggCustomFuncs()) {
                            agGridValue.api.addAggFuncs(this.getAggCustomFuncs());
                        }
                        break;
                    case 'enabled':
                        if (this.isGridReady) {
                        (this.agGridOptions.rowSelection as any)['enableClickSelection'] = change.currentValue;
                        (this.agGridOptions.rowSelection as any)['checkboxes'] = change.currentValue && (this._checkboxSelection() || this.multiSelect());
                            this.agGrid()!.api.setGridOption('rowSelection', this.agGridOptions.rowSelection);
                            this.agGrid()!.api.setGridOption('sideBar', change.currentValue ? this.sideBar : false);
                            this.updateColumnDefs();
                        }
                        break;
                    case '_internalResetLazyLoading':
                        this.__internalResetLazyLoading.set(this._internalResetLazyLoading());
                        if (this.isGridReady && change.currentValue) {
                            this.__internalResetLazyLoading.set(false);
                            this._internalResetLazyLoadingChange.emit(this.__internalResetLazyLoading());
                            this.agGrid()!.api.setGridOption('serverSideDatasource', this.lazyLoadingRemoteDatasource);
                        }
                        break;
					case 'gridOptions':
						if(!change.firstChange) {
							this.agGrid()!.api.updateGridOptions(change.currentValue);
							if (change.currentValue && Object.prototype.hasOwnProperty.call(change.currentValue, 'sideBar')) {
								this.sideBar = change.currentValue.sideBar;
							}
						}
						break;
                }
            }
        }
        super.svyOnChanges(changes);
    }

    ngOnDestroy() {
        super.ngOnDestroy();
        // release grid resources
        this.destroy();
    }

    getColumnDefs() {
        //create the column definitions from the specified columns in designer
        const colDefs: any[] = [];
        let colDef: any = {};
        const colGroups: Record<string, any> = {};
        const columns = this.columns();
        if (columns) {
            for (const column of columns) {
                if(column.excluded) continue;
                //create a column definition based on the properties defined at design time
                colDef = {
                    headerName: column['headerTitle'] ? column['headerTitle'] : '',
                    headerTooltip: column['headerTooltip'] ? column['headerTooltip'] : null,
                    field: dataproviderToLowerCase(column),
                    tooltip: column['tooltip'] ? (params: any) => get(params.data, column['tooltip']) : undefined
                };

                // set id if defined
                if (column.id) {
                    colDef.colId = column.id;
                }

                // styleClass
                colDef.headerClass = ['ag-table-header'];
                if (column.headerStyleClass) {
                    colDef.headerClass = colDef.headerClass.concat(column.headerStyleClass.split(' '));
                }
                colDef.cellClass = ['ag-table-cell'];
                if (column.formatType === 'TEXT') {
                    colDef.cellClass.push('stringType');
                }
                if(column.editType) {
					colDef.cellClass.push('svy-nggrid-edittype-' + column.editType.toLowerCase());
				}
                if (column.styleClass) {
                    colDef.cellClass = colDef.cellClass.concat(column.styleClass.split(' '));
                }

                // column grouping & pivoting
                colDef.enableRowGroup = this.enabled() && column.enableRowGroup;
                if (column.rowGroupIndex >= 0) colDef.rowGroupIndex = column.rowGroupIndex;

                colDef.enablePivot = this.enabled() && column.enablePivot;
                if (column.pivotIndex >= 0) colDef.pivotIndex = column.pivotIndex;

                if (column.aggFunc) colDef.aggFunc = column.aggFunc;
                if (colDef.aggFunc) colDef.enableValue = true;

                // tool panel
                if (column.enableToolPanel === false) {
                    colDef.suppressColumnsToolPanel = colDef.suppressFiltersToolPanel = !column.enableToolPanel;
                }

                // column sizing
                if (column.width) {
                    colDef.width = column.width;
                    if(column.initialWidth === undefined) column.initialWidth = column.width;
                } else {
                    column.initialWidth = -1;
                }
                if (column.maxWidth) colDef.maxWidth = column.maxWidth;
                if (column.minWidth || column.minWidth === 0) colDef.minWidth = column.minWidth;

                // column resizing https://www.ag-grid.com/javascript-grid-resizing/
                if (column.enableResize === false) colDef.resizable = column.enableResize;
                if (column.autoResize === false) colDef.suppressSizeToFit = !column.autoResize;
                // sorting
                const enabled = this.enabled();
                if (!enabled || column.enableSort === false) colDef.sortable = false;
                // visibility
                if (column.visible === false) colDef.hide = true;
                if (column.format) {
                    if (column.formatType === 'DATETIME' && column.format.useLocalDateTime) {
                        colDef.valueGetter = (params: any) => {
                            const field = params.colDef.field;
                            if (field && params.data && params.data[field]) {
                                return new Date(params.data[field]);
                            }
                            return '';
                        };
                    }
                    colDef.keyCreator = this.createValueFormatter(column.format);
                    colDef.valueFormatter = this.createValueFormatter(column.format);
                }

                if (column.cellStyleClassFunc) {
                    colDef.cellClass = this.createColumnCallbackFunctionFromString(column.cellStyleClassFunc);
                } else if (column.footerStyleClass || column.headerTextStyleClass) {
                    const defaultCellClass = colDef.cellClass;
                    const footerCellClass = column.footerStyleClass ? defaultCellClass.concat(column.footerStyleClass.split(' ')) : defaultCellClass;
                    const headerTextCellClass = column.headerTextStyleClass ? defaultCellClass.concat(column.headerTextStyleClass.split(' ')) : defaultCellClass;
                    colDef.cellClass = (params: any) => {
                        if (params.node && params.node.rowPinned === 'bottom') return footerCellClass;
                        if (params.node && params.node.rowPinned === 'top') return headerTextCellClass;
                        return defaultCellClass;
                    };
                }

                if (column.cellRendererFunc) {
                    colDef.cellRenderer = this.createColumnCallbackFunctionFromString(column.cellRendererFunc);
                } else {
                    colDef.cellRenderer = this.getDefaultCellRenderer(column);
                }

                if (column.pivotComparatorFunc) {
                    colDef.pivotComparator = this.createPivotComparatorCallbackFunctionFromString(column.pivotComparatorFunc);
                }

                if (column.valueGetterFunc) {
                    colDef.valueGetter = this.createColumnValueGetterCallbackFunctionFromString(column.valueGetterFunc);
                }

                if (enabled && column.filterType) {
                    colDef.filter = true;
                    colDef.filterParams = { buttons: ['apply', 'clear'], newRowsAction: 'keep', caseSensitive: false };

                    if (column.filterType === 'TEXT') {
                        colDef.filter = 'agTextColumnFilter';
                    } else if (column.filterType === 'NUMBER') {
                        colDef.filter = 'agNumberColumnFilter';
                    } else if (column.filterType === 'DATE') {
                        //colDef.filter = 'agDateColumnFilter';
                        colDef.filter = 'dateFilter';
                        colDef.filterParams['suppressAndOrCondition'] = true;
                        if(!this.servoyApi().isInDesigner()) colDef.floatingFilterComponent = 'dateFilter';
                    } else if (column.filterType === 'VALUELIST') {
                        colDef.filter = 'valuelistFilter';
                        colDef.filterParams['suppressAndOrCondition'] = true;
                        if(!this.servoyApi().isInDesigner()) colDef.floatingFilterComponent = 'valuelistFilter';
                        //colDef.floatingFilterComponentParams = { suppressFilterButton : true};
                    } else if (column.filterType === 'RADIO') {
                        colDef.filter = 'radioFilter';
                        colDef.filterParams['suppressAndOrCondition'] = true;
                        if(!this.servoyApi().isInDesigner()) colDef.floatingFilterComponent = 'radioFilter';
                        //colDef.floatingFilterComponentParams = { suppressFilterButton : true};
                    }
                }

                if (column.editType) {
                    if (column.editType === 'TEXTFIELD') {
                        colDef.cellEditor = TextEditor;
                    } else if (column.editType === 'DATEPICKER') {
                        colDef.cellEditor = DatePicker;
                        colDef.cellEditorPopupPosition = 'over';
                    } else if (column.editType === 'COMBOBOX') {
                        colDef.cellEditor = SelectEditor;
                    } else if (column.editType === 'TYPEAHEAD') {
                        colDef.cellEditor = TypeaheadEditor;
                    } else if (column.editType === 'FORM') {
                        colDef.cellEditor = FormEditor;
                        colDef.suppressKeyboardEvent = (params: any) => {
                            // grid should do nothing on ENTER and TAB
                            const gridShouldDoNothing = params.editing && (params.event.keyCode === 9 || params.event.keyCode === 13);
                            return gridShouldDoNothing;
                        };
                    }

                    colDef.onCellValueChanged = (param: any) => this.onCellValueChanged(param);
                }

                if (column.dndSourceFunc) {
                    colDef.dndSource = this.createColumnCallbackFunctionFromString(column.dndSourceFunc);
                } else if (column.dndSource) {
                    colDef.dndSource = true;
                }

                if (colDef.dndSource) {
                    const sourceColumnId = colDef.colId;
                    colDef.dndSourceOnRowDrag = (params: any) => {
                        const dragDatas: any[] = [];

                        const selectedNodes = this.agGrid()!.api.getSelectedNodes();
                        const rowDatas = selectedNodes.indexOf(params.rowNode) === -1 ? [params.rowNode] : selectedNodes;
                        rowDatas.forEach(row => {
                            const rowData = row.data || Object.assign(row.groupData, row.aggData);
                            dragDatas.push(rowData);
                        });

                        this.registrationService.setDragData(new DragTransferData(dragDatas, this.name(), sourceColumnId) );

                        const onDragGetImageFunc = this.onDragGetImageFunc();
                        if(onDragGetImageFunc) {
                            const jsDragGetImageEvent = this.servoyService.createJSEvent(params.dragEvent, 'onDragGetImage') as JSDNDEvent;                
                            jsDragGetImageEvent.targetColumnId = sourceColumnId;
                            jsDragGetImageEvent.sourceGridName = this.name();
                            jsDragGetImageEvent.sourceColumnId = sourceColumnId;

                            const dragGhostEl = this.doc.createElement('div') as HTMLElement;
                            dragGhostEl.id = 'nggrids-drag-ghost';
                            dragGhostEl.innerHTML = onDragGetImageFunc(dragDatas, jsDragGetImageEvent);
                            dragGhostEl.style.position = 'absolute';
                            dragGhostEl.style.top = '-1000px';
                            this.doc.body.appendChild(dragGhostEl);
        
                            params.dragEvent.dataTransfer.setDragImage(dragGhostEl, 0, 0);
                        }                        

                        params.dragEvent.dataTransfer.setData('nggrids-drag/json', JSON.stringify(new DragTransferData(dragDatas, this.name(), sourceColumnId)));
                    };
                }

                if (column.valuelist) {
                    const currentValueGetter = colDef.valueGetter;
                    colDef.valueGetter = (params: any) => {
                        let v = currentValueGetter ? currentValueGetter(params) : params.data ? params.data[params.colDef.field] : undefined;
                        for (let index = 0; index < column.valuelist.length; index++) {
                            const element = column.valuelist[index];
                            if (element.realValue == v) {
                                v = element;
                                break;
                            }
                        }
                        return v;
                    }
                }

                let columnOptions = this.registrationService.powergridService.columnOptions ? this.registrationService.powergridService.columnOptions : {};
                columnOptions = this.mergeConfig(columnOptions, column.columnDef);

                if (columnOptions) {
                    if(columnOptions.hasOwnProperty('checkboxSelection')) {
                        this._checkboxSelection.set(columnOptions['checkboxSelection']);
                        delete columnOptions['checkboxSelection'];
                    }
                    const colDefSetByComponent: Record<string, any> = {};
                    for (const p in COLUMN_PROPERTIES_DEFAULTS) {
                        if (COLUMN_PROPERTIES_DEFAULTS[p]['default'] !== (column as any)[p]) {
                            colDefSetByComponent[COLUMN_PROPERTIES_DEFAULTS[p]['colDefProperty']] = true;
                        }
                    }
                    for (const property in columnOptions) {
                        if (columnOptions.hasOwnProperty(property) && !colDefSetByComponent.hasOwnProperty(property)) {
                            colDef[property] = columnOptions[property];
                        }
                    }
                }

                if(colDef.suppressHeaderMenuButton === undefined) {
                    colDef.suppressHeaderMenuButton = colDef.enableRowGroup === false && colDef.filter === undefined;
                }

                if (column.editType && (colDef['editable'] === undefined || colDef['editable']) === true) {
                    colDef.editable = (params: any) => this.isColumnEditable(params);
                }


                if (column.headerGroup) {
                    if (!colGroups[column.headerGroup]) {
                        colGroups[column.headerGroup] = {};
                        colDefs.push(colGroups[column.headerGroup]);
                        colGroups[column.headerGroup]['headerName'] = column.headerGroup;
                        colGroups[column.headerGroup]['headerClass'] = column.headerGroupStyleClass;
                        colGroups[column.headerGroup]['marryChildren'] = column.headerGroupKeepColumnsTogether;
                        colGroups[column.headerGroup]['children'] = [];
                    }
                    colGroups[column.headerGroup]['children'].push(colDef);
                } else {
                    colDefs.push(colDef);
                }
            }
        }
        return colDefs;
    }

    mergeConfig(target: any, source: any) {
        let property: any;

        // clone target to avoid side effects
        let mergeConfig: Record<string, any> = {};
        if (target) {
            for (property in target) {
                if (target.hasOwnProperty(property)) {
                    mergeConfig[property] = target[property];
                }
            }
        }

        if (source) {
            for (property in source) {
                if (source.hasOwnProperty(property)) {
                    mergeConfig[property] = source[property];
                }
            }
        }
        return mergeConfig;
    }

    getAggCustomFuncs(): { [key: string]: IAggFunc } {
        const aggFuncs: Record<string, any> = {};
        for (const aggFuncInfo of this._internalAggCustomFuncs()) {
            aggFuncs[aggFuncInfo.name] = this.createAggCustomFunctionFromString(aggFuncInfo.aggFunc);
        }
        return aggFuncs;
    }

    hasValuelistResolvedDisplayData() {
        return false;
    }

    getValuelist(params: any): any {
        return this.getColumn(params.column.colId).valuelist;
    }

    getValuelistForFilter(params: any): any {
        const agGrid = this.agGrid();
        return agGrid && agGrid.api ? this.getValuelist(params) : null;
    }

    isColumnEditable(args: any) {
        // skip pinned (footer) nodes
        if (args.node.rowPinned) return false;
        const col = args.colDef.field ? this.getColumn(args.colDef.field) : null;
        if (col && col.editType === 'CHECKBOX' && (!args.event || args.event.target.tagName !== 'I')) {
            return false;
        }
        if (this.enabled() && !this.readOnly()) {
            if (this.isEditableCallback) {
                return this.isEditableCallback(args);
            }
            return true;
        } else {
            return false;
        }
    }

    getMainMenuItems(params: any) {
        // default items
        //					pinSubMenu: Submenu for pinning. Always shown.
        //					valueAggSubMenu: Submenu for value aggregation. Always shown.
        //					autoSizeThis: Auto-size the current column. Always shown.
        //					autoSizeAll: Auto-size all columns. Always shown.
        //					rowGroup: Group by this column. Only shown if column is not grouped.
        //					rowUnGroup: Un-group by this column. Only shown if column is grouped.
        //					resetColumns: Reset column details. Always shown.
        //					expandAll: Expand all groups. Only shown if grouping by at least one column.
        //					contractAll: Contract all groups. Only shown if grouping by at least one column.
        //					toolPanel: Show the tool panel.
        const powerGrid: PowerGrid = params.context.componentParent;
        let items: any;
        if (powerGrid.agMainMenuItemsConfig && Object.keys(powerGrid.agMainMenuItemsConfig).length !== 0) {
            items = [];
            for (const key in powerGrid.agMainMenuItemsConfig) {
                if (powerGrid.agMainMenuItemsConfig.hasOwnProperty(key) && powerGrid.agMainMenuItemsConfig[key]) items.push(key);
            }
        } else {
            items = ['rowGroup', 'rowUnGroup'];
        }

        const menuItems: any = [];
		const customMainMenu = powerGrid.customMainMenu() ? powerGrid.customMainMenu() : powerGrid.registrationService.powergridService.customMainMenu;
		if (customMainMenu) {
			const column = powerGrid.getColumn(params.column.getColDef().field);
			if (column) {
				powerGrid.createCustomMainMenuItems(menuItems, customMainMenu, column, params.column.getColId());
			}
		}
        params.defaultItems.forEach((item: any) => {
            if (items.indexOf(item) > -1) {
                menuItems.push(item);
            }
        });
        return menuItems;
    }

    restoreColumnsState() {
        const columnState = this._columnState();
        if (columnState) {
            let columnStateJSON = null;

            try {
                columnStateJSON = JSON.parse(columnState);
            } catch (e) {
                this.log.error(e);
            }

            if (columnStateJSON != null) {

                // aggrid moved the sort state to the columns; move it to sortModel to keep backward compatibility
                if(Array.isArray(columnStateJSON.columnState) && columnStateJSON.columnState.length > 0) {
                    for(let i = 0; i < columnStateJSON.columnState.length; i++) {
                        if(columnStateJSON.columnState[i].sort) {
                            if(!columnStateJSON.sortModel) columnStateJSON.sortModel = [];
                            columnStateJSON.sortModel.push( {
                                colId: columnStateJSON.columnState[i].colId,
                                sort: columnStateJSON.columnState[i].sort,
                                index: columnStateJSON.columnState[i].sortIndex
                            });
                            delete columnStateJSON.columnState[i].sort;
                            delete columnStateJSON.columnState[i].sortIndex;
                        }

                        // if flex is null aggrid applyColumnState ignores restoring the width
                        if(columnStateJSON.columnState[i].flex === null) {
                            delete columnStateJSON.columnState[i].flex;
                        }
                    }

                    // keep the saved sort priority; it does not necessarily match the columnState order
                    if (Array.isArray(columnStateJSON.sortModel)) {
                        columnStateJSON.sortModel.sort((s1: any, s2: any) => s1.index - s2.index);
                    }
                }

                if (Array.isArray(columnStateJSON.columnState) && columnStateJSON.columnState.length > 0) {
                    this.agGrid()!.api.applyColumnState({ state: columnStateJSON.columnState, applyOrder: true });
                }

                if (Array.isArray(columnStateJSON.rowGroupColumnsState) && columnStateJSON.rowGroupColumnsState.length > 0) {
                    this.agGrid()!.api.setRowGroupColumns(columnStateJSON.rowGroupColumnsState);
                }

                if (Array.isArray(columnStateJSON.sortModel) && columnStateJSON.sortModel.length > 0) {
                    this.applySortModel(columnStateJSON.sortModel);
                }

                if (this.isPlainObject(columnStateJSON.filterModel)) {
                    this.agGrid()!.api.setFilterModel(columnStateJSON.filterModel);
                }

                this.agGrid()!.api.setSideBarVisible(columnStateJSON.isSideBarVisible);
            }
        }
    }

    isPlainObject(input: any) {
        return null !== input &&
            typeof input === 'object' &&
            Object.getPrototypeOf(input).isPrototypeOf(Object);
    }

    applyExpandedState() {
        let expandedState = this.__internalExpandedState();
        const groupFields = this.state.expanded.fields;
        if (this.isTableGrouped() && groupFields && expandedState) {
            this.agGrid()!.api.forEachNode((node, index) => {
                const rowGroupInfo = this.getNodeGroupInfo(node);
                const rowGroupKeys = rowGroupInfo.rowGroupKeys;

                // check if node is expanded
                let isExpanded = false;

                // check if the node is expanded
                expandedState = this.__internalExpandedState();

                for (let j = 0; expandedState && j < rowGroupKeys.length; j++) {
                    expandedState = expandedState[rowGroupKeys[j]];
                    if (!expandedState) {
                        isExpanded = false;
                        break;
                    } else {
                        isExpanded = true;
                    }
                }

                node.setExpanded(isExpanded);
            });
        }
    }

    isTableGrouped() {
        const rowGroupCols = this.agGrid()!.api.getRowGroupColumns();
        return rowGroupCols && rowGroupCols.length > 0;
    }

    /**
     * Returns the group hierarchy for the given node
     *
     * @param  node
     *
     * */
    getNodeGroupInfo(node: any): any {
        const rowGroupCols = [];
        const groupKeys = [];

        let parentNode = node.parent;
        while (parentNode && parentNode.level >= 0 && parentNode.group === true) {
            // is reverse order
            rowGroupCols.unshift(parentNode.field);
            groupKeys.unshift(parentNode.key);

            // next node
            parentNode = parentNode.parent;
        }

        const field = node.field;
        const key = node.key;

        rowGroupCols.push(field);
        groupKeys.push(key);

        const result = {
            rowGroupFields: rowGroupCols,
            rowGroupKeys: groupKeys
        };

        return result;
    }

    svySizeColumnsToFit(eventType?: string) {

        const agColumnsAutoSizingOn = this.getColumnsAutoSizingOn();
        let useColumnsAutoSizing = this._columnsAutoSizing();
        if(this.initialColumnsAutoSizing !== 'NONE' && agColumnsAutoSizingOn) {
            useColumnsAutoSizing = (agColumnsAutoSizingOn as any)[eventType as any] === true ? this.initialColumnsAutoSizing : 'NONE';
        }

        switch (useColumnsAutoSizing) {
            case 'NONE':
                break;
            case 'AUTO_SIZE':
                // calling auto-size upon displayedColumnsChanged runs in an endless loop
                const skipEvents = [GRID_EVENT_TYPES.DISPLAYED_COLUMNS_CHANGED];
                // call auto-size only upon certain events
                const autoSizeOnEvents = [GRID_EVENT_TYPES.GRID_READY];
                if (eventType && autoSizeOnEvents.indexOf(eventType) > -1) {
                    const skipHeader = this.agGridOptions.skipHeaderOnAutoSize === true ? true : false;
                    this.autoSizeColumns(skipHeader);
                }
                break;
            case 'SIZE_COLUMNS_TO_FIT':
            default:
                this.agGrid()!.api.sizeColumnsToFit();

        }
        if (this._columnsAutoSizing() !== 'NONE' && !this.agContinuousColumnsAutoSizing && !agColumnsAutoSizingOn && eventType === GRID_EVENT_TYPES.GRID_READY) {
            this._columnsAutoSizing.set('NONE');
            this.columnsAutoSizingChange.emit('NONE');
        }
    }

    storeColumnsState(skipFireColumnStateChanged?: boolean) {
        const rowGroupColumns = this.agGrid()!.api.getRowGroupColumns();
        const svyRowGroupColumnIds = [];
        for (const rowGroupColumn of rowGroupColumns) {
            svyRowGroupColumnIds.push(rowGroupColumn.getColId());
        }

        const columnState = {
            columnState: this.agGrid()!.api.getColumnState(),
            rowGroupColumnsState: svyRowGroupColumnIds,
            isToolPanelShowing: this.agGrid()!.api.isToolPanelShowing(),
            isSideBarVisible: this.agGrid()!.api.isSideBarVisible(),
            filterModel: this.agGrid()!.api.getFilterModel()
        };

        const newColumnState = JSON.stringify(columnState);

        const columnStateValue = this._columnState();
        if (newColumnState !== columnStateValue) {
            this._columnState.set(newColumnState);
            this.columnStateChange.emit(newColumnState);
            const onColumnStateChanged = this.onColumnStateChanged();
            if (skipFireColumnStateChanged !== true && onColumnStateChanged) {
                onColumnStateChanged(columnStateValue, this.createJSEvent());
            }
        }
    }

    selectionChangeNavigation(params: any) {
        if (!this.enabled()) return;
        const previousCell = params.previousCellPosition;
        const suggestedNextCell = params.nextCellPosition;

        const KEY_UP = 38;
        const KEY_DOWN = 40;
        const KEY_LEFT = 37;
        const KEY_RIGHT = 39;

        let newIndex: any;
        let nextRow: any;
        switch (params.event.keyCode) {
            case KEY_DOWN:
                newIndex = previousCell.rowIndex + 1;
                nextRow = this.agGrid()!.api.getDisplayedRowAtIndex(newIndex);
                while (nextRow && (nextRow.group || nextRow.selected)) {
                    newIndex++;
                    nextRow = this.agGrid()!.api.getDisplayedRowAtIndex(newIndex);
                }

                // set selected cell on next non-group row cells
                if (nextRow) {
                    if (!nextRow.id) return null; // row cannot be selected (happens when arrow key is kept pressed, and the row is not yet rendered), skip suggestion
                    if (!this.multiSelect()) {
                        nextRow.setSelected(true, true);
                    }
                    suggestedNextCell.rowIndex = newIndex;
                }
                return suggestedNextCell;
            case KEY_UP:
                newIndex = previousCell.rowIndex - 1;
                nextRow = this.agGrid()!.api.getDisplayedRowAtIndex(newIndex);
                while (nextRow && (nextRow.group || nextRow.selected)) {
                    newIndex--;
                    nextRow = this.agGrid()!.api.getDisplayedRowAtIndex(newIndex);
                }

                // set selected cell on previous non-group row cells
                if (nextRow) {
                    if (!nextRow.id) return null; // row cannot be selected (happens when arrow key is kept pressed, and the row is not yet rendered), skip suggestion
                    if (!this.multiSelect()) {
                        nextRow.setSelected(true, true);
                    }
                    suggestedNextCell.rowIndex = newIndex;
                }
                return suggestedNextCell;
            case KEY_LEFT:
            case KEY_RIGHT:
                return suggestedNextCell;
            default:
                throw new Error('this will never happen, navigation is always on of the 4 keys above');
        }
    }

    tabSelectionChangeNavigation(params: any) {
        if (!this.enabled()) return false;
        const suggestedNextCell = params.nextCellPosition;
        const isPinnedBottom = suggestedNextCell ? suggestedNextCell.rowPinned === 'bottom' : false;

        // don't change selection if row is pinned to the bottom (footer)
        if (suggestedNextCell && !isPinnedBottom) {
            let suggestedNextCellSelected = false;
            const selectedNodes = this.agGrid()!.api.getSelectedNodes();
            for (const selectedNode of selectedNodes) {
                if (suggestedNextCell.rowIndex === selectedNode.rowIndex) {
                    suggestedNextCellSelected = true;
                    break;
                }
            }

            if (!suggestedNextCellSelected) {
                this.selectionEvent = { type: 'key', event: params.event };
                this.agGrid()!.api.forEachNode((node) => {
                    if (suggestedNextCell.rowIndex === node.rowIndex) {
                        node.setSelected(true, true);
                    }
                });
            }
        }

        if (!suggestedNextCell) {
            const backwards = params.backwards;
            const sabloDirective = this.sabloTabseqDirective();
            if (sabloDirective && sabloDirective.runtimeIndex) {
                const nextIndex = backwards
                    ? sabloDirective.runtimeIndex.startIndex - 1
                    : sabloDirective.runtimeIndex.nextAvailableIndex;
                if (nextIndex > 0) {
                    const nextElement = this.doc.querySelector('[tabindex="' + nextIndex + '"]') as HTMLElement;
                    if (nextElement) {
                        this.setTimeout(() => {
                            nextElement.focus();
                        }, 0);
                    }
                }
            }
        }

        return suggestedNextCell ? suggestedNextCell : false;
    }

    getIconElement(iconStyleClass: any): any {
        return '<i class="' + iconStyleClass + '"/>';
    }

    createJSEvent() {
        const element = this.agGridElementRef()!.nativeElement;
        const x = element.offsetLeft;
        const y = element.offsetTop;

        const event = this.doc.createEvent('MouseEvents');
        event.initMouseEvent('click', false, true, window, 1, x, y, x, y, false, false, false, false, 0, null);
        return event;
    }

    onRowSelectedHandler(event: any) {
        const node = event.node;

        const onRowSelected = this.onRowSelected();
        if (onRowSelected && node && node.data) {
            // var selectIndex = node.rowIndex + 1; Selected index doesn't make sense for a dataset since the grid may change the dataset internally
            onRowSelected(node.data, node.selected, this.createJSEvent());
        }
    }

    onCellFocusedHandler(params: any) {
        const onCellFocusGained = this.onCellFocusGained();
        if (onCellFocusGained && params && params.rowIndex !== null && params.rowIndex !== undefined && params.column) {
            const rowNode = this.agGrid()!.api.getDisplayedRowAtIndex(params.rowIndex);
            const rowData = rowNode && (rowNode.data || (rowNode.groupData && Object.assign(rowNode.groupData, rowNode.aggData)));
            if (rowData) {
                const colId = params.column?.colDef?.colId !== undefined ? params.column.colDef.colId : params.column?.colDef?.field;
                onCellFocusGained(rowData, colId, params.value, params.event || this.createJSEvent());
            }
        }
    }

    onCellClicked(params: any) {
        const col = params.colDef.field ? this.getColumn(params.colDef.field) : null;
        if (col && col.editType === 'CHECKBOX' && params.colDef.editable && this.isColumnEditable(params)) {
            let v = parseInt(params.value, 10);
            if (isNaN(v)) v = 0;
            params.node.setDataValue(params.column.colId, v ? 0 : 1);
        }

        const rowData = params.data || Object.assign(params.node.groupData, params.node.aggData);
        const onCellClick = this.onCellClick();
        if (onCellClick && rowData) {
            onCellClick(rowData, params.colDef.colId !== undefined ? params.colDef.colId : params.colDef.field, params.value, params.event, this.getDataTarget(params.event));
        }
    }

    cellClickHandler(params: any) {
        if (this.enabled()) {
            if (params.node.rowPinned) {
                const onFooterClick = this.onFooterClick();
                if (params.node.rowPinned === 'bottom' && onFooterClick) {
                    const columnIndex = this.getColumnIndex(params.column.colId);
                    onFooterClick(columnIndex, params.event, this.getDataTarget(params.event));
                }
                const onHeaderTextClick = this.onHeaderTextClick();
                if (params.node.rowPinned === 'top' && onHeaderTextClick) {
                    const columnIndex = this.getColumnIndex(params.column.colId);
                    onHeaderTextClick(columnIndex, params.event, this.getDataTarget(params.event));
                }
            } else if (this.onCellDoubleClick()) {
                if (this.clickTimer) {
                    clearTimeout(this.clickTimer);
                    this.clickTimer = null;
                } else {
                    this.clickTimer = this.setTimeout(() => {
                        this.clickTimer = null;
                        this.onCellClicked(params);
                    }, 250);
                }
            } else {
                this.onCellClicked(params);
            }
        }
    }

    onCellDoubleClicked(params: any) {
        if (this.enabled()) {
            // ignore dblclick handler while editing, because it is the
            // default trigger for start editing and/or can be used by the editor
            // like texteditor, for selection
            const currentEditCells = this.agGrid()!.api.getEditingCells();
            if (currentEditCells.length > 0) {
                return;
            }
            const rowData = params.data || Object.assign(params.node.groupData, params.node.aggData);
            const onCellDoubleClick = this.onCellDoubleClick();
            if (onCellDoubleClick && rowData) {
                onCellDoubleClick(rowData, params.colDef.colId !== undefined ? params.colDef.colId : params.colDef.field, params.value, params.event, this.getDataTarget(params.event));
            }
        }
    }

    onCellContextMenu(params: any) {
        if (this.enabled()) {
            const rowData = params.data || Object.assign(params.node.groupData, params.node.aggData);
            const onCellRightClick = this.onCellRightClick();
            if (onCellRightClick && rowData) {
                onCellRightClick(rowData, params.colDef.colId !== undefined ? params.colDef.colId : params.colDef.field, params.value, params.event, this.getDataTarget(params.event));
            }
        }
    }

    /**
     * When Column Group Changes
     */
    onColumnRowGroupChanged(event: any) {
        const agGrid = this.agGrid();
        const rowGroupCols = agGrid && agGrid.api ? agGrid.api.getRowGroupColumns() : null;
        const columns: any = rowGroupCols ? rowGroupCols : [];
        const groupFields = [];
        let levelToRemove = null;

        let i = 0;
        for (const column of columns) {
            // cache order of grouped fields
            const field = column.colDef.field;
            groupFields.push(field);

            // TODO i am sure this run always before the onRowGroupOpen ?
            // Remove the grouped fields
            if (this.state.expanded.fields[i] && this.state.expanded.fields[i] !== field) {
                if (levelToRemove === null || levelToRemove === undefined) levelToRemove = i;
            }
            i++;
        }

        // clear expanded node if grouped columns change
        this.removeRowExpandedStateAtLevel(levelToRemove);

        // cache order of grouped fields
        this.state.expanded.fields = groupFields;
    }

    /**
     * remove state of expanded nodes from level
     * see onRowGroupChanged
     *
     * @param level
     *
     */
    removeRowExpandedStateAtLevel(level: any) {
        if (level === null || level === undefined) {
            return;
        }
        const _internalExpandedState = this.__internalExpandedState();
        this.removeNodeAtLevel(_internalExpandedState, level);
        this._internalExpandedStateChange.emit(_internalExpandedState);
    }

    removeNodeAtLevel(node: any, lvl: any) {
        if (!node) {
            return;
        }

        if (node) {
            for (const key in node) {
                if (lvl === 0) {
                    // remove all keys at this level
                    delete node[key];
                } else {
                    // clear subnodes
                    this.removeNodeAtLevel(node[key], lvl - 1);
                }
            }
        }
    }

    onRowGroupOpenedHandler(event: any) {
        const column = event.node;
        const isExpanded = column.expanded;

        // get group parent
        const rowGroupInfo = this.getNodeGroupInfo(column);
        const rowGroupCols = rowGroupInfo.rowGroupFields;
        const groupKeys = rowGroupInfo.rowGroupKeys;

        // Persist the state of an expanded row
        if (isExpanded) { // add expanded node to cache
            this.addRowExpandedState(groupKeys);
        } else { // remove expanded node from cache when collapsed
            this.removeRowExpandedState(groupKeys);
        }

        const onRowGroupOpened = this.onRowGroupOpened();
        if (onRowGroupOpened) {

            // return the column indexes
            const rowGroupColIdxs = [];
            for (const rowGroupCol of rowGroupCols) {
                rowGroupColIdxs.push(this.getColumnIndex(rowGroupCol));
            }

            onRowGroupOpened(rowGroupColIdxs, groupKeys, isExpanded);
        }
    }

    getColumn(colId: any, columnsModel?: any): any {
        const columns = this.columns();
        if (columns) {
            for (const column of columns) {
                if (column['id'] === colId || dataproviderToLowerCase(column) === colId) {
                    return column;
                }
            }
        }
        return null;
    }

    getColumnIndex(colId: any): number {
        const columns = this.columns();
        if (columns) {
            let i = 0;
            for (const column of columns) {
                if (column['id'] === colId || dataproviderToLowerCase(column) === colId) {
                    return i;
                }
                i++;
            }
        }
        return -1;
    }

    getColumnFormat(colId: any): any {
        const column = this.getColumn(colId);
        if (column && column.format) {
            return column.format;
        }
        return null;
    }

    getEditingRowIndex(param: any): number {
        return param.node.rowIndex;
    }

    isInFindMode(): boolean {
        return false;
    }

    /**
     * add expanded node to cache
     * see onRowGroupOpened
     *
     * @param groupKeys
     */
    addRowExpandedState(groupKeys: any) {

        let _internalExpandedState = this.__internalExpandedState();
        if (!_internalExpandedState) {
            _internalExpandedState = new Object();
            this.__internalExpandedState.set(_internalExpandedState);
        }

        let node = _internalExpandedState;

        // a group value like '__proto__' would pollute Object.prototype, don't persist it
        if (groupKeys.some(isUnsafeObjectKey)) return;

        // Persist the state of an expanded row
        for (const key of groupKeys) {
            // inline check on the key itself (also what CodeQL recognizes as a guard)
            if (key === '__proto__' || key === 'constructor' || key === 'prototype') return;
            if (!Object.prototype.hasOwnProperty.call(node, key) || !node[key]) {
                node[key] = new Object();
            }

            node = node[key];
        }
        this._internalExpandedStateChange.emit(_internalExpandedState);
    }

    /**
     * remove expanded node state from cache
     * see onRowGroupOpened
     *
     * @param groupKeys
     *
     */
    removeRowExpandedState(groupKeys: any) {

        const _internalExpandedState = this.__internalExpandedState();
        if (!_internalExpandedState || !groupKeys || !groupKeys.length) {
            return;
        }

        // search for the sub-group node if groupKeys with multiple levels
        if (groupKeys.some(isUnsafeObjectKey)) {
            return;
        }
        let node = _internalExpandedState;
        for (let i = 0; i < groupKeys.length - 1; i++) {
            const key = groupKeys[i];
            // inline check: a '__proto__' key would make node Object.prototype and the delete below would alter it
            if (key === '__proto__' || key === 'constructor' || key === 'prototype') return;
            node = node[key];

            if (!node) {
                return;
            }
        }

        // remove the node
        const lastKey = groupKeys[groupKeys.length - 1];
        if (lastKey === '__proto__' || lastKey === 'constructor' || lastKey === 'prototype') return;
        delete node[lastKey];

        this._internalExpandedStateChange.emit(_internalExpandedState);
    }

    updateColumnDefs() {
        const agGrid = this.agGrid();
        if (agGrid) {
            // need to clear/remove old columns first, else the id for
            // the new columns will have the counter at the end (ex. "myid_1")
            // and that will broke our getColumn()
            agGrid.api.setGridOption('columnDefs', [])

            // make sure custom agg functions are added before setting the column defs, as the aggs may already
            // been referenced in the columns
            if (this._internalAggCustomFuncs()) {
                agGrid.api.addAggFuncs(this.getAggCustomFuncs());
            }
            agGrid.api.setGridOption('columnDefs', this.getColumnDefs())
        }
    }

    handleColumnHeader(index: any, property: any, newValue: any) {
        this.log.debug('header column property changed');

        // column id is either the id of the column
        const column = this.columns()[index];
        let colId = column.id;
        if (!colId) {
            colId = dataproviderToLowerCase(column);
        }

        if (!colId) {
            this.log.warn('cannot update header for column at position index ' + index);
            return;
        }
        this.updateColumnHeader(colId, property, newValue);
    }

    updateColumnHeader(id: any, property: any, text: any) {
        // get a reference to the column
        const col = this.agGrid()!.api.getColumn(id)!;

        // obtain the column definition from the column
        const colDef = col.getColDef();

        // update the header
        (colDef as any)[property] = text;

        // the column is now updated. to reflect the header change, get the grid refresh the header
        this.agGrid()!.api.refreshHeader();
        this.sizeHeader();
    }

    handleColumnFooterText() {
        this.log.debug('footer text column property changed');
        this.agGrid()!.api.setGridOption('pinnedBottomRowData', this.getFooterData())

    }

    handleColumnHeaderText() {
        this.log.debug('header text column property changed');
        this.agGrid()!.api.setGridOption('pinnedTopRowData', this.getHeaderData())
    }

    getFooterData() {
        const result = [];
        let hasFooterData = false;
        const resultData: Record<string, any> = {};
        const columns = this.columns();
        for (let i = 0; columns && i < columns.length; i++) {
            const column = columns[i];
            if (dataproviderToLowerCase(column)) {
            	if (column.footerText) {
                	resultData[dataproviderToLowerCase(column)] = column.footerText;
                	hasFooterData = true;
            	} else {
					resultData[dataproviderToLowerCase(column)] = null;
				}
			}
        }
        if (hasFooterData) {
            result.push(resultData);
        }
        return result;
    }

    getHeaderData() {
        const result = [];
        let hasHeaderData = false;
        const resultData: Record<string, any> = {};
        const columns = this.columns();
        for (let i = 0; columns && i < columns.length; i++) {
            const column = columns[i];
            if (dataproviderToLowerCase(column)) {
            	if (column.headerText) {
                	resultData[dataproviderToLowerCase(column)] = column.headerText;
                	hasHeaderData = true;
            	} else {
					resultData[dataproviderToLowerCase(column)] = null;
				}
			}
        }
        if (hasHeaderData) {
            result.push(resultData);
        }
        return result;
    }

    /**
     * Update header height based on cells content height
     */
    sizeHeader() {
        // If the header is hidden through CSS (e.g. a 'no-header' styleClass setting display:none on
        // .ag-header), ag grid still reserves headerHeight pixels in its layout and subtracts them from
        // the body viewport. In autoHeight dom layout that lost space means the last row(s) are never
        // rendered. Report a zero header height so ag grid's layout matches what is actually displayed.
        if (this.isHeaderHiddenByCSS()) {
            this.agGrid()!.api.setGridOption('headerHeight', 0);
            return;
        }

        const headerCell = this.findChildrenNativeElements(this.agGridElementRef()!.nativeElement, 'ag-header-cell');
        const paddingTop = headerCell.length ? parseInt(this.getCSSProperty(headerCell[0], 'padding-top'), 10) : 0;
        const paddinBottom = headerCell.length ? parseInt(this.getCSSProperty(headerCell[0], 'padding-bottom'), 10) : 0;
        const headerCellLabels = this.findChildrenNativeElements(this.agGridElementRef()!.nativeElement, 'ag-header-cell-text');
        let minHeight: number = this.agGridOptions.headerHeight! >= 0 ? this.agGridOptions.headerHeight! : 25;

        if (minHeight > 0) {
            for (const label of headerCellLabels) {
                let labelScrollHeight = label.scrollWidth ? label.scrollHeight : 0;
                minHeight = Math.max(minHeight, labelScrollHeight + paddingTop + paddinBottom);
            }
        }
        this.agGrid()!.api.setGridOption('headerHeight', minHeight);
    }

    /** true when the grid header is not displayed because of CSS rules */
    isHeaderHiddenByCSS(): boolean {
        const header = this.findChildrenNativeElements(this.agGridElementRef()!.nativeElement, 'ag-header');
        if (!header.length) {
            return false;
        }
        // walk the header and its ancestors up to the grid element; display:none anywhere hides it
        let el: HTMLElement | null = header[0];
        const root = this.agGridElementRef()!.nativeElement;
        while (el && el !== root) {
            if (this.getCSSProperty(el, 'display') === 'none') {
                return true;
            }
            el = el.parentElement;
        }
        return false;
    }

    findChildrenNativeElements(el: any, className: any) {
        const childrenNativeElements: any = [];
        this._findChildrenNativeElements(el, className, childrenNativeElements);
        return childrenNativeElements;
    }

    _findChildrenNativeElements(el: any, className: any, childrenNativeElements: any) {
        const clazz = el.hasAttribute && el.hasAttribute('class') ? el.getAttribute('class') : null;
        if (clazz == null) return;
        const idx = clazz.indexOf(className);
        if (idx !== -1 && ((idx + className.length === clazz.length) || clazz[idx + className.length] === ' ')) {
            childrenNativeElements.push(el);
        }

        for (const childNode of el.childNodes) {
            this._findChildrenNativeElements(childNode, className, childrenNativeElements);
        }
    }

    getCSSProperty(el: any, cssProperty: any) {
        const style = window.getComputedStyle(el);
        return style.getPropertyValue(cssProperty);
    }

    createValueFormatter(format: any): any {
        const _this: PowerGrid = this;
        return (params: any) => {
            if (params.value !== undefined && params.value !== null) {
                let v = params.value;
                if (v.displayValue !== undefined) v = v.displayValue;
                return _this.format(v, format, false);
            }
            return '';
        };
    }

    createColumnCallbackFunctionFromString(func: (rowIndex: number, data: any, colDef: string, value: any, params: any) => string) {
        return (params: any) => func(params.node.rowIndex, params.data, params.colDef.colId !== undefined ? params.colDef.colId : params.colDef.field, params.value, params);
    }

    createPivotComparatorCallbackFunctionFromString(func: (valueA: string, valueB: string) => number) {
        return (valueA: string, valueB: string) => func(valueA, valueB);
    }

    createColumnValueGetterCallbackFunctionFromString(func: (rowIndex: number, data: any, colDef: string, params: any) => string) {
        return (params: any) => func(params.node.rowIndex, params.data, params.colDef.colId !== undefined ? params.colDef.colId : params.colDef.field, params);
    }

    createAggCustomFunctionFromString(func: (values: unknown[]) => number) {
        return (values: any[]) => func(values);
    }

    getDefaultCellRenderer(column: any) {
        return (params: any) => {
            if (column.editType === 'CHECKBOX' && !params.node.group) {
                const checkboxEl = this.doc.createElement('i');
                checkboxEl.className = this.getIconCheckboxEditor(parseInt(params.value, 10));
                return checkboxEl;
            }
            if(params.eGridCell && column.editType === 'TEXTFIELD' && column.editTypeTextFieldInput === 'color' && !params.node.group) {
                params.eGridCell.style.backgroundColor = params.value;
                return '';
            }

            let value = params.value != null ? params.value : '';
            const valueFormatted = params.valueFormatted != null ? params.valueFormatted : value && value.displayValue !== undefined ? value.displayValue : value;

            let returnValueFormatted = false;
            if (value instanceof Date) {
                returnValueFormatted = true;
            } else if (column != null && column.showAs === 'html') {
                value = value && value.displayValue !== undefined ? value.displayValue : value;
            } else if (column != null && column.showAs === 'sanitizedHtml') {
                value = this.sanitizer.sanitize(SecurityContext.HTML, value && value.displayValue !== undefined ? value.displayValue : value);
            } else if (value && value.contentType && value.contentType.indexOf('image/') === 0 && value.url) {
                value = getImageCellTag(value.url);
            } else {
                const mediaImageTag = getMediaImageCellTag(value, this.servoyService);
                if (mediaImageTag !== null) {
                    value = mediaImageTag;
                } else {
                    returnValueFormatted = true;
                }
            }

            return returnValueFormatted ? this.doc.createTextNode(valueFormatted) : value;
        };
    }

    getIconCheckboxEditor(state: any) {
        const checkboxEditorIconConfig: any = this.registrationService.powergridService.iconConfig ? this.mergeConfig(this.registrationService.powergridService.iconConfig, this.iconConfig()) : this.iconConfig();

        if (state) {
            return checkboxEditorIconConfig && checkboxEditorIconConfig['iconEditorChecked'] && checkboxEditorIconConfig['iconEditorChecked'] !== 'glyphicon glyphicon-check' ?
                checkboxEditorIconConfig['iconEditorChecked'] : 'far fa-check-square';
        } else {
            return checkboxEditorIconConfig && checkboxEditorIconConfig['iconEditorUnchecked'] && checkboxEditorIconConfig['iconEditorUnchecked'] !== 'glyphicon glyphicon-unchecked' ?
                checkboxEditorIconConfig['iconEditorUnchecked'] : 'far fa-square';
        }
    }

    groupRowInnerRenderer(params: any) {
        let label = '<span class="ag-group-label">' + params.node.key + '</span>';
        if (params.node.aggData) {
            let needsSeparator = false;
            for (const agg in params.node.aggData) {
                if (params.node.aggData.hasOwnProperty(agg)) {
                    const column = params.api.getColumn(agg);
                    const columnText = column['aggFunc'] + '(' + column.getColDef().headerName + ')';
                    const value = params.node.aggData[agg];
                    if (column['aggFunc'] !== 'count' && column.getColDef().valueFormatter) {
                        // TODO
                        //value = column.getColDef().valueFormatter(value.value !== undefined ? value : {value });
                    }
                    if (needsSeparator) {
                        label += '<span class="ag-group-aggregate-separator">,</span>';
                    } else {
                        needsSeparator = true;
                    }
                    label += '<span class="ag-group-aggregate">' + columnText + ':</span><span class="ag-group-aggregate-value">'
                        + value + '</span>';
                }
            }
        }
        return label;
    }

    /**
     * Export data to excel format (xlsx)
     *
     * @param fileName
     * @param skipHeader
     * @param columnGroups
     * @param skipFooters
     * @param skipGroups
     * @param asCSV
     */
    exportData(fileName: any, skipHeader: any, columnGroups: any, skipFooters: any, skipGroups: any, asCSV: any) {
        // set defaults
        if (fileName === undefined) {
            fileName = 'export.xlsx';
        }
        if (skipHeader === undefined) {
            skipHeader = false;
        }
        if (columnGroups === undefined) {
            columnGroups = true;
        }
        if (skipFooters === undefined) {
            skipFooters = false;
        }
        if (skipGroups === undefined) {
            skipGroups = false;
        }
        if (asCSV === undefined) {
            asCSV = false;
        }

        const params = {
            fileName,
            skipHeader,
            columnGroups,
            skipFooters,
            skipGroups,
            processCellCallback: (processCellParams: any) => {
                const columnModel = this.getColumn(processCellParams.column.colId);
                if (columnModel && columnModel.exportDisplayValue && processCellParams.column.colDef.valueFormatter) {
                    return processCellParams.column.colDef.valueFormatter({ value: processCellParams.value });
                } else {
                    return processCellParams.value;
                }
            }
        };
        if (asCSV) {
            this.agGrid()!.api.exportDataAsCsv(params);
        } else {
            this.agGrid()!.api.exportDataAsExcel(params);
        }
    }

    internalExportToDataset(): any {
        const exportData = [];
        const columnStates = this.agGrid()!.api.getColumnState();
        if (columnStates && columnStates.length) {
            const header: any[] = [];
            columnStates.forEach(columnState => {
                if (!columnState.hide) {
                    header.push(columnState.colId);
                }
            });
            if (header.length) {
                const colInfoCache: Record<string, any> = {};
                const headerNames: any[] = [];
                header.forEach(colId => {
                    colInfoCache[colId] = { columnModel: this.getColumn(colId), colDef: this.agGrid()!.api.getColumn(colId)!.getColDef() };
                    headerNames.push(colInfoCache[colId].colDef['headerName']);
                });
                exportData.push(headerNames);
                this.agGrid()!.api.forEachNodeAfterFilterAndSort((rowNode: IRowNode, index: number) => {
                    const row: any[] = [];
                    header.forEach(colId => {
                        const colInfo = colInfoCache[colId];
                        let value = rowNode.group ? rowNode.groupData![colInfo['colDef'].field] : rowNode.data[colInfo['colDef'].field];
                        if (colInfo['columnModel'] && colInfo['columnModel'].exportDisplayValue && colInfo['colDef'].valueFormatter) {
                            value = colInfo['colDef'].valueFormatter({ value });
                        }
                        row.push(value);
                    });
                    exportData.push(row);
                });
            }
        }
        return exportData;
    }

    /**
     *  Sets selected rows
     *
     *  @param Array<Number> rowIndexes (0-based)
     */
    setSelectedRows(rowIndexes: number[]) {
        this.agGrid()!.api.forEachNode((node) => {
            node.setSelected(rowIndexes.indexOf(node.rowIndex!) !== -1);
        });
    }

    /**
     * Gets selected rows data
     */
    getSelectedRows(): any {
        const selectedNodes = this.agGrid()!.api.getSelectedNodes();
        // TODO return the selected Nodes as JSON;
        const result = [];
        for (const node of selectedNodes) {
            const selectedNode = node.data;
            result.push(selectedNode);
            //result.push({rowIndex:  selectedNodes[i].rowIndex, rowData: selectedNodes[i].data})
        }
        return result;
    }

    /**
     * Start cell editing (only works when the table is not in grouping mode).
     *
     * @param rowindex row index of the editing cell (0-based)
     * @param columnindex column index in the model of the editing cell (0-based)
     */
    editCellAt(rowindex: any, columnindex: any) {
        if (this.isTableGrouped()) {
            this.log.warn('editCellAt API is not supported in grouped mode');
        } else if (rowindex < 0) {
            this.log.warn('editCellAt API, invalid rowindex:' + rowindex);
        } else if (columnindex < 0 || columnindex > this.columns().length - 1) {
            this.log.warn('editCellAt API, invalid columnindex:' + columnindex);
        } else {
            const column = this.columns()[columnindex];
            const colId = column['id'] ? column['id'] : dataproviderToLowerCase(column);
            this.setTimeout(() => {
                this.agGrid()!.api.startEditingCell({
                    rowIndex: rowindex,
                    colKey: colId
                });
            }, 0);
        }
    }

    /**
     * If a cell is editing, it stops the editing
     *
     * @param cancel 'true' to cancel the editing (ie don't accept changes)
     */
    stopCellEditing(cancel: any) {
        this.agGrid()!.api.stopEditing(cancel);
    }

    /**
     * Returns pivot mode state
     */
    isPivotMode(): boolean {
        return this.agGrid()!.api.isPivotMode();
    }

    /**
     * Move column
     *
     * @param id column id
     * @param index new position (0-based)
     */
    moveColumn(id: string, index: number) {
        this.agGrid()!.api.moveColumns([id], index);
    }

    /**
     * Sets expanded groups
     *
     * @param groups an object like {expandedGroupName1:{}, expandedGroupName2:{expandedSubGroupName2_1:{}, expandedSubGroupName2_2:{}}}
     */
    setExpandedGroups(groups: any) {
        this.__internalExpandedState.set(groups);
        this._internalExpandedStateChange.emit(groups);
        if (this.isGridReady) {
            this.applyExpandedState();
        }
    }

    /**
     * Scroll viewport to matching row
     *
     * @param rowData rowData with at least on attribute, used to find the viewport row to scroll to
     */
    scrollToRow(rowData: any) {
        this.setTimeout(() => {
            const matchingRows: any[] = [];
            this.agGrid()!.api.forEachNode((node) => {
                for (const dp in rowData) {
                    if (!node.data || rowData[dp] !== node.data[dp]) {
                        return;
                    }
                }
                matchingRows.push(node.rowIndex);
            });
            if (matchingRows.length) {
                this.agGrid()!.api.ensureIndexVisible(matchingRows[0], 'middle');
            }
        }, 0);
    }

    /**
     *   Auto-sizes all columns based on content.
     */
    autoSizeAllColumns() {
        if (this.isGridReady && this.agGridOptions) {
            this.autoSizeColumns(false);
        }
    }

    autoSizeColumns(skipHeader: boolean) {
        const noFlexColumns = [];
        for (const col of this.agGrid()!.api.getAllDisplayedColumns()) {
            const colDef = col.getColDef();
            if (colDef['flex'] === undefined) {
                noFlexColumns.push(col);
            }
        }
        this.agGrid()!.api.autoSizeColumns(noFlexColumns, skipHeader);
    }

    /**
     *   Size columns to fit viewport.
     */
    sizeColumnsToFit() {
        if (this.isGridReady && this.agGridOptions) {
            this.agGrid()!.api.sizeColumnsToFit();
        }
    }

    onCellValueChanged(params: any) {
        const rowIndex = params.node.rowIndex;
        const colId = params.column.colId;

        // if we have an invalid cell data, ignore any updates for other cells
        if ((this.invalidCellDataIndex.rowIndex !== -1 && this.invalidCellDataIndex.rowIndex !== rowIndex)
            || (this.invalidCellDataIndex.colKey !== '' && this.invalidCellDataIndex.colKey !== colId)) {
            return;
        }

        let newValue = params.newValue;
        if (newValue && newValue.realValue !== undefined) {
            newValue = newValue.realValue;
        }
        let oldValue = params.oldValue;
        if (oldValue && oldValue.realValue !== undefined) {
            oldValue = oldValue.realValue;
        }
        let oldValueStr = oldValue;
        if (oldValueStr == null) oldValueStr = '';

        const col = this.getColumn(params.colDef.field);
        // ignore types in compare only for non null values ("200"/200 are equals, but ""/0 is not)
        let isValueChanged = newValue !== oldValueStr || (!newValue && newValue !== oldValueStr);
        if (isValueChanged && newValue instanceof Date && oldValue instanceof Date) {
            isValueChanged = newValue.toISOString() !== oldValue.toISOString();
        }
        if (isValueChanged && !this.useLazyLoading()) {
            const dataAsCustomArray = this._data() as ICustomArray<any>;
            dataAsCustomArray.getStateHolder().markAllChanged(false);
            this.dataChange.emit(this._data());
        }
        if (col && col['dataprovider'] && (isValueChanged || this.invalidCellDataIndex.rowIndex !== -1)) {
            const onColumnDataChange = this.onColumnDataChange();
            if (onColumnDataChange && isValueChanged) {
                const currentEditCells = this.agGrid()!.api.getEditingCells();
                this.onColumnDataChangePromise = onColumnDataChange(
                    rowIndex,
                    this.getColumnIndex(params.column.colId),
                    oldValue,
                    newValue,
                    this.createJSEvent(),
                    params.data
                );
                this.onColumnDataChangePromise.then((r: any) => {
                    if (r === false) {
                        // if old value was reset, clear invalid state
                        const currentValue = this.agGrid()!.api.getCellValue({colKey: colId, rowNode: params.node});
                        if (oldValue === currentValue) {
                            this.invalidCellDataIndex.rowIndex = -1;
                            this.invalidCellDataIndex.colKey = '';
                        } else {
                            this.invalidCellDataIndex.rowIndex = rowIndex;
                            this.invalidCellDataIndex.colKey = colId;
                        }
                        const editCells = this.agGrid()!.api.getEditingCells();
                        if (!editCells.length || (editCells[0].rowIndex !== rowIndex || editCells[0].column!.getColId() !== colId)) {
                            this.agGrid()!.api.stopEditing();
                            this.agGrid()!.api.startEditingCell({
                                rowIndex,
                                colKey: colId
                            });
                            this.setTimeout(() => {
                                this.agGrid()!.api.forEachNode((node) => {
                                    if (node.rowIndex === rowIndex) {
                                        node.setSelected(true, true);
                                    }
                                });
                            }, 0);
                        }
                    } else {
                        this.invalidCellDataIndex.rowIndex = -1;
                        this.invalidCellDataIndex.colKey = '';
                        const editCells = this.agGrid()!.api.getEditingCells();
                        if (editCells.length === 0 && currentEditCells.length !== 0) {
                            this.agGrid()!.api.startEditingCell({
                                rowIndex: currentEditCells[0].rowIndex,
                                colKey: currentEditCells[0].column!.getColId()
                            });
                        }
                    }
                    this.onColumnDataChangePromise = null;
                }).catch((e: any) => {
                    this.log.error(e);
                    this.invalidCellDataIndex.rowIndex = -1;
                    this.invalidCellDataIndex.colKey = '';
                    this.onColumnDataChangePromise = null;
                });
            }
        }
    }

    public getNativeElement(): HTMLDivElement {
        const agGridElementRef = this.agGridElementRef();
        return agGridElementRef ? agGridElementRef.nativeElement : null!;
    }

    applySortModel(sortModel: any) {
        const columnState: any[] = [];
        if (sortModel) {
            sortModel.forEach((item: any, index: any) => {
                columnState.push({
                    colId: item.colId,
                    sort: item.sort,
                    sortIndex: index
                });
            });
        }
        this.agGrid()!.api.applyColumnState({ state: columnState, defaultState: { sort: null } });
    }

    gridDragOver($event: any) {
        const dragSupported = $event.dataTransfer.types.length && $event.dataTransfer.types[0] === 'nggrids-drag/json';
        if (dragSupported) {
            this.handleDragViewportScroll($event);
            const onDragOverFunc = this.onDragOverFunc();
            if (onDragOverFunc) {
                const targetColumn = $event.target.closest('[col-id]');
                const validTargetColumn = (targetColumn && targetColumn.classList.contains('ag-cell')) ? targetColumn : null;
                if (validTargetColumn !== this.dragOverTargetColumn) {
                    this.restoreDragOverTargetColumn();
                    this.dragOverTargetColumn = validTargetColumn;
                    this.dragOverTargetColumnClassName = validTargetColumn ? validTargetColumn.className : null;
                    if (validTargetColumn) {
                        const overRow = this.getNodeForElement($event.target);
                        let overRowData = null;
                        if (overRow) {
                            overRowData = overRow.data || Object.assign(overRow.groupData, overRow.aggData);
                        }
                        const dragData = this.registrationService.getDragData();

                        const jsDragOverEvent = this.servoyService.createJSEvent($event, 'onDragOver') as JSDNDEvent;
                        jsDragOverEvent.targetColumnId = validTargetColumn.getAttribute('col-id');
                        jsDragOverEvent.sourceGridName = dragData?.sourceGridName ?? '';
                        jsDragOverEvent.sourceColumnId = dragData?.sourceColumnId ?? '';
                        this.lastDragOverResult = onDragOverFunc(dragData?.records ?? [], overRowData, jsDragOverEvent);
                    } else {
                        this.lastDragOverResult = false;
                    }
                }
                const dragOver = this.lastDragOverResult;
                if (dragOver) {
                    if(typeof dragOver === 'string') {
                        $event.dataTransfer.dropEffect = dragOver;
                    } else {
                        $event.dataTransfer.dropEffect = 'copy';
                    }
                    $event.preventDefault();
                }
            } else {
                $event.dataTransfer.dropEffect = 'copy';
                $event.preventDefault();
            }
        }
    }

    gridDrop($event: any) {
        $event.preventDefault();
        this.cancelDragViewportScroll();
        this.restoreDragOverTargetColumn();
        const onDrop = this.onDrop();
        if (onDrop) {
            const targetColumn = $event.target.closest('[col-id]');
            const targetNode = this.getNodeForElement($event.target);
            const jsonData = $event.dataTransfer.getData('nggrids-drag/json');
            const dragTranferData = JSON.parse(jsonData) as DragTransferData;

            const jsDropEvent = this.servoyService.createJSEvent($event, 'onDrop') as JSDNDEvent;
            jsDropEvent.targetColumnId = targetColumn ? targetColumn.getAttribute('col-id') : '';
            jsDropEvent.sourceGridName = dragTranferData.sourceGridName;
            jsDropEvent.sourceColumnId = dragTranferData.sourceColumnId;

            const rowDatas = dragTranferData.records;
            const overRowData = targetNode ? (targetNode.data || Object.assign(targetNode.groupData, targetNode.aggData)) : null;
            onDrop(rowDatas, overRowData, jsDropEvent);
        }
    }

    getNodeForElement(element: any): any {
        const row = element.closest('[row-id]');
        return row ? this.agGrid()!.api.getRowNode(row.getAttribute('row-id')) : null;
    }
}

class State {
    expanded: ExpandedInfo = new ExpandedInfo();
}

class ExpandedInfo {
    /** the group fields in order
     * This is a re-duntant info. I can obtain it via:
     *
     * var groupedColumns = gridOptions.columnApi.getRowGroupColumns();
     * var groupFields = [];
     * for (var j = 0; j < groupedColumns.length; j++) {
     *	    groupFields.push(groupedColumns[j].colDef.field);
     * }
     *  */
    fields: any = [];
}

class RemoteDatasource {

    constructor(private powerGrid: PowerGrid) {
    }

    getRows(params: any) {
        this.powerGrid._data.set([]);
        this.powerGrid._lastRowIndex.set(null as any);
        const onLazyLoadingGetRows = this.powerGrid.onLazyLoadingGetRows();
        if (onLazyLoadingGetRows) {
            const request = params.request;
            const filterModels = [];
            for (const id in request.filterModel) {
                if (request.filterModel.hasOwnProperty(id)) {
                    filterModels.push({ id, operator: request.filterModel[id].type, value: request.filterModel[id].filter });
                }
            }

            const getRowsPromise = onLazyLoadingGetRows(
                request.startRow,
                request.endRow,
                request.rowGroupCols,
                request.valueCols,
                request.pivotCols,
                request.pivotMode,
                request.groupKeys,
                filterModels,
                request.sortModel);
            getRowsPromise.then(() => {
                params.success({ rowData: this.powerGrid.data(), rowCount: this.powerGrid._lastRowIndex() });
            });
        } else {
	    params.success({ rowData: this.powerGrid.data(), rowCount: this.powerGrid._lastRowIndex() });
        }
    }
}

// this workaround to remove the () from around the child count is not working anymore, and there does not seem to be another way to do it
// class DatasetTableGroupCellRenderer extends GroupCellRenderer {

//     constructor() {
//         super();
//         this['updateChildCount'] = () => {
//             const allChildrenCount = this['displayedGroup'].allChildrenCount;
//             this['eChildCount'].innerHTML = allChildrenCount >= 0 ? '<span class="ag-group-child-count-prefix"></span>' + allChildrenCount
//                 + '<span class="ag-group-child-count-suffix"></span>' : '';
//         };
//     }
// }

export interface PowerGridColumn {
    headerGroup: string;
    headerGroupStyleClass: string;
    headerGroupKeepColumnsTogether: boolean;
    headerTitle: string;
    headerStyleClass: string;
    headerIconStyleClass: string;
    headerTooltip: string;
    headerText: string;
    headerTextStyleClass: string;
    footerText: string;
    footerStyleClass: string;
    dataprovider: string;
    tooltip: string;
    styleClass: string;
    visible: boolean;
    excluded: boolean;
    width: number;
    initialWidth: number;
    minWidth: number;
    maxWidth: number;
    enableRowGroup: boolean;
    rowGroupIndex: number;
    enablePivot: boolean;
    pivotIndex: number;
    aggFunc: any;
    aggCustomFunc: any;
    enableSort: boolean;
    enableResize: boolean;
    enableToolPanel: boolean;
    autoResize: boolean;
    cellStyleClassFunc: any;
    cellRendererFunc: any;
    format: any;
    formatType: string;
    editType: string;
    editTypeTextFieldInput: string;
    editForm: any;
    editFormSize: any;
    filterType: string;
    id: string;
    columnDef: any;
    showAs: string;
    exportDisplayValue: boolean;
    pivotComparatorFunc: any;
    valueGetterFunc: any;
    dndSource: boolean;
    dndSourceFunc: any;
    valuelist: any;
}

export interface AggFuncInfo {
    name: string;
    aggFunc: (values: unknown[]) => number;
}
