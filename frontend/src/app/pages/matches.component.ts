import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService, MatchItem } from '../core/api.service';
import { errorInfo } from '../core/errors';
import { NotificationsService } from '../core/notifications.service';
import { PhotoComponent } from '../shared/photo.component';

@Component({
  selector: 'app-matches',
  standalone: true,
  imports: [RouterLink, PhotoComponent],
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
        <div class="list">
          @for (m of matches(); track m.id) {
            <a class="list-item" [routerLink]="['/chat', m.id]">
              <div class="avatar-wrap">
                <app-photo [userId]="m.id" [initial]="m.firstName.charAt(0).toUpperCase()" [alt]="'Photo of ' + m.firstName" [round]="true" ratio="1 / 1" />
              </div>
              <div class="grow">
                <strong>{{ m.firstName }}, {{ m.age }}</strong>
                <span>{{ m.city }}</span>
              </div>
              @if (m.unread > 0) {
                <span class="badge inline">+{{ m.unread > 99 ? 99 : m.unread }}</span>
              }
            </a>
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
