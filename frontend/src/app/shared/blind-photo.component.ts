import { Component, Input } from '@angular/core';
import { PhotoComponent } from './photo.component';

/**
 * A photo the server has blurred into soft colours. Blind dating: you get a feel for someone, not their face,
 * until you match.
 */
@Component({
  selector: 'app-blind-photo',
  standalone: true,
  imports: [PhotoComponent],
  template: `
    <div class="blind">
      <app-photo [userId]="userId" [initial]="initial" [alt]="alt" [ratio]="ratio" />
      <span class="lock">🔒 Photos unlock when you match</span>
    </div>
  `,
  styles: [
    `
      .blind {
        position: relative;
      }
      .lock {
        position: absolute;
        left: 50%;
        bottom: 12px;
        transform: translateX(-50%);
        padding: 6px 14px;
        border-radius: 999px;
        background: rgba(8, 26, 58, 0.7);
        color: #fff;
        font: 600 0.8rem var(--sans);
        white-space: nowrap;
      }
    `,
  ],
})
export class BlindPhotoComponent {
  @Input({ required: true }) userId!: string;
  @Input() initial = '';
  @Input() alt = 'Blurred photo';
  @Input() ratio = '16 / 10';
}
