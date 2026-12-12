import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService, Card, SurpriseState } from '../core/api.service';
import { errorInfo } from '../core/errors';
import { KmPipe } from '../shared/km.pipe';
import { PhotoGalleryComponent } from '../shared/photo-gallery.component';
import { ProfileFactsComponent } from '../shared/profile-facts.component';
import { VerifiedBadgeComponent } from '../shared/verified-badge.component';
import { VoicePlayerComponent } from '../shared/voice-player.component';

/** "Surprise me": tap once and Luvana pairs you with a random stranger who is also on this tab. */
@Component({
  selector: 'app-surprise',
  standalone: true,
  imports: [RouterLink, KmPipe, PhotoGalleryComponent, ProfileFactsComponent, VerifiedBadgeComponent, VoicePlayerComponent],
  template: `
    <div class="container page">
      <h1 class="center">🎁 Surprise me</h1>

      @if (error()) {
        <p class="error center" role="alert">{{ error() }}</p>
      }

      @if (loading()) {
        <p class="muted center">Loading…</p>
      } @else if (state() === 'MATCHED') {
        @if (partner(); as c) {
        <section class="panel card result">
          <p class="kicker">It's a match! 🎉</p>
          <app-photo-gallery [userId]="c.id" [slots]="c.photoSlots" [initial]="c.firstName.charAt(0).toUpperCase()" [alt]="'Photo of ' + c.firstName" ratio="16 / 10" fit="contain" [matched]="true" />
          <h2 class="name">{{ c.firstName }}, {{ c.age }}@if (c.verified) {<app-verified-badge [size]="22" />}</h2>
          <p class="far">{{ c.distanceKm | km }}</p>
          <app-voice-player [userId]="c.id" [seconds]="c.voiceDurationSeconds" />
          <div class="prompt">
            <small>{{ c.promptQuestion }}</small>
            <p>{{ c.promptAnswer }}</p>
          </div>
          <app-profile-facts [facts]="c" />
          <div class="about">
            <small>About {{ c.firstName }}</small>
            <p>{{ c.bio }}</p>
          </div>
          <div class="cta">
            <a class="btn" [routerLink]="['/chat', c.id]">Say hi</a>
            <button type="button" class="btn btn-ghost again" (click)="again()" [disabled]="busy()">
              {{ busy() ? 'Finding…' : 'Surprise me again' }}
            </button>
            <button type="button" class="btn btn-ghost again" (click)="notInterested(c.id)" [disabled]="busy()">Not interested, remove</button>
          </div>
        </section>
        }
      } @else if (state() === 'WAITING') {
        <section class="panel card center-card">
          <div class="pulse" aria-hidden="true">🎁</div>
          <h2>Finding your surprise…</h2>
          <p class="muted-dark">Waiting for someone else to tap Surprise me. This page updates by itself, and your match will also appear in Matches. You can wait up to 10 minutes.</p>
          <button type="button" class="btn btn-ghost again" (click)="stop()" [disabled]="busy()">Stop waiting</button>
        </section>
      } @else {
        <section class="panel card center-card">
          <div class="big" aria-hidden="true">🎁</div>
          <h2>Meet someone new</h2>
          <p class="muted-dark">One tap and Luvana pairs you with a random stranger who is also on this tab. You become a match straight away, so you can say hello. They are someone you haven't seen before, and they like people like you.</p>
          <button type="button" class="btn" (click)="join()" [disabled]="busy()">
            {{ busy() ? 'Finding…' : 'Surprise me' }}
          </button>
        </section>
      }
    </div>
  `,
  styles: [
    `
      .center-card {
        text-align: center;
      }
      .center-card h2 {
        margin: 6px 0 8px;
      }
      .big {
        font-size: 3.2rem;
        line-height: 1;
      }
      .pulse {
        font-size: 3.2rem;
        line-height: 1;
        animation: pulse 1.4s ease-in-out infinite;
      }
      @keyframes pulse {
        0%,
        100% {
          transform: scale(1);
        }
        50% {
          transform: scale(1.18);
        }
      }
      .muted-dark {
        color: var(--navy-600);
        margin: 0 0 16px;
      }
      .kicker {
        margin: 0 0 10px;
        font-weight: 700;
        color: var(--navy-700);
        text-align: center;
      }
      .name {
        font-size: 1.9rem;
        margin: 14px 0 0;
      }
      .far {
        margin: 0 0 12px;
        color: var(--navy-600);
      }
      .cta {
        display: flex;
        flex-direction: column;
        gap: 8px;
        margin-top: 14px;
      }
      .again {
        color: var(--navy-800);
        border-color: var(--navy-700);
      }
    `,
  ],
})
export class SurpriseComponent implements OnInit, OnDestroy {
  private api = inject(ApiService);

  readonly state = signal<SurpriseState>('IDLE');
  readonly partner = signal<Card | null>(null);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);

  private timer: ReturnType<typeof setInterval> | null = null;

  ngOnInit(): void {
    this.api.surpriseStatus().subscribe({
      next: (r) => {
        this.loading.set(false);
        this.apply(r.state, r.partner);
      },
      error: (e) => {
        this.loading.set(false);
        this.error.set(errorInfo(e).message);
      },
    });
  }

  ngOnDestroy(): void {
    this.stopPolling();
  }

  join(): void {
    this.error.set(null);
    this.busy.set(true);
    this.api.surpriseJoin().subscribe({
      next: (r) => {
        this.busy.set(false);
        this.apply(r.state, r.partner);
      },
      error: (e) => {
        this.busy.set(false);
        this.error.set(errorInfo(e).message);
      },
    });
  }

  /** Leaves the finished pairing and goes straight into the line again. */
  again(): void {
    this.error.set(null);
    this.busy.set(true);
    this.api.surpriseCancel().subscribe({
      next: () => {
        this.busy.set(false);
        this.join();
      },
      error: (e) => {
        this.busy.set(false);
        this.error.set(errorInfo(e).message);
      },
    });
  }

  /** Removes the match (and any messages) and leaves this person behind. They are never paired with you again. */
  notInterested(userId: string): void {
    this.error.set(null);
    this.busy.set(true);
    this.api.removeMatch(userId).subscribe({
      next: () => {
        this.busy.set(false);
        this.apply('IDLE', null);
      },
      error: (e) => {
        this.busy.set(false);
        this.error.set(errorInfo(e).message);
      },
    });
  }

  stop(): void {
    this.busy.set(true);
    this.api.surpriseCancel().subscribe({
      next: () => {
        this.busy.set(false);
        this.apply('IDLE', null);
      },
      error: (e) => {
        this.busy.set(false);
        this.error.set(errorInfo(e).message);
      },
    });
  }

  private apply(state: SurpriseState, partner: Card | null): void {
    this.state.set(state);
    this.partner.set(partner);
    if (state === 'WAITING') {
      this.startPolling();
    } else {
      this.stopPolling();
    }
  }

  private startPolling(): void {
    if (this.timer) {
      return;
    }
    this.timer = setInterval(() => {
      if (document.hidden) {
        return;
      }
      this.api.surpriseStatus().subscribe({
        next: (r) => this.apply(r.state, r.partner),
        error: () => {
          /* try again on the next tick */
        },
      });
    }, 4000);
  }

  private stopPolling(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}
