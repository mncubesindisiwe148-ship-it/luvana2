import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { errorInfo } from '../core/errors';

@Component({
  selector: 'app-verify',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <div class="container page">
      <div class="panel auth">
        <h1>Check your email</h1>
        <p class="sub">
          We sent a 6-digit code to <strong>{{ email }}</strong
          >. It expires in 15 minutes.
        </p>

        @if (devCode()) {
          <p class="notice">
            <strong>Local dev mode:</strong> no email provider is configured, so here is your code:
            <strong>{{ devCode() }}</strong>
          </p>
        }
        @if (info()) {
          <p class="notice">{{ info() }}</p>
        }
        @if (error()) {
          <p class="error" role="alert">{{ error() }}</p>
        }

        <form (ngSubmit)="submit()" novalidate>
          <div class="field">
            <label for="code">Verification code</label>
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
          <button class="btn btn-block" type="submit" [disabled]="busy()">
            {{ busy() ? 'Verifying…' : 'Verify and continue' }}
          </button>
        </form>

        <p class="divider">
          Didn't get it?
          <button type="button" class="inline" (click)="resend()" [disabled]="cooldown() > 0">
            {{ cooldown() > 0 ? 'Resend in ' + cooldown() + 's' : 'Send a new code' }}
          </button>
        </p>
        <p class="divider"><a routerLink="/register">Use a different email</a></p>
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
      .inline:disabled {
        color: var(--navy-600);
        opacity: 0.6;
        text-decoration: none;
        cursor: default;
      }
    `,
  ],
})
export class VerifyComponent implements OnInit, OnDestroy {
  private api = inject(ApiService);
  private auth = inject(AuthService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  email = '';
  code = '';
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly info = signal<string | null>(null);
  readonly devCode = signal<string | null>(null);
  readonly cooldown = signal(0);
  private timer: ReturnType<typeof setInterval> | null = null;

  ngOnInit(): void {
    this.email = this.route.snapshot.queryParamMap.get('email') ?? '';
    if (!this.email) {
      this.router.navigateByUrl('/register');
      return;
    }
    const state = history.state as { devCode?: string | null } | null;
    if (state?.devCode) {
      this.devCode.set(state.devCode);
    }
    this.startCooldown(60);
  }

  ngOnDestroy(): void {
    if (this.timer) {
      clearInterval(this.timer);
    }
  }

  submit(): void {
    this.error.set(null);
    this.info.set(null);
    const code = this.code.trim();
    if (!/^\d{6}$/.test(code)) {
      this.error.set('Enter the 6-digit code from your email.');
      return;
    }
    this.busy.set(true);
    this.api.verify(this.email, code).subscribe({
      next: (res) => {
        this.busy.set(false);
        this.auth.setSession(res);
        this.router.navigateByUrl(res.me.profileComplete ? '/discover' : '/onboarding');
      },
      error: (e) => {
        this.busy.set(false);
        const info = errorInfo(e);
        if (info.code === 'ALREADY_VERIFIED') {
          this.router.navigateByUrl('/login');
          return;
        }
        this.error.set(info.message);
      },
    });
  }

  resend(): void {
    this.error.set(null);
    this.info.set(null);
    this.api.resend(this.email).subscribe({
      next: (res) => {
        this.info.set('A new code is on its way.');
        this.devCode.set(res.devCode);
        this.startCooldown(60);
      },
      error: (e) => this.error.set(errorInfo(e).message),
    });
  }

  private startCooldown(seconds: number): void {
    if (this.timer) {
      clearInterval(this.timer);
    }
    this.cooldown.set(seconds);
    this.timer = setInterval(() => {
      const next = this.cooldown() - 1;
      this.cooldown.set(Math.max(0, next));
      if (next <= 0 && this.timer) {
        clearInterval(this.timer);
        this.timer = null;
      }
    }, 1000);
  }
}
