import { ChangeDetectionStrategy, Component, Inject, DOCUMENT } from '@angular/core';
import { EditorDirective } from './editor';
import { ICellEditorParams } from 'ag-grid-community';

import { Deferred } from '@servoy/public';

@Component({
    selector: 'aggrid-selecteditor',
    template: `
        <div class="ag-cell-edit-input">
            <select class="ag-cell-edit-input" #element></select>
        </div>
    `,
    host: {
        'style': 'width: 100%; height: 100%;',
        '(keydown)': 'onKeyDown($event)',
        '(keyup)': 'onKeyUp($event)',
        '(mousedown)': 'onMouseDown($event)'
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
    standalone: true
})
export class SelectEditor extends EditorDirective {

    valuelistValuesDefer!: Deferred<any>;

    constructor(@Inject(DOCUMENT) private doc: Document) {
        super();
    }

    // true while an arrow key is held down; browsers fire 'change' on a closed select when browsing with the arrows,
    // that must not commit the (intermediate) value and close the editor
    private arrowKeyDown = false;

    onKeyUp(e: KeyboardEvent) {
        if (e.keyCode === 38 || e.keyCode === 40) {
            this.arrowKeyDown = false;
        }
    }

    onKeyDown(e: KeyboardEvent) {
        if (e.keyCode === 38 || e.keyCode === 40) {
            this.arrowKeyDown = true;
        }
        const isNavigationKey = e.keyCode === 38 || e.keyCode === 40 || e.keyCode === 13;
        if (isNavigationKey) {
            if(this.ngGrid.editNextCellOnEnter() && e.keyCode === 13) {
                this.ngGrid.agGrid()!.api.tabToNextCell();
                e.preventDefault();
            }
            e.stopPropagation();
        }
    }

    onMouseDown(e: MouseEvent) {
        e.stopPropagation();
    }

    agInit(params: ICellEditorParams): void {
        super.agInit(params);

        let vl = this.ngGrid.getValuelist(params);
        if (vl) {
            this.valuelistValuesDefer = new Deferred();
            if(this.ngGrid.hasValuelistResolvedDisplayData()) {
                vl.filterList('').subscribe((valuelistValues: any) => {
                    let hasRealValues = false;
                    for (const item of valuelistValues) {
                        if (item.realValue !== item.displayValue) {
                            hasRealValues = true;
                            break;
                        }
                    }

                    if(hasRealValues && params.value && (params.value['realValue'] === undefined)) {
                        let rv = this.initialValue;
                        let rvFound = false;
                        for (const item of valuelistValues) {
                            if (item.displayValue === this.initialValue) {
                                rv = item.realValue;
                                rvFound = true;
                                break;
                            }
                        }
                        if(!rvFound) {
                            vl = this.ngGrid.getValuelist(params);
                            vl!.filterList(params.value).subscribe((valuelistWithInitialValue: any) => {
                                for (const item of valuelistWithInitialValue) {
                                    if (item.displayValue === this.initialValue) {
                                        rv = item.realValue;
                                        break;
                                    }
                                }
                                params.node!['data'][params.column!.getColDef()['field']!] = {realValue: rv, displayValue: this.initialValue};
                                let newValuelistValues = valuelistValues.slice();
                                newValuelistValues.push({realValue: rv, displayValue: this.initialValue});
                                this.valuelistValuesDefer.resolve({valuelist: newValuelistValues, value: this.initialValue});
                            });
                        } else {
                            params.node!['data'][params.column!.getColDef()['field']!] = {realValue: rv, displayValue: this.initialValue};
                            this.valuelistValuesDefer.resolve({valuelist: valuelistValues, value: this.initialValue});
                        }
                    } else {
                        this.valuelistValuesDefer.resolve({valuelist: valuelistValues, value: this.initialValue});
                    }
                });
            } else {
                this.valuelistValuesDefer.resolve({valuelist: vl, value: this.initialValue});
            }
        }
    }

    createSelectOptions(valuelistValues: any[], selectedValue: any) {
        valuelistValues.forEach((value: any) => {
            const option = this.doc.createElement('option');
            option.value = value.realValue == null ? '_SERVOY_NULL' : value.realValue;
            option.text = value.displayValue;
            if (selectedValue != null && selectedValue.toString() === value.displayValue) {
                option.selected = true;
            }
            this.elementRef()!.nativeElement.appendChild(option);
        });
    }

    ngAfterViewInit(): void {
        if(this.valuelistValuesDefer) {
            this.valuelistValuesDefer.promise.then((r) => {
                this.createSelectOptions(r.valuelist, r.value);
                // commit as soon as the user picks an option, so the value reaches the server
                // before any click on a component outside the grid (does not depend on focus loss)
                this.elementRef()!.nativeElement.addEventListener('change', () => {
                    // arrow key browsing does not commit; the value is committed on Enter, Tab or focus loss
                    if (!this.arrowKeyDown) {
                        this.params.stopEditing();
                    }
                });
                setTimeout(() => {
                    this.elementRef()!.nativeElement.focus();
                    try {
                        this.elementRef()!.nativeElement.showPicker();
                    } catch(e) {
                    }
                }, 0);
            });
        }
    }
    getValue(): any {
        let displayValue = this.elementRef()!.nativeElement.selectedIndex > -1 ? this.elementRef()!.nativeElement.options[this.elementRef()!.nativeElement.selectedIndex].text : '';
        const elementRef = this.elementRef()!;
        const realValue = elementRef.nativeElement.value === '_SERVOY_NULL' ? null : elementRef.nativeElement.value;
        return displayValue !== realValue ? { displayValue, realValue } : realValue;
    }
}
