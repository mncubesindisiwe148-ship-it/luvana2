import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ApiService, Gender, Interest, ProfileInput } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { errorInfo } from '../core/errors';
import { RecordedVoice, VoiceRecorderComponent } from '../shared/voice-recorder.component';
import { VoicePlayerComponent } from '../shared/voice-player.component';
import { PhotoComponent } from '../shared/photo.component';
import { PhotoPickerComponent } from '../shared/photo-picker.component';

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
  imports: [FormsModule, VoiceRecorderComponent, VoicePlayerComponent, PhotoComponent, PhotoPickerComponent],
  template: `
    <div class="container page">
      <div class="panel auth wide">
        <div class="steps" aria-hidden="true">
          <span class="on"></span>
          <span [class.on]="step() >= 2"></span>
          <span [class.on]="step() >= 3"></span>
        </div>

        @if (step() === 1) {
          <h1>{{ editing() ? 'Your profile' : "Let's build your profile" }}</h1>
          <p class="sub">Step 1 of 3 · The basics</p>

          @if (error()) {
            <p class="error" role="alert">{{ error() }}</p>
          }

          <form (ngSubmit)="saveProfile()" novalidate>
            <div class="row">
              <div class="field">
                <label for="firstName">First name</label>
                <input id="firstName" name="firstName" [(ngModel)]="form.firstName" maxlength="50" />
              </div>
              <div class="field">
                <label for="birthDate">Birth date</label>
                <input id="birthDate" name="birthDate" type="date" [(ngModel)]="form.birthDate" [max]="maxBirthDate" />
                <span class="hint">You must be 18 or older.</span>
              </div>
            </div>
            <div class="row">
              <div class="field">
                <label for="gender">I am</label>
                <select id="gender" name="gender" [(ngModel)]="form.gender">
                  <option value="">Choose…</option>
                  <option value="MAN">A man</option>
                  <option value="WOMAN">A woman</option>
                  <option value="NONBINARY">Non-binary</option>
                </select>
              </div>
              <div class="field">
                <label for="interestedIn">Show me</label>
                <select id="interestedIn" name="interestedIn" [(ngModel)]="form.interestedIn">
                  <option value="">Choose…</option>
                  <option value="MEN">Men</option>
                  <option value="WOMEN">Women</option>
                  <option value="EVERYONE">Everyone</option>
                </select>
              </div>
            </div>
            <div class="field">
              <label for="city">City</label>
              <div class="city-row">
                <input id="city" name="city" [(ngModel)]="form.city" maxlength="80" />
                <button type="button" class="btn btn-ghost small" (click)="useMyLocation()" [disabled]="locating()">
                  {{ locating() ? 'Finding…' : '📍 Use my location' }}
                </button>
              </div>
              @if (locationMsg()) {
                <span class="hint">{{ locationMsg() }}</span>
              }
            </div>
            <div class="field">
              <label for="bio">About me</label>
              <textarea id="bio" name="bio" [(ngModel)]="form.bio" maxlength="500" rows="3"></textarea>
              <span class="hint">{{ form.bio.length }}/500</span>
            </div>
            <div class="field">
              <label for="promptQuestion">My prompt</label>
              <select id="promptQuestion" name="promptQuestion" [(ngModel)]="form.promptQuestion">
                @for (p of prompts; track p) {
                  <option [value]="p">{{ p }}</option>
                }
              </select>
            </div>
            <div class="field">
              <label for="promptAnswer">My answer</label>
              <textarea id="promptAnswer" name="promptAnswer" [(ngModel)]="form.promptAnswer" maxlength="300" rows="2"></textarea>
            </div>
            <button class="btn btn-block" type="submit" [disabled]="busy()">
              {{ busy() ? 'Saving…' : 'Continue to photo' }}
            </button>
          </form>
        } @else if (step() === 2) {
          <h1>Add your photo</h1>
          <p class="sub">
            Step 2 of 3 · Choose a clear, recent photo of you. Every Luvana profile has a photo and a voice note.
          </p>

          @if (error()) {
            <p class="error" role="alert">{{ error() }}</p>
          }

          @if (hasPhoto() && !newPhoto()) {
            <p class="current">Your current photo</p>
            <div class="current-photo">
              <app-photo [userId]="myId()" ratio="4 / 5" />
            </div>
            <p class="hint-center">Want a different one? Choose it below.</p>
          }

          <app-photo-picker (picked)="onPhoto($event)" />

          <div class="buttons">
            <button type="button" class="btn btn-ghost" (click)="step.set(1)" [disabled]="busy()">Back</button>
            <button type="button" class="btn" (click)="savePhoto()" [disabled]="busy() || (!newPhoto() && !hasPhoto())">
              {{ busy() ? 'Saving…' : 'Continue to voice note' }}
            </button>
          </div>
        } @else {
          <h1>Say hello</h1>
          <p class="sub">
            Step 3 of 3 · Your voice note is required. Introduce yourself, tell us what makes you laugh, or just say
            what you'd say on a first date.
          </p>

          @if (error()) {
            <p class="error" role="alert">{{ error() }}</p>
          }

          @if (hasVoice() && !newVoice()) {
            <p class="current">Your current voice note</p>
            <app-voice-player [userId]="myId()" [seconds]="voiceSeconds()" />
            <p class="hint-center">Want a different one? Record it below.</p>
          }

          <app-voice-recorder (recorded)="onRecorded($event)" />

          <div class="buttons">
            <button type="button" class="btn btn-ghost" (click)="step.set(2)" [disabled]="busy()">Back</button>
            <button type="button" class="btn" (click)="finish()" [disabled]="busy() || (!newVoice() && !hasVoice())">
              {{ busy() ? 'Saving…' : newVoice() ? 'Save voice note & start' : 'Continue' }}
            </button>
          </div>
        }

        @if (step() === 1) {
          <div class="danger-zone">
            <button type="button" class="btn btn-danger small" (click)="openDelete()" [disabled]="busy()">
              Delete my account
            </button>
          </div>
        }
      </div>
    </div>

    @if (showDelete()) {
      <div class="overlay" role="dialog" aria-modal="true" aria-label="Delete account">
        <form class="panel modal" (ngSubmit)="confirmDelete()" novalidate>
          <h2>Delete your account?</h2>
          <p>
            This permanently removes your profile, photo, voice note, matches and messages. Enter your password to
            confirm.
          </p>
          @if (deleteError()) {
            <p class="error" role="alert">{{ deleteError() }}</p>
          }
          <div class="field">
            <label for="delPw">Password</label>
            <input
              id="delPw"
              name="delPw"
              type="password"
              autocomplete="current-password"
              [(ngModel)]="deletePassword"
            />
          </div>
          <div class="buttons">
            <button type="button" class="btn btn-ghost" (click)="closeDelete()" [disabled]="busy()">Cancel</button>
            <button type="submit" class="btn btn-danger" [disabled]="busy() || !deletePassword">
              {{ busy() ? 'Deleting…' : 'Delete forever' }}
            </button>
          </div>
        </form>
      </div>
    }
  `,
  styles: [
    `
      .wide {
        max-width: 640px;
      }
      .sub {
        color: var(--navy-600);
        margin: 0 0 20px;
      }
      .current {
        font-weight: 600;
        margin: 0 0 8px;
        color: var(--navy-800);
      }
      .current-photo {
        max-width: 200px;
        margin: 0 auto;
      }
      .hint-center {
        text-align: center;
        font-size: 0.85rem;
        color: var(--navy-600);
        margin: 10px 0 0;
      }
      .buttons {
        display: flex;
        gap: 12px;
        justify-content: space-between;
        margin-top: 18px;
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
export class OnboardingComponent implements OnInit {
  private api = inject(ApiService);
  private auth = inject(AuthService);
  private router = inject(Router);

  readonly prompts = PROMPTS;
  readonly step = signal<1 | 2 | 3>(1);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly editing = signal(false);
  readonly hasPhoto = signal(false);
  readonly hasVoice = signal(false);
  readonly voiceSeconds = signal(0);
  readonly myId = signal('');
  readonly newPhoto = signal<Blob | null>(null);
  readonly newVoice = signal<RecordedVoice | null>(null);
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
    this.editing.set(me.profileComplete);
    this.hasPhoto.set(me.hasPhoto);
    this.hasVoice.set(me.hasVoice);
    this.voiceSeconds.set(me.voiceDurationSeconds ?? 0);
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
  }

  saveProfile(): void {
    this.error.set(null);
    const f = this.form;
    if (!f.firstName.trim() || !f.birthDate || !f.gender || !f.interestedIn || !f.city.trim()
      || !f.bio.trim() || !f.promptAnswer.trim()) {
      this.error.set('Please fill in every field so people can get to know you.');
      return;
    }
    if (f.birthDate > this.maxBirthDate) {
      this.error.set('You must be 18 or older to use Luvana.');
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
    this.busy.set(true);
    this.api.saveProfile(body).subscribe({
      next: (me) => {
        this.busy.set(false);
        this.auth.me.set(me);
        this.step.set(2);
      },
      error: (e) => {
        this.busy.set(false);
        this.error.set(errorInfo(e).message);
      },
    });
  }

  onPhoto(blob: Blob | null): void {
    this.newPhoto.set(blob);
    this.error.set(null);
  }

  savePhoto(): void {
    this.error.set(null);
    const photo = this.newPhoto();
    if (!photo) {
      if (this.hasPhoto()) {
        this.step.set(3);
      }
      return;
    }
    this.busy.set(true);
    this.api.uploadPhoto(photo).subscribe({
      next: (me) => {
        this.busy.set(false);
        this.auth.me.set(me);
        this.hasPhoto.set(true);
        this.newPhoto.set(null);
        this.step.set(3);
      },
      error: (e) => {
        this.busy.set(false);
        this.error.set(errorInfo(e).message);
      },
    });
  }

  onRecorded(v: RecordedVoice | null): void {
    this.newVoice.set(v);
    this.error.set(null);
  }

  finish(): void {
    this.error.set(null);
    const voice = this.newVoice();
    if (!voice) {
      if (this.hasVoice()) {
        this.router.navigateByUrl('/discover');
      }
      return;
    }
    this.busy.set(true);
    this.api.uploadVoice(voice.blob, voice.seconds).subscribe({
      next: (me) => {
        this.busy.set(false);
        this.auth.me.set(me);
        this.router.navigateByUrl('/discover');
      },
      error: (e) => {
        this.busy.set(false);
        this.error.set(errorInfo(e).message);
      },
    });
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
    if (!this.busy()) {
      this.showDelete.set(false);
    }
  }

  confirmDelete(): void {
    if (!this.deletePassword || this.busy()) {
      return;
    }
    this.deleteError.set(null);
    this.busy.set(true);
    this.api.deleteAccount(this.deletePassword).subscribe({
      next: () => {
        this.busy.set(false);
        this.showDelete.set(false);
        this.auth.logout();
      },
      error: (e) => {
        this.busy.set(false);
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
