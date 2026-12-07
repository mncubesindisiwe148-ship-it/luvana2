import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ApiService, Card, SwipeResult } from '../core/api.service';
import { errorInfo } from '../core/errors';
import { PhotoComponent } from '../shared/photo.component';
import { VoicePlayerComponent } from '../shared/voice-player.component';

@Component({
  selector: 'app-discover',
  standalone: true,
  imports: [RouterLink, VoicePlayerComponent, PhotoComponent],
  template: `
    <div class="container page">
      @if (error()) {
        <p class="error center" role="alert">{{ error() }}</p>
      }

      @if (loading()) {
        <p class="muted center">Finding voices near you…</p>
      } @else {
        @if (card(); as c) {
        <article class="profile-card">
          <app-photo class="pc-photo" [userId]="c.id" [initial]="c.firstName.charAt(0).toUpperCase()" [alt]="'Photo of ' + c.firstName" ratio="4 / 5" />
          <div class="pc-head">
            <h2>{{ c.firstName }}, {{ c.age }}</h2>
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
  private router = inject(Router);

  readonly cards = signal<Card[]>([]);
  readonly card = computed(() => this.cards()[0] ?? null);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly match = signal<SwipeResult | null>(null);

  ngOnInit(): void {
    this.load();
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
        this.cards.update((list) => list.slice(1));
        if (result.matched) {
          this.match.set(result);
        } else if (this.cards().length === 0) {
          this.load();
        }
      },
      error: (e) => {
        this.busy.set(false);
        this.error.set(errorInfo(e).message);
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
