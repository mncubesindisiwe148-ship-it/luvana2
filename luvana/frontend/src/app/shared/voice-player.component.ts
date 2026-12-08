import { Component, Input, OnChanges, OnDestroy, SimpleChanges, inject, signal } from '@angular/core';
import { ApiService } from '../core/api.service';

@Component({
  selector: 'app-voice-player',
  standalone: true,
  template: `
    <div class="vp" [class.playing]="playing()">
      <button
        type="button"
        class="vp-btn"
        (click)="toggle()"
        [disabled]="loading() || !!error()"
        [attr.aria-label]="playing() ? 'Pause voice note' : 'Play voice note'"
      >
        @if (loading()) {
          <span class="spinner"></span>
        } @else if (playing()) {
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
            <rect x="6" y="5" width="4" height="14" rx="1.5" fill="currentColor" />
            <rect x="14" y="5" width="4" height="14" rx="1.5" fill="currentColor" />
          </svg>
        } @else {
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
            <path d="M8 5.5v13a1 1 0 0 0 1.5.9l10-6.5a1 1 0 0 0 0-1.8l-10-6.5A1 1 0 0 0 8 5.5z" fill="currentColor" />
          </svg>
        }
      </button>
      <div class="vp-bars" aria-hidden="true">
        @for (h of bars; track $index) {
          <span [style.height.%]="h" [style.animation-delay.ms]="$index * 60"></span>
        }
      </div>
      <span class="vp-time">{{ label() }}</span>
    </div>
    @if (error()) {
      <p class="vp-error">{{ error() }}</p>
    }
  `,
  styles: [
    `
      .vp {
        display: flex;
        align-items: center;
        gap: 14px;
        background: var(--navy-800);
        color: var(--sky-200);
        padding: 12px 18px 12px 12px;
        border-radius: 999px;
      }
      .vp-btn {
        width: 46px;
        height: 46px;
        flex: none;
        border-radius: 50%;
        border: 0;
        background: var(--sky-300);
        color: var(--navy-900);
        display: grid;
        place-items: center;
        cursor: pointer;
      }
      .vp-btn:disabled {
        opacity: 0.6;
        cursor: default;
      }
      .vp-bars {
        flex: 1;
        height: 32px;
        display: flex;
        align-items: center;
        gap: 3px;
      }
      .vp-bars span {
        flex: 1;
        min-width: 2px;
        background: var(--sky-300);
        border-radius: 3px;
        opacity: 0.8;
      }
      .playing .vp-bars span {
        animation: bounce 0.9s ease-in-out infinite alternate;
      }
      .vp-time {
        font-variant-numeric: tabular-nums;
        font-size: 0.9rem;
        min-width: 38px;
        text-align: right;
      }
      .vp-error {
        color: #a31d3c;
        font-size: 0.85rem;
        margin: 6px 0 0;
      }
      .spinner {
        width: 18px;
        height: 18px;
        border-radius: 50%;
        border: 3px solid rgba(8, 26, 58, 0.25);
        border-top-color: var(--navy-900);
        animation: spin 0.8s linear infinite;
      }
      @keyframes spin {
        to {
          transform: rotate(360deg);
        }
      }
      @keyframes bounce {
        from {
          transform: scaleY(0.45);
        }
        to {
          transform: scaleY(1.1);
        }
      }
    `,
  ],
})
export class VoicePlayerComponent implements OnChanges, OnDestroy {
  @Input({ required: true }) userId!: string;
  @Input() seconds: number | null = null;
  /** Change this number to force a fresh download (after a new voice note is saved). */
  @Input() version = 0;

  private api = inject(ApiService);

  readonly bars = [30, 55, 80, 45, 95, 60, 35, 75, 50, 90, 40, 65, 85, 45, 70, 35, 55, 80, 40, 60];
  readonly loading = signal(true);
  readonly playing = signal(false);
  readonly error = signal<string | null>(null);
  readonly label = signal('0:00');

  private audio: HTMLAudioElement | null = null;
  private url: string | null = null;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['userId'] || changes['version']) {
      this.cleanup();
      this.label.set(this.format(this.seconds ?? 0));
      this.load();
    }
  }

  ngOnDestroy(): void {
    this.cleanup();
  }

  toggle(): void {
    if (!this.audio) {
      return;
    }
    if (this.audio.paused) {
      this.audio.play().catch(() => this.error.set("Couldn't play this voice note."));
    } else {
      this.audio.pause();
    }
  }

  private load(): void {
    const id = this.userId;
    this.loading.set(true);
    this.error.set(null);
    this.api.voice(id, this.version).subscribe({
      next: (blob) => {
        if (id !== this.userId) {
          return; // the card changed while this was downloading
        }
        this.url = URL.createObjectURL(blob);
        const audio = new Audio(this.url);
        audio.onplay = () => this.playing.set(true);
        audio.onpause = () => this.playing.set(false);
        audio.onended = () => {
          this.playing.set(false);
          this.label.set(this.format(this.seconds ?? 0));
        };
        audio.ontimeupdate = () => this.label.set(this.format(audio.currentTime));
        this.audio = audio;
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.error.set('Voice note unavailable.');
      },
    });
  }

  private cleanup(): void {
    if (this.audio) {
      this.audio.pause();
      this.audio.onplay = null;
      this.audio.onpause = null;
      this.audio.onended = null;
      this.audio.ontimeupdate = null;
      this.audio = null;
    }
    if (this.url) {
      URL.revokeObjectURL(this.url);
      this.url = null;
    }
    this.playing.set(false);
  }

  private format(total: number): string {
    const m = Math.floor(total / 60);
    const s = Math.floor(total % 60);
    return `${m}:${s.toString().padStart(2, '0')}`;
  }
}
