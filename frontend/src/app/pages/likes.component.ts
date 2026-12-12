import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService, Card, SwipeResult } from '../core/api.service';
import { errorInfo } from '../core/errors';
import { NotificationsService } from '../core/notifications.service';
import { BlindPhotoComponent } from '../shared/blind-photo.component';
import { ProfileFactsComponent } from '../shared/profile-facts.component';
import { KmPipe } from '../shared/km.pipe';
import { VerifiedBadgeComponent } from '../shared/verified-badge.component';
import { VoicePlayerComponent } from '../shared/voice-player.component';

@Component({
  selector: 'app-likes',
  standalone: true,
  imports: [KmPipe, RouterLink, BlindPhotoComponent, ProfileFactsComponent, VerifiedBadgeComponent, VoicePlayerComponent],
  template: `
    <div class="container page">
      <h1 class="center">💙 Likes</h1>
      <p class="muted center sub">People who liked you. Their photos stay blurred until you match. Find them in Discover and like them there to match.</p>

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
            <div class="pc-head">
              <h2>{{ c.firstName }}, {{ c.age }}@if (c.verified) {<app-verified-badge [size]="22" />}</h2>
              <span>{{ c.distanceKm | km }}</span>
            </div>
            <app-voice-player [userId]="c.id" [seconds]="c.voiceDurationSeconds" />
            <app-profile-facts [facts]="c" />
            <div class="about">
              <small>About {{ c.firstName }}</small>
              <p>{{ c.bio }}</p>
            </div>
            <div class="prompt">
              <small>{{ c.promptQuestion }}</small>
              <p>{{ c.promptAnswer }}</p>
            </div>
            <app-blind-photo class="pc-photo" [userId]="c.id" [initial]="c.firstName.charAt(0).toUpperCase()" [alt]="'Blurred photo of ' + c.firstName" ratio="16 / 8" />
            <div class="actions">
              <button type="button" class="notnow" (click)="decide(c, false)" [disabled]="busyId() !== null">Not interested</button>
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
        color: var(--sky-300);
      }
      .like-card {
        margin-bottom: 22px;
      }
      .notnow {
        border: 1.5px solid var(--navy-700);
        background: transparent;
        color: var(--navy-800);
        border-radius: 999px;
        padding: 10px 22px;
        font: 600 0.95rem var(--sans);
        cursor: pointer;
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
