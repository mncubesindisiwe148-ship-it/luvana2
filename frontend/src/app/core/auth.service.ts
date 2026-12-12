import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiService, AuthResponse, Me } from './api.service';
import { NotificationsService } from './notifications.service';
import { clearToken, getToken, setToken } from './token';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private api = inject(ApiService);
  private router = inject(Router);
  private notifications = inject(NotificationsService);

  /** The signed-in user, once loaded. Drives the navigation bar. */
  readonly me = signal<Me | null>(null);

  hasToken(): boolean {
    return !!getToken();
  }

  async ensureMe(force = false): Promise<Me | null> {
    if (!getToken()) {
      return null;
    }
    if (this.me() && !force) {
      return this.me();
    }
    try {
      const me = await firstValueFrom(this.api.me());
      this.me.set(me);
      return me;
    } catch {
      return null;
    }
  }

  setSession(res: AuthResponse): void {
    setToken(res.token);
    this.me.set(res.me);
  }

  clearSession(): void {
    clearToken();
    this.me.set(null);
    this.notifications.clear();
  }

  logout(): void {
    this.clearSession();
    this.router.navigateByUrl('/');
  }
}
