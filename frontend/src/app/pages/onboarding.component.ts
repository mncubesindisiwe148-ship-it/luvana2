import { DatePipe } from '@angular/common';
import { Component, OnDestroy, OnInit, ViewChild, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService, CheckoutInfo, Gender, Interest, Me, ProfileInput } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { errorInfo } from '../core/errors';
import { RecordedVoice, VoiceRecorderComponent } from '../shared/voice-recorder.component';
import { VoicePlayerComponent } from '../shared/voice-player.component';
import { PhotoComponent } from '../shared/photo.component';
import { PhotoGalleryComponent } from '../shared/photo-gallery.component';
import { PhotoEditorComponent } from '../shared/photo-editor.component';
import { FaceScanComponent } from '../shared/face-scan.component';
import { VerifiedBadgeComponent } from '../shared/verified-badge.component';

const PROMPTS = [
  'A simple pleasure of mine is…',
  "I'm weirdly good at…",
  'The way to win me over is…',
  "We'll get along if…",
  'My most controversial opinion is…',
  'Together, we could…',
  'The best part of my week is…',
];

@Component({
  selector: 'app-onboarding',
  standalone: true,
  imports: [FormsModule, RouterLink, VoiceRecorderComponent, VoicePlayerComponent, PhotoComponent, PhotoEditorComponent, PhotoGalleryComponent, FaceScanComponent, VerifiedBadgeComponent, DatePipe],
  template: `
    <div class="container page tight">
      <div class="wrap">
        <button type="button" class="hero" (click)="showPreview.set(true)" aria-label="Preview your profile">
          @if (hasPhoto()) {
            <app-photo [userId]="myId()" [version]="photoVersion()" ratio="2 / 1" />
          } @else {
            <span class="hero-empty">📷 Add your first photo</span>
          }
          <span class="hero-shade"></span>
          <span class="hero-info">
            <span class="hero-name">
              {{ displayName() || 'Your name' }}@if (age() !== null) {, {{ age() }}}
              @if (verified()) {
                <app-verified-badge [size]="22" />
              }
            </span>
            <span class="hero-sub">{{ savedCity() || 'Complete your profile below' }}</span>
          </span>
          <span class="hero-chip">👁 Preview</span>
        </button>

        <div class="tabs" role="tablist" aria-label="Profile sections">
          <button type="button" role="tab" class="tab" [class.on]="tab() === 'profile'" [attr.aria-selected]="tab() === 'profile'" (click)="tab.set('profile')">
            <span class="dot" [class.done]="detailsDone()">{{ detailsDone() ? '✓' : '1' }}</span> Profile
          </button>
          <button type="button" role="tab" class="tab" [class.on]="tab() === 'photos'" [attr.aria-selected]="tab() === 'photos'" (click)="tab.set('photos')">
            <span class="dot" [class.done]="hasPhoto()">{{ hasPhoto() ? '✓' : '2' }}</span> Photos
          </button>
          <button type="button" role="tab" class="tab" [class.on]="tab() === 'voice'" [attr.aria-selected]="tab() === 'voice'" (click)="tab.set('voice')">
            <span class="dot" [class.done]="hasVoice()">{{ hasVoice() ? '✓' : '3' }}</span> Voice
          </button>
        </div>

        @if (!complete()) {
          <p class="note">Finish all three tabs to go live. Each one saves on its own.</p>
        } @else {
          <p class="note"><a routerLink="/discover">Your profile is live · Discover →</a></p>
        }

        <!-- ============ PROFILE ============ -->
        @if (tab() === 'profile') {
          <section class="panel card">
            @if (profileError()) {
              <p class="error" role="alert">{{ profileError() }}</p>
            }
            @if (profileOk()) {
              <p class="ok" role="status">{{ profileOk() }}</p>
            }
            <form (ngSubmit)="saveProfile()" novalidate>
              <div class="row2">
                <div class="field">
                  <label for="firstName">First name</label>
                  <input id="firstName" name="firstName" [(ngModel)]="form.firstName" maxlength="50" [disabled]="locked()" />
                </div>
                <div class="field">
                  <label for="birthDate">Birth date</label>
                  <input id="birthDate" name="birthDate" type="date" [(ngModel)]="form.birthDate" [max]="maxBirthDate" [disabled]="locked()" />
                </div>
              </div>

              <div class="group">
                <span class="lbl">I am</span>
                <div class="seg" [class.locked]="locked()" role="radiogroup" aria-label="I am">
                  <button type="button" role="radio" [class.on]="form.gender === 'MAN'" [attr.aria-checked]="form.gender === 'MAN'" [disabled]="locked()" (click)="setGender('MAN')">Man</button>
                  <button type="button" role="radio" [class.on]="form.gender === 'WOMAN'" [attr.aria-checked]="form.gender === 'WOMAN'" [disabled]="locked()" (click)="setGender('WOMAN')">Woman</button>
                  <button type="button" role="radio" [class.on]="form.gender === 'NONBINARY'" [attr.aria-checked]="form.gender === 'NONBINARY'" [disabled]="locked()" (click)="setGender('NONBINARY')">Non-binary</button>
                </div>
                <span class="hint">
                  {{ locked() ? '🔒 Name, birth date and “I am” can’t be changed.' : 'Name, birth date and “I am” can’t be changed after you save.' }}
                </span>
              </div>

              <div class="group">
                <span class="lbl">Show me</span>
                <div class="seg" role="radiogroup" aria-label="Show me">
                  <button type="button" role="radio" [class.on]="form.interestedIn === 'MEN'" [attr.aria-checked]="form.interestedIn === 'MEN'" (click)="setInterest('MEN')">Men</button>
                  <button type="button" role="radio" [class.on]="form.interestedIn === 'WOMEN'" [attr.aria-checked]="form.interestedIn === 'WOMEN'" (click)="setInterest('WOMEN')">Women</button>
                  <button type="button" role="radio" [class.on]="form.interestedIn === 'EVERYONE'" [attr.aria-checked]="form.interestedIn === 'EVERYONE'" (click)="setInterest('EVERYONE')">Everyone</button>
                </div>
              </div>

              <div class="field">
                <label for="city">City</label>
                <div class="city-row">
                  <input id="city" name="city" [(ngModel)]="form.city" maxlength="80" placeholder="Where are you based?" />
                  <button type="button" class="loc" (click)="useMyLocation()" [disabled]="locating()" aria-label="Use my location" title="Use my location">
                    {{ locating() ? '…' : '📍' }}
                  </button>
                </div>
                @if (locationMsg()) {
                  <span class="hint">{{ locationMsg() }}</span>
                }
              </div>

              <div class="field">
                <label for="bio">About me <span class="count">{{ form.bio.length }}/500</span></label>
                <textarea id="bio" name="bio" [(ngModel)]="form.bio" maxlength="500" rows="2" placeholder="A little about you…"></textarea>
              </div>

              <div class="group">
                <span class="lbl">My prompt <span class="swipe-tip">swipe →</span></span>
                <div class="chips" role="radiogroup" aria-label="My prompt">
                  @for (p of prompts; track p) {
                    <button type="button" class="chip" role="radio" [class.on]="form.promptQuestion === p" [attr.aria-checked]="form.promptQuestion === p" (click)="setPrompt(p)">{{ p }}</button>
                  }
                </div>
                <div class="field no-gap">
                  <textarea id="promptAnswer" name="promptAnswer" [(ngModel)]="form.promptAnswer" maxlength="300" rows="2" placeholder="Your answer…" aria-label="My answer"></textarea>
                </div>
              </div>

              <button class="btn btn-block" type="submit" [disabled]="savingProfile()">
                {{ savingProfile() ? 'Saving…' : 'Save profile' }}
              </button>
            </form>
            <div class="danger-row">
              <button type="button" class="link-danger" (click)="openDelete()" [disabled]="deleting()">Delete my account</button>
            </div>
          </section>
        }

        // @if (tab() === 'profile') {
        //   <section class="premium" [class.on]="premium()" aria-label="Luvana Premium">
        //     <div class="pr-head">
        //       <span class="star" aria-hidden="true">⭐</span>
        //       <div>
        //         <strong>Luvana Premium</strong>
        //         <small>R50 per month · unlimited likes</small>
        //       </div>
        //     </div>
        //     @if (premium()) {
        //       <p class="pr-status">✓ Active until {{ premiumUntil() | date: 'd MMM y' }}</p>
        //     } @else {
        //       <p class="pr-status">Free accounts get 15 likes a day. {{ likesLeft() ?? 15 }} left today.</p>
        //     }
        //     @if (payMsg()) {
        //       <p [class]="payOk() ? 'pr-msg ok-msg' : 'pr-msg err-msg'" role="status">{{ payMsg() }}</p>
        //     }
        //     <button type="button" class="btn btn-block gold" (click)="goPremium()" [disabled]="paying()">
        //       {{ paying() ? 'Opening PayFast…' : premium() ? 'Add 30 more days · R50' : 'Get Premium · R50 / month' }}
        //     </button>
        //     <small class="pr-fine">One payment for 30 days. It does not renew by itself. Secure payment by PayFast.</small>
        //   </section>
        // }

        <!-- ============ PHOTOS ============ -->
        @if (tab() === 'photos') {
          <section class="panel card">
            @if (photoSlots().length > 0) {
              @if (verified()) {
                <div class="verify ok-pill" role="status">
                  <app-verified-badge [size]="22" />
                  <span><strong>Verified.</strong> Shown 5× more often in Discover.</span>
                </div>
              } @else {
                <div class="verify">
                  <span>Get a blue tick and be shown <strong>5× more often</strong>.</span>
                  <button type="button" class="btn small" (click)="startScan()">📷 Scan face</button>
                </div>
              }
            }

            @if (photoError()) {
              <p class="error" role="alert">{{ photoError() }}</p>
            }
            @if (photoOk()) {
              <p class="ok" role="status">{{ photoOk() }}</p>
            }

            <p class="lbl">Photos <span class="swipe-tip">1 to 4 · first one is your main photo</span></p>
            <div class="slots">
              @for (i of slotIndexes; track i) {
                <button
                  type="button"
                  class="slot"
                  [class.active]="activeSlot() === i"
                  (click)="selectSlot(i)"
                  [attr.aria-label]="(hasSlot(i) ? 'Photo ' : 'Add photo ') + (i + 1)"
                >
                  @if (hasSlot(i)) {
                    <app-photo [userId]="myId()" [slot]="i" [version]="photoVersion()" ratio="4 / 5" />
                    @if (i === mainSlot()) {
                      <span class="main-tag">Main</span>
                    }
                  } @else {
                    <span class="plus">+</span>
                  }
                </button>
              }
            </div>

            <p class="slot-title">{{ hasSlot(activeSlot()) ? 'Replace photo ' : 'Add photo ' }}{{ activeSlot() + 1 }}</p>
            <app-photo-editor #editor (picked)="onPhoto($event)" />
            <div class="btn-row" [class.two]="hasSlot(activeSlot())">
              <button type="button" class="btn" (click)="savePhoto()" [disabled]="savingPhoto() || !newPhoto()">
                {{ savingPhoto() ? 'Saving…' : 'Save photo' }}
              </button>
              @if (hasSlot(activeSlot())) {
                <button type="button" class="btn btn-ghost" (click)="removePhoto()" [disabled]="deletingPhoto() || photoSlots().length <= 1">
                  {{ deletingPhoto() ? 'Removing…' : 'Remove' }}
                </button>
              }
            </div>
            @if (hasSlot(activeSlot()) && photoSlots().length <= 1) {
              <p class="hint-center">You need at least one photo, so this one can't be removed.</p>
            }
            @if (verifyError()) {
              <p class="error" role="alert">{{ verifyError() }}</p>
            }
          </section>
        }

        <!-- ============ VOICE ============ -->
        @if (tab() === 'voice') {
          <section class="panel card">
            <p class="sub">Required. Say hello, tell us what makes you laugh, or say what you'd say on a first date.</p>
            @if (voiceError()) {
              <p class="error" role="alert">{{ voiceError() }}</p>
            }
            @if (voiceOk()) {
              <p class="ok" role="status">{{ voiceOk() }}</p>
            }
            @if (hasVoice() && !newVoice()) {
              <p class="lbl">Your current voice note</p>
              <app-voice-player [userId]="myId()" [seconds]="voiceSeconds()" [version]="voiceVersion()" />
              <p class="hint-center">Want a different one? Record it below.</p>
            }
            <app-voice-recorder (recorded)="onRecorded($event)" />
            <button type="button" class="btn btn-block" (click)="saveVoice()" [disabled]="savingVoice() || !newVoice()">
              {{ savingVoice() ? 'Saving…' : 'Save voice note' }}
            </button>
          </section>
        }
      </div>
    </div>

    @if (showPreview()) {
      <div class="overlay soft" role="dialog" aria-modal="true" aria-label="Your profile" (click)="showPreview.set(false)">
        <div class="panel modal preview" (click)="$event.stopPropagation()">
          <p class="pv-tag">This is how others see you</p>
          @if (photoSlots().length > 0) {
            <app-photo-gallery [userId]="myId()" [slots]="photoSlots()" [initial]="(displayName() || '?').charAt(0).toUpperCase()" alt="Your photo" ratio="16 / 10" fit="contain" />
          }
          <h2 class="pv-name">
            {{ displayName() }}@if (age() !== null) {, {{ age() }}}
            @if (verified()) {
              <app-verified-badge [size]="22" />
            }
          </h2>
          @if (savedCity()) {
            <p class="pv-city">{{ savedCity() }}</p>
          }
          @if (hasVoice()) {
            <app-voice-player [userId]="myId()" [seconds]="voiceSeconds()" [version]="voiceVersion()" />
          }
          @if (savedPromptA()) {
            <div class="prompt">
              <small>{{ savedPromptQ() }}</small>
              <p>{{ savedPromptA() }}</p>
            </div>
          }
          @if (savedBio()) {
            <p class="bio">{{ savedBio() }}</p>
          }
          <button type="button" class="btn btn-ghost pv-close" (click)="showPreview.set(false)">Close</button>
        </div>
      </div>
    }

    @if (showScan()) {
      <app-face-scan (verified)="onScanDone($event)" (closed)="showScan.set(false)" />
    }

    @if (showDelete()) {
      <div class="overlay" role="dialog" aria-modal="true" aria-label="Delete account">
        <form class="panel modal" (ngSubmit)="confirmDelete()" novalidate>
          <h2>Delete your account?</h2>
          <p>
            This permanently removes your profile, photos, voice note, matches and messages. Enter your password to
            confirm.
          </p>
          @if (deleteError()) {
            <p class="error" role="alert">{{ deleteError() }}</p>
          }
          <div class="field">
            <label for="delPw">Password</label>
            <input id="delPw" name="delPw" type="password" autocomplete="current-password" [(ngModel)]="deletePassword" />
          </div>
          <div class="buttons">
            <button type="button" class="btn btn-ghost" (click)="closeDelete()" [disabled]="deleting()">Cancel</button>
            <button type="submit" class="btn btn-danger" [disabled]="deleting() || !deletePassword">
              {{ deleting() ? 'Deleting…' : 'Delete forever' }}
            </button>
          </div>
        </form>
      </div>
    }
  `,
  styles: [
    `
      .hero {
        position: relative;
        display: block;
        width: 100%;
        padding: 0;
        border: 0;
        border-radius: 24px;
        overflow: hidden;
        cursor: pointer;
        background: linear-gradient(135deg, var(--navy-700), var(--navy-600));
        min-height: 150px;
        text-align: left;
        box-shadow: 0 14px 34px rgba(2, 8, 24, 0.4);
      }
      .hero-empty {
        display: grid;
        place-items: center;
        min-height: 170px;
        color: var(--sky-100);
        font-weight: 600;
      }
      .hero-shade {
        position: absolute;
        inset: 0;
        background: linear-gradient(180deg, transparent 35%, rgba(5, 15, 36, 0.85));
      }
      .hero-info {
        position: absolute;
        left: 16px;
        right: 16px;
        bottom: 12px;
        display: flex;
        flex-direction: column;
        color: #fff;
      }
      .hero-name {
        display: flex;
        align-items: center;
        font: 700 1.5rem var(--serif);
      }
      .hero-sub {
        font-size: 0.85rem;
        opacity: 0.9;
      }
      .hero-chip {
        position: absolute;
        top: 10px;
        right: 10px;
        padding: 5px 10px;
        border-radius: 999px;
        background: rgba(8, 26, 58, 0.6);
        color: #fff;
        font-size: 0.75rem;
        font-weight: 600;
      }
      .premium {
        padding: 16px;
        border-radius: 24px;
        color: #fff;
        background: linear-gradient(135deg, var(--navy-700), #1d9bf0);
        box-shadow: 0 14px 34px rgba(2, 8, 24, 0.4);
      }
      .premium.on {
        background: linear-gradient(135deg, #0d4f8c, #2fb5ff);
      }
      .pr-head {
        display: flex;
        align-items: center;
        gap: 12px;
      }
      .pr-head strong {
        display: block;
        font: 700 1.2rem var(--serif);
      }
      .pr-head small {
        opacity: 0.9;
      }
      .star {
        font-size: 1.8rem;
      }
      .pr-status {
        margin: 10px 0 0;
        font-size: 0.9rem;
        font-weight: 600;
      }
      .pr-msg {
        margin: 8px 0 0;
        font-size: 0.85rem;
        font-weight: 600;
        padding: 8px 10px;
        border-radius: 12px;
        background: rgba(255, 255, 255, 0.92);
      }
      .ok-msg {
        color: #1d7a46;
      }
      .err-msg {
        color: #a31d3c;
      }
      .gold {
        background: #fff;
        color: var(--navy-900);
        border-color: #fff;
      }
      .pr-fine {
        display: block;
        margin-top: 8px;
        font-size: 0.72rem;
        opacity: 0.85;
        text-align: center;
      }
      .preview {
        text-align: left;
        overflow-y: auto;
        padding: 18px;
      }
      .pv-tag {
        margin: 0 0 10px;
        text-align: center;
        font-size: 0.8rem;
        font-weight: 600;
        color: var(--navy-600);
      }
      .pv-name {
        font-size: 1.8rem;
        margin: 12px 0 0;
        display: flex;
        align-items: center;
      }
      .pv-city {
        margin: 0 0 10px;
        color: var(--navy-600);
      }
      .pv-close {
        margin-top: 14px;
        width: 100%;
      }
      .tight {
        padding-top: 14px;
        padding-bottom: 24px;
      }
      .wrap {
        max-width: 560px;
        margin: 0 auto;
        display: flex;
        flex-direction: column;
        gap: 12px;
      }
      .head {
        display: flex;
        align-items: center;
        justify-content: space-between;
      }
      .head h1 {
        font-size: 1.6rem;
        margin: 0;
        display: flex;
        align-items: center;
      }
      .go {
        font-weight: 600;
        text-decoration: none;
        color: var(--sky-300);
      }
      .tabs {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 4px;
        padding: 4px;
        border-radius: 999px;
        background: rgba(159, 208, 255, 0.14);
      }
      .tab {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        border: 0;
        background: transparent;
        color: var(--sky-100);
        padding: 9px 4px;
        border-radius: 999px;
        font: 600 0.9rem var(--sans);
        cursor: pointer;
      }
      .tab.on {
        background: var(--sky-100);
        color: var(--navy-900);
      }
      .dot {
        width: 18px;
        height: 18px;
        border-radius: 50%;
        display: grid;
        place-items: center;
        font-size: 0.68rem;
        background: var(--navy-700);
        color: #fff;
      }
      .dot.done {
        background: var(--sky-300);
        color: var(--navy-900);
      }
      .tab.on .dot {
        background: var(--navy-800);
      }
      .tab.on .dot.done {
        background: #1d9bf0;
        color: #fff;
      }
      .note {
        margin: 0;
        font-size: 0.82rem;
        color: var(--sky-300);
        text-align: center;
      }
      .card {
        padding: 16px;
        border-radius: 24px;
      }
      .card .field {
        margin-bottom: 10px;
        gap: 4px;
      }
      .card .field label,
      .lbl {
        font-weight: 600;
        font-size: 0.82rem;
        color: var(--navy-800);
      }
      .lbl {
        display: flex;
        justify-content: space-between;
        align-items: baseline;
        margin: 0 0 6px;
      }
      .card .field input:not([type='checkbox']),
      .card .field select {
        height: 44px;
        padding: 8px 12px;
      }
      .card .field textarea {
        min-height: 60px;
        padding: 10px 12px;
      }
      .field label {
        display: flex;
        justify-content: space-between;
      }
      .count,
      .swipe-tip {
        font-weight: 500;
        font-size: 0.75rem;
        color: var(--navy-600);
      }
      .row2 {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 10px;
      }
      .group {
        margin-bottom: 10px;
      }
      .seg {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 6px;
      }
      .seg button {
        border: 2px solid var(--sky-200);
        background: #fff;
        color: var(--navy-800);
        border-radius: 14px;
        padding: 10px 4px;
        font: 600 0.9rem var(--sans);
        cursor: pointer;
      }
      .seg button.on {
        background: var(--navy-800);
        border-color: var(--navy-800);
        color: #fff;
      }
      .seg.locked button {
        cursor: not-allowed;
      }
      .seg.locked button:not(.on) {
        opacity: 0.45;
      }
      .seg.locked button.on {
        opacity: 1;
        background: var(--navy-600);
        border-color: var(--navy-600);
      }
      .hint {
        display: block;
        margin-top: 4px;
        font-size: 0.75rem;
        color: var(--navy-600);
      }
      .city-row {
        display: flex;
        flex-direction: row;
        gap: 8px;
      }
      .city-row input {
        flex: 1;
        min-width: 0;
      }
      .loc {
        flex: none;
        width: 44px;
        height: 44px;
        border-radius: 14px;
        border: 2px solid var(--sky-200);
        background: #fff;
        font-size: 1.2rem;
        cursor: pointer;
      }
      .chips {
        display: flex;
        gap: 8px;
        overflow-x: auto;
        scroll-snap-type: x proximity;
        padding: 2px 2px 8px;
        scrollbar-width: none;
        -webkit-overflow-scrolling: touch;
        -webkit-mask-image: linear-gradient(90deg, #000 88%, transparent);
        mask-image: linear-gradient(90deg, #000 88%, transparent);
      }
      .chips::-webkit-scrollbar {
        display: none;
      }
      .chip {
        flex: none;
        scroll-snap-align: start;
        border: 2px solid var(--sky-200);
        background: #fff;
        color: var(--navy-800);
        border-radius: 999px;
        padding: 8px 14px;
        font: 600 0.85rem var(--sans);
        white-space: nowrap;
        cursor: pointer;
      }
      .chip.on {
        background: var(--navy-800);
        border-color: var(--navy-800);
        color: #fff;
      }
      .no-gap {
        margin-bottom: 0 !important;
      }
      .card .btn-block {
        margin-top: 12px;
      }
      .danger-row {
        text-align: center;
        margin-top: 12px;
      }
      .link-danger {
        background: none;
        border: 0;
        color: #a31d3c;
        font: 600 0.82rem var(--sans);
        text-decoration: underline;
        cursor: pointer;
      }
      .ok {
        color: #1d7a46;
        font-weight: 600;
        font-size: 0.9rem;
        margin: 0 0 10px;
      }
      .sub {
        color: var(--navy-600);
        margin: 0 0 12px;
        font-size: 0.9rem;
      }
      .verify {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 10px 12px;
        margin-bottom: 12px;
        border-radius: 16px;
        background: #fff;
        border: 2px solid var(--sky-300);
        font-size: 0.85rem;
        color: var(--navy-800);
      }
      .verify.ok-pill {
        justify-content: flex-start;
        border-color: #1d9bf0;
      }
      .verify .btn {
        flex: none;
      }
      .slots {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: 8px;
        margin-bottom: 12px;
      }
      .slot {
        position: relative;
        aspect-ratio: 4 / 5;
        border: 3px solid var(--sky-200);
        border-radius: 14px;
        background: #fff;
        padding: 0;
        overflow: hidden;
        cursor: pointer;
        display: grid;
        place-items: center;
        color: var(--navy-700);
      }
      .slot.active {
        border-color: var(--navy-700);
      }
      .slot .plus {
        font-size: 1.8rem;
        line-height: 1;
      }
      .main-tag {
        position: absolute;
        left: 4px;
        bottom: 4px;
        background: var(--navy-800);
        color: var(--sky-100);
        font-size: 0.62rem;
        font-weight: 700;
        padding: 2px 6px;
        border-radius: 999px;
      }
      .slot-title {
        font-weight: 600;
        font-size: 0.85rem;
        color: var(--navy-800);
        margin: 0 0 8px;
        text-align: center;
      }
      .btn-row {
        display: grid;
        grid-template-columns: 1fr;
        gap: 10px;
        margin-top: 12px;
      }
      .btn-row.two {
        grid-template-columns: 1fr 1fr;
      }
      .hint-center {
        text-align: center;
        font-size: 0.8rem;
        color: var(--navy-600);
        margin: 8px 0 0;
      }
      .buttons {
        display: flex;
        gap: 12px;
        margin-top: 16px;
      }
      .buttons .btn {
        flex: 1;
      }
      .btn-ghost {
        color: var(--navy-800);
        border-color: var(--navy-700);
      }
    `,
  ],
})
export class OnboardingComponent implements OnInit, OnDestroy {
  private api = inject(ApiService);
  private auth = inject(AuthService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private destroyed = false;

  @ViewChild('editor') editor?: PhotoEditorComponent;

  readonly prompts = PROMPTS;
  readonly myId = signal('');
  readonly complete = signal(false);
  readonly locked = signal(false);
  readonly detailsDone = signal(false);
  readonly hasPhoto = signal(false);
  readonly hasVoice = signal(false);
  readonly voiceSeconds = signal(0);
  readonly photoVersion = signal(0);
  readonly tab = signal<'profile' | 'photos' | 'voice'>('profile');
  readonly showPreview = signal(false);
  readonly displayName = signal('');
  readonly age = signal<number | null>(null);
  readonly savedCity = signal('');
  readonly savedBio = signal('');
  readonly savedPromptQ = signal('');
  readonly savedPromptA = signal('');
  readonly premium = signal(false);
  readonly premiumUntil = signal<string | null>(null);
  readonly likesLeft = signal<number | null>(null);
  readonly paying = signal(false);
  readonly payMsg = signal<string | null>(null);
  readonly payOk = signal(true);
  readonly slotIndexes = [0, 1, 2, 3];
  readonly photoSlots = signal<number[]>([]);
  readonly activeSlot = signal(0);
  readonly verified = signal(false);
  readonly showScan = signal(false);
  readonly verifyError = signal<string | null>(null);
  readonly deletingPhoto = signal(false);
  readonly voiceVersion = signal(0);
  readonly newPhoto = signal<Blob | null>(null);
  readonly newVoice = signal<RecordedVoice | null>(null);

  readonly savingProfile = signal(false);
  readonly savingPhoto = signal(false);
  readonly savingVoice = signal(false);
  readonly deleting = signal(false);

  readonly profileError = signal<string | null>(null);
  readonly profileOk = signal<string | null>(null);
  readonly photoError = signal<string | null>(null);
  readonly photoOk = signal<string | null>(null);
  readonly voiceError = signal<string | null>(null);
  readonly voiceOk = signal<string | null>(null);

  readonly locating = signal(false);
  readonly locationMsg = signal<string | null>(null);
  readonly showDelete = signal(false);
  readonly deleteError = signal<string | null>(null);
  deletePassword = '';

  maxBirthDate = this.dateYearsAgo(18);

  form = {
    firstName: '',
    birthDate: '',
    gender: '' as Gender | '',
    interestedIn: '' as Interest | '',
    city: '',
    bio: '',
    promptQuestion: PROMPTS[0],
    promptAnswer: '',
  };

  async ngOnInit(): Promise<void> {
    const me = await this.auth.ensureMe();
    if (!me) {
      this.router.navigateByUrl('/login');
      return;
    }
    this.myId.set(me.id);
    this.applyMe(me);
    const returning = !!this.route.snapshot.queryParamMap.get('payment');
    this.tab.set(returning ? 'profile' : !this.detailsDone() ? 'profile' : !me.hasPhoto ? 'photos' : !me.hasVoice ? 'voice' : 'profile');
    this.form = {
      firstName: me.firstName ?? '',
      birthDate: me.birthDate ?? '',
      gender: me.gender ?? '',
      interestedIn: me.interestedIn ?? '',
      city: me.city ?? '',
      bio: me.bio ?? '',
      promptQuestion: me.promptQuestion ?? PROMPTS[0],
      promptAnswer: me.promptAnswer ?? '',
    };
    void this.handlePaymentReturn();
  }

  /** Refreshes the status flags from the server's view of the profile (does not touch the form). */
  private applyMe(me: Me): void {
    this.auth.me.set(me);
    this.complete.set(me.profileComplete);
    this.locked.set(!!me.birthDate && !!me.gender);
    this.detailsDone.set(
      !!(me.firstName && me.birthDate && me.gender && me.interestedIn && me.city && me.bio && me.promptAnswer),
    );
    this.hasPhoto.set(me.hasPhoto);
    this.photoSlots.set(me.photoSlots ?? []);
    this.verified.set(me.verified);
    this.hasVoice.set(me.hasVoice);
    this.voiceSeconds.set(me.voiceDurationSeconds ?? 0);
    this.displayName.set(me.firstName ?? '');
    this.age.set(me.birthDate ? this.ageFrom(me.birthDate) : null);
    this.savedCity.set(me.city ?? '');
    this.savedBio.set(me.bio ?? '');
    this.savedPromptQ.set(me.promptQuestion ?? '');
    this.savedPromptA.set(me.promptAnswer ?? '');
    this.premium.set(me.premium);
    this.premiumUntil.set(me.premiumUntil);
    this.likesLeft.set(me.likesLeftToday);
  }

  private ageFrom(birthDate: string): number {
    const b = new Date(birthDate + 'T00:00:00');
    const now = new Date();
    let years = now.getFullYear() - b.getFullYear();
    if (now.getMonth() < b.getMonth() || (now.getMonth() === b.getMonth() && now.getDate() < b.getDate())) {
      years--;
    }
    return years;
  }

  ngOnDestroy(): void {
    this.destroyed = true;
  }

  // ---------- Premium ----------

  goPremium(): void {
    if (this.paying()) {
      return;
    }
    this.payMsg.set(null);
    this.paying.set(true);
    this.api.premiumCheckout().subscribe({
      next: (info) => this.postToPayFast(info), // leaves this page for PayFast's secure payment page
      error: (e) => {
        this.paying.set(false);
        this.payOk.set(false);
        this.payMsg.set(errorInfo(e).message);
      },
    });
  }

  private postToPayFast(info: CheckoutInfo): void {
    const form = document.createElement('form');
    form.method = 'POST';
    form.action = info.action;
    form.style.display = 'none';
    for (const [name, value] of Object.entries(info.fields)) {
      const input = document.createElement('input');
      input.type = 'hidden';
      input.name = name;
      input.value = value;
      form.appendChild(input);
    }
    document.body.appendChild(form);
    form.submit();
  }

  /** PayFast sends the person back with ?payment=success or ?payment=cancelled. */
  private async handlePaymentReturn(): Promise<boolean> {
    const result = this.route.snapshot.queryParamMap.get('payment');
    if (!result) {
      return false;
    }
    this.router.navigate([], { queryParams: { payment: null }, replaceUrl: true });
    this.tab.set('profile');
    if (result === 'cancelled') {
      this.payOk.set(false);
      this.payMsg.set("Payment cancelled. You haven't been charged.");
      return true;
    }
    this.payOk.set(true);
    this.payMsg.set('Payment received. Switching on Premium…');
    // PayFast confirms to our server a moment after the payment, so check a few times.
    for (let i = 0; i < 10 && !this.destroyed; i++) {
      await new Promise((r) => setTimeout(r, 2500));
      const me = await this.auth.ensureMe(true);
      if (me) {
        this.applyMe(me);
        if (me.premium) {
          this.payMsg.set('Premium is active. Enjoy unlimited likes!');
          return true;
        }
      }
    }
    this.payOk.set(false);
    this.payMsg.set('Your payment is still being confirmed. Premium switches on automatically within a few minutes.');
    return true;
  }

  saveProfile(): void {
    this.profileError.set(null);
    this.profileOk.set(null);
    const f = this.form;
    if (!f.firstName.trim() || !f.birthDate || !f.gender || !f.interestedIn || !f.city.trim()
      || !f.bio.trim() || !f.promptAnswer.trim()) {
      this.profileError.set('Please fill in every field so people can get to know you.');
      return;
    }
    if (f.birthDate > this.maxBirthDate) {
      this.profileError.set('You must be 18 or older to use Luvana.');
      return;
    }
    const body: ProfileInput = {
      firstName: f.firstName.trim(),
      birthDate: f.birthDate,
      gender: f.gender as Gender,
      interestedIn: f.interestedIn as Interest,
      city: f.city.trim(),
      bio: f.bio.trim(),
      promptQuestion: f.promptQuestion,
      promptAnswer: f.promptAnswer.trim(),
    };
    this.savingProfile.set(true);
    this.api.saveProfile(body).subscribe({
      next: (me) => {
        this.savingProfile.set(false);
        this.applyMe(me);
        this.profileOk.set(this.nextHint(me, 'Profile saved.'));
        if (!me.hasPhoto) {
          this.tab.set('photos');
        }
      },
      error: (e) => {
        this.savingProfile.set(false);
        this.profileError.set(errorInfo(e).message);
      },
    });
  }

  setGender(g: Gender): void {
    if (!this.locked()) {
      this.form.gender = g;
    }
  }

  setInterest(i: Interest): void {
    this.form.interestedIn = i;
  }

  setPrompt(p: string): void {
    this.form.promptQuestion = p;
  }

  hasSlot(i: number): boolean {
    return this.photoSlots().includes(i);
  }

  /** The main photo is the lowest filled slot (or slot 0 when there are no photos yet). */
  mainSlot(): number {
    return this.photoSlots()[0] ?? 0;
  }

  selectSlot(i: number): void {
    this.activeSlot.set(i);
    this.editor?.reset();
    this.newPhoto.set(null);
    this.photoError.set(null);
    this.photoOk.set(null);
  }

  onPhoto(blob: Blob | null): void {
    this.newPhoto.set(blob);
    this.photoError.set(null);
    this.photoOk.set(null);
  }

  savePhoto(): void {
    const photo = this.newPhoto();
    if (!photo) {
      return;
    }
    const slot = this.activeSlot();
    const wasVerified = this.verified();
    this.photoError.set(null);
    this.photoOk.set(null);
    this.savingPhoto.set(true);
    this.api.uploadPhoto(photo, slot).subscribe({
      next: (me) => {
        this.savingPhoto.set(false);
        this.applyMe(me);
        this.newPhoto.set(null);
        this.photoVersion.set(Date.now()); // new number = browser must fetch the new pictures
        this.editor?.reset(); // clear the editor so only the saved photo shows
        let msg = this.nextHint(me, 'Photo saved.');
        if (!me.verified) {
          msg += wasVerified
            ? ' Your main photo changed, so please verify again below.'
            : ' Now verify your photo with a face scan below.';
        }
        this.photoOk.set(msg);
      },
      error: (e) => {
        this.savingPhoto.set(false);
        this.photoError.set(errorInfo(e).message);
      },
    });
  }

  removePhoto(): void {
    if (this.deletingPhoto()) {
      return;
    }
    this.photoError.set(null);
    this.photoOk.set(null);
    this.deletingPhoto.set(true);
    this.api.deletePhoto(this.activeSlot()).subscribe({
      next: (me) => {
        this.deletingPhoto.set(false);
        this.applyMe(me);
        this.photoVersion.set(Date.now());
        this.editor?.reset();
        this.newPhoto.set(null);
        this.photoOk.set('Photo removed.');
      },
      error: (e) => {
        this.deletingPhoto.set(false);
        this.photoError.set(errorInfo(e).message);
      },
    });
  }

  startScan(): void {
    this.verifyError.set(null);
    this.showScan.set(true);
  }

  onScanDone(me: Me): void {
    this.showScan.set(false);
    this.applyMe(me);
    this.verifyError.set(null);
  }

  onRecorded(v: RecordedVoice | null): void {
    this.newVoice.set(v);
    this.voiceError.set(null);
    this.voiceOk.set(null);
  }

  saveVoice(): void {
    const voice = this.newVoice();
    if (!voice) {
      return;
    }
    this.voiceError.set(null);
    this.voiceOk.set(null);
    this.savingVoice.set(true);
    this.api.uploadVoice(voice.blob, voice.seconds).subscribe({
      next: (me) => {
        this.savingVoice.set(false);
        this.applyMe(me);
        this.newVoice.set(null);
        this.voiceVersion.set(Date.now());
        this.voiceOk.set(this.nextHint(me, 'Voice note saved.'));
      },
      error: (e) => {
        this.savingVoice.set(false);
        this.voiceError.set(errorInfo(e).message);
      },
    });
  }

  private nextHint(me: Me, saved: string): string {
    if (me.profileComplete) {
      return `${saved} Your profile is live!`;
    }
    const missing: string[] = [];
    if (!(me.birthDate && me.gender && me.interestedIn && me.city && me.bio && me.promptAnswer)) {
      missing.push('profile');
    }
    if (!me.hasPhoto) {
      missing.push('photo');
    }
    if (!me.hasVoice) {
      missing.push('voice note');
    }
    return missing.length ? `${saved} Still to do: ${missing.join(', ')}.` : saved;
  }

  useMyLocation(): void {
    this.locationMsg.set(null);
    if (!('geolocation' in navigator)) {
      this.locationMsg.set('Your browser cannot share location. Please type your city.');
      return;
    }
    this.locating.set(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        this.api.reverseGeocode(pos.coords.latitude, pos.coords.longitude).subscribe({
          next: (r) => {
            this.locating.set(false);
            this.form.city = r.city;
            this.locationMsg.set('Location found. You can edit the city name if you like.');
          },
          error: (e) => {
            this.locating.set(false);
            this.locationMsg.set(errorInfo(e).message);
          },
        });
      },
      (err) => {
        this.locating.set(false);
        this.locationMsg.set(
          err.code === 1
            ? 'Location permission was denied. Allow it in your browser settings, or type your city.'
            : err.code === 3
              ? 'Finding your location took too long. Try again or type your city.'
              : 'Could not get your location. Please type your city.',
        );
      },
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 60000 },
    );
  }

  openDelete(): void {
    this.deletePassword = '';
    this.deleteError.set(null);
    this.showDelete.set(true);
  }

  closeDelete(): void {
    if (!this.deleting()) {
      this.showDelete.set(false);
    }
  }

  confirmDelete(): void {
    if (!this.deletePassword || this.deleting()) {
      return;
    }
    this.deleteError.set(null);
    this.deleting.set(true);
    this.api.deleteAccount(this.deletePassword).subscribe({
      next: () => {
        this.deleting.set(false);
        this.showDelete.set(false);
        this.auth.logout();
      },
      error: (e) => {
        this.deleting.set(false);
        this.deleteError.set(errorInfo(e).message);
      },
    });
  }

  private dateYearsAgo(years: number): string {
    const d = new Date();
    d.setFullYear(d.getFullYear() - years);
    return d.toISOString().slice(0, 10);
  }
}
