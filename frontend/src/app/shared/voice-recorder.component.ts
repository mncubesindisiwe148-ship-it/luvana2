import { Component, EventEmitter, OnDestroy, Output, signal } from '@angular/core';

export interface RecordedVoice {
  blob: Blob;
  seconds: number;
}

const MIN_SECONDS = 3;
const MAX_SECONDS = 30;

@Component({
  selector: 'app-voice-recorder',
  standalone: true,
  template: `
    <div class="recorder">
      @if (status() === 'idle') {
        <button type="button" class="rec-btn" (click)="start()" aria-label="Start recording">
          <span class="rec-dot"></span>
        </button>
        <p class="rec-hint">Tap to record (at least {{ min }} seconds, up to {{ max }})</p>
      }

      @if (status() === 'recording') {
        <button type="button" class="rec-btn recording" (click)="stop()" aria-label="Stop recording">
          <span class="rec-square"></span>
        </button>
        <p class="rec-time">{{ format(seconds()) }} / {{ format(max) }}</p>
        <p class="rec-hint">Recording… tap to stop</p>
      }

      @if (status() === 'recorded' && previewUrl()) {
        <audio class="preview" controls [src]="previewUrl()!"></audio>
        <p class="rec-hint">{{ format(seconds()) }} · happy with it?</p>
        <button type="button" class="btn btn-ghost small" (click)="reset()">Record again</button>
      }

      @if (error()) {
        <p class="error" role="alert">{{ error() }}</p>
      }
    </div>
  `,
  styles: [
    `
      .recorder {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 10px;
        padding: 18px 8px;
      }
      .rec-btn {
        width: 84px;
        height: 84px;
        border-radius: 50%;
        border: 4px solid var(--navy-800);
        background: var(--sky-300);
        display: grid;
        place-items: center;
        cursor: pointer;
        transition: transform 0.15s;
      }
      .rec-btn:hover {
        transform: scale(1.05);
      }
      .rec-btn.recording {
        background: var(--navy-800);
        border-color: var(--sky-300);
        animation: pulse 1.4s ease-in-out infinite;
      }
      .rec-dot {
        width: 30px;
        height: 30px;
        border-radius: 50%;
        background: var(--navy-800);
      }
      .rec-square {
        width: 26px;
        height: 26px;
        border-radius: 6px;
        background: var(--sky-300);
      }
      .rec-time {
        font-family: var(--serif);
        font-size: 1.6rem;
        margin: 0;
        color: var(--navy-800);
      }
      .rec-hint {
        margin: 0;
        font-size: 0.9rem;
        color: var(--navy-600);
        text-align: center;
      }
      .preview {
        width: 100%;
        max-width: 340px;
      }
      @keyframes pulse {
        0%,
        100% {
          box-shadow: 0 0 0 0 rgba(109, 182, 255, 0.55);
        }
        50% {
          box-shadow: 0 0 0 16px rgba(109, 182, 255, 0);
        }
      }
    `,
  ],
})
export class VoiceRecorderComponent implements OnDestroy {
  @Output() recorded = new EventEmitter<RecordedVoice | null>();

  readonly min = MIN_SECONDS;
  readonly max = MAX_SECONDS;

  readonly status = signal<'idle' | 'recording' | 'recorded'>('idle');
  readonly seconds = signal(0);
  readonly previewUrl = signal<string | null>(null);
  readonly error = signal<string | null>(null);

  private recorder: MediaRecorder | null = null;
  private stream: MediaStream | null = null;
  private chunks: Blob[] = [];
  private timer: ReturnType<typeof setInterval> | null = null;
  private startedAt = 0;

  async start(): Promise<void> {
    this.error.set(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      this.error.set('Your browser does not support voice recording. Please use a recent version of Chrome or Safari.');
      return;
    }
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      this.error.set('We need microphone access to record your voice note. Allow it in your browser and try again.');
      return;
    }

    // MP4 first: iPhones and iPads can only play back MP4/AAC reliably, and current Chrome on Android
    // and desktop can record it too. WebM/Ogg are fallbacks for older browsers.
    const preferred = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'];
    const mime = preferred.find((t) => MediaRecorder.isTypeSupported(t));
    this.chunks = [];
    this.recorder = mime ? new MediaRecorder(this.stream, { mimeType: mime }) : new MediaRecorder(this.stream);
    const recorder = this.recorder;

    recorder.ondataavailable = (e: BlobEvent) => {
      if (e.data && e.data.size > 0) {
        this.chunks.push(e.data);
      }
    };
    recorder.onstop = () => this.finish(recorder.mimeType || mime || 'audio/webm');

    this.startedAt = Date.now();
    this.seconds.set(0);
    recorder.start();
    this.status.set('recording');
    this.timer = setInterval(() => {
      const elapsed = (Date.now() - this.startedAt) / 1000;
      this.seconds.set(Math.min(MAX_SECONDS, Math.floor(elapsed)));
      if (elapsed >= MAX_SECONDS) {
        this.stop();
      }
    }, 200);
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    if (this.recorder && this.recorder.state !== 'inactive') {
      this.recorder.stop();
    }
  }

  reset(): void {
    this.revokePreview();
    this.status.set('idle');
    this.seconds.set(0);
    this.error.set(null);
    this.recorded.emit(null);
  }

  format(total: number): string {
    const m = Math.floor(total / 60);
    const s = Math.floor(total % 60);
    return `${m}:${s.toString().padStart(2, '0')}`;
  }

  ngOnDestroy(): void {
    this.stop();
    this.releaseStream();
    this.revokePreview();
  }

  private finish(mimeType: string): void {
    this.releaseStream();
    const seconds = Math.max(1, Math.round((Date.now() - this.startedAt) / 1000));
    if (seconds < MIN_SECONDS) {
      this.status.set('idle');
      this.error.set(`That was a bit short. Please record at least ${MIN_SECONDS} seconds.`);
      return;
    }
    const type = mimeType.split(';')[0];
    const blob = new Blob(this.chunks, { type });
    this.revokePreview();
    this.previewUrl.set(URL.createObjectURL(blob));
    this.seconds.set(Math.min(seconds, MAX_SECONDS));
    this.status.set('recorded');
    this.recorded.emit({ blob, seconds: Math.min(seconds, MAX_SECONDS) });
  }

  private releaseStream(): void {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
  }

  private revokePreview(): void {
    const url = this.previewUrl();
    if (url) {
      URL.revokeObjectURL(url);
    }
    this.previewUrl.set(null);
  }
}
