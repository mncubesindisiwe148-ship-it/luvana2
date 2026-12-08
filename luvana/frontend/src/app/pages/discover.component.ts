import { Component, HostListener, OnInit, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { ApiService, Card, SwipeResult } from '../core/api.service';
import { errorInfo } from '../core/errors';
import { PhotoGalleryComponent } from '../shared/photo-gallery.component';
import { VerifiedBadgeComponent } from '../shared/verified-badge.component';
import { VoicePlayerComponent } from '../shared/voice-player.component';

@Component({
  selector: 'app-discover',
  standalone: true,
  imports: [RouterLink, VoicePlayerComponent, PhotoGalleryComponent, VerifiedBadgeComponent],
  styles: [
    `
      .quota {
        text-align: center;
        margin: 0 0 6px;
        font-size: 0.85rem;
        font-weight: 600;
        color: var(--sky-100);
      }
      .upgrade {
        display: inline-block;
        margin-left: 6px;
        font-weight: 700;
        color: var(--sky-100);
      }
      .swipe-hint {
        text-align: center;
        font-size: 0.85rem;
        color: var(--sky-300);
        margin: 0 0 12px;
      }
      .swipeable {
        position: relative;
        touch-action: pan-y;
        user-select: none;
        -webkit-user-select: none;
        cursor: grab;
        transition: transform 0.18s ease-out;
        will-change: transform;
      }
      .swipeable.dragging {
        transition: none;
        cursor: grabbing;
      }
      .stamp {
        position: absolute;
        top: 22px;
        z-index: 3;
        padding: 4px 14px;
        border: 4px solid;
        border-radius: 12px;
        font: 800 1.6rem var(--sans);
        letter-spacing: 2px;
        pointer-events: none;
        opacity: 0;
      }
      .like-stamp {
        left: 22px;
        color: #1d7a46;
        border-color: #1d7a46;
        transform: rotate(-12deg);
        background: rgba(255, 255, 255, 0.85);
      }
      .nope-stamp {
        right: 22px;
        color: #c0304f;
        border-color: #c0304f;
        transform: rotate(12deg);
        background: rgba(255, 255, 255, 0.85);
      }
    `,
  ],
  template: `
    <div class="container page">
      @if (!loading() && card()) {
        <p class="quota">
          @if (premium()) {
            ⭐ Unlimited likes
          } @else {
            ♥ {{ likesLeft() }} free {{ likesLeft() === 1 ? 'like' : 'likes' }} left today
          }
        </p>
      }
      @if (error()) {
        <p class="error center" role="alert">
          {{ error() }}
          @if (limitHit()) {
            <a routerLink="/profile" class="upgrade">Go Premium ⭐</a>
          }
        </p>
      }

      @if (loading()) {
        <p class="muted center">Finding voices near you…</p>
      } @else {
        @if (card(); as c) {
        <p class="swipe-hint">← Swipe left to pass · Swipe right to like →</p>
        <article
          class="profile-card swipeable"
          [class.dragging]="dragging()"
          [style.transform]="cardTransform()"
          (pointerdown)="onDown($event)"
          (pointermove)="onMove($event)"
          (pointerup)="onUp($event)"
          (pointercancel)="onCancel($event)"
        >
          <span class="stamp like-stamp" [style.opacity]="likeOpacity()">LIKE</span>
          <span class="stamp nope-stamp" [style.opacity]="nopeOpacity()">PASS</span>
          <app-photo-gallery class="pc-photo" [userId]="c.id" [slots]="c.photoSlots" [initial]="c.firstName.charAt(0).toUpperCase()" [alt]="'Photo of ' + c.firstName" ratio="4 / 5" />
          <div class="pc-head">
            <h2>{{ c.firstName }}, {{ c.age }}@if (c.verified) {<app-verified-badge [size]="22" />}</h2>
            <span>{{ c.city }}</span>
          </div>
          <app-voice-player [userId]="c.id" [seconds]="c.voiceDurationSeconds" />
          <div class="prompt">
            <small>{{ c.promptQuestion }}</small>
            <p>{{ c.promptAnswer }}</p>
          </div>
          <p class="bio">{{ c.bio }}</p>
          <div class="actions">
            <button type="button" class="round pass" (click)="decide(false)" [disabled]="busy()" aria-label="Pass">✕</button>
            <button type="button" class="round like" (click)="decide(true)" [disabled]="busy()" aria-label="Like">♥</button>
          </div>
        </article>
        } @else {
        <div class="empty">
          <h2>You're all caught up</h2>
          <p>No new voices right now. Check back soon, new people join Luvana every day.</p>
          <button type="button" class="btn" (click)="load()">Refresh</button>
        </div>
        }
      }
    </div>

    @if (match(); as m) {
      <div class="overlay" role="dialog" aria-modal="true" aria-label="It's a match">
        <div class="panel modal">
          <h2>It's a match!</h2>
          <p>You and {{ m.firstName }} liked each other. Say hello, voices first, words next.</p>
          <div class="cta">
            <a class="btn" [routerLink]="['/chat', m.userId]">Send a message</a>
            <button type="button" class="btn btn-ghost" style="color: var(--navy-800); border-color: var(--navy-700)" (click)="closeMatch()">
              Keep swiping
            </button>
          </div>
        </div>
      </div>
    }
  `,
})
export class DiscoverComponent implements OnInit {
  private api = inject(ApiService);
  private auth = inject(AuthService);
  private router = inject(Router);

  readonly cards = signal<Card[]>([]);
  readonly card = computed(() => this.cards()[0] ?? null);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly match = signal<SwipeResult | null>(null);

  // ---- daily likes ----
  readonly premium = signal(this.auth.me()?.premium ?? false);
  readonly likesLeft = signal<number>(this.auth.me()?.likesLeftToday ?? 15);
  readonly limitHit = signal(false);

  // ---- swipe gesture state ----
  readonly dragX = signal(0);
  readonly dragging = signal(false);
  private startX = 0;
  private startY = 0;
  private pointerId: number | null = null;
  private moved = false;
  private readonly threshold = 100;

  readonly cardTransform = computed(() => {
    const x = this.dragX();
    return x === 0 ? '' : `translateX(${x}px) rotate(${x / 18}deg)`;
  });
  readonly likeOpacity = computed(() => Math.min(1, Math.max(0, this.dragX() / this.threshold)));
  readonly nopeOpacity = computed(() => Math.min(1, Math.max(0, -this.dragX() / this.threshold)));

  ngOnInit(): void {
    this.load();
  }

  onDown(e: PointerEvent): void {
    if (this.busy() || this.pointerId !== null) {
      return;
    }
    // Let buttons, the voice player and links work normally.
    if ((e.target as HTMLElement).closest('button, a, input, audio, app-voice-player')) {
      return;
    }
    this.pointerId = e.pointerId;
    this.startX = e.clientX;
    this.startY = e.clientY;
    this.moved = false;
  }

  onMove(e: PointerEvent): void {
    if (e.pointerId !== this.pointerId) {
      return;
    }
    const dx = e.clientX - this.startX;
    const dy = e.clientY - this.startY;
    if (!this.moved) {
      // Mostly vertical movement means the person is scrolling the page, not swiping.
      if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 8) {
        this.pointerId = null;
        return;
      }
      if (Math.abs(dx) < 8) {
        return;
      }
      this.moved = true;
      this.dragging.set(true);
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    }
    this.dragX.set(dx);
  }

  onUp(e: PointerEvent): void {
    if (e.pointerId !== this.pointerId) {
      return;
    }
    this.pointerId = null;
    this.dragging.set(false);
    const dx = this.dragX();
    if (dx > this.threshold) {
      this.flyAway(true);
    } else if (dx < -this.threshold) {
      this.flyAway(false);
    } else {
      this.dragX.set(0); // not far enough: spring back
    }
  }

  onCancel(e: PointerEvent): void {
    if (e.pointerId === this.pointerId) {
      this.pointerId = null;
      this.dragging.set(false);
      this.dragX.set(0);
    }
  }

  /** Arrow keys work on a computer: right = like, left = pass. */
  @HostListener('window:keydown', ['$event'])
  onKey(e: KeyboardEvent): void {
    const tag = (e.target as HTMLElement)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || this.busy() || !this.card() || this.match()) {
      return;
    }
    if (e.key === 'ArrowRight') {
      this.flyAway(true);
    } else if (e.key === 'ArrowLeft') {
      this.flyAway(false);
    }
  }

  /** Slides the card off the screen, then records the decision. */
  private flyAway(liked: boolean): void {
    if (this.busy()) {
      return;
    }
    this.dragX.set(liked ? 700 : -700);
    setTimeout(() => this.decide(liked), 180);
  }

  load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api.discover().subscribe({
      next: (cards) => {
        this.cards.set(cards);
        this.loading.set(false);
      },
      error: (e) => {
        this.loading.set(false);
        const info = errorInfo(e);
        if (info.code === 'PROFILE_INCOMPLETE') {
          this.router.navigateByUrl('/onboarding');
          return;
        }
        this.error.set(info.message);
      },
    });
  }

  decide(liked: boolean): void {
    const c = this.card();
    if (!c || this.busy()) {
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    this.api.swipe(c.id, liked).subscribe({
      next: (result) => {
        this.busy.set(false);
        this.dragX.set(0);
        this.limitHit.set(false);
        this.premium.set(result.likesLeft === null || result.likesLeft === undefined);
        if (result.likesLeft !== null && result.likesLeft !== undefined) {
          this.likesLeft.set(result.likesLeft);
        }
        this.cards.update((list) => list.slice(1));
        if (result.matched) {
          this.match.set(result);
        } else if (this.cards().length === 0) {
          this.load();
        }
      },
      error: (e) => {
        this.busy.set(false);
        this.dragX.set(0); // swipe failed: bring the card back
        const info = errorInfo(e);
        if (info.code === 'LIKE_LIMIT') {
          this.likesLeft.set(0);
          this.limitHit.set(true);
        }
        this.error.set(info.message);
      },
    });
  }

  closeMatch(): void {
    this.match.set(null);
    if (this.cards().length === 0) {
      this.load();
    }
  }
}
