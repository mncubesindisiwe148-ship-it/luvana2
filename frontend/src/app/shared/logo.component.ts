import { Component } from '@angular/core';

@Component({
  selector: 'app-logo',
  standalone: true,
  template: `
    <span class="logo">
      <svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true">
        <path
          d="M16 28C8 21.5 3 17.4 3 11.8 3 8 5.9 5 9.6 5c2.6 0 5 1.4 6.4 3.6C17.4 6.4 19.8 5 22.4 5 26.1 5 29 8 29 11.8c0 5.6-5 9.7-13 16.2z"
          fill="#9fd0ff"
        />
        <path
          d="M9 14v3M12.5 11v9M16 8.5v14M19.5 11v9M23 14v3"
          stroke="#081a3a"
          stroke-width="1.8"
          stroke-linecap="round"
          fill="none"
        />
      </svg>
      <span class="logo-text">Luvana</span>
    </span>
  `,
  styles: [
    `
      .logo {
        display: inline-flex;
        align-items: center;
        gap: 8px;
      }
      .logo-text {
        font-family: var(--serif);
        font-size: 1.6rem;
        font-weight: 700;
        letter-spacing: 0.01em;
        color: var(--sky-200);
      }
    `,
  ],
})
export class LogoComponent {}
