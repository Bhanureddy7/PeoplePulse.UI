import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { DEFAULT_PAGE_SIZE_OPTIONS } from '../../../core/utils/list-query.util';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { EMPTY, Subject, catchError, exhaustMap, switchMap } from 'rxjs';
import {
  ATTENDANCE_STATUS_OPTIONS,
  AttendanceResponse,
  AttendanceStatus,
  CheckInRequest,
  CheckOutRequest
} from '../../../core/models/attendance.models';
import { PagedResult } from '../../../core/models/common.models';
import { AttendanceService } from '../../../core/services/attendance.service';
import { extractApiErrorMessage } from '../../../core/utils/api-error.util';
import {
  formatAttendanceDate,
  formatAttendanceStatus,
  formatKolkataTime,
  formatKolkataTodayHeading,
  formatTodayAttendanceState,
  formatWorkingDuration,
  getAttendanceStatusBadgeClass,
  getKolkataTodayIsoDate,
  getTodayStateBadgeClass,
  resolveTodayAttendanceState
} from '../../../core/utils/attendance-ui.util';

@Component({
  selector: 'app-my-attendance',
  imports: [ReactiveFormsModule],
  templateUrl: './my-attendance.html',
  styleUrl: './my-attendance.css'
})
export class MyAttendanceComponent implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly attendanceService = inject(AttendanceService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly reloadTodayTrigger$ = new Subject<void>();
  private readonly reloadHistoryTrigger$ = new Subject<void>();
  private readonly checkInTrigger$ = new Subject<CheckInRequest>();
  private readonly checkOutTrigger$ = new Subject<CheckOutRequest>();

  protected readonly statusOptions = ATTENDANCE_STATUS_OPTIONS;
  protected readonly pageSizeOptions = DEFAULT_PAGE_SIZE_OPTIONS;

  // Today's attendance card state
  protected readonly todayDateHeading = signal(formatKolkataTodayHeading());
  protected readonly todayAttendance = signal<AttendanceResponse | null>(null);
  protected readonly isLoadingToday = signal(true);
  protected readonly todayErrorMessage = signal<string | null>(null);

  protected readonly isCheckingIn = signal(false);
  protected readonly isCheckingOut = signal(false);
  protected readonly isSubmittingAction = computed(() => this.isCheckingIn() || this.isCheckingOut());
  protected readonly actionErrorMessage = signal<string | null>(null);
  protected readonly successMessage = signal<string | null>(null);

  protected readonly todayState = computed(() =>
    resolveTodayAttendanceState(this.todayAttendance())
  );

  protected readonly canCheckIn = computed(() => !this.todayAttendance());
  protected readonly canCheckOut = computed(() => this.todayState() === 'CheckedIn');
  protected readonly isCompletedToday = computed(() => this.todayState() === 'CheckedOut');
  protected readonly isAbsentRecordToday = computed(
    () =>
      this.todayAttendance() !== null &&
      this.todayState() === 'NotCheckedIn'
  );

  protected readonly remarksForm = this.fb.group({
    remarks: ['', [Validators.maxLength(500)]]
  });

  // History table & filters state
  protected readonly fromDate = signal('');
  protected readonly toDate = signal('');
  protected readonly selectedStatus = signal<AttendanceStatus | null>(null);
  protected readonly pageNumber = signal(1);
  protected readonly pageSize = signal(10);

  protected readonly filterValidationError = computed(() => {
    const from = this.fromDate();
    const to = this.toDate();
    if (from && to && to < from) {
      return 'To Date cannot be earlier than From Date.';
    }

    return null;
  });

  protected readonly hasActiveFilters = computed(
    () => Boolean(this.fromDate() || this.toDate() || this.selectedStatus())
  );

  protected readonly pagedResult = signal<PagedResult<AttendanceResponse>>({
    items: [],
    pageNumber: 1,
    pageSize: 10,
    totalCount: 0,
    totalPages: 0,
    hasPreviousPage: false,
    hasNextPage: false
  });

  protected readonly isLoadingHistory = signal(true);
  protected readonly historyErrorMessage = signal<string | null>(null);

  ngOnInit(): void {
    this.reloadTodayTrigger$
      .pipe(
        switchMap(() => {
          const now = new Date();
          this.todayDateHeading.set(formatKolkataTodayHeading(now));
          const todayIso = getKolkataTodayIsoDate(now);

          this.isLoadingToday.set(true);
          this.todayErrorMessage.set(null);

          return this.attendanceService
            .getMyAttendance({
              fromDate: todayIso,
              toDate: todayIso,
              pageNumber: 1,
              pageSize: 1,
              sortBy: 'attendanceDate',
              sortOrder: 'desc'
            })
            .pipe(
              catchError((error: HttpErrorResponse) => {
                this.isLoadingToday.set(false);
                this.todayErrorMessage.set(
                  extractApiErrorMessage(error, "Failed to load today's attendance status.")
                );
                return EMPTY;
              })
            );
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((result) => {
        this.todayAttendance.set(result.items[0] ?? null);
        this.isLoadingToday.set(false);
      });

    this.reloadHistoryTrigger$
      .pipe(
        switchMap(() => {
          this.isLoadingHistory.set(true);
          this.historyErrorMessage.set(null);

          return this.attendanceService
            .getMyAttendance({
              fromDate: this.fromDate() || null,
              toDate: this.toDate() || null,
              status: this.selectedStatus(),
              pageNumber: this.pageNumber(),
              pageSize: this.pageSize(),
              sortBy: 'attendanceDate',
              sortOrder: 'desc'
            })
            .pipe(
              catchError((error: HttpErrorResponse) => {
                this.isLoadingHistory.set(false);
                this.historyErrorMessage.set(
                  extractApiErrorMessage(error, 'Failed to load your attendance history.')
                );
                return EMPTY;
              })
            );
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((result) => {
        this.pagedResult.set(result);
        this.isLoadingHistory.set(false);
      });

    this.checkInTrigger$
      .pipe(
        exhaustMap((payload) => {
          this.isCheckingIn.set(true);
          this.actionErrorMessage.set(null);
          this.successMessage.set(null);

          return this.attendanceService.checkIn(payload).pipe(
            catchError((error: HttpErrorResponse) => {
              this.isCheckingIn.set(false);
              this.actionErrorMessage.set(
                extractApiErrorMessage(error, 'Failed to check in. Please try again.')
              );
              return EMPTY;
            })
          );
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((created) => {
        this.isCheckingIn.set(false);
        this.remarksForm.reset({ remarks: '' });
        this.todayAttendance.set(created);
        this.pageNumber.set(1);
        this.successMessage.set(
          `Checked in successfully at ${this.formatTime(created.checkInAt)} IST.`
        );
        this.loadTodayAttendance();
        this.loadHistory();
      });

    this.checkOutTrigger$
      .pipe(
        exhaustMap((payload) => {
          this.isCheckingOut.set(true);
          this.actionErrorMessage.set(null);
          this.successMessage.set(null);

          return this.attendanceService.checkOut(payload).pipe(
            catchError((error: HttpErrorResponse) => {
              this.isCheckingOut.set(false);
              this.actionErrorMessage.set(
                extractApiErrorMessage(error, 'Failed to check out. Please try again.')
              );
              return EMPTY;
            })
          );
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((updated) => {
        this.isCheckingOut.set(false);
        this.remarksForm.reset({ remarks: '' });
        this.todayAttendance.set(updated);
        this.successMessage.set(
          `Checked out successfully at ${this.formatTime(updated.checkOutAt)} IST.`
        );
        this.loadTodayAttendance();
        this.loadHistory();
      });

    this.loadTodayAttendance();
    this.loadHistory();
  }

  protected loadTodayAttendance(): void {
    this.reloadTodayTrigger$.next();
  }

  protected loadHistory(): void {
    if (this.filterValidationError()) {
      return;
    }

    this.reloadHistoryTrigger$.next();
  }

  protected onCheckIn(): void {
    if (this.isLoadingToday() || this.isSubmittingAction() || !this.canCheckIn()) {
      return;
    }

    this.remarksForm.markAllAsTouched();
    if (this.remarksForm.invalid) {
      return;
    }

    const trimmedRemarks = this.remarksForm.controls.remarks.value.trim();
    this.checkInTrigger$.next(trimmedRemarks ? { remarks: trimmedRemarks } : {});
  }

  protected onCheckOut(): void {
    if (this.isLoadingToday() || this.isSubmittingAction() || !this.canCheckOut()) {
      return;
    }

    this.remarksForm.markAllAsTouched();
    if (this.remarksForm.invalid) {
      return;
    }

    const trimmedRemarks = this.remarksForm.controls.remarks.value.trim();
    this.checkOutTrigger$.next(trimmedRemarks ? { remarks: trimmedRemarks } : {});
  }

  protected onFromDateChange(value: string): void {
    this.fromDate.set(value);
    this.pageNumber.set(1);
    this.loadHistory();
  }

  protected onToDateChange(value: string): void {
    this.toDate.set(value);
    this.pageNumber.set(1);
    this.loadHistory();
  }

  protected onStatusFilterChange(value: string): void {
    this.selectedStatus.set(value ? (value as AttendanceStatus) : null);
    this.pageNumber.set(1);
    this.loadHistory();
  }

  protected clearFilters(): void {
    this.fromDate.set('');
    this.toDate.set('');
    this.selectedStatus.set(null);
    this.pageNumber.set(1);
    this.pageSize.set(10);
    this.loadHistory();
  }

  protected onPageSizeChange(value: string): void {
    this.pageSize.set(Number(value));
    this.pageNumber.set(1);
    this.loadHistory();
  }

  protected goToPage(targetPage: number): void {
    if (targetPage < 1 || targetPage > this.pagedResult().totalPages) {
      return;
    }

    this.pageNumber.set(targetPage);
    this.loadHistory();
  }

  protected formatDate(value: string | null | undefined): string {
    return formatAttendanceDate(value);
  }

  protected formatTime(value: string | null | undefined): string {
    return formatKolkataTime(value);
  }

  protected formatDuration(totalMinutes: number | null | undefined): string {
    return formatWorkingDuration(totalMinutes);
  }

  protected formatStatus(status: AttendanceStatus): string {
    return formatAttendanceStatus(status);
  }

  protected getStatusClass(status: AttendanceStatus): string {
    return getAttendanceStatusBadgeClass(status);
  }

  protected formatTodayState(): string {
    return formatTodayAttendanceState(this.todayState());
  }

  protected getTodayBadgeClass(): string {
    return getTodayStateBadgeClass(this.todayState());
  }
}
