import { Component, Input } from '@angular/core';
import { INTENTIONS, SKIN_TONES, interest } from './traits';

export interface Facts {
  heightCm: number | null;
  skinTone: string | null;
  intention: string | null;
  interests: string[];
}

/** Height, skin tone, what they're looking for, and interests, as small pills. */
@Component({
  selector: 'app-profile-facts',
  standalone: true,
  template: `
    <div class="facts">
      @if (facts.intention) {
        <span class="pill intent">{{ intentionText() }}</span>
      }
      @if (facts.heightCm) {
        <span class="pill">📏 {{ facts.heightCm }} cm</span>
      }
      @if (tone(); as t) {
        <span class="pill"><span class="swatch" [style.background]="t.color"></span>{{ t.label }} skin</span>
      }
    </div>
    @if (facts.interests.length > 0) {
      <div class="ints">
        @for (code of facts.interests; track code) {
          <span class="int">{{ label(code) }}</span>
        }
      </div>
    }
  `,
  styles: [
    `
      :host {
        display: block;
        margin: 10px 0 4px;
      }
      .facts,
      .ints {
        display: flex;
        flex-wrap: wrap;
        gap: 7px;
      }
      .ints {
        margin-top: 10px;
      }
      .pill {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 6px 12px;
        border-radius: 999px;
        background: #fff;
        color: var(--navy-800);
        font: 600 0.85rem var(--sans);
      }
      .pill.intent {
        background: var(--navy-800);
        color: #fff;
      }
      .swatch {
        width: 14px;
        height: 14px;
        border-radius: 50%;
        border: 1px solid rgba(8, 26, 58, 0.25);
      }
      .int {
        padding: 5px 11px;
        border-radius: 999px;
        border: 1.5px solid var(--navy-700);
        color: var(--navy-800);
        font: 600 0.82rem var(--sans);
      }
    `,
  ],
})
export class ProfileFactsComponent {
  @Input({ required: true }) facts!: Facts;

  tone() {
    return SKIN_TONES.find((s) => s.code === this.facts.skinTone);
  }

  intentionText(): string {
    const i = INTENTIONS.find((x) => x.code === this.facts.intention);
    return i ? `${i.emoji} ${i.label}` : '';
  }

  label(code: string): string {
    const i = interest(code);
    return `${i.emoji} ${i.label}`;
  }
}
