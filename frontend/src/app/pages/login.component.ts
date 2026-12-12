import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { errorInfo } from '../core/errors';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <div class="container page">
      <div class="panel auth">
        <h1>Welcome back</h1>
        <p class="sub">Sign in to hear who's been waiting.</p>

        @if (resetDone) {
          <p class="notice">Your password was changed. Sign in with the new one.</p>
        }
        @if (error()) {
          <p class="error" role="alert">{{ error() }}</p>
        }

        <form (ngSubmit)="submit()" novalidate>
          <div class="field">
            <label for="email">Email</label>
            <input id="email" name="email" type="email" [(ngModel)]="email" required autocomplete="email" />
          </div>
          <div class="field">
            <label for="password">Password</label>
            <input
              id="password"
              name="password"
              type="password"
              [(ngModel)]="password"
              required
              autocomplete="current-password"
            />
          </div>
          <button class="btn btn-block" type="submit" [disabled]="busy()">
            {{ busy() ? 'Signing in…' : 'Sign in' }}
          </button>
        </form>

        <p class="divider"><a routerLink="/forgot" [queryParams]="{ email: email.trim() || null }">Forgot your password?</a></p>

        <p class="divider">New to Luvana? <a routerLink="/register">Create an account</a></p>
      </div>
    </div>
  `,
  styles: [
    `
      .sub {
        color: var(--navy-600);
        margin: 0 0 20px;
      }
    `,
  ],
})
export class LoginComponent {
  private api = inject(ApiService);
  private auth = inject(AuthService);
  private router = inject(Router);
  readonly resetDone = !!inject(ActivatedRoute).snapshot.queryParamMap.get('reset');

  email = '';
  password = '';
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);

  submit(): void {
    this.error.set(null);
    if (!this.email.trim() || !this.password) {
      this.error.set('Enter your email and password.');
      return;
    }
    this.busy.set(true);
    this.api.login(this.email.trim(), this.password).subscribe({
      next: (res) => {
        this.busy.set(false);
        this.auth.setSession(res);
        this.router.navigateByUrl(res.me.profileComplete ? '/discover' : '/onboarding');
      },
      error: (e) => {
        this.busy.set(false);
        const info = errorInfo(e);
        if (info.code === 'EMAIL_NOT_VERIFIED') {
          this.router.navigate(['/verify'], { queryParams: { email: this.email.trim().toLowerCase() } });
          return;
        }
        this.error.set(info.message);
      },
    });
  }
}
