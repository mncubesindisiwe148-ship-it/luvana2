import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService, MatchItem } from '../core/api.service';
import { errorInfo } from '../core/errors';
import { NotificationsService } from '../core/notifications.service';
import { PhotoComponent } from '../shared/photo.component';
import { VerifiedBadgeComponent } from '../shared/verified-badge.component';

@Component({
  selector: 'app-matches',
  standalone: true,
  imports: [RouterLink, PhotoComponent, VerifiedBadgeComponent],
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
              <div class="avatar-wrap">
                <app-photo [userId]="m.id" [initial]="m.firstName.charAt(0).toUpperCase()" [alt]="'Photo of ' + m.firstName" [round]="true" ratio="1 / 1" />
              </div>
              <div class="grow">
                <strong>{{ m.firstName }}, {{ m.age }}@if (m.verified) {<app-verified-badge [size]="18" />}</strong>
                <span>{{ m.city }}</span>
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
  `,
})
export class MatchesComponent implements OnInit {
  private api = inject(ApiService);
  private notif = inject(NotificationsService);

  readonly matches = signal<MatchItem[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly removingId = signal<string | null>(null);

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
