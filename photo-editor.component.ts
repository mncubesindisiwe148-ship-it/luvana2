import {
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  Output,
  SimpleChanges,
  ViewChild,
  signal,
} from '@angular/core';

const OUT_W = 1080; // saved photo size (4:5)
const OUT_H = 1350;
const MIN_SIDE = 300; // the picked photo must be at least this big
const ASPECT = 0.8; // crop width / height (4:5)
const HANDLE_HIT = 28; // how close (in screen pixels) a touch must be to a corner to grab it

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

type Mode = 'none' | 'move' | 'resize';

/**
 * A pop-up for placing a photo: the crop box can be moved by dragging inside it and resized by dragging
 * any of its four corners. Saving happens here, so there is no separate save button on the page.
 */
@Component({
  selector: 'app-photo-editor',
  standalone: true,
  template: `
    <div class="overlay soft" role="dialog" aria-modal="true" aria-label="Position your photo">
      <div class="panel modal cropper">
        <h2>Position your photo</h2>

        @if (loading()) {
          <p class="hint">Preparing your photo…</p>
        }
        @if (loadError()) {
          <p class="error" role="alert">{{ loadError() }}</p>
        }
        @if (ready()) {
          <canvas
            #canvas
            class="frame"
            (pointerdown)="onDown($event)"
            (pointermove)="onMove($event)"
            (pointerup)="onUp($event)"
            (pointercancel)="onUp($event)"
            aria-label="Photo crop area. Drag the corners to resize, drag inside to move."
          ></canvas>
          <p class="hint">Drag the corners to resize · Drag inside to move</p>
        }
        @if (error()) {
          <p class="error" role="alert">{{ error() }}</p>
        }

        <div class="buttons">
          <button type="button" class="btn btn-ghost dark" (click)="cancelled.emit()" [disabled]="saving">Cancel</button>
          <button type="button" class="btn" (click)="onSave()" [disabled]="saving || !ready()">
            {{ saving ? 'Saving…' : 'Save photo' }}
          </button>
        </div>
      </div>
    </div>
  `,
  styles: [
    `
      .cropper {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 10px;
        max-height: 92dvh;
      }
      .cropper h2 {
        margin: 0;
        font-size: 1.5rem;
      }
      .frame {
        border-radius: 14px;
        background: var(--navy-900);
        touch-action: none;
        cursor: crosshair;
      }
      .hint {
        margin: 0;
        font-size: 0.85rem;
        color: var(--navy-600);
        text-align: center;
      }
      .buttons {
        display: flex;
        gap: 10px;
        width: 100%;
        margin-top: 4px;
      }
      .buttons .btn {
        flex: 1;
      }
      .btn-ghost.dark {
        color: var(--navy-800);
        border-color: var(--navy-700);
      }
    `,
  ],
})
export class PhotoEditorComponent implements OnChanges, OnDestroy {
  /** The photo the person picked. */
  @Input({ required: true }) file!: File;
  /** True while the page is uploading the cropped photo. */
  @Input() saving = false;
  /** An upload problem to show inside the pop-up. */
  @Input() error: string | null = null;
  /** The cropped 4:5 JPEG, when Save is pressed. */
  @Output() saved = new EventEmitter<Blob>();
  @Output() cancelled = new EventEmitter<void>();
  @ViewChild('canvas') canvas?: ElementRef<HTMLCanvasElement>;

  readonly loading = signal(true);
  readonly ready = signal(false);
  readonly loadError = signal<string | null>(null);

  private img: ImageBitmap | null = null;
  private crop: Rect = { x: 0, y: 0, w: 0, h: 0 };
  private minW = 200;
  private k = 1; // screen pixels per picture pixel
  private cssW = 0;
  private cssH = 0;

  private mode: Mode = 'none';
  private lastX = 0;
  private lastY = 0;
  private anchorX = 0;
  private anchorY = 0;
  private sx: -1 | 1 = 1;
  private sy: -1 | 1 = 1;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['file'] && this.file) {
      void this.load(this.file);
    }
  }

  ngOnDestroy(): void {
    this.img?.close();
  }

  private async load(file: File): Promise<void> {
    this.loading.set(true);
    this.ready.set(false);
    this.loadError.set(null);
    this.img?.close();
    this.img = null;
    if (!file.type.startsWith('image/')) {
      this.fail('Please choose an image file.');
      return;
    }
    let bitmap: ImageBitmap;
    try {
      bitmap = await createImageBitmap(file);
    } catch {
      this.fail("We couldn't read that photo. Try a JPG, PNG or WebP image.");
      return;
    }
    if (Math.min(bitmap.width, bitmap.height) < MIN_SIDE) {
      bitmap.close();
      this.fail(`That photo is too small. Please use one at least ${MIN_SIDE}px wide and tall.`);
      return;
    }
    this.img = bitmap;
    // Start with the biggest 4:5 box that fits, centred.
    const w = Math.min(bitmap.width, bitmap.height * ASPECT);
    const h = w / ASPECT;
    this.crop = { x: (bitmap.width - w) / 2, y: (bitmap.height - h) / 2, w, h };
    this.minW = Math.min(w, Math.max(200, w * 0.25));
    this.loading.set(false);
    this.ready.set(true);
    setTimeout(() => {
      this.sizeCanvas();
      this.draw();
    });
  }

  private fail(message: string): void {
    this.loading.set(false);
    this.loadError.set(message);
  }

  /** Makes the canvas as large as fits on screen, with the whole picture visible. */
  private sizeCanvas(): void {
    const el = this.canvas?.nativeElement;
    const img = this.img;
    if (!el || !img) {
      return;
    }
    const maxW = Math.min(window.innerWidth - 72, 420);
    const maxH = window.innerHeight * 0.52;
    this.k = Math.min(maxW / img.width, maxH / img.height);
    this.cssW = Math.round(img.width * this.k);
    this.cssH = Math.round(img.height * this.k);
    const dpr = window.devicePixelRatio || 1;
    el.width = Math.round(this.cssW * dpr);
    el.height = Math.round(this.cssH * dpr);
    el.style.width = this.cssW + 'px';
    el.style.height = this.cssH + 'px';
  }

  private draw(): void {
    const el = this.canvas?.nativeElement;
    const ctx = el?.getContext('2d');
    const img = this.img;
    if (!el || !ctx || !img) {
      return;
    }
    const dpr = window.devicePixelRatio || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, this.cssW, this.cssH);
    ctx.drawImage(img, 0, 0, this.cssW, this.cssH);

    const k = this.k;
    const c = this.crop;
    const x = c.x * k;
    const y = c.y * k;
    const w = c.w * k;
    const h = c.h * k;

    // Dim everything outside the crop box.
    ctx.fillStyle = 'rgba(5, 15, 36, 0.6)';
    ctx.fillRect(0, 0, this.cssW, y);
    ctx.fillRect(0, y + h, this.cssW, this.cssH - y - h);
    ctx.fillRect(0, y, x, h);
    ctx.fillRect(x + w, y, this.cssW - x - w, h);

    // Thirds grid, border, and corner handles.
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 1; i <= 2; i++) {
      ctx.moveTo(x + (w * i) / 3, y);
      ctx.lineTo(x + (w * i) / 3, y + h);
      ctx.moveTo(x, y + (h * i) / 3);
      ctx.lineTo(x + w, y + (h * i) / 3);
    }
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);
    for (const [hx, hy] of [
      [x, y],
      [x + w, y],
      [x, y + h],
      [x + w, y + h],
    ]) {
      ctx.beginPath();
      ctx.arc(hx, hy, 9, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#1d4f91';
      ctx.stroke();
    }
  }

  /** Screen position inside the canvas, in screen pixels. */
  private local(e: PointerEvent): { x: number; y: number } {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  onDown(e: PointerEvent): void {
    if (!this.img) {
      return;
    }
    const p = this.local(e);
    const c = this.crop;
    const k = this.k;
    const corners: Array<{ x: number; y: number; sx: -1 | 1; sy: -1 | 1; ax: number; ay: number }> = [
      { x: c.x * k, y: c.y * k, sx: -1, sy: -1, ax: c.x + c.w, ay: c.y + c.h },
      { x: (c.x + c.w) * k, y: c.y * k, sx: 1, sy: -1, ax: c.x, ay: c.y + c.h },
      { x: c.x * k, y: (c.y + c.h) * k, sx: -1, sy: 1, ax: c.x + c.w, ay: c.y },
      { x: (c.x + c.w) * k, y: (c.y + c.h) * k, sx: 1, sy: 1, ax: c.x, ay: c.y },
    ];
    let best: (typeof corners)[number] | null = null;
    let bestDist = HANDLE_HIT;
    for (const corner of corners) {
      const d = Math.hypot(p.x - corner.x, p.y - corner.y);
      if (d < bestDist) {
        best = corner;
        bestDist = d;
      }
    }
    if (best) {
      this.mode = 'resize';
      this.sx = best.sx;
      this.sy = best.sy;
      this.anchorX = best.ax;
      this.anchorY = best.ay;
    } else if (p.x >= c.x * k && p.x <= (c.x + c.w) * k && p.y >= c.y * k && p.y <= (c.y + c.h) * k) {
      this.mode = 'move';
      this.lastX = p.x;
      this.lastY = p.y;
    } else {
      this.mode = 'none';
      return;
    }
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }

  onMove(e: PointerEvent): void {
    const img = this.img;
    if (!img || this.mode === 'none') {
      return;
    }
    const p = this.local(e);
    if (this.mode === 'move') {
      const c = this.crop;
      c.x = Math.min(img.width - c.w, Math.max(0, c.x + (p.x - this.lastX) / this.k));
      c.y = Math.min(img.height - c.h, Math.max(0, c.y + (p.y - this.lastY) / this.k));
      this.lastX = p.x;
      this.lastY = p.y;
    } else {
      const px = p.x / this.k;
      const py = p.y / this.k;
      const dx = Math.max(0, this.sx * (px - this.anchorX));
      const dy = Math.max(0, this.sy * (py - this.anchorY));
      const roomX = this.sx < 0 ? this.anchorX : img.width - this.anchorX;
      const roomY = this.sy < 0 ? this.anchorY : img.height - this.anchorY;
      const maxW = Math.min(roomX, roomY * ASPECT);
      const w = Math.min(maxW, Math.max(Math.min(this.minW, maxW), dx, dy * ASPECT));
      const h = w / ASPECT;
      this.crop = {
        x: this.sx < 0 ? this.anchorX - w : this.anchorX,
        y: this.sy < 0 ? this.anchorY - h : this.anchorY,
        w,
        h,
      };
    }
    this.draw();
  }

  onUp(_e: PointerEvent): void {
    this.mode = 'none';
  }

  /** Cuts out what is inside the crop box as a 4:5 JPEG and hands it to the page to upload. */
  onSave(): void {
    const img = this.img;
    if (!img || this.saving) {
      return;
    }
    const out = document.createElement('canvas');
    out.width = OUT_W;
    out.height = OUT_H;
    const ctx = out.getContext('2d');
    if (!ctx) {
      this.loadError.set("Your browser couldn't process that photo.");
      return;
    }
    const c = this.crop;
    ctx.fillStyle = '#d6e9ff';
    ctx.fillRect(0, 0, OUT_W, OUT_H);
    ctx.drawImage(img, c.x, c.y, c.w, c.h, 0, 0, OUT_W, OUT_H);
    out.toBlob(
      (blob) => {
        if (blob) {
          this.saved.emit(blob);
        } else {
          this.loadError.set("We couldn't prepare that photo.");
        }
      },
      'image/jpeg',
      0.85,
    );
  }
}
