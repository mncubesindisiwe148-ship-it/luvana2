import { Component, OnInit, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from './core/auth.service';
import { LogoComponent } from './shared/logo.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, LogoComponent],
  template: `
    <header class="nav">
      <div class="container nav-inner">
        <a routerLink="/" class="brand" aria-label="Luvana home"><app-logo /></a>
        @if (auth.me(); as me) {
          <nav class="links" aria-label="Main">
            @if (me.profileComplete) {
              <a routerLink="/discover" routerLinkActive="active">Discover</a>
              <a routerLink="/matches" routerLinkActive="active">Matches</a>
            }
            <a routerLink="/profile" routerLinkActive="active">Profile</a>
            <button type="button" class="link-btn" (click)="auth.logout()">Log out</button>
          </nav>
        }
      </div>
    </header>
    <main>
      <router-outlet />
    </main>
    <footer class="footer">Luvana · hear who you're falling for</footer>

    @if (auth.me(); as me) {
      @if (me.profileComplete) {
        <nav class="tabbar" aria-label="Main">
          <a routerLink="/discover" routerLinkActive="active">
            <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
              <path d="M12 21C6 16.4 3 13.6 3 10a4.5 4.5 0 0 1 8.2-2.5L12 8.8l.8-1.3A4.5 4.5 0 0 1 21 10c0 3.600-3 6.400-9 11z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" />
            </svg>
            <span>Discover</span>
          </a>
          <a routerLink="/matches" routerLinkActive="active">
            <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
              <path d="M4 5h16v11H9l-5 4z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" />
            </svg>
            <span>Matches</span>
          </a>
          <a routerLink="/profile" routerLinkActive="active">
            <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
              <circle cx="12" cy="8" r="4" fill="none" stroke="currentColor" stroke-width="1.8" />
              <path d="M4 21c0-4 3.600-6 8-6s8 2 8 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
            </svg>
            <span>Profile</span>
          </a>
        </nav>
      }
    }
  `,
})
export class AppComponent implements OnInit {
  auth = inject(AuthService);

  ngOnInit(): void {
    if (this.auth.hasToken()) {
      this.auth.ensureMe();
    }
  }
}
