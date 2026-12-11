import { Component, input, output } from '@angular/core';

@Component({
  selector: 'app-confirm-dialog',
  template: `
    @if (isOpen()) {
      <div class="dialog-backdrop" (click)="onCancel()">
        <section
          class="dialog-card"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-dialog-title"
          (click)="$event.stopPropagation()"
        >
          <h3 id="confirm-dialog-title">{{ title() }}</h3>
          <p class="dialog-message">{{ message() }}</p>

          @if (errorMessage(); as error) {
            <div class="dialog-error" role="alert">{{ error }}</div>
          }

          <div class="dialog-actions">
            <button
              type="button"
              class="btn-secondary"
              [disabled]="isProcessing()"
              (click)="onCancel()"
            >
              Cancel
            </button>
            <button
              type="button"
              class="btn-danger"
              [disabled]="isProcessing()"
              (click)="onConfirm()"
            >
              {{ isProcessing() ? processingLabel() : confirmLabel() }}
            </button>
          </div>
        </section>
      </div>
    }
  `,
  styles: `
    .dialog-backdrop {
      position: fixed;
      inset: 0;
      z-index: 60;
      background: rgba(15, 23, 42, 0.5);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 1rem;
    }

    .dialog-card {
      width: 100%;
      max-width: 420px;
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 1.5rem;
      box-shadow: 0 20px 35px rgba(15, 23, 42, 0.2);
    }

    h3 {
      margin: 0 0 0.5rem;
      font-size: 1.125rem;
      color: #0f172a;
    }

    .dialog-message {
      margin: 0 0 1.25rem;
      color: #475569;
      font-size: 0.9375rem;
      line-height: 1.5;
    }

    .dialog-error {
      margin-bottom: 1rem;
      padding: 0.625rem 0.75rem;
      border-radius: 8px;
      background: #fef2f2;
      border: 1px solid #fecaca;
      color: #b91c1c;
      font-size: 0.875rem;
    }

    .dialog-actions {
      display: flex;
      justify-content: flex-end;
      gap: 0.75rem;
    }

    .btn-secondary,
    .btn-danger {
      padding: 0.5rem 1rem;
      border-radius: 8px;
      font-size: 0.875rem;
      font-weight: 600;
      cursor: pointer;
    }

    .btn-secondary {
      border: 1px solid #cbd5e1;
      background: #ffffff;
      color: #334155;
    }

    .btn-secondary:hover:not(:disabled) {
      background: #f8fafc;
    }

    .btn-danger {
      border: 1px solid #dc2626;
      background: #dc2626;
      color: #ffffff;
    }

    .btn-danger:hover:not(:disabled) {
      background: #b91c1c;
    }

    .btn-secondary:disabled,
    .btn-danger:disabled {
      opacity: 0.65;
      cursor: not-allowed;
    }
  `
})
export class ConfirmDialog {
  readonly isOpen = input(false);
  readonly title = input('Confirm Action');
  readonly message = input('Are you sure?');
  readonly confirmLabel = input('Confirm');
  readonly processingLabel = input('Deleting...');
  readonly isProcessing = input(false);
  readonly errorMessage = input<string | null>(null);

  readonly confirmed = output<void>();
  readonly cancelled = output<void>();

  protected onConfirm(): void {
    this.confirmed.emit();
  }

  protected onCancel(): void {
    if (!this.isProcessing()) {
      this.cancelled.emit();
    }
  }
}
