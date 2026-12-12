import { Component, EventEmitter, Input, Output, inject, signal } from '@angular/core';
import { ApiService } from '../core/api.service';
import { errorInfo } from '../core/errors';

/** Pop-up that lets someone report a match. Reporting also removes the match, so it works as a block. */
@Component({
  selector: 'app-report-sheet',
  standalone: true,
  template: `
    <div class="overlay soft" role="dialog" aria-modal="true" aria-label="Report" (click)="closed.emit()">
      <div class="panel modal" (click)="$event.stopPropagation()">
        <h2 class="t">Report {{ name }}</h2>
        <p class="sub">Pick a reason. We'll remove your match with {{ name }} so they can't contact you again, and we'll look into it. They won't be told it was you.</p>
        @if (error()) {
          <p class="error" role="alert">{{ error() }}</p>
        }
        <div class="reasons">
          @for (r of reasons; track r.code) {
            <button type="button" class="btn btn-ghost reason" [disabled]="busy()" (click)="send(r.code)">{{ r.label }}</button>
          }
        </div>
        <button type="button" class="btn btn-ghost cancel" (click)="closed.emit()">Cancel</button>
      </div>
    </div>
  `,
  styles: [
    `
      .t {
        margin: 0 0 6px;
      }
      .sub {
        margin: 0 0 14px;
        color: var(--navy-600);
        font-size: 0.92rem;
      }
      .reasons {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .reason,
      .cancel {
        color: var(--navy-800);
        border-color: var(--navy-700);
      }
      .cancel {
        width: 100%;
        margin-top: 12px;
      }
    `,
  ],
})
export class ReportSheetComponent {
  private api = inject(ApiService);

  @Input({ required: true }) userId!: string;
  @Input() name = 'this person';
  /** Emits after the report was sent and the match removed. */
  @Output() done = new EventEmitter<void>();
  @Output() closed = new EventEmitter<void>();

  readonly busy = signal(false);
  readonly error = signal<string | null>(null);

  readonly reasons = [
    { code: 'PHOTO', label: 'Inappropriate photo' },
    { code: 'HARASSMENT', label: 'Harassment or rude messages' },
    { code: 'FAKE', label: 'Fake profile or scam' },
    { code: 'SPAM', label: 'Spam or advertising' },
    { code: 'UNDERAGE', label: 'Seems under 18' },
    { code: 'OTHER', label: 'Something else' },
  ];

  send(reason: string): void {
    this.error.set(null);
    this.busy.set(true);
    this.api.reportMatch(this.userId, reason).subscribe({
      next: () => {
        this.busy.set(false);
        this.done.emit();
      },
      error: (e) => {
        this.busy.set(false);
        this.error.set(errorInfo(e).message);
      },
    });
  }
}
