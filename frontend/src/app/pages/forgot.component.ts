import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService } from '../core/api.service';
import { errorInfo } from '../core/errors';

@Component({
  selector: 'app-forgot',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <div class="container page">
      <div class="panel auth">
        @if (step() === 1) {
          <h1>Forgot your password?</h1>
          <p class="sub">Enter your email and we'll send you a 6-digit code to set a new one.</p>

          @if (error()) {
            <p class="error" role="alert">{{ error() }}</p>
          }
          <form (ngSubmit)="sendCode()" novalidate>
            <div class="field">
              <label for="email">Email</label>
              <input id="email" name="email" type="email" [(ngModel)]="email" required autocomplete="email" />
            </div>
            <button class="btn btn-block" type="submit" [disabled]="busy()">
              {{ busy() ? 'Sending…' : 'Send reset code' }}
            </button>
          </form>
        } @else {
          <h1>Set a new password</h1>
          <p class="sub">
            If there is an account for <strong>{{ email }}</strong
            >, we sent it a code. It expires in 15 minutes.
          </p>

          @if (devCode()) {
            <p class="notice">
              <strong>Local dev mode:</strong> no email provider is configured, so here is your code:
              <strong>{{ devCode() }}</strong>
            </p>
          }
          @if (error()) {
            <p class="error" role="alert">{{ error() }}</p>
          }
          <form (ngSubmit)="reset()" novalidate>
            <div class="field">
              <label for="code">6-digit code</label>
              <input
                id="code"
                name="code"
                class="code-input"
                [(ngModel)]="code"
                inputmode="numeric"
                autocomplete="one-time-code"
                maxlength="6"
                placeholder="······"
              />
            </div>
            <div class="field">
              <label for="pw">New password</label>
              <input id="pw" name="pw" type="password" [(ngModel)]="password" autocomplete="new-password" />
              <span class="hint">At least 8 characters.</span>
            </div>
            <button class="btn btn-block" type="submit" [disabled]="busy()">
              {{ busy() ? 'Saving…' : 'Change password' }}
            </button>
          </form>
          <p class="divider">
            Didn't get a code?
            <button type="button" class="inline" (click)="sendCode(true)" [disabled]="busy()">Send it again</button>
          </p>
        }
        <p class="divider"><a routerLink="/login">Back to sign in</a></p>
      </div>
    </div>
  `,
  styles: [
    `
      .sub {
        color: var(--navy-600);
        margin: 0 0 20px;
        word-break: break-word;
      }
      .inline {
        background: none;
        border: 0;
        padding: 0;
        font: inherit;
        color: var(--navy-600);
        text-decoration: underline;
        cursor: pointer;
      }
    `,
  ],
})
export class ForgotComponent implements OnInit {
  private api = inject(ApiService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  email = '';
  code = '';
  password = '';
  readonly step = signal<1 | 2>(1);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly devCode = signal<string | null>(null);

  ngOnInit(): void {
    this.email = this.route.snapshot.queryParamMap.get('email') ?? '';
  }

  sendCode(again = false): void {
    this.error.set(null);
    if (!this.email.trim()) {
      this.error.set('Enter your email.');
      return;
    }
    this.busy.set(true);
    this.api.forgotPassword(this.email.trim()).subscribe({
      next: (res) => {
        this.busy.set(false);
        this.devCode.set(res.devCode);
        this.step.set(2);
        if (again) {
          this.error.set(null);
        }
      },
      error: (e) => {
        this.busy.set(false);
        this.error.set(errorInfo(e).message);
      },
    });
  }

  reset(): void {
    this.error.set(null);
    if (!/^\d{6}$/.test(this.code.trim())) {
      this.error.set('Enter the 6-digit code from your email.');
      return;
    }
    if (this.password.length < 8) {
      this.error.set('Your new password must be at least 8 characters.');
      return;
    }
    this.busy.set(true);
    this.api.resetPassword(this.email.trim(), this.code.trim(), this.password).subscribe({
      next: () => {
        this.busy.set(false);
        this.router.navigate(['/login'], { queryParams: { reset: 1 } });
      },
      error: (e) => {
        this.busy.set(false);
        this.error.set(errorInfo(e).message);
      },
    });
  }
}
