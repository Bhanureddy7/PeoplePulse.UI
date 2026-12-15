import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../../../core/services/auth.service';
import {
  Announcement,
  Holiday,
  HolidayAnnouncementService
} from '../../../../core/services/holiday-announcement.service';

@Component({
  selector: 'app-holidays-announcements',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="ha-grid">
      <!-- Upcoming Holidays -->
      <section class="ha-card">
        <div class="ha-header">
          <div>
            <h3>Upcoming Holidays</h3>
            <p class="ha-subtitle">Company-wide & optional holidays</p>
          </div>
          @if (canManage()) {
            <button type="button" class="ha-btn-sm" (click)="showHolidayForm.set(!showHolidayForm())">
              {{ showHolidayForm() ? 'Cancel' : '+ Add Holiday' }}
            </button>
          }
        </div>

        @if (showHolidayForm() && canManage()) {
          <form class="ha-form" (ngSubmit)="addHoliday()">
            <input type="text" [(ngModel)]="newHolidayName" name="holidayName" placeholder="Holiday name" required />
            <input type="date" [(ngModel)]="newHolidayDate" name="holidayDate" required />
            <input type="text" [(ngModel)]="newHolidayDesc" name="holidayDesc" placeholder="Description (optional)" />
            <label class="ha-checkbox">
              <input type="checkbox" [(ngModel)]="newHolidayOptional" name="holidayOptional" />
              Optional holiday
            </label>
            <button type="submit" class="ha-btn-primary" [disabled]="savingHoliday()">
              {{ savingHoliday() ? 'Saving...' : 'Save Holiday' }}
            </button>
          </form>
        }

        @if (loading()) {
          <p class="ha-empty">Loading holidays...</p>
        } @else if (holidays().length === 0) {
          <p class="ha-empty">No upcoming holidays scheduled.</p>
        } @else {
          <ul class="ha-list">
            @for (h of holidays(); track h.id) {
              <li class="ha-item">
                <div>
                  <div class="ha-item-title">
                    {{ h.name }}
                    @if (h.isOptional) {
                      <span class="ha-badge">Optional</span>
                    }
                  </div>
                  <div class="ha-item-meta">{{ h.date | date:'mediumDate' }}@if (h.description) { · {{ h.description }} }</div>
                </div>
                @if (canManage()) {
                  <button type="button" class="ha-del" (click)="removeHoliday(h.id)" title="Delete">✕</button>
                }
              </li>
            }
          </ul>
        }
      </section>

      <!-- Announcements -->
      <section class="ha-card">
        <div class="ha-header">
          <div>
            <h3>Announcements</h3>
            <p class="ha-subtitle">Latest HR & company updates</p>
          </div>
          @if (canManage()) {
            <button type="button" class="ha-btn-sm" (click)="showAnnouncementForm.set(!showAnnouncementForm())">
              {{ showAnnouncementForm() ? 'Cancel' : '+ Post Update' }}
            </button>
          }
        </div>

        @if (showAnnouncementForm() && canManage()) {
          <form class="ha-form" (ngSubmit)="addAnnouncement()">
            <input type="text" [(ngModel)]="newAnnTitle" name="annTitle" placeholder="Title" required />
            <textarea [(ngModel)]="newAnnMessage" name="annMessage" rows="2" placeholder="Announcement message..." required></textarea>
            <button type="submit" class="ha-btn-primary" [disabled]="savingAnnouncement()">
              {{ savingAnnouncement() ? 'Posting...' : 'Post Announcement' }}
            </button>
          </form>
        }

        @if (loading()) {
          <p class="ha-empty">Loading announcements...</p>
        } @else if (announcements().length === 0) {
          <p class="ha-empty">No active announcements.</p>
        } @else {
          <ul class="ha-list">
            @for (a of announcements(); track a.id) {
              <li class="ha-item">
                <div>
                  <div class="ha-item-title">{{ a.title }}</div>
                  <div class="ha-item-body">{{ a.message }}</div>
                  <div class="ha-item-meta">Posted by {{ a.createdBy }} · {{ a.createdAt | date:'mediumDate' }}</div>
                </div>
                @if (canManage()) {
                  <button type="button" class="ha-del" (click)="removeAnnouncement(a.id)" title="Delete">✕</button>
                }
              </li>
            }
          </ul>
        }
      </section>
    </div>
  `,
  styles: [`
    .ha-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 1rem; margin-top: 1.5rem; }
    .ha-card { background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 1.25rem; }
    .ha-header { display: flex; justify-content: space-between; align-items: flex-start; gap: 0.75rem; margin-bottom: 1rem; }
    .ha-header h3 { margin: 0; font-size: 1rem; font-weight: 600; color: #0f172a; }
    .ha-subtitle { margin: 0.15rem 0 0; font-size: 0.8rem; color: #64748b; }
    .ha-btn-sm { background: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 8px; padding: 0.35rem 0.75rem; font-size: 0.8rem; font-weight: 500; cursor: pointer; }
    .ha-btn-primary { background: #2563eb; color: #fff; border: none; border-radius: 8px; padding: 0.45rem 0.9rem; font-size: 0.85rem; font-weight: 500; cursor: pointer; }
    .ha-form { display: flex; flex-direction: column; gap: 0.5rem; padding: 0.75rem; background: #f8fafc; border-radius: 8px; margin-bottom: 1rem; }
    .ha-form input, .ha-form textarea { padding: 0.45rem 0.65rem; border: 1px solid #cbd5e1; border-radius: 6px; font-size: 0.85rem; }
    .ha-checkbox { display: flex; align-items: center; gap: 0.4rem; font-size: 0.82rem; color: #334155; }
    .ha-list { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 0.75rem; }
    .ha-item { display: flex; justify-content: space-between; align-items: flex-start; gap: 0.5rem; padding-bottom: 0.65rem; border-bottom: 1px solid #f1f5f9; }
    .ha-item:last-child { border-bottom: none; padding-bottom: 0; }
    .ha-item-title { font-weight: 600; font-size: 0.9rem; color: #1e293b; display: flex; align-items: center; gap: 0.4rem; }
    .ha-item-body { font-size: 0.85rem; color: #334155; margin-top: 0.2rem; }
    .ha-item-meta { font-size: 0.78rem; color: #64748b; margin-top: 0.2rem; }
    .ha-badge { background: #e0f2fe; color: #0369a1; font-size: 0.7rem; padding: 0.1rem 0.45rem; border-radius: 999px; font-weight: 500; }
    .ha-del { background: transparent; border: none; color: #94a3b8; cursor: pointer; font-size: 0.85rem; padding: 0.2rem; }
    .ha-del:hover { color: #dc2626; }
    .ha-empty { font-size: 0.85rem; color: #64748b; margin: 0.5rem 0 0; }
  `]
})
export class HolidaysAnnouncementsComponent implements OnInit {
  private readonly service = inject(HolidayAnnouncementService);
  private readonly authService = inject(AuthService);

  protected readonly holidays = signal<Holiday[]>([]);
  protected readonly announcements = signal<Announcement[]>([]);
  protected readonly loading = signal(true);
  protected readonly showHolidayForm = signal(false);
  protected readonly showAnnouncementForm = signal(false);
  protected readonly savingHoliday = signal(false);
  protected readonly savingAnnouncement = signal(false);

  protected readonly canManage = computed(() => {
    const roles = this.authService.currentUser()?.roles ?? [];
    return roles.includes('Admin') || roles.includes('HR');
  });

  protected newHolidayName = '';
  protected newHolidayDate = '';
  protected newHolidayDesc = '';
  protected newHolidayOptional = false;

  protected newAnnTitle = '';
  protected newAnnMessage = '';

  ngOnInit(): void {
    this.loadData();
  }

  private loadData(): void {
    this.loading.set(true);
    this.service.getHolidays(new Date().getFullYear()).subscribe({
      next: (items) => this.holidays.set(items),
      error: () => this.holidays.set([])
    });
    this.service.getAnnouncements().subscribe({
      next: (items) => {
        this.announcements.set(items);
        this.loading.set(false);
      },
      error: () => {
        this.announcements.set([]);
        this.loading.set(false);
      }
    });
  }

  protected addHoliday(): void {
    if (!this.newHolidayName.trim() || !this.newHolidayDate) return;
    this.savingHoliday.set(true);
    this.service.createHoliday({
      name: this.newHolidayName.trim(),
      date: this.newHolidayDate,
      description: this.newHolidayDesc.trim() || null,
      isOptional: this.newHolidayOptional
    }).subscribe({
      next: (created) => {
        this.holidays.update((list) => [...list, created].sort((a, b) => a.date.localeCompare(b.date)));
        this.newHolidayName = '';
        this.newHolidayDate = '';
        this.newHolidayDesc = '';
        this.newHolidayOptional = false;
        this.showHolidayForm.set(false);
        this.savingHoliday.set(false);
      },
      error: () => this.savingHoliday.set(false)
    });
  }

  protected removeHoliday(id: number): void {
    this.service.deleteHoliday(id).subscribe({
      next: () => this.holidays.update((list) => list.filter((h) => h.id !== id))
    });
  }

  protected addAnnouncement(): void {
    if (!this.newAnnTitle.trim() || !this.newAnnMessage.trim()) return;
    this.savingAnnouncement.set(true);
    this.service.createAnnouncement({
      title: this.newAnnTitle.trim(),
      message: this.newAnnMessage.trim()
    }).subscribe({
      next: (created) => {
        this.announcements.update((list) => [created, ...list]);
        this.newAnnTitle = '';
        this.newAnnMessage = '';
        this.showAnnouncementForm.set(false);
        this.savingAnnouncement.set(false);
      },
      error: () => this.savingAnnouncement.set(false)
    });
  }

  protected removeAnnouncement(id: number): void {
    this.service.deleteAnnouncement(id).subscribe({
      next: () => this.announcements.update((list) => list.filter((a) => a.id !== id))
    });
  }
}
