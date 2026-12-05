/// <reference path="./typings.d.ts" />
import { AgGridAngular } from 'ag-grid-angular';
import { GridOptions } from 'ag-grid-community';
import { Directive, ElementRef, TemplateRef, input, contentChild, viewChild, signal } from '@angular/core';
import { Deferred, Format, FormattingService, LoggerService, ServoyBaseComponent, JSEvent, IJSMenu, IJSMenuItem, PopupStateService, SabloTabseq, ServoyPublicService } from '@servoy/public';
import { Options } from '@eonasdan/tempus-dominus';

export const GRID_EVENT_TYPES = {
    GRID_READY: 'gridReady',
    DISPLAYED_COLUMNS_CHANGED: 'displayedColumnsChange',
    GRID_COLUMNS_CHANGED: 'gridColumnsChanged',
    GRID_ROW_POST_CREATE: 'gridRowPostCreate',
    GRID_SIZE_CHANGED: 'gridSizeChange',
    COLUMN_RESIZED: 'columnResize',
    COLUMN_ROW_GROUP_CHANGED: 'columnRowGroupChange',
    TOOLPANEL_VISIBLE_CHANGE: 'toolPanelVisibleChange'
};

const MEDIA_IMAGE_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.gif', '.svg', '.webp', '.bmp', '.ico'];

/**
 * Escapes a value so it can be put inside a double quoted html attribute. Cell values (and the
 * urls derived from them) come from the data, a value like 'resources/fs/x" onerror="...".png'
 * must not be able to break out of the src attribute of the generated <img> tag.
 */
export const escapeHtmlAttribute = (value: unknown): string => String(value)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

/**
 * Returns the <img> tag the grids use to render an image cell, with the url escaped.
 */
export const getImageCellTag = (url: unknown): string => '<img class="ag-table-image-cell" src="' + escapeHtmlAttribute(url) + '">';

/**
 * Group keys of the expanded state are row group values, so they come from the data. These keys
 * would walk into (and then write on) Object.prototype instead of creating a plain child node.
 */
export const isUnsafeObjectKey = (key: unknown): boolean => key === '__proto__' || key === 'constructor' || key === 'prototype';

/**
 * If the given cell value is a string that references a Servoy media image - either a
 * 'media:///...' url or an already resolved 'resources/fs/...' url - this returns an
 * <img> tag that renders it. Returns null for any value that is not an image media string,
 * so the caller can fall back to the normal (text) rendering.
 *
 * This makes a media dataprovider that holds a media string (e.g. a media-typed calculation
 * or form variable) render as an image in the grid, like the SmartClient table-view did,
 * without the solution having to wrap it in html (SVY-21452).
 */
export const getMediaImageCellTag = (value: any, servoyService: ServoyPublicService): string | null => {
    if (typeof value !== 'string') return null;
    if (value.indexOf('media:///') !== 0 && value.indexOf('resources/fs/') !== 0) return null;
    const pathWithoutQuery = value.split('?')[0].toLowerCase();
    if (!MEDIA_IMAGE_EXTENSIONS.some(ext => pathWithoutQuery.endsWith(ext))) return null;
    // a 'resources/fs/...' value is already a resolved download url (e.g. a media-typed db
    // calculation that the server already translated), only 'media:///...' needs resolving
    const url = value.indexOf('media:///') === 0 ? servoyService.generateMediaDownloadUrl(value) : value;
    if (!url) return null;
    return getImageCellTag(url);
};

/**
 * Returns the lowercased dataprovider of a column, or '' when it is not set. Used as column id / field name,
 * because datasets created by querying in-memory datasets have uppercase column names while the grid works
 * with lowercase ones (SVY-20337).
 */
export const dataproviderToLowerCase = (column: { dataprovider?: string | null }): string => column.dataprovider?.toLowerCase?.() || '';

@Directive()
export abstract class NGGridDirective extends ServoyBaseComponent<HTMLDivElement> {

    readonly templateRef = contentChild(TemplateRef);

    readonly agGrid = viewChild<AgGridAngular>('element');
    readonly agGridElementRef = viewChild('element', { read: ElementRef });
    readonly sabloTabseqDirective = viewChild('element', { read: SabloTabseq });

    readonly enableBrowserContextMenu = input<boolean>(undefined!);
    readonly arrowsUpDownMoveWhenEditing = input<any>(undefined);
    readonly editNextCellOnEnter = input<boolean>(undefined!);
    readonly moveToNextEditableCellOnTab = input<boolean>(undefined!);
    readonly _internalFormEditorValue = input<any>(undefined);
    readonly onDragOverFunc = input<any>(undefined);
    readonly onDragGetImageFunc = input<any>(undefined);

    readonly onDrop = input<any>(undefined);
    readonly onColumnFormEditStarted = input<any>(undefined);

    readonly responsiveHeight = input<number>(undefined!);
    readonly customMainMenu = input<IJSMenu>(undefined!);

    readonly onCustomMainMenuAction = input<(menuItemName: string, colId: string) => void>(undefined!);

    __internalFormEditorValue = signal<any>(undefined);

    doc!: Document;

    agGridOptions!: GridOptions;
    formattingService!: FormattingService;
    selectionEvent: any;
    log!: LoggerService;

    dragViewport!: HTMLElement
    dragViewportRect!: DOMRect;
    dragViewportHorizontalScrollViewport!: HTMLElement;
    dragViewportScrollThreshold = 20;
    dragViewportScrollSpeed = 10;
    dragViewportScrollInterval: any;
    dragScrollDirection!: string;

    dragOverTargetColumn: Element | null = null;
    dragOverTargetColumnClassName: string | null = null;
    lastDragOverResult: any = false;

    private destroyed = false;

    protected popupStateService!: PopupStateService
    private popupParent!: HTMLElement;
    private popupParentObserver!: MutationObserver;

    svyOnInit() {
        super.svyOnInit();
        if (!this.servoyApi().isInDesigner()) {
            this.__internalFormEditorValue.set(this._internalFormEditorValue());

            if (!this.enableBrowserContextMenu()) {
                this.agGridElementRef()!.nativeElement.addEventListener('contextmenu', (e: any) => {
                    e.preventDefault();
                });
            }
        }
    }

    protected onGridReadyBase() {
        if (!this.servoyApi().isInDesigner()) {
            let mainWindowContainer = this.agGridElementRef()!.nativeElement.closest('.svy-main-window-container');
            if (!mainWindowContainer) {
                mainWindowContainer = this.agGridElementRef()!.nativeElement.closest('.svy-dialog');
            }
            this.popupParent = mainWindowContainer ? mainWindowContainer : this.agGridElementRef()!.nativeElement;
            this.agGrid()!.api.setGridOption('popupParent', this.popupParent);
            this.popupParentObserver = new MutationObserver((mutations) => {
                mutations.forEach(mutation => {
                    // Added nodes
                    mutation.addedNodes.forEach(node => {
                        if (node instanceof HTMLElement && (node.classList.contains('ag-popup') /*|| node.classList.contains('ag-custom-component-popup')*/)) {
                            this.popupStateService.activatePopup(this.agGridElementRef()!.nativeElement.parentNode!.id);
                        }
                    });
                    // Removed nodes
                    mutation.removedNodes.forEach(node => {
                        if (node instanceof HTMLElement && (node.classList.contains('ag-popup') /*|| node.classList.contains('ag-custom-component-popup')*/)) {
                            this.popupStateService.deactivatePopup(this.agGridElementRef()!.nativeElement.parentNode!.id);
                        }
                    });
                });
            });

            this.popupParentObserver.observe(this.popupParent, { childList: true, subtree: false });
        }
    }

    destroy(): any {
        this.cancelDragViewportScroll();
        if (this.popupParentObserver) this.popupParentObserver.disconnect();
        const agGrid = this.agGrid();
        if (agGrid?.api && !agGrid.api.isDestroyed()) agGrid.api.destroy();
        this.destroyed = true;
    }

    setTimeout(func: () => void, millis: number) {
        return setTimeout(() => {
            if (!this.destroyed) func();
        }, millis);
    }

    format(data: any, format: Format, useEditFormat: boolean): any {
        try {
            return this.formattingService.format(data, format, useEditFormat);
        } catch (e) {
            this.log.warn(e);
            return data;
        }
    }

    handleDragViewportScroll($event: any) {
        if (!this.dragViewport || !this.dragViewportRect) {
            const container = $event?.currentTarget as HTMLElement;
            if (!container?.getElementsByClassName) {
                return;
            }
            // AG Grid 36: .ag-grid-viewport is the body scroll container (overflow:auto, both axes)
            const viewport = container.getElementsByClassName('ag-grid-viewport')[0] as HTMLElement;
            if (!viewport) {
                return;
            }
            this.dragViewport = viewport;
            this.dragViewportHorizontalScrollViewport = viewport;
            this.dragViewportRect = viewport.getBoundingClientRect();
        }
        const clientX = $event.clientX - this.dragViewportRect.left;
        const clientY = $event.clientY - this.dragViewportRect.top;
        const containerWidth = this.dragViewportRect.width;
        const containerHeight = this.dragViewportRect.height;

        this.dragScrollDirection = null!;
        if (clientX < this.dragViewportScrollThreshold) {
            this.dragScrollDirection = 'left';
        } else if (clientX > containerWidth - this.dragViewportScrollThreshold) {
            this.dragScrollDirection = 'right';
        } else if (clientY < this.dragViewportScrollThreshold) {
            this.dragScrollDirection = 'up';
        } else if (clientY > containerHeight - this.dragViewportScrollThreshold) {
            this.dragScrollDirection = 'down';
        }
        if (this.dragScrollDirection && !this.dragViewportScrollInterval) {
            this.dragViewportScrollInterval = setInterval(() => {
                if (this.dragScrollDirection) {
                    switch (this.dragScrollDirection) {
                        case 'left':
                            this.dragViewportHorizontalScrollViewport?.scrollBy({ left: -this.dragViewportScrollSpeed, top: 0 });
                            break;
                        case 'right':
                            this.dragViewportHorizontalScrollViewport?.scrollBy({ left: this.dragViewportScrollSpeed, top: 0 });
                            break;
                        case 'up':
                            this.dragViewport?.scrollBy({ left: 0, top: -this.dragViewportScrollSpeed });
                            break;
                        case 'down':
                            this.dragViewport?.scrollBy({ left: 0, top: this.dragViewportScrollSpeed });
                            break;
                    }
                } else {
                    clearInterval(this.dragViewportScrollInterval);
                    this.dragViewportScrollInterval = null;
                }
            }, 16);
        }
    }

    cancelDragViewportScroll() {
        if (this.dragViewportScrollInterval) {
            clearInterval(this.dragViewportScrollInterval);
        }
        this.dragViewportScrollInterval = null;
        this.dragViewport = null!;
        this.dragViewportRect = null!;
        this.dragViewportHorizontalScrollViewport = null!;
        this.dragScrollDirection = null!;
    }

    restoreDragOverTargetColumn() {
        if (this.dragOverTargetColumn && this.dragOverTargetColumnClassName !== null) {
            this.dragOverTargetColumn.className = this.dragOverTargetColumnClassName;
        }
        this.dragOverTargetColumn = null;
        this.dragOverTargetColumnClassName = null;
        this.lastDragOverResult = false;
    }

    gridDragEnd($event: any) {
        this.cancelDragViewportScroll();
        this.restoreDragOverTargetColumn();
        if (this.onDragGetImageFunc()) {
            const dragGhostEl = this.doc.getElementById("nggrids-drag-ghost") as HTMLElement;
            if (dragGhostEl.parentNode) {
                dragGhostEl.parentNode.removeChild(dragGhostEl);
            }
        }
    }

    setHeight() {
        if (this.servoyApi().isInAbsoluteLayout()) {
            return;
        }
        const agGrid = this.agGrid();
        if (agGrid?.api) {
            // live grid: defer the DOM/style mutation out of the current change-detection pass
            // to avoid ExpressionChangedAfterItHasBeenChecked (NG0100) when called from svyOnChanges.
            this.setTimeout(() => this.applyHeight(), 0);
        } else {
            // init-time: no API yet, only mutates the plain agGridOptions config object.
            // apply synchronously so the grid is created with the correct domLayout/height.
            this.applyHeight();
        }
    }

    private applyHeight() {
        if (this.responsiveHeight()! < 0) {
            const agGridElementRef = this.agGridElementRef();
            if (agGridElementRef) agGridElementRef.nativeElement.style.height = '';
            const agGrid = this.agGrid();
            if (agGrid?.api) {
                agGrid.api.setGridOption('domLayout', 'autoHeight');
            } else if (this.agGridOptions) {
                this.agGridOptions.domLayout = 'autoHeight';
            }
        }
        else {
            const agGrid = this.agGrid();
            if (agGrid?.api) {
                agGrid.api.setGridOption('domLayout', 'normal');
            } else if (this.agGridOptions) {
                this.agGridOptions.domLayout = 'normal';
            }
            const agGridElementRef = this.agGridElementRef();
            if (agGridElementRef) {
                const responsiveHeight = this.responsiveHeight();
                if (responsiveHeight) {
                    agGridElementRef.nativeElement.style.height = responsiveHeight + 'px';
                } else {
                    // when responsive height is 0 or undefined, use 100% of the parent container.
                    agGridElementRef.nativeElement.style.height = '100%';
                }
            }
        }
    }

    getDataTarget(event: any): any {
        const dataTarget = event.target.closest('[data-target]');
        if (dataTarget) {
            return dataTarget.getAttribute('data-target');
        }
        return null;
    }

    loadCalendarLocale(config: Options): Deferred<any> {
        const locale = config.localization!.locale!;
        const localeDefer = new Deferred();
        const index = locale.indexOf('-');
        let language = locale.toLowerCase();
        if (index > 0 && language !== 'ar-sa' && language !== 'sr-latn') {
            language = locale.substring(0, index);
        }
        const moduleLoader = (module: { default: { localization: { [key: string]: string | number } } }) => {
            const copy = Object.assign({}, module.default.localization);
            copy.startOfTheWeek = config.localization!.startOfTheWeek as any;
            copy.hourCycle = config.localization!.hourCycle as any;
            config.localization = copy as any;
            localeDefer.resolve(locale);
        }
        const errorHandler = () => {
            localeDefer.resolve('');
        }
        switch (language) {
            case 'ar-sa': import('@eonasdan/tempus-dominus/dist/locales/ar-SA.js').then(moduleLoader, errorHandler); break;
            case 'ar': import('@eonasdan/tempus-dominus/dist/locales/ar.js').then(moduleLoader, errorHandler); break;
            case 'ca': import('@eonasdan/tempus-dominus/dist/locales/ca.js').then(moduleLoader, errorHandler); break;
            case 'cs': import('@eonasdan/tempus-dominus/dist/locales/cs.js').then(moduleLoader, errorHandler); break;
            case 'de': import('@eonasdan/tempus-dominus/dist/locales/de.js').then(moduleLoader, errorHandler); break;
            case 'es': import('@eonasdan/tempus-dominus/dist/locales/es.js').then(moduleLoader, errorHandler); break;
            case 'fi': import('@eonasdan/tempus-dominus/dist/locales/fi.js').then(moduleLoader, errorHandler); break;
            case 'fr': import('@eonasdan/tempus-dominus/dist/locales/fr.js').then(moduleLoader, errorHandler); break;
            case 'hr': import('@eonasdan/tempus-dominus/dist/locales/hr.js').then(moduleLoader, errorHandler); break;
            case 'hy': import('@eonasdan/tempus-dominus/dist/locales/hy.js').then(moduleLoader, errorHandler); break;
            case 'it': import('@eonasdan/tempus-dominus/dist/locales/it.js').then(moduleLoader, errorHandler); break;
            case 'nl': import('@eonasdan/tempus-dominus/dist/locales/nl.js').then(moduleLoader, errorHandler); break;
            case 'pl': import('@eonasdan/tempus-dominus/dist/locales/pl.js').then(moduleLoader, errorHandler); break;
            case 'ro': import('@eonasdan/tempus-dominus/dist/locales/ro.js').then(moduleLoader, errorHandler); break;
            case 'ru': import('@eonasdan/tempus-dominus/dist/locales/ru.js').then(moduleLoader, errorHandler); break;
            case 'sl': import('@eonasdan/tempus-dominus/dist/locales/sl.js').then(moduleLoader, errorHandler); break;
            case 'sr': import('@eonasdan/tempus-dominus/dist/locales/sr.js').then(moduleLoader, errorHandler); break;
            case 'sr-latn': import('@eonasdan/tempus-dominus/dist/locales/sr-Latn.js').then(moduleLoader, errorHandler); break;
            case 'tr': import('@eonasdan/tempus-dominus/dist/locales/tr.js').then(moduleLoader, errorHandler); break;
            default: localeDefer.resolve('');
        }
        return localeDefer;
    }

    createCustomMainMenuItems(menuItems: any[], customMainMenu: any, column: any, colId: string): any[] {
        customMainMenu.items.forEach((item: IJSMenuItem) => {
            let hideForColIds: string[] = typeof (item.extraProperties as any)['NG-Grids']['hideForColIds'] === 'string' && (item.extraProperties as any)['NG-Grids']['hideForColIds'].trim().length > 0 ? (item.extraProperties as any)['NG-Grids']['hideForColIds'].split(',') : [];
            let showForColIds: string[] = typeof (item.extraProperties as any)['NG-Grids']['showForColIds'] === 'string' && (item.extraProperties as any)['NG-Grids']['showForColIds'].trim().length > 0 ? (item.extraProperties as any)['NG-Grids']['showForColIds'].split(',') : [];
            if ((!column.id && showForColIds.length === 0) || ((hideForColIds.length === 0 || hideForColIds.indexOf(column.id) === -1) &&
                (showForColIds.length === 0 || showForColIds.indexOf(column.id) !== -1))) {
                if ((item.extraProperties as any)['NG-Grids']['isSeparator']) {
                    menuItems.push('separator');
                } else if ((item.extraProperties as any)['NG-Grids']['agGridMenuItem']) {
                    menuItems.push((item.extraProperties as any)['NG-Grids']['agGridMenuItem']);
                } else {
                    menuItems.push({
                        name: item.menuText,
                        icon: item.iconStyleClass ? '<span class="' + item.iconStyleClass + '"></span>' : null,
                        disabled: !item.enabled,
                        checked: item.isSelected,
                        tooltip: item.tooltipText,
                        action: () => {
                            const onCustomMainMenuAction = this.onCustomMainMenuAction();
                            if (onCustomMainMenuAction) {
                                onCustomMainMenuAction(item.itemID, colId);
                            }
                        },
                        subMenu: item.items ? this.createCustomMainMenuItems([], item, column, colId) : null
                    });
                }
            }
        });
        return menuItems;
    }

    abstract getColumn(field: any, columnsModel?: any): any;

    abstract getColumnIndex(field: any): number;

    abstract getColumnFormat(field: any): any;

    abstract getEditingRowIndex(param: any): number;

    abstract isInFindMode(): boolean;

    abstract getValuelist(params: any): any;

    abstract getValuelistForFilter(params: any): any;

    abstract hasValuelistResolvedDisplayData(): boolean;
}

export interface IconConfig {
}

export interface ToolPanelConfig {
}

export interface MainMenuItemsConfig {
}

export interface ColumnsAutoSizingOn {
}

export class DragTransferData {
    constructor(public records: any, public sourceGridName: string, public sourceColumnId: string) {
    }
}

export class JSDNDEvent extends JSEvent {
    targetColumnId!: string;
    sourceColumnId!: string;
    sourceGridName!: string;
}