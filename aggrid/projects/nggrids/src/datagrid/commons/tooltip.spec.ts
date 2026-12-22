import { describe, it, expect } from 'vitest';
import { CustomTooltip } from './tooltip';

/**
 * CustomTooltip is a tiny ag-grid ITooltipComp. We assert on OUR DOM-building logic for the
 * header/cell tooltip element and that the tooltip html is sanitized.
 */
describe('CustomTooltip', () => {
    const render = (value: any, location = 'cell'): HTMLElement => {
        const tip = new CustomTooltip();
        tip.init({ location, value } as any);
        return tip.getGui();
    };

    it('builds a header tooltip element with the value as innerHTML', () => {
        const el = render('<b>hi</b>', 'header');
        expect(el.className).toBe('tooltip-inner ag-table-header-tooltip');
        expect(el.innerHTML).toBe('<b>hi</b>');
    });

    it('builds a cell tooltip element with the right class', () => {
        expect(render('text').className).toBe('tooltip-inner ag-table-cell-tooltip');
    });

    it('renders an empty tooltip for null or undefined values', () => {
        expect(render(null).innerHTML).toBe('');
        expect(render(undefined).innerHTML).toBe('');
    });

    it('removes script tags', () => {
        const el = render('a<script>window.__xss = 1</script>b');
        expect(el.querySelector('script')).toBeNull();
        expect(el.textContent).toBe('ab');
    });

    it('removes inline event handlers', () => {
        const el = render('<img src="x" onerror="window.__xss = 1"><b onclick="window.__xss = 1">hi</b>');
        expect(el.innerHTML).not.toContain('onerror');
        expect(el.innerHTML).not.toContain('onclick');
        expect(el.querySelector('b')?.textContent).toBe('hi');
    });

    it('removes javascript: urls', () => {
        const el = render('<a href="javascript:alert(1)">x</a>');
        expect(el.innerHTML).not.toContain('javascript:');
    });

    it('keeps styling', () => {
        const el = render('<span style="color: red" class="my-class">hi</span>');
        const span = el.querySelector('span') as HTMLElement;
        expect(span.style.color).toBe('red');
        expect(span.className).toBe('my-class');
    });
});
