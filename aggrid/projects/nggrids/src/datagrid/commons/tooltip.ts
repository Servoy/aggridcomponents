import { ITooltipComp, ITooltipParams } from '@ag-grid-community/core';
import DOMPurify from 'dompurify';

export class CustomTooltip implements ITooltipComp {

    eGui: HTMLElement;

    init(params: ITooltipParams) {
        this.eGui = document.createElement('div');
        this.eGui.className = 'tooltip-inner ag-table-' + params.location + '-tooltip'; // ag-table-header-tooltip or ag-table-cell-tooltip
        // tooltip text can come from user controlled data, so remove scripts, event handlers and javascript: urls (styling is kept)
        this.eGui.innerHTML = DOMPurify.sanitize(params.value ?? '');
    }

    getGui(): HTMLElement {
        return this.eGui;
    }
}
