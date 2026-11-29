import {
    afterRenderEffect,
    booleanAttribute,
    ChangeDetectionStrategy,
    Component,
    computed,
    ElementRef,
    inject,
    input,
    output
} from '@angular/core';
import { ChipModule } from 'primeng/chip';

import { ScIconComponent } from '@smartcontact-hub/icons';

import { resolveScComponentIconClass } from '../../core/icons/sc-component-icon-resolver';
import { LabelColor } from '../../core/types/label.types';

@Component({
    selector: 'sc-chip',
    standalone: true,
    imports: [ChipModule, ScIconComponent],
    templateUrl: './sc-chip.component.html',
    styleUrl: './sc-chip.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class ScChipComponent {
    readonly label = input<string | null>(null);

    readonly icon = input<string | null>(null);

    readonly image = input<string | null>(null);

    readonly alt = input<string | null>(null);

    readonly removable = input(false, { transform: booleanAttribute });

    readonly disabled = input(false, { transform: booleanAttribute });

    /**
     * Variante categórica (§4.1): etiqueta con punto + 9 colores del DS. Default
     * `'default'` = wrapper `<p-chip>` (intacto). Es la cara REMOVIBLE del
     * retirado `sc-label-chip` (la read-only vive en `sc-tag variant="label"`).
     */
    readonly variant = input<'default' | 'label'>('default');

    /** Color categórico cuando `variant='label'`. */
    readonly labelColor = input<LabelColor>('gray');

    /** Nombre del botón de quitar, en las dos variantes. El consumidor lo traduce. */
    readonly removeAriaLabel = input('Remove');

    /**
     * El usuario ha quitado la etiqueta. Quitarla de la lista es del consumidor: el componente no
     * se borra solo.
     */
    readonly removed = output<unknown>();

    /** La imagen de la etiqueta no se ha podido cargar. */
    readonly imageError = output<unknown>();

    protected readonly closeIcon = 'close';

    /**
     * El nombre del ✕ en la variante por defecto. `p-chip` lo saca de su texto traducido, no del
     * `removeAriaLabel` que pasan quienes lo usan (Panel, Conversaciones y Numeración especial). Va por su
     * entrada `pt`, que PrimeNG escribe después de su atributo (DD-113).
     */
    protected readonly chipPt = computed(() => ({
        removeIcon: { 'aria-label': this.removeAriaLabel() }
    }));

    protected readonly chipIcon = computed<string | undefined>(() =>
        resolveScComponentIconClass(this.icon())
    );

    /** CSS custom props del color de la etiqueta (consumidas por el SCSS). */
    protected readonly labelVars = computed<Record<string, string>>(() => {
        const c = this.labelColor();

        return {
            '--label-bg': `var(--sc-label-${c}-bg)`,
            '--label-text': `var(--sc-label-${c}-text)`,
            '--label-border': `var(--sc-label-${c}-border)`
        };
    });

    private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

    constructor() {
        /* El ✕ de la variante por defecto es un `<svg role="button" tabindex="0">`, y el icono de PrimeNG 22
         * (`@primeicons/angular`) se marca siempre `aria-hidden="true"`: el tabulador llega a él y el lector de
         * pantalla no dice nada (axe `aria-hidden-focus`, medido en sc-docs el 2026-11-29). Por `pt` no se puede
         * quitar: el icono escribe su atributo después. Se quita una vez pintado; el icono no lo vuelve a escribir
         * porque su valor no cambia. Si PrimeNG lo corrige, esto sobra. */
        afterRenderEffect(() => {
            if (this.variant() !== 'default' || !this.removable()) return;
            this.host.nativeElement.querySelector('[data-pc-section="removeicon"]')?.removeAttribute('aria-hidden');
        });
    }

    protected onLabelRemove(event: MouseEvent): void {
        event.stopPropagation();
        this.removed.emit(event);
    }
}
