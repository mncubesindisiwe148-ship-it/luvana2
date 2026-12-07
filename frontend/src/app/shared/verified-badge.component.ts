import { Component, Input } from '@angular/core';

/** The blue tick shown next to verified people. */
@Component({
  selector: 'app-verified-badge',
  standalone: true,
  template: `
    <svg class="tick" [style.width.px]="size" [style.height.px]="size" viewBox="0 0 24 24" role="img" aria-label="Verified">
      <title>Verified</title>
      <circle cx="12" cy="12" r="11" fill="#1d9bf0" />
      <path d="M7 12.5l3.2 3.2L17 8.8" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
  `,
  styles: [
    `
      :host {
        display: inline-flex;
        vertical-align: middle;
        margin-left: 6px;
      }
      .tick {
        display: block;
      }
    `,
  ],
})
export class VerifiedBadgeComponent {
  @Input() size = 20;
}
