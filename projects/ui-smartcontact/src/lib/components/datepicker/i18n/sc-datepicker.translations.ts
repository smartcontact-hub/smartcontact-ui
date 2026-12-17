/**
 * Copy fijo del componente, colocado (convención del DS: los componentes con texto propio registran SOLO su
 * diccionario). Aquí vive el rótulo del botón que vacía la fecha en el pie con atajos, y el nombre del grupo de atajos: sin un defecto en el idioma de la app, un lector de pantalla
 * anuncia el texto en otro idioma cuando el consumidor no pasa el suyo. Y cómo escribir una hora, que se enseña cuando lo
 * escrito en el campo de solo hora no lo es (DD-278).
 */
import type { TranslationObject } from '@ngx-translate/core';

export const SC_DATEPICKER_TRANSLATIONS: Record<string, TranslationObject> = {
  en: {
    sc: {
      datepicker: {
        clear: 'Clear',
        presets: 'Shortcuts',
        time_format: 'Type the time like 08:30',
      },
    },
  },
  es: {
    sc: {
      datepicker: {
        clear: 'Limpiar',
        presets: 'Atajos',
        time_format: 'Escribe la hora como 08:30',
      },
    },
  },
  fr: {
    sc: {
      datepicker: {
        clear: 'Effacer',
        presets: 'Raccourcis',
        time_format: "Saisissez l'heure comme 08:30",
      },
    },
  },
  pt: {
    sc: {
      datepicker: {
        clear: 'Limpar',
        presets: 'Atalhos',
        time_format: 'Escreva a hora como 08:30',
      },
    },
  },
};
