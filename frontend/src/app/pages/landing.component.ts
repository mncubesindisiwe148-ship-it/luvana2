import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-landing',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="hero container">
      <p class="eyebrow">Voice-first dating</p>
      <h1>Hear who you're falling for.</h1>
      <p class="lede">
        On Luvana, every single profile comes with a voice note. No endless photo scrolling, no guessing at tone —
        just real voices and real chemistry, from the very first hello.
      </p>
      <div class="cta">
        <a routerLink="/register" class="btn">Create your account</a>
        <a routerLink="/login" class="btn btn-ghost">Sign in</a>
      </div>
    </section>

    <section class="container features">
      <article class="feature">
        <h3>Everyone speaks</h3>
        <p>A voice note is required to join. Everyone you meet has said hello in their own voice.</p>
      </article>
      <article class="feature">
        <h3>Prompts with personality</h3>
        <p>Answer a prompt that shows who you are, then let your voice carry the rest.</p>
      </article>
      <article class="feature">
        <h3>Matches that mean it</h3>
        <p>Like someone, and if they like you back, start talking. Simple, warm, designed to be deleted.</p>
      </article>
    </section>

    <section class="container how" aria-labelledby="how-title">
      <h2 id="how-title">See how it works</h2>
      <p class="how-sub">Hear a voice first. See the face when you match.</p>
      <div class="phones" role="list">
        @for (s of screens; track s.src) {
          <figure class="phone-card" role="listitem">
            <div class="phone">
              <img [src]="s.src" [alt]="s.alt" width="780" height="1688" loading="lazy" decoding="async" />
            </div>
            <figcaption>
              <strong>{{ s.title }}</strong>
              <span>{{ s.text }}</span>
            </figcaption>
          </figure>
        }
      </div>
      <p class="how-note">Screens show demo profiles.</p>
    </section>
  `,
  styles: [
    `
      .how {
        padding-top: 28px;
        padding-bottom: 56px;
        text-align: center;
      }
      .how h2 {
        font-size: clamp(1.8rem, 5vw, 2.6rem);
        color: var(--sky-100);
        margin-bottom: 6px;
      }
      .how-sub {
        margin: 0 0 22px;
        color: var(--sky-200);
      }
      .phones {
        display: flex;
        gap: 18px;
        overflow-x: auto;
        scroll-snap-type: x mandatory;
        padding: 6px 4px 18px;
        -webkit-overflow-scrolling: touch;
      }
      .phone-card {
        flex: 0 0 min(72vw, 270px);
        margin: 0;
        scroll-snap-align: center;
      }
      .phone {
        padding: 8px;
        border-radius: 36px;
        background: #07142e;
        border: 2px solid rgba(159, 208, 255, 0.35);
        box-shadow: 0 18px 40px rgba(0, 0, 0, 0.35);
        position: relative;
      }
      .phone::before {
        content: '';
        position: absolute;
        top: 14px;
        left: 50%;
        width: 54px;
        height: 6px;
        border-radius: 999px;
        background: rgba(255, 255, 255, 0.28);
        transform: translateX(-50%);
        z-index: 1;
      }
      .phone img {
        display: block;
        width: 100%;
        height: auto;
        border-radius: 28px;
      }
      figcaption {
        display: grid;
        gap: 4px;
        margin-top: 14px;
        color: var(--sky-200);
        font-size: 0.92rem;
      }
      figcaption strong {
        color: var(--sky-300);
        font: 700 1.1rem var(--serif);
      }
      .how-note {
        margin: 6px 0 0;
        font-size: 0.8rem;
        color: var(--muted);
      }
      @media (min-width: 900px) {
        .phones {
          justify-content: center;
          overflow: visible;
          gap: 32px;
        }
      }
    `,
  ],
})
export class LandingComponent {
  readonly screens = [
    {
      src: '/screens/discover.webp',
      alt: 'Discover screen showing a profile with a voice note player, interests and a blurred photo that unlocks when you match',
      title: 'Hear them first',
      text: 'Every profile starts with a voice note. Photos stay blurred, so you meet the person, not just the face.',
    },
    {
      src: '/screens/traits.webp',
      alt: 'Profile traits screen with height, skin tone, what you are looking for and interest buttons',
      title: 'Know what they are about',
      text: 'Interests, height and what they are looking for, all chosen with a tap.',
    },
    {
      src: '/screens/match.webp',
      alt: 'A matched profile with the photo unlocked, voice note, interests and a send message button',
      title: 'Match to unlock',
      text: 'When you both like each other, the photos unlock and you can start talking.',
    },
  ];
}
