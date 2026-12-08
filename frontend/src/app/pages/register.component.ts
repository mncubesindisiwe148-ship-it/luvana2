import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../core/api.service';
import { errorInfo } from '../core/errors';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <div class="container page">
      <div class="panel auth">
        <h1>Create your account</h1>
        <p class="muted-dark">Start with the basics. We'll email you a code to confirm it's you.</p>

        @if (error()) {
          <p class="error" role="alert">{{ error() }}</p>
        }

        <form (ngSubmit)="submit()" #f="ngForm" novalidate>
          <div class="field">
            <label for="firstName">First name</label>
            <input id="firstName" name="firstName" [(ngModel)]="firstName" required maxlength="50" autocomplete="given-name" />
          </div>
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
              minlength="8"
              maxlength="72"
              autocomplete="new-password"
            />
            <span class="hint">At least 8 characters.</span>
          </div>
          <button class="btn btn-block" type="submit" [disabled]="busy()">
            {{ busy() ? 'Creating…' : 'Create account' }}
          </button>
        </form>

        <p class="hint" style="text-align:center;margin-top:10px">
          By creating an account you confirm you are 18+ and agree to the
          <a href="/terms.html" target="_blank" rel="noopener">Terms</a> and
          <a href="/privacy.html" target="_blank" rel="noopener">Privacy Policy</a>.
        </p>

        <p class="divider">Already have an account? <a routerLink="/login">Sign in</a></p>
      </div>
    </div>
  `,
  styles: [
    `
      .muted-dark {
        color: var(--navy-600);
        margin: 0 0 20px;
      }
    `,
  ],
})
export class RegisterComponent {
  private api = inject(ApiService);
  private router = inject(Router);

  firstName = '';
  email = '';
  password = '';
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);

  submit(): void {
    this.error.set(null);
    if (!this.firstName.trim() || !this.email.trim() || this.password.length < 8) {
      this.error.set('Please fill in your name, a valid email and a password of at least 8 characters.');
      return;
    }
    this.busy.set(true);
    this.api
      .register({ email: this.email.trim(), password: this.password, firstName: this.firstName.trim() })
      .subscribe({
        next: (res) => {
          this.busy.set(false);
          this.router.navigate(['/verify'], {
            queryParams: { email: res.email },
            state: { devCode: res.devCode },
          });
        },
        error: (e) => {
          this.busy.set(false);
          this.error.set(errorInfo(e).message);
        },
      });
  }
}
