import { NgClass } from '@angular/common';
import { booleanAttribute, Component, computed, effect, input } from '@angular/core';

import { ScIconTalla } from '../../icons/sc-icon-sizes';
import { resolveScIconGlyph, resolveScIconName, ScIconName, ScIconSize, ScIconWeight } from '../../icons/sc-icon.types';

/** Los tonos de `sc-icon`: cada uno es un token `--sc-icon-*`. */
export type ScIconTono = 'default' | 'subtle' | 'accent' | 'info' | 'success' | 'warning' | 'error' | 'disabled';

@Component({
    selector: 'sc-icon',
    imports: [NgClass],
    templateUrl: './sc-icon.component.html',
    styleUrls: ['./sc-icon.component.scss'],
})
export class ScIconComponent {
    readonly name = input<ScIconName | string | null>(null);

    /**
     * La CAJA del icono (DD-286, DD-287): tokenizada ('sm'|'md'|'lg'), numérica en px (px de diseño del Kit, p. ej.
     * SC_ICON_SIZE_DEFAULT = 14) o 'inherit'. El numérico aplica font-size inline. El dibujo viene ajustado a esa caja
     * desde la fuente, también con más peso: ni grado ni tamaño óptico que elegir.
     *
     * 'inherit' (DD-24) → el icono *companion* hereda el font-size de su
     * componente (`font-size: 1em`): icono y texto riman por fuente y escalan
     * juntos en sm/lg. Es el default semántico de los iconos junto a texto
     * dentro de un control (button/input/search/chip/tag/menu…); el size
     * pinneado queda como escape hatch e iconos sueltos/decorativos.
     *
     * El número solo admite las tallas de la escala (`ScIconTalla`, DD-200): una intermedia (13, 15, 24) no compila.
     */
    readonly size = input<ScIconSize | ScIconTalla | 'inherit'>('md');

    readonly filled = input(false, { transform: booleanAttribute });

    /**
     * El peso del texto al que acompaña (DD-189, DD-130 §6): 400, 500 o 600. Va como `font-weight` al eje de la
     * fuente, que viene ajustada a la caja en los tres (DD-287). Fuera de ese tramo se pinta el extremo más cercano.
     */
    readonly weight = input<ScIconWeight>(400);

    /** @deprecated La fuente del DS fija el grado (DD-287): no cambia nada. Se quita en 2.0.0. */
    readonly grade = input<-25 | 0 | 200>(0);

    /** @deprecated La fuente del DS fija el tamaño óptico (DD-287): no cambia nada. Se quita en 2.0.0. */
    readonly opticalSize = input<20 | 24 | 40 | 48>(24);

    readonly ariaLabel = input<string | null>(null);

    /**
     * El color con significado, solo desde los tokens `--sc-icon-*` (DD-200). `default` sigue al texto
     * (`currentColor`). Un tono no basta para decir un estado: va con su forma (`check_circle`, `warning`, `error`,
     * `info`) y con texto.
     */
    readonly tone = input<ScIconTono>('default');

    /** Gira el glifo en bucle (spinner). Respeta prefers-reduced-motion. */
    readonly spin = input(false, { transform: booleanAttribute });

    protected readonly numericSize = computed<number | null>(() => {
        const size = this.size();

        return typeof size === 'number' ? size : null;
    });

    protected readonly glyph = computed(() => resolveScIconGlyph(this.name()));

    constructor() {
        // Un nombre que no existe se pinta como palabra (la ligadura no casa): en desarrollo, que se note. Con
        // `ngDevMode` (y no `isDevMode()`) el compilador borra el aviso en producción, y con él el mapa de nombres
        // que consulta `resolveScIconName`.
        if (typeof ngDevMode === 'undefined' || ngDevMode) {
            effect(() => {
                const nombre = this.name()?.trim();
                if (nombre && !resolveScIconName(nombre)) {
                    console.warn(`sc-icon: «${nombre}» no es un icono de Material ni un alias del DS (DD-200).`);
                }
            });
        }
    }

    protected readonly ariaHidden = computed<'true' | null>(() => (this.ariaLabel() ? null : 'true'));

    protected readonly iconRole = computed<'img' | null>(() => (this.ariaLabel() ? 'img' : null));

    protected readonly iconClasses = computed<Record<string, boolean>>(() => {
        const size = this.size();

        return {
            'sc-icon--sm': size === 'sm',
            'sc-icon--md': size === 'md',
            'sc-icon--lg': size === 'lg',
            'sc-icon--inherit': size === 'inherit',
            'sc-icon--spin': this.spin(),
            'sc-icon--filled': this.filled(),
            [`sc-icon--tono-${this.tone()}`]: this.tone() !== 'default',
            [`sc-icon--weight-${Math.min(600, Math.max(400, this.weight()))}`]: true
        };
    });
}
