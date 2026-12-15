import { inject, Injectable } from '@angular/core';

import { ResultadoAccionService } from './resultado-accion.service';

const XLSX_MIME =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export interface XlsxExportOptions {
  /** Header row labels (already translated). */
  readonly headers: readonly string[];
  /** Data rows in the same column order as `headers`. */
  readonly rows: readonly (readonly (string | number)[])[];
  /** Sheet name shown in Excel's tab. */
  readonly sheetName: string;
  /** File-name prefix; the date is appended in `_YYYY-MM-DD` form. */
  readonly filePrefix: string;
  /** El toast al terminar la descarga, ya traducido y con su cifra («5 agentes exportados a Excel», DD-284). */
  readonly resultado?: string;
}

/** Lo que pide exportar una lista (DD-284): las filas en el orden de la tabla y las columnas que se ven, en su orden. */
export interface PeticionDeExportar<T> {
  readonly filas: readonly T[];
  /** Los `field` de las columnas a la vista, de izquierda a derecha. */
  readonly columnas: readonly string[];
}

/** Una columna de la hoja: su cabecera y lo que escribe cada fila. */
export interface CeldaExportada<T> {
  readonly cabecera: string;
  readonly valor: (fila: T) => string | number;
}

/**
 * Cómo sale en el Excel cada columna de una tabla, por su `field`. Una columna puede dar varias de la hoja (la extensión
 * de un agente, su número y su tipo, que la celda dice con el icono); una que no está aquí no sale (una acción, un
 * secreto).
 */
export type CeldasExportadas<T> = Readonly<Record<string, readonly CeldaExportada<T>[]>>;

/** La hoja como se ve la tabla (DD-284): las columnas a la vista en su orden y las filas en el de la tabla. */
export function hojaComoSeVe<T>(
  peticion: PeticionDeExportar<T>,
  celdas: CeldasExportadas<T>,
): Pick<XlsxExportOptions, 'headers' | 'rows'> {
  const hoja = peticion.columnas.flatMap((campo) => celdas[campo] ?? []);
  return {
    headers: hoja.map((c) => c.cabecera),
    rows: peticion.filas.map((fila) => hoja.map((c) => c.valor(fila))),
  };
}

/**
 * Shared XLSX export service. Builds a styled worksheet (bold grey header row,
 * auto-fit column widths), triggers a timestamped download and tells it with a toast (DD-284, que enmienda DD-274 §2).
 */
@Injectable({ providedIn: 'root' })
export class XlsxExportService {
  private readonly resultadoAccion = inject(ResultadoAccionService);

  /** API pública síncrona; el trabajo real (con `exceljs` diferido) corre en `run`. */
  export(options: XlsxExportOptions): void {
    void this.run(options);
  }

  private async run(options: XlsxExportOptions): Promise<void> {
    const { headers, rows, sheetName, filePrefix, resultado } = options;

    // Carga diferida: `exceljs` vive en su propio chunk, descargado solo al
    // exportar — fuera del bundle inicial. Es CommonJS: bajo la interop del
    // bundler los exports cuelgan de `.default`, no del namespace.
    const { default: ExcelJS } = await import('exceljs');

    const workbook = new ExcelJS.Workbook();
    const ws = workbook.addWorksheet(sheetName);

    ws.addRow([...headers]);
    for (const row of rows) ws.addRow([...row]);

    headers.forEach((header, columnIndex) => {
      let max = header.length;
      for (const row of rows) {
        const len = String(row[columnIndex] ?? '').length;
        if (len > max) max = len;
      }
      ws.getColumn(columnIndex + 1).width = Math.min(max + 2, 50);
    });

    ws.getRow(1).eachCell((cell) => {
      cell.font = { bold: true, size: 11 };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFF3F4F6' },
      };
      cell.alignment = { horizontal: 'left', vertical: 'middle' };
      cell.border = { bottom: { style: 'thin', color: { argb: 'FFD1D5DB' } } };
    });

    const buffer = await workbook.xlsx.writeBuffer();
    const dateStr = new Date().toISOString().slice(0, 10);
    const blob = new Blob([buffer], { type: XLSX_MIME });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${filePrefix}_${dateStr}.xlsx`;
    link.click();
    URL.revokeObjectURL(url);

    // El resultado, en un toast, como el de crear, guardar o eliminar (DD-211 §5, DD-284).
    if (resultado) this.resultadoAccion.contar(resultado);
  }
}
