import { Component, Input, OnChanges, SimpleChanges, signal } from '@angular/core';
import { PhotoComponent } from './photo.component';

/** Shows all of a person's photos (up to 4) one at a time, with arrows and dots. */
@Component({
  selector: 'app-photo-gallery',
  standalone: true,
  imports: [PhotoComponent],
  template: `
    <div class="gal">
      @if (slots.length > 0) {
        <app-photo [userId]="userId" [slot]="slots[index()]" [initial]="initial" [alt]="alt" [ratio]="ratio" [fit]="fit" [matched]="matched" />
      } @else {
        <app-photo [userId]="userId" [initial]="initial" [alt]="alt" [ratio]="ratio" [fit]="fit" [matched]="matched" />
      }
      @if (slots.length > 1) {
        <button type="button" class="nav prev" (click)="step(-1)" aria-label="Previous photo">‹</button>
        <button type="button" class="nav next" (click)="step(1)" aria-label="Next photo">›</button>
        <div class="dots" aria-hidden="true">
          @for (s of slots; track s; let i = $index) {
            <span [class.on]="i === index()"></span>
          }
        </div>
      }
    </div>
  `,
  styles: [
    `
      .gal {
        position: relative;
      }
      .nav {
        position: absolute;
        top: 50%;
        transform: translateY(-50%);
        width: 38px;
        height: 38px;
        border-radius: 50%;
        border: 0;
        background: rgba(8, 26, 58, 0.55);
        color: #fff;
        font-size: 1.5rem;
        line-height: 1;
        cursor: pointer;
      }
      .prev {
        left: 8px;
      }
      .next {
        right: 8px;
      }
      .dots {
        position: absolute;
        bottom: 10px;
        left: 0;
        right: 0;
        display: flex;
        justify-content: center;
        gap: 6px;
      }
      .dots span {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: rgba(255, 255, 255, 0.55);
      }
      .dots span.on {
        background: #fff;
      }
    `,
  ],
})
export class PhotoGalleryComponent implements OnChanges {
  @Input({ required: true }) userId!: string;
  @Input() slots: number[] = [];
  @Input() initial = '';
  @Input() alt = 'Profile photo';
  @Input() ratio = '4 / 5';
  @Input() fit: 'cover' | 'contain' = 'cover';
  @Input() matched = false;

  readonly index = signal(0);

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['userId'] || changes['slots']) {
      this.index.set(0);
    }
  }

  step(delta: number): void {
    const n = this.slots.length;
    if (n > 0) {
      this.index.update((i) => (i + delta + n) % n);
    }
  }
}
