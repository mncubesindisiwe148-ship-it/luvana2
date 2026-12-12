import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService, Card, MatchItem } from '../core/api.service';
import { errorInfo } from '../core/errors';
import { NotificationsService } from '../core/notifications.service';
import { PhotoComponent } from '../shared/photo.component';
import { PhotoGalleryComponent } from '../shared/photo-gallery.component';
import { ProfileFactsComponent } from '../shared/profile-facts.component';
import { KmPipe } from '../shared/km.pipe';
import { ReportSheetComponent } from '../shared/report-sheet.component';
import { VoicePlayerComponent } from '../shared/voice-player.component';
import { VerifiedBadgeComponent } from '../shared/verified-badge.component';

@Component({
  selector: 'app-matches',
  standalone: true,
  imports: [KmPipe, ReportSheetComponent, RouterLink, PhotoComponent, PhotoGalleryComponent, ProfileFactsComponent, VoicePlayerComponent, VerifiedBadgeComponent],
  styles: [
    `
      .hint {
        margin: -8px 0 14px;
        font-size: 0.85rem;
      }
      .swipe-row {
        position: relative;
        border-radius: 22px;
        overflow: hidden;
        background: #c0304f;
      }
      .remove-btn {
        position: absolute;
        top: 0;
        right: 0;
        bottom: 0;
        width: 96px;
        border: 0;
        background: #c0304f;
        color: #fff;
        font: 700 1rem var(--sans);
        cursor: pointer;
      }
      .swipe-item {
        position: relative;
        touch-action: pan-y;
        user-select: none;
        -webkit-user-select: none;
        transition: transform 0.18s ease-out;
      }
      .tap {
        cursor: pointer;
      }
      /* match pictures are always a perfect circle */
      .avatar-wrap {
        width: 56px;
        height: 56px;
        min-width: 56px;
        aspect-ratio: 1 / 1;
        align-self: center;
        border-radius: 50%;
        overflow: hidden;
      }
      .avatar-wrap app-photo {
        display: block;
        width: 100%;
        height: 100%;
      }
      .profile-modal {
        text-align: left;
        overflow-y: auto;
      }
      .pm-name {
        font-size: 1.9rem;
        margin: 14px 0 0;
      }
      .pm-city {
        margin: 0 0 12px;
        color: var(--navy-600);
      }
      .bio {
        margin: 12px 0;
      }
      .muted-dark {
        color: var(--navy-600);
      }
      .pm-close {
        color: var(--navy-800);
        border-color: var(--navy-700);
      }
      .cta {
        display: flex;
        flex-direction: column;
        gap: 10px;
        margin-top: 14px;
      }
      .swipe-item.dragging {
        transition: none;
      }
    `,
  ],
  template: `
    <div class="container page">
      <h1 class="center">💬 Your matches</h1>

      @if (error()) {
        <p class="error center" role="alert">{{ error() }}</p>
      }

      @if (loading()) {
        <p class="muted center">Loading…</p>
      } @else if (matches().length === 0) {
        <div class="empty">
          <h2>No matches yet</h2>
          <p>When someone you like likes you back, they'll show up here.</p>
          <a routerLink="/discover" class="btn">Discover people</a>
        </div>
      } @else {
        <p class="muted center hint">Swipe a match to the left to remove it.</p>
        <div class="list">
          @for (m of matches(); track m.id) {
            <div class="swipe-row">
              <button type="button" class="remove-btn" (click)="remove(m)" [disabled]="removingId() === m.id"
                [attr.aria-label]="'Remove ' + m.firstName">
                {{ removingId() === m.id ? '…' : 'Remove' }}
              </button>
            <a class="list-item swipe-item"
              [class.dragging]="dragId === m.id"
              [style.transform]="offset(m.id)"
              [routerLink]="['/chat', m.id]"
              (click)="onClick($event)"
              (pointerdown)="onDown($event, m.id)"
              (pointermove)="onMove($event, m.id)"
              (pointerup)="onUp($event, m.id)"
              (pointercancel)="onCancel()">
              <div class="avatar-wrap tap" role="button" tabindex="0"
                [attr.aria-label]="'View profile of ' + m.firstName"
                (click)="openProfile($event, m)"
                (keydown.enter)="openProfile($event, m)">
                <app-photo [userId]="m.id" [initial]="m.firstName.charAt(0).toUpperCase()" [alt]="'Photo of ' + m.firstName" [round]="true" [matched]="true" ratio="1 / 1" />
              </div>
              <div class="grow">
                <strong>{{ m.firstName }}, {{ m.age }}@if (m.verified) {<app-verified-badge [size]="18" />}</strong>
                <span>{{ m.distanceKm | km }}</span>
              </div>
              @if (m.unread > 0) {
                <span class="badge inline">+{{ m.unread > 99 ? 99 : m.unread }}</span>
              }
            </a>
            </div>
          }
        </div>
      }
    </div>

    @if (profileOpen()) {
      <div class="overlay soft" role="dialog" aria-modal="true" aria-label="Profile" (click)="closeProfile()">
        <div class="panel modal profile-modal" (click)="$event.stopPropagation()">
          @if (profileLoading()) {
            <p class="muted-dark">Loading profile…</p>
          } @else if (profileError()) {
            <p class="error" role="alert">{{ profileError() }}</p>
          } @else {
          @if (profile(); as c) {
            <app-photo-gallery [userId]="c.id" [slots]="c.photoSlots" [initial]="c.firstName.charAt(0).toUpperCase()" [alt]="'Photo of ' + c.firstName" ratio="16 / 10" fit="contain" [matched]="true" />
            <h2 class="pm-name">{{ c.firstName }}, {{ c.age }}@if (c.verified) {<app-verified-badge [size]="22" />}</h2>
            <p class="pm-city">{{ c.distanceKm | km }}</p>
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
          }
          }
          <div class="cta">
            @if (profile(); as c) {
              <a class="btn" [routerLink]="['/chat', c.id]" (click)="closeProfile()">Send a message</a>
            }
            <button type="button" class="btn btn-ghost pm-close" (click)="closeProfile()">Close</button>
            @if (profile(); as c) {
              <button type="button" class="btn btn-ghost pm-close" (click)="reporting.set(true)">Report {{ c.firstName }}</button>
            }
          </div>
        </div>
      </div>
      @if (reporting()) {
        @if (profile(); as c) {
          <app-report-sheet [userId]="c.id" [name]="c.firstName" (closed)="reporting.set(false)" (done)="reportDone(c.id)" />
        }
      }
    }
  `,
})
export class MatchesComponent implements OnInit {
  private api = inject(ApiService);
  private notif = inject(NotificationsService);

  readonly matches = signal<MatchItem[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly removingId = signal<string | null>(null);

  // ---- profile view ----
  readonly profileOpen = signal(false);
  readonly profileLoading = signal(false);
  readonly profileError = signal<string | null>(null);
  readonly profile = signal<Card | null>(null);
  readonly reporting = signal(false);

  /** Tapping the picture opens the profile. Tapping anywhere else on the row still opens the chat. */
  openProfile(e: Event, m: MatchItem): void {
    e.preventDefault();
    e.stopPropagation();
    if (this.openId()) {
      this.openId.set(null);
      return;
    }
    this.profile.set(null);
    this.profileError.set(null);
    this.profileLoading.set(true);
    this.profileOpen.set(true);
    this.api.matchProfile(m.id).subscribe({
      next: (c) => {
        this.profile.set(c);
        this.profileLoading.set(false);
      },
      error: (err) => {
        this.profileLoading.set(false);
        this.profileError.set(errorInfo(err).message);
      },
    });
  }

  closeProfile(): void {
    this.profileOpen.set(false);
    this.profile.set(null);
    this.reporting.set(false);
  }

  /** The report was sent and the match removed: close the profile and take the person off the list. */
  reportDone(userId: string): void {
    this.closeProfile();
    this.matches.set(this.matches().filter((x) => x.id !== userId));
  }

  // ---- swipe-left-to-reveal state ----
  readonly openId = signal<string | null>(null);
  private readonly dragX = signal(0);
  dragId: string | null = null;
  private startX = 0;
  private startY = 0;
  private pointerId: number | null = null;
  private moved = false;
  private readonly REVEAL = 96;

  offset(id: string): string {
    if (this.dragId === id) {
      const base = this.openId() === id ? -this.REVEAL : 0;
      const x = Math.max(-this.REVEAL, Math.min(0, base + this.dragX()));
      return `translateX(${x}px)`;
    }
    return this.openId() === id ? `translateX(${-this.REVEAL}px)` : '';
  }

  onDown(e: PointerEvent, id: string): void {
    if (this.pointerId !== null) {
      return;
    }
    this.pointerId = e.pointerId;
    this.startX = e.clientX;
    this.startY = e.clientY;
    this.moved = false;
    if (this.openId() && this.openId() !== id) {
      this.openId.set(null); // touching another row closes the open one
    }
  }

  onMove(e: PointerEvent, id: string): void {
    if (e.pointerId !== this.pointerId) {
      return;
    }
    const dx = e.clientX - this.startX;
    const dy = e.clientY - this.startY;
    if (!this.moved) {
      if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 8) {
        this.pointerId = null; // the person is scrolling
        return;
      }
      if (Math.abs(dx) < 8) {
        return;
      }
      this.moved = true;
      this.dragId = id;
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    }
    this.dragX.set(dx);
  }

  onUp(e: PointerEvent, id: string): void {
    if (e.pointerId !== this.pointerId) {
      return;
    }
    this.pointerId = null;
    if (this.moved) {
      const base = this.openId() === id ? -this.REVEAL : 0;
      const finalX = base + this.dragX();
      this.openId.set(finalX < -this.REVEAL / 2 ? id : null);
    }
    this.dragId = null;
    this.dragX.set(0);
  }

  onCancel(): void {
    this.pointerId = null;
    this.dragId = null;
    this.dragX.set(0);
  }

  /** A swipe must not open the chat, and tapping an open row just closes it. */
  onClick(e: Event): void {
    if (this.moved) {
      e.preventDefault();
      e.stopPropagation();
      this.moved = false;
      return;
    }
    if (this.openId()) {
      e.preventDefault();
      e.stopPropagation();
      this.openId.set(null);
    }
  }

  remove(m: MatchItem): void {
    if (this.removingId()) {
      return;
    }
    this.removingId.set(m.id);
    this.error.set(null);
    this.api.removeMatch(m.id).subscribe({
      next: () => {
        this.removingId.set(null);
        this.openId.set(null);
        this.matches.update((list) => list.filter((x) => x.id !== m.id));
        this.notif.refresh();
      },
      error: (e) => {
        this.removingId.set(null);
        this.error.set(errorInfo(e).message);
      },
    });
  }

  ngOnInit(): void {
    // Opening the tab clears the "new matches" part of its badge. Unread messages stay until read.
    this.api.markSeen('matches').subscribe({
      next: () => this.notif.refresh(),
      error: () => undefined,
    });
    this.api.matches().subscribe({
      next: (list) => {
        this.matches.set(list);
        this.loading.set(false);
      },
      error: (e) => {
        this.loading.set(false);
        this.error.set(errorInfo(e).message);
      },
    });
  }
}
