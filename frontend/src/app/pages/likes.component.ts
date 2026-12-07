import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService, Card, SwipeResult } from '../core/api.service';
import { errorInfo } from '../core/errors';
import { NotificationsService } from '../core/notifications.service';
import { PhotoGalleryComponent } from '../shared/photo-gallery.component';
import { VerifiedBadgeComponent } from '../shared/verified-badge.component';
import { VoicePlayerComponent } from '../shared/voice-player.component';

@Component({
  selector: 'app-likes',
  standalone: true,
  imports: [RouterLink, PhotoGalleryComponent, VerifiedBadgeComponent, VoicePlayerComponent],
  template: `
    <div class="container page">
      <h1 class="center">💙 Likes</h1>
      <p class="muted center sub">People who liked you. Like them back to match and start talking.</p>

      @if (error()) {
        <p class="error center" role="alert">{{ error() }}</p>
      }

      @if (loading()) {
        <p class="muted center">Loading…</p>
      } @else if (cards().length === 0) {
        <div class="empty">
          <h2>No new likes yet</h2>
          <p>When someone likes your profile, they'll show up here.</p>
          <a routerLink="/discover" class="btn">Discover people</a>
        </div>
      } @else {
        @for (c of cards(); track c.id) {
          <article class="profile-card like-card">
            <app-photo-gallery
              class="pc-photo"
              [userId]="c.id"
              [slots]="c.photoSlots"
              [initial]="c.firstName.charAt(0).toUpperCase()"
              [alt]="'Photo of ' + c.firstName"
              ratio="1 / 1"
            />
            <div class="pc-head">
              <h2>{{ c.firstName }}, {{ c.age }}@if (c.verified) {<app-verified-badge [size]="22" />}</h2>
              <span>{{ c.city }}</span>
            </div>
            <app-voice-player [userId]="c.id" [seconds]="c.voiceDurationSeconds" />
            <div class="prompt">
              <small>{{ c.promptQuestion }}</small>
              <p>{{ c.promptAnswer }}</p>
            </div>
            <div class="actions">
              <button type="button" class="round pass" (click)="decide(c, false)" [disabled]="busyId() !== null" aria-label="Pass">✕</button>
              <button type="button" class="round like" (click)="decide(c, true)" [disabled]="busyId() !== null" aria-label="Like back">💙</button>
            </div>
          </article>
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
            <button type="button" class="btn btn-ghost dark" (click)="match.set(null)">Keep going</button>
          </div>
        </div>
      </div>
    }
  `,
  styles: [
    `
      .sub {
        margin-top: -8px;
        margin-bottom: 24px;
      }
      .like-card {
        margin-bottom: 22px;
      }
      .btn-ghost.dark {
        color: var(--navy-800);
        border-color: var(--navy-700);
      }
    `,
  ],
})
export class LikesComponent implements OnInit {
  private api = inject(ApiService);
  private notif = inject(NotificationsService);

  readonly cards = signal<Card[]>([]);
  readonly loading = signal(true);
  readonly busyId = signal<string | null>(null);
  readonly error = signal<string | null>(null);
  readonly match = signal<SwipeResult | null>(null);

  ngOnInit(): void {
    // Opening the tab clears its badge.
    this.api.markSeen('likes').subscribe({
      next: () => this.notif.refresh(),
      error: () => undefined,
    });
    this.api.likes().subscribe({
      next: (cards) => {
        this.cards.set(cards);
        this.loading.set(false);
      },
      error: (e) => {
        this.loading.set(false);
        this.error.set(errorInfo(e).message);
      },
    });
  }

  decide(card: Card, liked: boolean): void {
    if (this.busyId() !== null) {
      return;
    }
    this.busyId.set(card.id);
    this.error.set(null);
    this.api.swipe(card.id, liked).subscribe({
      next: (result) => {
        this.busyId.set(null);
        this.cards.update((list) => list.filter((c) => c.id !== card.id));
        if (result.matched) {
          this.match.set(result);
        }
        this.notif.refresh();
      },
      error: (e) => {
        this.busyId.set(null);
        this.error.set(errorInfo(e).message);
      },
    });
  }
}
