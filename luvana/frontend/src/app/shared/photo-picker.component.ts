import { Component, EventEmitter, OnDestroy, Output, signal } from '@angular/core';

const MAX_SIDE = 1080;
const MIN_SIDE = 300;

/** Lets the user pick a photo and shrinks it in the browser to a JPEG of at most 1080px. */
@Component({
  selector: 'app-photo-picker',
  standalone: true,
  template: `
    <div class="picker">
      @if (previewUrl(); as src) {
        <img class="pv" [src]="src" alt="Preview of your photo" />
      } @else {
        <div class="pv none">No new photo chosen</div>
      }
      <label class="btn btn-ghost small pick">
        {{ previewUrl() ? 'Choose a different photo' : 'Choose a photo' }}
        <input type="file" accept="image/*" (change)="onFile($event)" hidden />
      </label>
      @if (busy()) {
        <p class="hint">Preparing your photo…</p>
      }
      @if (error()) {
        <p class="error" role="alert">{{ error() }}</p>
      }
    </div>
  `,
  styles: [
    `
      .picker {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 12px;
        padding: 6px 0 4px;
      }
      .pv {
        width: 100%;
        max-width: 280px;
        aspect-ratio: 4 / 5;
        border-radius: 22px;
        object-fit: cover;
        background: var(--sky-200);
      }
      .pv.none {
        display: grid;
        place-items: center;
        color: var(--navy-600);
        font-size: 0.9rem;
        text-align: center;
        padding: 12px;
      }
      .pick {
        color: var(--navy-800);
        border-color: var(--navy-700);
        cursor: pointer;
      }
      .hint {
        margin: 0;
        font-size: 0.85rem;
        color: var(--navy-600);
      }
    `,
  ],
})
export class PhotoPickerComponent implements OnDestroy {
  @Output() picked = new EventEmitter<Blob | null>();

  readonly previewUrl = signal<string | null>(null);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);

  async onFile(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) {
      return;
    }
    this.error.set(null);
    if (!file.type.startsWith('image/')) {
      this.error.set('Please choose an image file.');
      return;
    }
    this.busy.set(true);
    try {
      const blob = await this.shrink(file);
      this.revoke();
      this.previewUrl.set(URL.createObjectURL(blob));
      this.picked.emit(blob);
    } catch (e) {
      this.picked.emit(null);
      this.error.set(e instanceof Error ? e.message : "We couldn't read that photo. Try a different one.");
    } finally {
      this.busy.set(false);
    }
  }

  ngOnDestroy(): void {
    this.revoke();
  }

  /** Clears the chosen preview (used after the photo has been saved). */
  reset(): void {
    this.revoke();
    this.error.set(null);
    this.picked.emit(null);
  }

  private async shrink(file: File): Promise<Blob> {
    let bitmap: ImageBitmap;
    try {
      bitmap = await createImageBitmap(file);
    } catch {
      throw new Error("We couldn't read that photo. Try a JPG, PNG or WebP image.");
    }
    if (Math.min(bitmap.width, bitmap.height) < MIN_SIDE) {
      bitmap.close();
      throw new Error(`That photo is too small. Please use one at least ${MIN_SIDE}px wide and tall.`);
    }
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const width = Math.round(bitmap.width * scale);
    const height = Math.round(bitmap.height * scale);

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      bitmap.close();
      throw new Error("Your browser couldn't process that photo.");
    }
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();

    return new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error("We couldn't prepare that photo."))),
        'image/jpeg',
        0.85,
      );
    });
  }

  private revoke(): void {
    const url = this.previewUrl();
    if (url) {
      URL.revokeObjectURL(url);
    }
    this.previewUrl.set(null);
  }
}
