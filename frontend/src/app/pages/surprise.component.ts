import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService, Card } from '../core/api.service';
import { errorInfo } from '../core/errors';
import { KmPipe } from '../shared/km.pipe';
import { PhotoGalleryComponent } from '../shared/photo-gallery.component';
import { ReportSheetComponent } from '../shared/report-sheet.component';
import { ProfileFactsComponent } from '../shared/profile-facts.component';
import { VerifiedBadgeComponent } from '../shared/verified-badge.component';
import { VoicePlayerComponent } from '../shared/voice-player.component';

/** "Surprise me": tap once and Luvana pairs you with a random stranger who is also on this tab. */
@Component({
  selector: 'app-surprise',
  standalone: true,
  imports: [RouterLink, KmPipe, ReportSheetComponent, PhotoGalleryComponent, ProfileFactsComponent, VerifiedBadgeComponent, VoicePlayerComponent],
  template: `
    <div class="container page">
      <h1 class="center">🎁 Surprise me</h1>

      @if (error()) {
        <p class="error center" role="alert">{{ error() }}</p>
      }

      @if (loading()) {
        <p class="muted center">Loading…</p>
      } @else {
        <section class="panel card center-card">
          <div class="big" aria-hidden="true">🎁</div>
          <h2>Meet someone new</h2>
          <p class="muted-dark">One tap and Luvana pairs you with a random stranger. You become a match straight away, so you can say hello. It's someone you haven't seen before, and they like people like you.</p>

          <label class="optin">
            <input type="checkbox" [checked]="optedIn()" [disabled]="busy()" (change)="toggleOptIn($event)" />
            <span>Let people surprise me too</span>
          </label>
          <p class="hint">Surprise me only pairs people who switch this on. You can switch it off any time.</p>

          <button type="button" class="btn" (click)="join()" [disabled]="busy() || !optedIn() || remaining() === 0">
            {{ busy() ? 'Finding…' : 'Surprise me' }}
          </button>
          <p class="hint">{{ remaining() }} of 3 surprises left today</p>

          @if (nobody()) {
            <p class="note-box">Nobody is available for a surprise right now. Try again a bit later.</p>
          }
        </section>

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
              <button type="button" class="btn btn-ghost again" (click)="notInterested(c.id)" [disabled]="busy()">Not interested, remove</button>
              <button type="button" class="btn btn-ghost again" (click)="reporting.set(true)" [disabled]="busy()">Report</button>
            </div>
          </section>

          @if (reporting()) {
            <app-report-sheet [userId]="c.id" [name]="c.firstName" (closed)="reporting.set(false)" (done)="reported()" />
          }
        }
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
      .optin {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 10px;
        margin: 4px 0 2px;
        font-weight: 600;
        color: var(--navy-800);
      }
      .optin input {
        width: 20px;
        height: 20px;
      }
      .hint {
        margin: 4px 0 14px;
        font-size: 0.85rem;
        color: var(--navy-600);
      }
      .note-box {
        margin: 12px 0 0;
        padding: 10px 14px;
        border-radius: 12px;
        background: #eaf5ff;
        color: var(--navy-800);
      }
      .result {
        margin-top: 16px;
      }
      .again {
        color: var(--navy-800);
        border-color: var(--navy-700);
      }
    `,
  ],
})
export class SurpriseComponent implements OnInit {
  private api = inject(ApiService);

  readonly partner = signal<Card | null>(null);
  readonly optedIn = signal(false);
  readonly remaining = signal(3);
  readonly nobody = signal(false);
  readonly reporting = signal(false);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);

  ngOnInit(): void {
    this.api.surpriseStatus().subscribe({
      next: (r) => {
        this.loading.set(false);
        this.optedIn.set(r.optedIn);
        this.remaining.set(r.remaining);
      },
      error: (e) => {
        this.loading.set(false);
        this.error.set(errorInfo(e).message);
      },
    });
  }

  toggleOptIn(event: Event): void {
    const on = (event.target as HTMLInputElement).checked;
    this.error.set(null);
    this.busy.set(true);
    this.api.surpriseOptIn(on).subscribe({
      next: (r) => {
        this.busy.set(false);
        this.optedIn.set(r.optedIn);
        this.remaining.set(r.remaining);
      },
      error: (e) => {
        this.busy.set(false);
        this.optedIn.set(!on);
        (event.target as HTMLInputElement).checked = !on;
        this.error.set(errorInfo(e).message);
      },
    });
  }

  join(): void {
    this.error.set(null);
    this.nobody.set(false);
    this.busy.set(true);
    this.api.surpriseJoin().subscribe({
      next: (r) => {
        this.busy.set(false);
        this.remaining.set(r.remaining);
        this.partner.set(r.partner);
        this.nobody.set(r.state === 'NONE');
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
        this.partner.set(null);
      },
      error: (e) => {
        this.busy.set(false);
        this.error.set(errorInfo(e).message);
      },
    });
  }

  reported(): void {
    this.reporting.set(false);
    this.partner.set(null);
  }
}
