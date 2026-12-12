import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { AuthService } from './core/auth.service';
import { NotificationsService } from './core/notifications.service';
import { LogoComponent } from './shared/logo.component';
import { AdBannerComponent } from './shared/ad-banner.component';
import { AD_SLOT } from './core/ads.config';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, LogoComponent, AdBannerComponent],
  template: `
    <header class="nav">
      <div class="container nav-inner">
        <a routerLink="/" class="brand" aria-label="Luvana home"><app-logo /></a>
        @if (auth.me(); as me) {
          <nav class="links" aria-label="Main">
            @if (me.profileComplete) {
              <a routerLink="/discover" routerLinkActive="active">Discover</a>
              <a routerLink="/likes" routerLinkActive="active">
                Likes
                @if (notif.likes() > 0) {
                  <span class="badge">{{ badge(notif.likes()) }}</span>
                }
              </a>
              <a routerLink="/matches" routerLinkActive="active">
                Matches
                @if (notif.matches() > 0) {
                  <span class="badge">{{ badge(notif.matches()) }}</span>
                }
              </a>
              <a routerLink="/surprise" routerLinkActive="active">Surprise</a>
            }
            <a routerLink="/profile" routerLinkActive="active">Profile</a>
            <button type="button" class="link-btn" (click)="auth.logout()">Log out</button>
          </nav>
        }
      </div>
    </header>
    <main [class.no-tabbar]="chatMode()" [class.has-ad]="showAd()">
      <router-outlet />
    </main>
    <footer class="footer">Luvana · hear who you're falling for</footer>

    @if (showAd()) {
      <app-ad-banner />
    }

    @if (auth.me(); as me) {
      @if (me.profileComplete && !chatMode()) {
        <nav class="tabbar" aria-label="Main">
          <a routerLink="/discover" routerLinkActive="active">
            <span class="tab-icon" aria-hidden="true">🧭</span>
            <span>Discover</span>
          </a>
          <a routerLink="/likes" routerLinkActive="active">
            <span class="tab-icon" aria-hidden="true">
              💙
              @if (notif.likes() > 0) {
                <span class="badge on-icon">{{ badge(notif.likes()) }}</span>
              }
            </span>
            <span>Likes</span>
          </a>
          <a routerLink="/matches" routerLinkActive="active">
            <span class="tab-icon" aria-hidden="true">
              💬
              @if (notif.matches() > 0) {
                <span class="badge on-icon">{{ badge(notif.matches()) }}</span>
              }
            </span>
            <span>Matches</span>
          </a>
          <a routerLink="/surprise" routerLinkActive="active">
            <span class="tab-icon" aria-hidden="true">🎁</span>
            <span>Surprise</span>
          </a>
          <a routerLink="/profile" routerLinkActive="active">
            <span class="tab-icon" aria-hidden="true">👤</span>
            <span>Profile</span>
          </a>
        </nav>
      }
    }
  `,
})
export class AppComponent implements OnInit, OnDestroy {
  auth = inject(AuthService);
  notif = inject(NotificationsService);
  private router = inject(Router);

  readonly chatMode = signal(false);

  /** The banner shows for signed-in members on every page except chat, so it never sits by the typing box. */
  showAd(): boolean {
    const me = this.auth.me();
    return AD_SLOT !== '' && !!me && me.profileComplete && !this.chatMode();
  }
  private timer: ReturnType<typeof setInterval> | null = null;

  ngOnInit(): void {
    this.chatMode.set(this.router.url.startsWith('/chat'));

    this.router.events
      .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
      .subscribe((e) => {
        this.chatMode.set(e.urlAfterRedirects.startsWith('/chat'));
        this.notif.refresh();
      });

    if (this.auth.hasToken()) {
      this.auth.ensureMe().then(() => this.notif.refresh());
    }

    // Check for new likes, matches and messages every 15 seconds while the app is open.
    this.timer = setInterval(() => {
      if (!document.hidden && this.auth.me()?.profileComplete) {
        this.notif.refresh();
      }
    }, 15000);
  }

  ngOnDestroy(): void {
    if (this.timer) {
      clearInterval(this.timer);
    }
  }

  badge(n: number): string {
    return n > 99 ? '+99' : `+${n}`;
  }
}
