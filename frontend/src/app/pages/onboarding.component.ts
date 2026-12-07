import { Component, OnInit, ViewChild, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiService, Gender, Interest, Me, ProfileInput } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { errorInfo } from '../core/errors';
import { RecordedVoice, VoiceRecorderComponent } from '../shared/voice-recorder.component';
import { VoicePlayerComponent } from '../shared/voice-player.component';
import { PhotoComponent } from '../shared/photo.component';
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
  imports: [FormsModule, RouterLink, VoiceRecorderComponent, VoicePlayerComponent, PhotoComponent, PhotoEditorComponent, FaceScanComponent, VerifiedBadgeComponent],
  template: `
    <div class="container page">
      <div class="stack">
        <h1 class="center">{{ complete() ? 'Your profile' : "Let's build your profile" }}</h1>

        <ul class="checklist" aria-label="Profile progress">
          <li [class.done]="detailsDone()"><span>{{ detailsDone() ? '✓' : '1' }}</span> Profile</li>
          <li [class.done]="hasPhoto()"><span>{{ hasPhoto() ? '✓' : '2' }}</span> Photo</li>
          <li [class.done]="hasVoice()"><span>{{ hasVoice() ? '✓' : '3' }}</span> Voice note</li>
          <li [class.done]="verified()"><span>{{ verified() ? '✓' : '4' }}</span> Verified</li>
        </ul>

        @if (complete()) {
          <p class="live">Your profile is live. <a routerLink="/discover">Start discovering →</a></p>
        } @else {
          <p class="sub center">Complete all three cards below. Each one is saved on its own.</p>
        }

        <!-- ============ CARD 1: PROFILE ============ -->
        <section class="panel card">
          <h2>Your profile</h2>
          @if (profileError()) {
            <p class="error" role="alert">{{ profileError() }}</p>
          }
          @if (profileOk()) {
            <p class="ok" role="status">{{ profileOk() }}</p>
          }
          <form (ngSubmit)="saveProfile()" novalidate>
            <div class="field">
              <label for="firstName">First name</label>
              <input id="firstName" name="firstName" [(ngModel)]="form.firstName" maxlength="50" [disabled]="locked()" />
            </div>
            <div class="field">
              <label for="birthDate">Birth date</label>
              <input id="birthDate" name="birthDate" type="date" [(ngModel)]="form.birthDate" [max]="maxBirthDate" [disabled]="locked()" />
              @if (!locked()) {
                <span class="hint">You must be 18 or older.</span>
              }
            </div>
            <div class="field">
              <label for="gender">I am</label>
              <select id="gender" name="gender" [(ngModel)]="form.gender" [disabled]="locked()">
                <option value="">Choose…</option>
                <option value="MAN">A man</option>
                <option value="WOMAN">A woman</option>
                <option value="NONBINARY">Non-binary</option>
              </select>
              <span class="hint">
                {{ locked() ? '🔒 First name, birth date and "I am" can’t be changed.' : 'Check these carefully: they can’t be changed after you save.' }}
              </span>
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
            <button class="btn btn-block" type="submit" [disabled]="savingProfile()">
              {{ savingProfile() ? 'Saving…' : 'Save profile' }}
            </button>
          </form>
        </section>

        <!-- ============ CARD 2: PHOTOS ============ -->
        <section class="panel card">
          <h2>Your photos</h2>
          <p class="sub">
            Add 1 to 4 clear, recent photos of you. You need at least one, and your first photo is your main photo.
          </p>
          @if (photoError()) {
            <p class="error" role="alert">{{ photoError() }}</p>
          }
          @if (photoOk()) {
            <p class="ok" role="status">{{ photoOk() }}</p>
          }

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

          <p class="slot-title">
            {{ hasSlot(activeSlot()) ? 'Replace photo ' : 'Add photo ' }}{{ activeSlot() + 1 }}
          </p>
          <app-photo-editor #editor (picked)="onPhoto($event)" />
          <button type="button" class="btn btn-block" (click)="savePhoto()" [disabled]="savingPhoto() || !newPhoto()">
            {{ savingPhoto() ? 'Saving…' : 'Save photo' }}
          </button>
          @if (hasSlot(activeSlot())) {
            <button
              type="button"
              class="btn btn-ghost btn-block"
              (click)="removePhoto()"
              [disabled]="deletingPhoto() || photoSlots().length <= 1"
            >
              {{ deletingPhoto() ? 'Removing…' : 'Remove this photo' }}
            </button>
            @if (photoSlots().length <= 1) {
              <p class="hint-center">You need at least one photo, so this one can't be removed.</p>
            }
          }
        </section>

        <!-- ============ VERIFY ============ -->
        @if (photoSlots().length > 0) {
          <section class="panel card" [class.needs-verify]="!verified()">
            <h2>
              Verify your photo
              @if (verified()) {
                <app-verified-badge [size]="26" />
              }
            </h2>
            @if (verified()) {
              <p class="ok" role="status">
                You're verified. Verified profiles show a blue tick and are shown 5× more often in Discover, so you
                get 5× the chances of a match.
              </p>
              <p class="hint-center">If you change your main photo you'll need to verify again.</p>
            } @else {
              <p class="sub">
                Scan your face to prove your main photo is really you. Verified profiles get a blue tick and are shown
                5× more often in Discover, so you get 5× the chances of a match.
              </p>
              @if (verifyError()) {
                <p class="error" role="alert">{{ verifyError() }}</p>
              }
              <button type="button" class="btn btn-block" (click)="startScan()">📷 Scan my face</button>
            }
          </section>
        }

        <!-- ============ CARD 3: VOICE ============ -->
        <section class="panel card">
          <h2>Say hello</h2>
          <p class="sub">
            Your voice note is required. Introduce yourself, tell us what makes you laugh, or just say what you'd say
            on a first date.
          </p>
          @if (voiceError()) {
            <p class="error" role="alert">{{ voiceError() }}</p>
          }
          @if (voiceOk()) {
            <p class="ok" role="status">{{ voiceOk() }}</p>
          }
          @if (hasVoice() && !newVoice()) {
            <p class="current">Your current voice note</p>
            <app-voice-player [userId]="myId()" [seconds]="voiceSeconds()" [version]="voiceVersion()" />
            <p class="hint-center">Want a different one? Record it below.</p>
          }
          <app-voice-recorder (recorded)="onRecorded($event)" />
          <button type="button" class="btn btn-block" (click)="saveVoice()" [disabled]="savingVoice() || !newVoice()">
            {{ savingVoice() ? 'Saving…' : 'Save voice note' }}
          </button>
        </section>

        <div class="danger-zone">
          <button type="button" class="btn btn-danger small" (click)="openDelete()" [disabled]="deleting()">
            Delete my account
          </button>
        </div>
      </div>
    </div>

    @if (showScan()) {
      <app-face-scan (verified)="onScanDone($event)" (closed)="showScan.set(false)" />
    }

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
      .stack {
        max-width: 640px;
        margin: 0 auto;
        display: flex;
        flex-direction: column;
        gap: 22px;
      }
      .card h2 {
        margin: 0 0 12px;
      }
      .sub {
        color: var(--navy-600);
        margin: 0 0 16px;
      }
      .sub.center {
        margin: 0;
      }
      .checklist {
        list-style: none;
        display: flex;
        gap: 10px;
        justify-content: center;
        padding: 0;
        margin: 0;
        flex-wrap: wrap;
      }
      .checklist li {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 6px 14px 6px 8px;
        border-radius: 999px;
        background: rgba(159, 208, 255, 0.15);
        color: var(--sky-100);
        font-size: 0.9rem;
      }
      .checklist li span {
        width: 24px;
        height: 24px;
        border-radius: 50%;
        display: grid;
        place-items: center;
        background: var(--navy-700);
        font-weight: 700;
        font-size: 0.8rem;
      }
      .checklist li.done span {
        background: var(--sky-300);
        color: var(--navy-900);
      }
      .live {
        text-align: center;
        margin: 0;
        color: var(--sky-100);
      }
      .live a {
        color: var(--sky-300);
        font-weight: 600;
      }
      .ok {
        color: #1d7a46;
        font-weight: 600;
        margin: 0 0 12px;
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
        margin: 10px 0 14px;
      }
      .card .btn-block {
        margin-top: 16px;
      }
      .slots {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: 10px;
        margin-bottom: 14px;
      }
      .slot {
        position: relative;
        aspect-ratio: 4 / 5;
        border: 3px solid var(--sky-200);
        border-radius: 16px;
        background: var(--sky-100);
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
        font-size: 2rem;
        line-height: 1;
      }
      .main-tag {
        position: absolute;
        left: 4px;
        bottom: 4px;
        background: var(--navy-800);
        color: var(--sky-100);
        font-size: 0.65rem;
        font-weight: 700;
        padding: 2px 6px;
        border-radius: 999px;
      }
      .slot-title {
        font-weight: 600;
        color: var(--navy-800);
        margin: 0 0 8px;
        text-align: center;
      }
      .needs-verify {
        outline: 3px solid var(--sky-300);
      }
      .buttons {
        display: flex;
        gap: 12px;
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
      },
      error: (e) => {
        this.savingProfile.set(false);
        this.profileError.set(errorInfo(e).message);
      },
    });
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
