import { Injectable, inject, signal } from '@angular/core';
import { ApiService } from './api.service';
import { getToken } from './token';

/** Keeps the numbers for the +n badges on the Likes and Matches tabs. */
@Injectable({ providedIn: 'root' })
export class NotificationsService {
  private api = inject(ApiService);

  /** New likes since the Likes tab was last opened. */
  readonly likes = signal(0);
  /** New matches since the Matches tab was last opened, plus unread messages. */
  readonly matches = signal(0);

  refresh(): void {
    if (!getToken()) {
      this.clear();
      return;
    }
    this.api.notifications().subscribe({
      next: (n) => {
        this.likes.set(n.likes);
        this.matches.set(n.matches);
      },
      error: () => {
        /* keep showing the last numbers; the next refresh will try again */
      },
    });
  }

  clear(): void {
    this.likes.set(0);
    this.matches.set(0);
  }
}
