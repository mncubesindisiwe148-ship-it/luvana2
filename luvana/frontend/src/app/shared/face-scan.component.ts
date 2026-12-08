import { Component, ElementRef, EventEmitter, OnDestroy, OnInit, Output, ViewChild, inject, signal } from '@angular/core';
import { ApiService, Me } from '../core/api.service';
import { errorInfo } from '../core/errors';

/** Full-screen camera view: take a live selfie and have it compared with the main profile photo. */
@Component({
  selector: 'app-face-scan',
  standalone: true,
  template: `
    <div class="overlay" role="dialog" aria-modal="true" aria-label="Scan your face">
      <div class="panel scan">
        <h2>Scan your face</h2>
        <p class="sub">
          Look straight at the camera in good light and keep your whole face inside the oval.
        </p>

        @if (error()) {
          <p class="error" role="alert">{{ error() }}</p>
        }

        <div class="cam">
          <video #video playsinline muted autoplay></video>
          <div class="oval" aria-hidden="true"></div>
          @if (!ready() && !error()) {
            <p class="starting">Starting camera…</p>
          }
        </div>

        <p class="privacy">
          Your selfie and main photo are sent once to a face-comparison service to check that they match. Luvana does
          not keep the selfie.
        </p>

        <div class="buttons">
          <button type="button" class="btn btn-ghost" (click)="close()" [disabled]="busy()">Cancel</button>
          <button type="button" class="btn" (click)="capture()" [disabled]="!ready() || busy()">
            {{ busy() ? 'Checking…' : 'Take selfie & verify' }}
          </button>
        </div>
      </div>
    </div>
  `,
  styles: [
    `
      .scan {
        max-width: 420px;
        width: 100%;
        text-align: center;
        max-height: 100%;
        overflow-y: auto;
      }
      .scan h2 {
        font-size: 2rem;
        margin: 0 0 6px;
      }
      .sub {
        color: var(--navy-600);
        margin: 0 0 12px;
      }
      .cam {
        position: relative;
        width: 100%;
        max-width: 300px;
        aspect-ratio: 3 / 4;
        margin: 0 auto 12px;
        border-radius: 22px;
        overflow: hidden;
        background: #000;
      }
      video {
        width: 100%;
        height: 100%;
        object-fit: cover;
        transform: scaleX(-1); /* mirror, like a normal selfie preview */
      }
      .oval {
        position: absolute;
        inset: 10% 14%;
        border: 3px dashed rgba(255, 255, 255, 0.85);
        border-radius: 50%;
        pointer-events: none;
      }
      .starting {
        position: absolute;
        inset: 0;
        display: grid;
        place-items: center;
        color: #fff;
        margin: 0;
      }
      .privacy {
        font-size: 0.78rem;
        color: var(--navy-600);
        margin: 0 0 12px;
      }
      .buttons {
        display: flex;
        gap: 12px;
      }
      .buttons .btn {
        flex: 1;
      }
      .btn-ghost {
        color: var(--navy-800);
        border-color: var(--navy-700);
      }
    `,
  ],
})
export class FaceScanComponent implements OnInit, OnDestroy {
  private api = inject(ApiService);

  @Output() verified = new EventEmitter<Me>();
  @Output() closed = new EventEmitter<void>();
  @ViewChild('video', { static: true }) video!: ElementRef<HTMLVideoElement>;

  readonly ready = signal(false);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);

  private stream: MediaStream | null = null;

  async ngOnInit(): Promise<void> {
    if (!navigator.mediaDevices?.getUserMedia) {
      this.error.set('This browser cannot open the camera. Try Chrome or Safari, and make sure the page is on https.');
      return;
    }
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 960 }, height: { ideal: 1280 } },
        audio: false,
      });
      const el = this.video.nativeElement;
      el.srcObject = this.stream;
      await el.play().catch(() => undefined);
      this.ready.set(true);
    } catch (e) {
      const name = (e as DOMException)?.name;
      this.error.set(
        name === 'NotAllowedError'
          ? 'Camera permission was denied. Allow the camera for this site in your browser settings, then try again.'
          : name === 'NotFoundError'
            ? 'No camera was found on this device.'
            : "We couldn't open the camera. Close other apps that use it and try again.",
      );
    }
  }

  ngOnDestroy(): void {
    this.stopCamera();
  }

  capture(): void {
    const el = this.video.nativeElement;
    if (!this.ready() || !el.videoWidth) {
      return;
    }
    // Shrink to at most 720px on the long side.
    const scale = Math.min(1, 720 / Math.max(el.videoWidth, el.videoHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(el.videoWidth * scale);
    canvas.height = Math.round(el.videoHeight * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      this.error.set("Your browser couldn't take the picture.");
      return;
    }
    ctx.drawImage(el, 0, 0, canvas.width, canvas.height);
    this.busy.set(true);
    this.error.set(null);
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          this.busy.set(false);
          this.error.set("We couldn't take the picture. Please try again.");
          return;
        }
        this.api.verifyFace(blob).subscribe({
          next: (me) => {
            this.busy.set(false);
            this.stopCamera();
            this.verified.emit(me);
          },
          error: (e) => {
            this.busy.set(false);
            this.error.set(errorInfo(e).message);
          },
        });
      },
      'image/jpeg',
      0.9,
    );
  }

  close(): void {
    this.stopCamera();
    this.closed.emit();
  }

  private stopCamera(): void {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
  }
}
