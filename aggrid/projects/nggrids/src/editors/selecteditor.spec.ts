import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SelectEditor } from './selecteditor';

describe('SelectEditor - commit on selection (SVY-21908)', () => {
    let fixture: ComponentFixture<SelectEditor>;
    let component: SelectEditor;
    let stopEditing: jasmine.Spy;
    let select: HTMLSelectElement;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            declarations: [SelectEditor]
        }).compileComponents();

        stopEditing = jasmine.createSpy('stopEditing');
        const ngGrid = {
            getValuelist: () => [
                { realValue: 'a', displayValue: 'A' },
                { realValue: 'b', displayValue: 'B' }
            ],
            hasValuelistResolvedDisplayData: () => false,
            editNextCellOnEnter: () => false
        };
        const params: any = {
            value: null,
            context: { componentParent: ngGrid },
            stopEditing
        };

        fixture = TestBed.createComponent(SelectEditor);
        component = fixture.componentInstance;
        component.agInit(params);
        fixture.detectChanges();
        // the options and the change listener are added once the valuelist promise is resolved
        await component.valuelistValuesDefer.promise;
        await Promise.resolve();
        select = fixture.nativeElement.querySelector('select');
    });

    function key(type: string, keyCode: number) {
        const e = new KeyboardEvent(type, { bubbles: true });
        Object.defineProperty(e, 'keyCode', { value: keyCode });
        select.dispatchEvent(e);
    }

    it('stops editing once when an option is picked', () => {
        select.value = 'b';
        select.dispatchEvent(new Event('change'));

        expect(stopEditing).toHaveBeenCalledTimes(1);
    });

    it('does not stop editing on a change caused by an arrow key', () => {
        key('keydown', 40);
        select.value = 'b';
        select.dispatchEvent(new Event('change'));
        key('keyup', 40);

        expect(stopEditing).not.toHaveBeenCalled();
    });

    it('stops editing again on a pick after the arrow key was released', () => {
        key('keydown', 38);
        key('keyup', 38);
        select.value = 'b';
        select.dispatchEvent(new Event('change'));

        expect(stopEditing).toHaveBeenCalledTimes(1);
    });
});
