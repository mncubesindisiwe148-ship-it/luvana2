import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-landing',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="hero container">
      <p class="eyebrow">South African first dating</p>
      <h1>Listen to who you're falling for.</h1>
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
  `,
})
export class LandingComponent {}
