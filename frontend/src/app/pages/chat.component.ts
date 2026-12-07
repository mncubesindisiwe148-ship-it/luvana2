import { AfterViewChecked, Component, ElementRef, OnDestroy, OnInit, ViewChild, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService, ChatMessage } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { errorInfo } from '../core/errors';
import { NotificationsService } from '../core/notifications.service';
import { VerifiedBadgeComponent } from '../shared/verified-badge.component';

@Component({
  selector: 'app-chat',
  standalone: true,
  imports: [FormsModule, RouterLink, DatePipe, VerifiedBadgeComponent],
  template: `
    <div class="container page">
      <section class="chat">
        <div class="chat-head">
          <a routerLink="/matches" aria-label="Back to matches">‹</a>
          <h2>{{ name() }}@if (theirVerified()) {<app-verified-badge [size]="20" />}</h2>
          <button type="button" class="more" (click)="showRemove.set(true)" aria-label="Remove match">Remove</button>
        </div>

        <div class="messages" #scroller>
          @if (messages().length === 0 && !loading()) {
            <p class="muted-dark center">You matched! Break the ice with a first message.</p>
          }
          @for (m of messages(); track m.id) {
            <div class="bubble" [class.mine]="m.senderId === myId()" [class.theirs]="m.senderId !== myId()">
              {{ m.body }}
              <time>{{ m.createdAt | date: 'shortTime' }}</time>
            </div>
          }
        </div>

        @if (error()) {
          <p class="error chat-error" role="alert">{{ error() }}</p>
        }

        <form class="composer" (ngSubmit)="send()">
          <input
            name="body"
            [(ngModel)]="draft"
            maxlength="1000"
            placeholder="Write a message…"
            autocomplete="off"
            enterkeyhint="send"
            aria-label="Message"
          />
          <button class="btn" type="submit" [disabled]="sending() || !hasText()">
            {{ sending() ? '…' : 'Send' }}
          </button>
        </form>
      </section>
    </div>

    @if (showRemove()) {
      <div class="overlay" role="dialog" aria-modal="true" aria-label="Remove match">
        <div class="panel modal">
          <h2>Remove {{ name() }}?</h2>
          <p>
            You'll no longer be matched and your conversation will be deleted. {{ name() }} won't be notified and
            won't appear in Discover again.
          </p>
          @if (removeError()) {
            <p class="error" role="alert">{{ removeError() }}</p>
          }
          <div class="cta">
            <button type="button" class="btn btn-danger" (click)="removeMatch()" [disabled]="removing()">
              {{ removing() ? 'Removing…' : 'Remove match' }}
            </button>
            <button type="button" class="btn btn-ghost keep" (click)="showRemove.set(false)" [disabled]="removing()">
              Keep match
            </button>
          </div>
        </div>
      </div>
    }
  `,
  styles: [
    `
      .muted-dark {
        color: var(--navy-600);
        margin: 20px 0;
      }
      .more {
        margin-left: auto;
        background: transparent;
        border: 1px solid var(--sky-300);
        color: var(--sky-300);
        border-radius: 999px;
        padding: 6px 14px;
        font: 600 0.85rem var(--sans);
        cursor: pointer;
      }
      .keep {
        color: var(--navy-800);
        border-color: var(--navy-700);
      }
      .chat-error {
        margin: 0 12px 8px;
      }
    `,
  ],
})
export class ChatComponent implements OnInit, OnDestroy, AfterViewChecked {
  private api = inject(ApiService);
  private auth = inject(AuthService);
  private notif = inject(NotificationsService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  @ViewChild('scroller') scroller?: ElementRef<HTMLDivElement>;

  readonly messages = signal<ChatMessage[]>([]);
  readonly name = signal('');
  readonly theirVerified = signal(false);
  readonly myId = signal('');
  readonly loading = signal(true);
  readonly sending = signal(false);
  readonly error = signal<string | null>(null);
  readonly showRemove = signal(false);
  readonly removing = signal(false);
  readonly removeError = signal<string | null>(null);
  draft = '';

  private otherId = '';
  private timer: ReturnType<typeof setInterval> | null = null;
  private stickToBottom = false;
  /** Bumped whenever a send finishes, so an older in-flight refresh can't overwrite the newer list. */
  private refreshSeq = 0;

  ngOnInit(): void {
    this.otherId = this.route.snapshot.paramMap.get('id') ?? '';
    this.myId.set(this.auth.me()?.id ?? '');

    this.api.matches().subscribe({
      next: (list) => {
        const match = list.find((m) => m.id === this.otherId);
        if (!match) {
          this.router.navigateByUrl('/matches');
          return;
        }
        this.name.set(match.firstName);
        this.theirVerified.set(match.verified);
        this.refresh();
        // Simple polling keeps this working on any free host without WebSocket support.
        this.timer = setInterval(() => this.refresh(), 4000);
      },
      error: (e) => {
        this.loading.set(false);
        this.error.set(errorInfo(e).message);
      },
    });
  }

  ngOnDestroy(): void {
    if (this.timer) {
      clearInterval(this.timer);
    }
    this.notif.refresh();
  }

  ngAfterViewChecked(): void {
    if (this.stickToBottom && this.scroller) {
      const el = this.scroller.nativeElement;
      el.scrollTop = el.scrollHeight;
      this.stickToBottom = false;
    }
  }

  removeMatch(): void {
    if (this.removing()) {
      return;
    }
    this.removing.set(true);
    this.removeError.set(null);
    this.api.removeMatch(this.otherId).subscribe({
      next: () => {
        this.removing.set(false);
        this.showRemove.set(false);
        this.router.navigateByUrl('/matches');
      },
      error: (e) => {
        this.removing.set(false);
        this.removeError.set(errorInfo(e).message);
      },
    });
  }

  hasText(): boolean {
    return this.draft.trim().length > 0;
  }

  send(): void {
    const body = this.draft.trim();
    if (!body || this.sending()) {
      return;
    }
    this.sending.set(true);
    this.error.set(null);
    this.api.sendMessage(this.otherId, body).subscribe({
      next: (m) => {
        this.sending.set(false);
        this.draft = '';
        this.refreshSeq++; // ignore any refresh that started before this message existed
        this.messages.update((list) => (list.some((x) => x.id === m.id) ? list : [...list, m]));
        this.stickToBottom = true;
      },
      error: (e) => {
        this.sending.set(false);
        // The text stays in the box so nothing is lost; the person can just tap Send again.
        this.error.set(errorInfo(e).message);
      },
    });
  }

  private refresh(): void {
    const seq = ++this.refreshSeq;
    this.api.messages(this.otherId).subscribe({
      next: (list) => {
        if (seq !== this.refreshSeq) {
          return;
        }
        this.loading.set(false);
        const current = this.messages();
        const changed =
          list.length !== current.length || list.some((m, i) => m.id !== current[i]?.id);
        if (changed) {
          this.messages.set(list);
          this.stickToBottom = true;
        }
      },
      error: () => {
        this.loading.set(false);
      },
    });
  }
}
