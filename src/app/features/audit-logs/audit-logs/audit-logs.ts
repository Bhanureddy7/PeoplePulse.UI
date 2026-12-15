import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuditLogItem, AuditLogService } from '../../../core/services/audit-log.service';

@Component({
  selector: 'app-audit-logs',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="audit-page">
      <div class="audit-header">
        <div>
          <h2>Audit Logs</h2>
          <p class="audit-sub">System activity trail for compliance & security</p>
        </div>
        <button type="button" class="audit-btn" (click)="load()">Refresh</button>
      </div>

      <div class="audit-filters">
        <input
          type="text"
          [(ngModel)]="search"
          (keyup.enter)="load()"
          placeholder="Search user, entity, or details..."
        />
        <button type="button" class="audit-btn-primary" (click)="load()">Search</button>
      </div>

      @if (loading()) {
        <p class="audit-state">Loading audit logs...</p>
      } @else if (logs().length === 0) {
        <p class="audit-state">No audit logs found.</p>
      } @else {
        <div class="audit-table-wrap">
          <table class="audit-table">
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>User</th>
                <th>Action</th>
                <th>Entity</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              @for (log of logs(); track log.id) {
                <tr>
                  <td>{{ log.timestamp | date:'medium' }}</td>
                  <td><strong>{{ log.username }}</strong></td>
                  <td><span class="audit-badge">{{ log.action }}</span></td>
                  <td>{{ log.entityName }} @if (log.entityId) { #{{ log.entityId }} }</td>
                  <td>{{ log.details || '—' }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </div>
  `,
  styles: [`
    .audit-page { padding: 1.5rem; }
    .audit-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem; }
    .audit-header h2 { margin: 0; font-size: 1.4rem; color: #0f172a; }
    .audit-sub { margin: 0.2rem 0 0; font-size: 0.85rem; color: #64748b; }
    .audit-filters { display: flex; gap: 0.5rem; margin-bottom: 1rem; }
    .audit-filters input { flex: 1; max-width: 360px; padding: 0.5rem 0.75rem; border: 1px solid #cbd5e1; border-radius: 8px; }
    .audit-btn { background: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 8px; padding: 0.45rem 0.9rem; cursor: pointer; }
    .audit-btn-primary { background: #2563eb; color: #fff; border: none; border-radius: 8px; padding: 0.45rem 1rem; cursor: pointer; }
    .audit-table-wrap { background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; overflow-x: auto; }
    .audit-table { width: 100%; border-collapse: collapse; font-size: 0.88rem; }
    .audit-table th, .audit-table td { padding: 0.75rem 1rem; text-align: left; border-bottom: 1px solid #f1f5f9; }
    .audit-table th { background: #f8fafc; color: #475569; font-weight: 600; font-size: 0.78rem; text-transform: uppercase; }
    .audit-badge { background: #e0e7ff; color: #3730a3; padding: 0.15rem 0.5rem; border-radius: 999px; font-size: 0.75rem; font-weight: 600; }
    .audit-state { color: #64748b; font-size: 0.9rem; }
  `]
})
export class AuditLogsComponent implements OnInit {
  private readonly service = inject(AuditLogService);

  protected readonly logs = signal<AuditLogItem[]>([]);
  protected readonly loading = signal(true);
  protected search = '';

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.service.getAuditLogs(this.search).subscribe({
      next: (items) => {
        this.logs.set(items);
        this.loading.set(false);
      },
      error: () => {
        this.logs.set([]);
        this.loading.set(false);
      }
    });
  }
}
