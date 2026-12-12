import { Component, Input, OnChanges, OnDestroy, SimpleChanges, inject, signal } from '@angular/core';
import { ApiService } from '../core/api.service';

/** Shows a user's profile photo (fetched with the auth header), or their initial while it loads. */
@Component({
  selector: 'app-photo',
  standalone: true,
  template: `
    <div class="photo" [class.round]="round" [style.aspect-ratio]="ratio">
      @if (url(); as src) {
        <img [src]="src" [alt]="alt" [style.object-fit]="fit" />
      } @else {
        <span class="ph">{{ initial }}</span>
      }
    </div>
  `,
  styles: [
    `
      .photo {
        width: 100%;
        background: var(--navy-800);
        color: var(--sky-300);
        border-radius: 22px;
        overflow: hidden;
        display: grid;
        place-items: center;
        position: relative;
      }
      .photo.round {
        border-radius: 50%;
      }
      img {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
      }
      .ph {
        font: 700 2rem var(--serif);
      }
    `,
  ],
})
export class PhotoComponent implements OnChanges, OnDestroy {
  @Input({ required: true }) userId!: string;
  @Input() initial = '';
  @Input() alt = 'Profile photo';
  @Input() round = false;
  @Input() ratio = '4 / 5';
  /** 'cover' fills the box (crops the edges); 'contain' shows the whole picture inside the box. */
  @Input() fit: 'cover' | 'contain' = 'cover';
  /** Change this number to force the photo to reload (e.g. after uploading a new one). */
  @Input() version = 0;
  /** Which of the person's photos to show. Leave out for their main photo. */
  @Input() slot?: number;
  /** Set for matches so a freshly unlocked (sharp) photo is fetched instead of an old blurred copy. */
  @Input() matched = false;

  private api = inject(ApiService);
  readonly url = signal<string | null>(null);
  private objectUrl: string | null = null;

  ngOnChanges(changes: SimpleChanges): void {
    if ((changes['userId'] || changes['version'] || changes['slot'] || changes['matched']) && this.userId) {
      this.release();
      const id = this.userId;
      const v = this.version;
      this.api.photo(id, v, this.slot, this.matched).subscribe({
        next: (blob) => {
          if (id !== this.userId) {
            return;
          }
          this.objectUrl = URL.createObjectURL(blob);
          this.url.set(this.objectUrl);
        },
        error: () => this.url.set(null),
      });
    }
  }

  ngOnDestroy(): void {
    this.release();
  }

  private release(): void {
    if (this.objectUrl) {
      URL.revokeObjectURL(this.objectUrl);
      this.objectUrl = null;
    }
    this.url.set(null);
  }
}
