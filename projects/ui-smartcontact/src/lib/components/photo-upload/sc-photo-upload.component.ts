import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { TranslateModule, TranslateService } from '@ngx-translate/core';

import { SC_ICON_SIZE_3XL, SC_ICON_SIZE_LG, ScIconComponent } from '@smartcontact-hub/icons';

import { AvatarIllustrationPool, buildIllustrationSrc } from '@smartcontact-hub/components/core';
import { SC_PHOTO_UPLOAD_TRANSLATIONS } from './i18n/sc-photo-upload.translations';
import { TooltipModule } from 'primeng/tooltip';
import { registerScTranslations } from '@smartcontact-hub/components/internal';

const MAX_BYTES = 800 * 1024;
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/gif'];
let photoUploadIdCounter = 0;

/**
 * Selector de foto de entidad. **Bespoke as-is** (decisión §10): input file
 * nativo + `FileReader` (no `p-fileupload`) — 1:1 con el origen. Preview circular
 * con overlay de cámara en hover; sin foto cae al **fallback de ilustración**
 * (§4.2) por hash del nombre, usando el helper compartido
 * `buildIllustrationSrc` (misma fuente que `sc-avatar`).
 *
 * Una foto rechazada (tipo o tamaño) se dice en la línea de la ayuda, en rojo, y se queda hasta que se elige
 * otra o se quita la que hay (DD-191: lo de un control, a su lado; un error no se cierra solo). Antes era un
 * toast abajo a la derecha que se iba a los 3,5 s, lejos de la foto. i18n colocado en `sc.photoUpload.*`.
 * Iconos vía `@smartcontact-hub/icons` (§4.6).
 */
@Component({
  selector: 'sc-photo-upload',
  standalone: true,
  imports: [TooltipModule, ScIconComponent, TranslateModule],
  templateUrl: './sc-photo-upload.component.html',
  styleUrl: './sc-photo-upload.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ScPhotoUploadComponent {
  private readonly translate = inject(TranslateService);

  /** La foto actual, o `null` si no hay. Sin ella se pinta una ilustración de reserva. */
  readonly photo = input<string | null | undefined>(null);
  /**
   * Nombre de la persona. Se usa para elegir SIEMPRE la misma ilustración de reserva para la misma
   * persona, en vez de una al azar.
   */
  readonly name = input<string | null | undefined>(null);
  /** Override del aria-label cuando hay foto; default colocado `…changePhoto`. */
  readonly ariaLabel = input<string | null>(null);
  /** Talla del control: `md` o `sm`. */
  readonly size = input<'md' | 'sm'>('md');
  /** De qué repertorio sale la ilustración de reserva. */
  readonly illustrationPool = input<AvatarIllustrationPool>('illustrated');
  /** Carpeta de la que se sirven esas ilustraciones. */
  readonly illustrationBase = input<string>('assets/avatars');

  /** El usuario ha elegido otra foto, o la ha quitado (`null`). */
  readonly photoChange = output<string | null>();

  protected readonly cameraIcon = 'photo_camera';
  protected readonly placeholderIcon = 'manage_accounts';
  protected readonly iconSize3xl = SC_ICON_SIZE_3XL;
  protected readonly iconSizeLg = SC_ICON_SIZE_LG;
  protected readonly hovering = signal(false);
  /** Clave del porqué de la última foto rechazada; sin ella, la línea dice la ayuda. */
  protected readonly errorKey = signal<string | null>(null);
  protected readonly hintId = `sc-photo-upload-hint-${++photoUploadIdCounter}`;

  private readonly fileInput = viewChild.required<ElementRef<HTMLInputElement>>('fileInput');

  constructor() {
    // Copy fijo colocado: registra solo el diccionario del componente.
    registerScTranslations(this.translate, SC_PHOTO_UPLOAD_TRANSLATIONS);
  }

  protected illustrationSrc(name: string): string {
    return buildIllustrationSrc(name, this.illustrationPool(), this.illustrationBase());
  }

  protected openPicker(): void {
    this.fileInput().nativeElement.click();
  }

  protected onFileChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    if (!ALLOWED_TYPES.includes(file.type)) {
      this.errorKey.set('sc.photoUpload.invalidType');
      return;
    }
    if (file.size > MAX_BYTES) {
      this.errorKey.set('sc.photoUpload.tooLarge');
      return;
    }
    this.errorKey.set(null);

    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result === 'string') this.photoChange.emit(result);
    };
    reader.readAsDataURL(file);
  }

  protected onRemove(): void {
    this.errorKey.set(null);
    this.photoChange.emit(null);
  }
}
