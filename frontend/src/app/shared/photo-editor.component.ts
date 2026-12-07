import { Component, ElementRef, EventEmitter, Output, ViewChild, signal } from '@angular/core';

const FRAME_W = 560; // the preview is drawn at 560 x 700 and shown smaller on screen
const FRAME_H = 700;
const OUT_W = 1080; // saved photo size (4:5)
const OUT_H = 1350;
const MIN_SIDE = 300;
const MAX_ZOOM = 4;

/**
 * Pick a photo, then drag it to position it and use the slider to zoom in or out.
 * Whatever is inside the frame is what gets saved (a 4:5 JPEG).
 */
@Component({
  selector: 'app-photo-editor',
  standalone: true,
  template: `
    <div class="editor">
      <label class="btn btn-ghost small pick">
        {{ hasImage() ? 'Choose a different photo' : 'Choose a photo' }}
        <input type="file" accept="image/*" (change)="onFile($event)" hidden />
      </label>

      @if (busy()) {
        <p class="hint">Preparing your photo…</p>
      }
      @if (error()) {
        <p class="error" role="alert">{{ error() }}</p>
      }

      @if (hasImage()) {
        <canvas
          #canvas
          class="frame"
          [width]="W"
          [height]="H"
          (pointerdown)="onDown($event)"
          (pointermove)="onMove($event)"
          (pointerup)="onUp($event)"
          (pointercancel)="onUp($event)"
          (wheel)="onWheel($event)"
          aria-label="Photo preview. Drag to move it."
        ></canvas>
        <div class="zoom">
          <span aria-hidden="true">–</span>
          <input
            type="range"
            min="1"
            [max]="maxZoom"
            step="0.01"
            [value]="zoom()"
            (input)="onZoom($event)"
            aria-label="Zoom"
          />
          <span aria-hidden="true">+</span>
        </div>
        <p class="hint">Drag to move · Slide to zoom</p>
      }
    </div>
  `,
  styles: [
    `
      .editor {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 10px;
      }
      .pick {
        color: var(--navy-800);
        border-color: var(--navy-700);
        cursor: pointer;
      }
      .frame {
        width: 100%;
        max-width: 280px;
        aspect-ratio: 4 / 5;
        border-radius: 22px;
        background: var(--sky-200);
        touch-action: none;
        cursor: grab;
      }
      .zoom {
        display: flex;
        align-items: center;
        gap: 10px;
        width: 100%;
        max-width: 280px;
        color: var(--navy-800);
        font-weight: 700;
      }
      .zoom input {
        flex: 1;
        accent-color: var(--navy-700);
      }
      .hint {
        margin: 0;
        font-size: 0.85rem;
        color: var(--navy-600);
      }
    `,
  ],
})
export class PhotoEditorComponent {
  @Output() picked = new EventEmitter<Blob | null>();
  @ViewChild('canvas') canvas?: ElementRef<HTMLCanvasElement>;

  readonly W = FRAME_W;
  readonly H = FRAME_H;
  readonly maxZoom = MAX_ZOOM;
  readonly hasImage = signal(false);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly zoom = signal(1);

  private img: ImageBitmap | null = null;
  private cx = 0; // the point of the picture that sits in the middle of the frame
  private cy = 0;
  private dragging = false;
  private lastX = 0;
  private lastY = 0;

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
      this.img?.close();
      this.img = bitmap;
      this.cx = bitmap.width / 2;
      this.cy = bitmap.height / 2;
      this.zoom.set(1);
      this.hasImage.set(true);
      setTimeout(() => {
        this.draw();
        this.emit();
      });
    } catch (e) {
      this.picked.emit(null);
      this.error.set(e instanceof Error ? e.message : "We couldn't read that photo. Try a different one.");
    } finally {
      this.busy.set(false);
    }
  }

  /** Clears the chosen picture (after saving, or when switching to another slot). */
  reset(): void {
    this.img?.close();
    this.img = null;
    this.hasImage.set(false);
    this.error.set(null);
    this.zoom.set(1);
  }

  onZoom(e: Event): void {
    this.zoom.set(Number((e.target as HTMLInputElement).value));
    this.clamp();
    this.draw();
    this.emit();
  }

  onWheel(e: WheelEvent): void {
    e.preventDefault();
    const next = Math.min(MAX_ZOOM, Math.max(1, this.zoom() - e.deltaY / 500));
    this.zoom.set(next);
    this.clamp();
    this.draw();
    this.emit();
  }

  onDown(e: PointerEvent): void {
    this.dragging = true;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }

  onMove(e: PointerEvent): void {
    if (!this.dragging || !this.img) {
      return;
    }
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const toFrame = FRAME_W / rect.width; // screen pixels -> frame pixels
    const scale = this.scale();
    this.cx -= ((e.clientX - this.lastX) * toFrame) / scale;
    this.cy -= ((e.clientY - this.lastY) * toFrame) / scale;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
    this.clamp();
    this.draw();
  }

  onUp(e: PointerEvent): void {
    if (this.dragging) {
      this.dragging = false;
      this.emit();
    }
  }

  /** How much the picture is enlarged so that it always fills the frame, times the zoom slider. */
  private scale(): number {
    const img = this.img!;
    return Math.max(FRAME_W / img.width, FRAME_H / img.height) * this.zoom();
  }

  /** Keeps the picture covering the whole frame (no empty edges). */
  private clamp(): void {
    if (!this.img) {
      return;
    }
    const s = this.scale();
    const halfW = FRAME_W / 2 / s;
    const halfH = FRAME_H / 2 / s;
    this.cx = Math.min(this.img.width - halfW, Math.max(halfW, this.cx));
    this.cy = Math.min(this.img.height - halfH, Math.max(halfH, this.cy));
  }

  private paint(ctx: CanvasRenderingContext2D, width: number, height: number): void {
    const img = this.img!;
    const s = this.scale() * (width / FRAME_W);
    ctx.fillStyle = '#d6e9ff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, width / 2 - this.cx * s, height / 2 - this.cy * s, img.width * s, img.height * s);
  }

  private draw(): void {
    const el = this.canvas?.nativeElement;
    const ctx = el?.getContext('2d');
    if (!el || !ctx || !this.img) {
      return;
    }
    this.paint(ctx, FRAME_W, FRAME_H);
  }

  /** Renders what is inside the frame as a JPEG and hands it to the page. */
  private emit(): void {
    if (!this.img) {
      return;
    }
    const out = document.createElement('canvas');
    out.width = OUT_W;
    out.height = OUT_H;
    const ctx = out.getContext('2d');
    if (!ctx) {
      this.error.set("Your browser couldn't process that photo.");
      this.picked.emit(null);
      return;
    }
    this.paint(ctx, OUT_W, OUT_H);
    out.toBlob(
      (blob) => {
        if (blob) {
          this.picked.emit(blob);
        } else {
          this.error.set("We couldn't prepare that photo.");
          this.picked.emit(null);
        }
      },
      'image/jpeg',
      0.85,
    );
  }
}
