import { afterNextRender, Component, computed, DestroyRef, effect, ElementRef, inject, input, model, signal, untracked, viewChild } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { Editor, Extension, type JSONContent, markInputRule, mergeAttributes, Node, nodeInputRule, type Range } from '@tiptap/core';
import { Bold } from '@tiptap/extension-bold';
import { Document } from '@tiptap/extension-document';
import { Italic } from '@tiptap/extension-italic';
import { Paragraph } from '@tiptap/extension-paragraph';
import { Strike } from '@tiptap/extension-strike';
import { Text } from '@tiptap/extension-text';
import { Placeholder, UndoRedo } from '@tiptap/extensions';
import { Slice } from '@tiptap/pm/model';
import { Suggestion, type SuggestionProps } from '@tiptap/suggestion';

import { plano } from '@app/core/formato';
import { aTexto, type Marca, trozos, VARIABLE } from '@app/core/mensaje';

export interface VariableDeMensaje {
  readonly key: string;
  readonly name: string;
  /** Lo que pondría para el cliente de la vista previa. */
  readonly ejemplo?: string;
}
interface Menu {
  readonly opciones: readonly VariableDeMensaje[];
  readonly i: number;
  readonly x: number;
  readonly y: number;
  readonly pon: (v: VariableDeMensaje) => void;
}

type Propuesta = SuggestionProps<VariableDeMensaje, VariableDeMensaje>;

const NOMBRES: Readonly<Record<string, Marca>> = { bold: 'negrita', italic: 'cursiva', strike: 'tachado' };
const BOTONES = [
  { marca: 'bold', nombre: 'Negrita', letra: 'N', clase: 'font-semibold', tecla: 'B' },
  { marca: 'italic', nombre: 'Cursiva', letra: 'K', clase: 'italic', tecla: 'I' },
  { marca: 'strike', nombre: 'Tachado', letra: 'S', clase: 'line-through', tecla: 'Mayús+S' },
] as const;
type NombreDeMarca = (typeof BOTONES)[number]['marca'];

/** Al teclear *así*, _así_ o ~así~, como en WhatsApp, sale ya con su formato. */
const alTeclear = (s: '*' | '_' | '~') => {
  const signo = s === '*' ? '\\*' : s;
  return new RegExp(`(?:^|[^\\p{L}\\p{N}])(${signo}(?=\\S)([^${s}]*[^${s}\\s])${signo})$`, 'u');
};
const MARCAS = [
  Bold.extend({ addInputRules() { return [markInputRule({ find: alTeclear('*'), type: this.type })]; }, addPasteRules: () => [] }),
  Italic.extend({ addInputRules() { return [markInputRule({ find: alTeclear('_'), type: this.type })]; }, addPasteRules: () => [] }),
  Strike.extend({ addInputRules() { return [markInputRule({ find: alTeclear('~'), type: this.type })]; }, addPasteRules: () => [] }),
];

/** Cada línea del texto es un párrafo del editor. */
function aDocumento(texto: string): JSONContent {
  const linea = (l: string): JSONContent[] =>
    trozos(l).flatMap(({ t, marcas }) => {
      const marks = Object.keys(NOMBRES).filter((n) => marcas.includes(NOMBRES[n])).map((type) => ({ type }));
      const salida: JSONContent[] = [];
      let desde = 0;
      for (const m of t.matchAll(VARIABLE)) {
        if (m.index > desde) salida.push({ type: 'text', text: t.slice(desde, m.index), marks });
        salida.push({ type: 'variable', attrs: { clave: m[0] }, marks });
        desde = m.index + m[0].length;
      }
      if (desde < t.length) salida.push({ type: 'text', text: t.slice(desde), marks });
      return salida;
    });
  return { type: 'doc', content: texto.split('\n').map((l) => ({ type: 'paragraph', content: linea(l) })) };
}
const deDocumento = (d: JSONContent): string =>
  (d.content ?? []).map((p) => aTexto((p.content ?? []).map((n) => ({ t: n.type === 'variable' ? String(n.attrs?.['clave']) : (n.text ?? ''), marcas: (n.marks ?? []).map((m) => NOMBRES[m.type]) })))).join('\n');

/**
 * Escribir un mensaje viéndolo como queda: la negrita es negrita y cada variable es una pieza con su nombre, que se
 * mueve o se borra entera. Por fuera entra y sale el texto de siempre, con *negrita* y {variable}.
 */
@Component({
  selector: 'app-redactor',
  imports: [NgIcon, HlmButton],
  host: { class: 'focus-within:border-ring focus-within:ring-ring/50 relative block rounded-xl border transition-[border-color,box-shadow] duration-150 focus-within:ring-3' },
  template: `
    <div class="flex items-center gap-1 border-b p-1.5" role="toolbar" [attr.aria-label]="'Formato de ' + etiqueta().toLowerCase()">
      @for (b of botones; track b.marca) {
        <button hlmBtn variant="ghost" size="icon-sm" type="button" [class.bg-muted]="activas().includes(b.marca)" [attr.aria-pressed]="activas().includes(b.marca)" [attr.aria-label]="b.nombre" [title]="b.nombre + ', Ctrl+' + b.tecla" (pointerdown)="$event.preventDefault()" (click)="marca(b.marca)"><span [class]="b.clase">{{ b.letra }}</span></button>
      }
      <span class="bg-border mx-1 h-5 w-px" aria-hidden="true"></span>
      <button hlmBtn variant="ghost" size="sm" type="button" (pointerdown)="$event.preventDefault()" (click)="pideVariable()"><ng-icon name="lucidePlus" />Variable</button>
      <span class="text-muted-foreground ms-auto me-2 text-xs max-sm:hidden">O escribe &#123;</span>
    </div>
    <div #sitio class="redactor"></div>
    @if (menu(); as m) {
      <div class="bg-popover text-popover-foreground ring-foreground/10 entra absolute z-50 w-80 max-w-[calc(100%-0.5rem)] rounded-lg p-1 text-sm shadow-md ring-1" role="listbox" aria-label="Variables" [style.left.px]="m.x" [style.top.px]="m.y" (pointerdown)="$event.preventDefault()">
        @for (v of m.opciones; track v.key; let i = $index) {
          <button type="button" role="option" tabindex="-1" class="flex w-full items-center justify-between gap-3 rounded-md px-2 py-1.5 text-left" [class.bg-accent]="i === m.i" [attr.aria-selected]="i === m.i" (pointermove)="i !== m.i && menu.set({ opciones: m.opciones, i, x: m.x, y: m.y, pon: m.pon })" (click)="m.pon(v)"><span class="shrink-0">{{ v.name }}</span><span class="text-muted-foreground truncate text-xs">{{ v.ejemplo }}</span></button>
        } @empty { <p class="text-muted-foreground px-2 py-1.5">Ninguna variable se llama así</p> }
      </div>
    }
    <div class="sr-only" aria-live="polite">{{ dicho() }}</div>
  `,
})
export class Redactor {
  readonly texto = model.required<string>();
  readonly variables = input.required<readonly VariableDeMensaje[]>();
  readonly etiqueta = input('Mensaje');
  readonly marcador = input('');
  protected readonly botones = BOTONES;
  protected readonly activas = signal<readonly string[]>([]);
  protected readonly menu = signal<Menu | null>(null);
  readonly eligiendo = computed(() => !!this.menu());
  protected readonly dicho = computed(() => {
    const m = this.menu();
    return m ? (m.opciones[m.i] ? `${m.opciones[m.i].name}, ${m.i + 1} de ${m.opciones.length}. Intro para ponerla` : 'Ninguna variable se llama así') : '';
  });
  private readonly sitio = viewChild.required<ElementRef<HTMLElement>>('sitio');
  private readonly yo = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly editor = signal<Editor | null>(null);
  /** Lo último que salió de aquí: si el texto cambia por fuera (descartar, deshacer, otra plantilla), se vuelve a pintar. */
  private ultimo = '';
  private pedida = false;
  private rango: Range | null = null;

  constructor() {
    afterNextRender(() => this.editor.set(this.monta()));
    inject(DestroyRef).onDestroy(() => this.editor()?.destroy());
    effect(() => {
      const t = this.texto();
      const e = this.editor();
      if (!e || t === this.ultimo) return;
      untracked(() => {
        this.ultimo = t;
        e.chain().setMeta('addToHistory', false).setContent(aDocumento(t), { emitUpdate: false }).run();
      });
    });
  }

  private nombre = (clave: string) => this.variables().find((v) => v.key === clave)?.name;

  private monta(): Editor {
    this.ultimo = this.texto();
    const nombre = this.nombre;
    const variable = Node.create({
      name: 'variable', group: 'inline', inline: true, atom: true, marks: '_',
      addAttributes: () => ({ clave: { default: '', rendered: false, parseHTML: (el: HTMLElement) => el.dataset['variable'] ?? '' } }),
      parseHTML: () => [{ tag: 'span[data-variable]' }],
      addInputRules() { return [nodeInputRule({ find: /(\{[^{}\s]+\})$/, type: this.type, getAttributes: (m) => ({ clave: m[1] }) })]; },
      renderHTML: ({ node, HTMLAttributes }) => {
        const clave = String(node.attrs['clave']);
        return ['span', mergeAttributes(HTMLAttributes, { 'data-variable': clave, title: nombre(clave) ? clave : 'Esta variable no existe', class: nombre(clave) ? '' : 'suelta' }), nombre(clave) ?? clave];
      },
    });
    const teclas = Extension.create({
      name: 'teclas', priority: 1000,
      addKeyboardShortcuts: () => ({
        'Mod-b': () => this.marca('bold'), 'Mod-i': () => this.marca('italic'), 'Mod-Shift-s': () => this.marca('strike'),
        'Shift-Enter': ({ editor }) => editor.commands.splitBlock(),
      }),
    });
    return new Editor({
      element: this.sitio().nativeElement,
      extensions: [Document, Paragraph, Text, ...MARCAS, variable, teclas, UndoRedo, Placeholder.configure({ placeholder: this.marcador() }), this.sugiere()],
      content: aDocumento(this.ultimo),
      editorProps: {
        attributes: { role: 'textbox', 'aria-multiline': 'true', 'aria-label': this.etiqueta(), class: 'min-h-56 p-4 text-sm leading-relaxed outline-none' },
        clipboardTextParser: (t, _c, _p, vista) => Slice.maxOpen(vista.state.schema.nodeFromJSON(aDocumento(t.replace(/\r\n?/g, '\n'))).content),
        clipboardTextSerializer: (trozo) => deDocumento({ content: trozo.content.toJSON() ?? [] }),
      },
      onUpdate: ({ editor }) => {
        this.ultimo = deDocumento(editor.getJSON());
        this.texto.set(this.ultimo);
      },
      onTransaction: ({ editor }) => {
        const xs = BOTONES.filter((b) => editor.isActive(b.marca)).map((b) => b.marca);
        if (xs.join() !== this.activas().join()) this.activas.set(xs);
      },
      onBlur: () => this.menu.set(null),
    });
  }

  /** Una llave abre la lista de variables; se sigue escribiendo para buscar. */
  private sugiere(): Extension {
    const items = ({ query }: { query: string }) => {
      const q = plano(query);
      const empieza = (v: VariableDeMensaje) => plano(`${v.name} ${v.key.slice(1)}`).split(' ').some((p) => p.startsWith(q));
      const xs = this.variables().filter((v) => plano(`${v.name} ${v.key}`).includes(q));
      return [...xs.filter(empieza), ...xs.filter((v) => !empieza(v))];
    };
    const render = () => ({
      onStart: (p: Propuesta) => this.abre(p),
      onUpdate: (p: Propuesta) => this.abre(p),
      onExit: () => this.menu.set(null),
      onKeyDown: ({ event }: { event: KeyboardEvent }) => this.tecla(event),
    });
    return Extension.create({
      name: 'variables',
      addProseMirrorPlugins() {
        return [
          Suggestion<VariableDeMensaje, VariableDeMensaje>({
            editor: this.editor, char: '{', allowedPrefixes: null, items, render,
            command: ({ editor, range, props }) => {
              const sigue = editor.state.doc.resolve(range.to).nodeAfter;
              editor.chain().focus().insertContentAt(range, [{ type: 'variable', attrs: { clave: props.key } }, ...(sigue ? [] : [{ type: 'text', text: ' ' }])]).run();
            },
          }),
        ];
      },
    });
  }
  private abre(p: Propuesta): void {
    const r = p.clientRect?.();
    if (!r) return;
    this.rango = p.range;
    const c = this.yo.getBoundingClientRect();
    this.menu.set({ opciones: p.items, i: 0, x: Math.max(4, Math.min(r.left - c.left, c.width - 324)), y: r.bottom - c.top + 6, pon: (v) => p.command(v) });
  }
  private tecla(e: KeyboardEvent): boolean {
    const m = this.menu();
    if (!m) return false;
    if (e.key === 'Escape') {
      this.menu.set(null);
      // Si la llave la puso el botón, al arrepentirse no se queda en el texto.
      if (this.pedida && this.rango) this.editor()?.chain().deleteRange(this.rango).run();
      this.pedida = false;
      return true;
    }
    if (e.key.length === 1) this.pedida = false;
    if (!m.opciones.length) return false;
    const n = m.opciones.length;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') this.menu.set({ ...m, i: (m.i + (e.key === 'ArrowDown' ? 1 : n - 1)) % n });
    else if (e.key === 'Enter' || e.key === 'Tab') m.pon(m.opciones[m.i]);
    else return false;
    return true;
  }
  protected pideVariable(): void {
    const e = this.editor();
    if (!e) return;
    this.pedida = true;
    const { $from } = e.state.selection;
    const antes = $from.parent.textBetween(Math.max(0, $from.parentOffset - 1), $from.parentOffset);
    e.chain().focus().insertContent(/[\p{L}\d.,;:!?)}]/u.test(antes) ? ' {' : '{').run();
  }

  /** El formato va por palabras enteras: a media palabra, WhatsApp enseñaría los asteriscos. */
  protected marca(cual: NombreDeMarca): boolean {
    const e = this.editor();
    if (!e) return false;
    const { $from, $to } = e.state.selection;
    const letra = /[\p{L}\p{N}]/u;
    const de = (en: typeof $from, i: number) => (i < 0 || i >= en.parent.content.size ? '' : en.parent.textBetween(i, i + 1, '', ' '));
    let a = $from.parentOffset;
    let z = $to.parentOffset;
    const dentro = e.state.selection.empty ? letra.test(de($from, a - 1)) && letra.test(de($from, a)) : true;
    if (dentro) {
      if (letra.test(de($from, a))) while (letra.test(de($from, a - 1))) a--;
      if (letra.test(de($to, z - 1))) while (letra.test(de($to, z))) z++;
    }
    const donde = e.state.selection.from;
    const orden = e.chain().focus().setTextSelection({ from: $from.start() + a, to: $to.start() + z }).toggleMark(cual);
    return (e.state.selection.empty && dentro ? orden.setTextSelection(donde) : orden).run();
  }
}
