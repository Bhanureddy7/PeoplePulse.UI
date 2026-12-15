import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { AppNotification, NotificationService } from '../../../core/services/notification.service';

@Component({
  selector: 'app-notification-bell',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="notif-wrap">
      <button
        type="button"
        class="notif-btn"
        (click)="toggleOpen()"
        aria-label="Notifications"
      >
        <span aria-hidden="true">🔔</span>
        @if (unreadCount() > 0) {
          <span class="notif-badge">{{ unreadCount() }}</span>
        }
      </button>

      @if (isOpen()) {
        <div class="notif-dropdown">
          <div class="notif-header">
            <span>Notifications</span>
            @if (unreadCount() > 0) {
              <button type="button" class="notif-mark-all" (click)="markAllRead()">
                Mark all read
              </button>
            }
          </div>

          @if (notifications().length === 0) {
            <p class="notif-empty">No notifications yet.</p>
          } @else {
            <ul class="notif-list">
              @for (n of notifications(); track n.id) {
                <li
                  class="notif-item"
                  [class.unread]="!n.isRead"
                  (click)="markRead(n)"
                >
                  <div class="notif-title">{{ n.title }}</div>
                  <div class="notif-msg">{{ n.message }}</div>
                  <div class="notif-time">{{ n.createdAt | date:'short' }}</div>
                </li>
              }
            </ul>
          }
        </div>
      }
    </div>
  `,
  styles: [`
    .notif-wrap { position: relative; display: inline-flex; align-items: center; }
    .notif-btn { position: relative; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 999px; width: 38px; height: 38px; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; font-size: 1rem; }
    .notif-badge { position: absolute; top: -4px; right: -4px; background: #ef4444; color: #fff; font-size: 0.7rem; font-weight: 700; min-width: 18px; height: 18px; border-radius: 999px; display: inline-flex; align-items: center; justify-content: center; padding: 0 4px; }
    .notif-dropdown { position: absolute; right: 0; top: 46px; width: 320px; max-height: 380px; overflow-y: auto; background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; box-shadow: 0 10px 25px rgba(15, 23, 42, 0.12); z-index: 50; }
    .notif-header { display: flex; justify-content: space-between; align-items: center; padding: 0.75rem 1rem; border-bottom: 1px solid #f1f5f9; font-weight: 600; font-size: 0.9rem; color: #0f172a; }
    .notif-mark-all { background: transparent; border: none; color: #2563eb; font-size: 0.78rem; font-weight: 500; cursor: pointer; }
    .notif-list { list-style: none; padding: 0; margin: 0; }
    .notif-item { padding: 0.75rem 1rem; border-bottom: 1px solid #f1f5f9; cursor: pointer; }
    .notif-item.unread { background: #eff6ff; }
    .notif-item:hover { background: #f8fafc; }
    .notif-title { font-weight: 600; font-size: 0.85rem; color: #1e293b; }
    .notif-msg { font-size: 0.8rem; color: #475569; margin-top: 0.15rem; }
    .notif-time { font-size: 0.72rem; color: #94a3b8; margin-top: 0.25rem; }
    .notif-empty { padding: 1.25rem; text-align: center; font-size: 0.85rem; color: #64748b; margin: 0; }
  `]
})
export class NotificationBellComponent implements OnInit {
  private readonly service = inject(NotificationService);

  protected readonly notifications = signal<AppNotification[]>([]);
  protected readonly isOpen = signal(false);
  protected readonly unreadCount = computed(() =>
    this.notifications().filter((n) => !n.isRead).length
  );

  ngOnInit(): void {
    this.load();
  }

  protected toggleOpen(): void {
    this.isOpen.update((v) => !v);
    if (this.isOpen()) {
      this.load();
    }
  }

  protected load(): void {
    this.service.getMyNotifications().subscribe({
      next: (items) => this.notifications.set(items),
      error: () => this.notifications.set([])
    });
  }

  protected markRead(item: AppNotification): void {
    if (item.isRead) return;
    this.service.markAsRead(item.id).subscribe({
      next: () => {
        this.notifications.update((list) =>
          list.map((n) => (n.id === item.id ? { ...n, isRead: true } : n))
        );
      }
    });
  }

  protected markAllRead(): void {
    this.service.markAllAsRead().subscribe({
      next: () => {
        this.notifications.update((list) => list.map((n) => ({ ...n, isRead: true })));
      }
    });
  }
}
