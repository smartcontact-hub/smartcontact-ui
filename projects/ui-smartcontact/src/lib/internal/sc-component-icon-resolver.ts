import { resolveScIconGlyph } from '@smartcontact-hub/icons';

import type { ScButtonIconSize } from '@smartcontact-hub/components/core';

// Los alias del DS (`trash` → `delete`) y los nombres heredados de PrimeIcons (`pi pi-trash`) viven en UN sitio: el
// paquete de iconos (DD-200). Aquí había una copia de los dos mapas, idéntica el día que se quitó y sin nada que la
// atara a la otra.

type ScComponentIconOptions = {
    filled?: boolean;
    size?: ScButtonIconSize | null;
};

function supportsScIconFontOptions(iconClass: string): boolean {
    return iconClass.split(/\s+/).includes('sc-icon-font');
}

function appendScComponentIconOptions(iconClass: string, options: ScComponentIconOptions): string {
    if (!supportsScIconFontOptions(iconClass)) {
        return iconClass;
    }

    const iconClasses = [iconClass];

    if (options.size) {
        iconClasses.push(`sc-icon-font--${options.size}`);
    }

    if (options.filled) {
        iconClasses.push('sc-icon-font--filled');
    }

    return iconClasses.join(' ');
}

export function resolveScComponentIconClass(
    icon: string | null | undefined,
    options: ScComponentIconOptions = {}
): string | undefined {
    const normalizedIcon = icon?.trim();

    if (!normalizedIcon) {
        return undefined;
    }

    // El nombre del icono: los alias y los PrimeIcons heredados se traducen; lo demás, igual. Sin consultar el mapa de
    // los 4.250 nombres, que así no viaja en la carga inicial (ver `resolveScIconGlyph`).
    const iconName = resolveScIconGlyph(normalizedIcon);

    // Una clase ya armada (`sc-icon-font sc-icon-font--x`, `pi pi-x` sin traducción) pasa tal cual. Ningún nombre de
    // icono lleva espacios: con espacios, solo un PrimeIcons heredado se traduce.
    if (normalizedIcon.includes(' ') && iconName === normalizedIcon) {
        return appendScComponentIconOptions(normalizedIcon, options);
    }

    return appendScComponentIconOptions(`sc-icon-font sc-icon-font--${iconName}`, options);
}
