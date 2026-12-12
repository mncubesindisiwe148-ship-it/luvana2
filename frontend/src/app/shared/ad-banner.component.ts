import { AfterViewInit, Component } from '@angular/core';
import { AD_CLIENT, AD_SLOT } from '../core/ads.config';

/** A slim Google AdSense banner. It is drawn once and stays put while people move between pages. */
@Component({
  selector: 'app-ad-banner',
  standalone: true,
  template: `
    @if (slot) {
      <div class="ad-bar" role="complementary" aria-label="Advertisement">
        <ins
          class="adsbygoogle"
          style="display: block; width: 100%; height: 60px"
          [attr.data-ad-client]="client"
          [attr.data-ad-slot]="slot"
          data-ad-format="horizontal"
          data-full-width-responsive="false"
        ></ins>
      </div>
    }
  `,
  styles: [
    `
      .ad-bar {
        position: fixed;
        left: 0;
        right: 0;
        bottom: 0;
        z-index: 15;
        height: 68px;
        padding: 4px 8px;
        background: rgba(8, 26, 58, 0.96);
        border-top: 1px solid rgba(159, 208, 255, 0.18);
        overflow: hidden;
      }
      @media (max-width: 720px) {
        /* sits just above the tab bar */
        .ad-bar {
          bottom: calc(66px + env(safe-area-inset-bottom));
        }
      }
    `,
  ],
})
export class AdBannerComponent implements AfterViewInit {
  readonly client = AD_CLIENT;
  readonly slot = AD_SLOT;

  ngAfterViewInit(): void {
    if (!this.slot) {
      return;
    }
    try {
      const w = window as unknown as { adsbygoogle?: unknown[] };
      (w.adsbygoogle = w.adsbygoogle || []).push({});
    } catch {
      // Ads are optional: if the script was blocked, the app carries on without them.
    }
  }
}
