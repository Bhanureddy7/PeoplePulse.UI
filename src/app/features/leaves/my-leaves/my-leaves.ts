import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { DEFAULT_PAGE_SIZE_OPTIONS } from '../../../core/utils/list-query.util';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators
} from '@angular/forms';
import { EMPTY, Subject, catchError, exhaustMap, map, switchMap } from 'rxjs';
import { PagedResult } from '../../../core/models/common.models';
import {
  ApplyLeaveRequest,
  LEAVE_STATUS_OPTIONS,
  LEAVE_TYPE_OPTIONS,
  LeaveRequestResponse,
  LeaveStatus,
  LeaveType
} from '../../../core/models/leave.models';
import { LeaveService } from '../../../core/services/leave.service';
import { extractApiErrorMessage } from '../../../core/utils/api-error.util';
import {
  calculateInclusiveCalendarDays,
  canCancelLeaveRequest,
  formatLeaveStatus,
  formatLeaveType,
  getLeaveStatusBadgeClass,
  getUtcTodayIsoDate,
  noWhitespaceValidator
} from '../../../core/utils/leave-ui.util';
import { LeaveDetailsModal } from '../components/leave-details-modal/leave-details-modal';
import { ConfirmDialog } from '../../../shared/components/confirm-dialog/confirm-dialog';

function applyLeaveDateValidator(group: AbstractControl): ValidationErrors | null {
  const startDate = group.get('startDate')?.value as string | undefined;
  const endDate = group.get('endDate')?.value as string | undefined;
  const errors: ValidationErrors = {};

  if (startDate && startDate < getUtcTodayIsoDate()) {
    errors['startDateInPast'] = true;
  }

  if (startDate && endDate && endDate < startDate) {
    errors['endDateBeforeStart'] = true;
  }

  return Object.keys(errors).length > 0 ? errors : null;
}

@Component({
  selector: 'app-my-leaves',
  imports: [DatePipe, ReactiveFormsModule, ConfirmDialog],
  templateUrl: './my-leaves.html',
  styleUrl: './my-leaves.css'
})
export class MyLeaves implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly leaveService = inject(LeaveService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly reloadTrigger$ = new Subject<void>();
  private readonly applyTrigger$ = new Subject<ApplyLeaveRequest>();
  private readonly cancelTrigger$ = new Subject<LeaveRequestResponse>();
  private readonly detailsTrigger$ = new Subject<number>();

  protected readonly leaveTypeOptions = LEAVE_TYPE_OPTIONS;
  protected readonly leaveStatusOptions = LEAVE_STATUS_OPTIONS;
  protected readonly pageSizeOptions = DEFAULT_PAGE_SIZE_OPTIONS;
  protected readonly minDate = getUtcTodayIsoDate();

  protected readonly selectedStatus = signal<LeaveStatus | null>(null);
  protected readonly selectedLeaveType = signal<LeaveType | null>(null);
  protected readonly pageNumber = signal(1);
  protected readonly pageSize = signal(10);

  protected readonly pagedResult = signal<PagedResult<LeaveRequestResponse>>({
    items: [],
    pageNumber: 1,
    pageSize: 10,
    totalCount: 0,
    totalPages: 0,
    hasPreviousPage: false,
    hasNextPage: false
  });

  protected readonly isLoading = signal(true);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly successMessage = signal<string | null>(null);

  // Summary cards derived from the employee's loaded leave data (never company-wide stats).
  protected readonly summaryStats = computed(() => {
    const result = this.pagedResult();
    const items = result.items;

    return {
      total: result.totalCount,
      pending: items.filter((item) => item.status === LeaveStatus.Pending).length,
      approved: items.filter((item) => item.status === LeaveStatus.Approved).length,
      rejected: items.filter((item) => item.status === LeaveStatus.Rejected).length
    };
  });

  // Apply modal state
  protected readonly isApplyModalOpen = signal(false);
  protected readonly isSubmitting = signal(false);
  protected readonly applyErrorMessage = signal<string | null>(null);
  protected readonly selectedStartDate = signal('');
  protected readonly selectedEndDate = signal('');

  protected readonly previewTotalDays = computed(() =>
    calculateInclusiveCalendarDays(this.selectedStartDate(), this.selectedEndDate())
  );

  protected readonly applyForm = this.fb.group(
    {
      leaveType: [LeaveType.Annual, [Validators.required]],
      startDate: ['', [Validators.required]],
      endDate: ['', [Validators.required]],
      reason: ['', [Validators.required, noWhitespaceValidator, Validators.maxLength(1000)]]
    },
    { validators: applyLeaveDateValidator }
  );

  // Cancel confirmation state
  protected readonly leaveToCancel = signal<LeaveRequestResponse | null>(null);
  protected readonly isCancelling = signal(false);
  protected readonly cancelErrorMessage = signal<string | null>(null);

  protected readonly cancelConfirmationMessage = computed(() => {
    const target = this.leaveToCancel();
    if (!target) {
      return '';
    }

    return `Are you sure you want to cancel your ${this.formatType(target.leaveType)} request (${target.totalDays} day(s))?`;
  });

  // Details modal state
  protected readonly isDetailsModalOpen = signal(false);
  protected readonly isLoadingDetails = signal(false);
  protected readonly detailsErrorMessage = signal<string | null>(null);
  protected readonly selectedLeave = signal<LeaveRequestResponse | null>(null);

  ngOnInit(): void {
    this.applyForm.controls.startDate.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => this.selectedStartDate.set(value));

    this.applyForm.controls.endDate.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => this.selectedEndDate.set(value));

    this.reloadTrigger$
      .pipe(
        switchMap(() => {
          this.isLoading.set(true);
          this.errorMessage.set(null);

          return this.leaveService
            .getMyLeaves({
              status: this.selectedStatus(),
              leaveType: this.selectedLeaveType(),
              pageNumber: this.pageNumber(),
              pageSize: this.pageSize(),
              sortBy: 'appliedAt',
              sortOrder: 'desc'
            })
            .pipe(
              catchError((error: HttpErrorResponse) => {
                this.isLoading.set(false);
                this.errorMessage.set(
                  extractApiErrorMessage(error, 'Failed to load your leave requests.')
                );
                return EMPTY;
              })
            );
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((result) => {
        this.pagedResult.set(result);
        this.isLoading.set(false);
      });

    this.applyTrigger$
      .pipe(
        exhaustMap((payload) => {
          this.isSubmitting.set(true);
          this.applyErrorMessage.set(null);

          return this.leaveService.applyLeave(payload).pipe(
            catchError((error: HttpErrorResponse) => {
              this.isSubmitting.set(false);
              this.applyErrorMessage.set(
                extractApiErrorMessage(error, 'Failed to submit leave request.')
              );
              return EMPTY;
            })
          );
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((created) => {
        this.isSubmitting.set(false);
        this.isApplyModalOpen.set(false);
        this.resetApplyForm();
        this.pageNumber.set(1);
        this.successMessage.set(
          `Your ${this.formatType(created.leaveType)} request (${created.totalDays} day(s)) was submitted.`
        );
        this.loadMyLeaves();
      });

    this.cancelTrigger$
      .pipe(
        exhaustMap((target) => {
          this.isCancelling.set(true);
          this.cancelErrorMessage.set(null);

          return this.leaveService.cancelLeave(target.id).pipe(
            map((updated) => updated),
            catchError((error: HttpErrorResponse) => {
              this.isCancelling.set(false);
              this.cancelErrorMessage.set(
                extractApiErrorMessage(error, 'Failed to cancel leave request.')
              );
              return EMPTY;
            })
          );
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((cancelled) => {
        this.isCancelling.set(false);
        this.leaveToCancel.set(null);
        this.isDetailsModalOpen.set(false);
        this.successMessage.set(
          `Leave request #${cancelled.id} was cancelled.`
        );

        if (
          this.selectedStatus() === LeaveStatus.Pending &&
          this.pagedResult().items.length === 1 &&
          this.pageNumber() > 1
        ) {
          this.pageNumber.update((page) => page - 1);
        }

        this.loadMyLeaves();
      });

    this.detailsTrigger$
      .pipe(
        switchMap((leaveId) => {
          this.isLoadingDetails.set(true);
          this.detailsErrorMessage.set(null);
          this.selectedLeave.set(null);

          return this.leaveService.getLeaveById(leaveId).pipe(
            catchError((error: HttpErrorResponse) => {
              this.isLoadingDetails.set(false);
              this.detailsErrorMessage.set(
                extractApiErrorMessage(error, 'Failed to load leave request details.')
              );
              return EMPTY;
            })
          );
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((leave) => {
        this.selectedLeave.set(leave);
        this.isLoadingDetails.set(false);
      });

    this.loadMyLeaves();
  }

  protected loadMyLeaves(): void {
    this.reloadTrigger$.next();
  }

  protected onStatusFilterChange(value: string): void {
    this.selectedStatus.set(value ? (value as LeaveStatus) : null);
    this.pageNumber.set(1);
    this.loadMyLeaves();
  }

  protected onLeaveTypeFilterChange(value: string): void {
    this.selectedLeaveType.set(value ? (value as LeaveType) : null);
    this.pageNumber.set(1);
    this.loadMyLeaves();
  }

  protected resetFilters(): void {
    this.selectedStatus.set(null);
    this.selectedLeaveType.set(null);
    this.pageNumber.set(1);
    this.pageSize.set(10);
    this.loadMyLeaves();
  }

  protected onPageSizeChange(value: string): void {
    this.pageSize.set(Number(value));
    this.pageNumber.set(1);
    this.loadMyLeaves();
  }

  protected goToPage(targetPage: number): void {
    if (targetPage < 1 || targetPage > this.pagedResult().totalPages) {
      return;
    }

    this.pageNumber.set(targetPage);
    this.loadMyLeaves();
  }

  protected openApplyModal(): void {
    this.resetApplyForm();
    this.applyErrorMessage.set(null);
    this.isApplyModalOpen.set(true);
  }

  protected closeApplyModal(): void {
    if (this.isSubmitting()) {
      return;
    }

    this.isApplyModalOpen.set(false);
    this.applyErrorMessage.set(null);
  }

  protected onSubmitApply(): void {
    if (this.isSubmitting()) {
      return;
    }

    this.applyForm.markAllAsTouched();
    if (this.applyForm.invalid) {
      return;
    }

    const raw = this.applyForm.getRawValue();
    this.applyTrigger$.next({
      leaveType: raw.leaveType,
      startDate: raw.startDate,
      endDate: raw.endDate,
      reason: raw.reason.trim()
    });
  }

  protected openDetailsModal(leaveId: number): void {
    this.isDetailsModalOpen.set(true);
    this.detailsTrigger$.next(leaveId);
  }

  protected closeDetailsModal(): void {
    this.isDetailsModalOpen.set(false);
    this.selectedLeave.set(null);
    this.detailsErrorMessage.set(null);
  }

  protected openCancelDialog(leave: LeaveRequestResponse): void {
    if (!this.canCancel(leave)) {
      return;
    }

    this.cancelErrorMessage.set(null);
    this.leaveToCancel.set(leave);
  }

  protected closeCancelDialog(): void {
    if (this.isCancelling()) {
      return;
    }

    this.leaveToCancel.set(null);
    this.cancelErrorMessage.set(null);
  }

  protected confirmCancel(): void {
    const target = this.leaveToCancel();
    if (!target || this.isCancelling()) {
      return;
    }

    this.cancelTrigger$.next(target);
  }

  protected canCancel(leave: LeaveRequestResponse): boolean {
    return canCancelLeaveRequest(leave.status, leave.startDate);
  }

  protected formatType(type: LeaveType): string {
    return formatLeaveType(type);
  }

  protected formatStatus(status: LeaveStatus): string {
    return formatLeaveStatus(status);
  }

  protected getStatusClass(status: LeaveStatus): string {
    return getLeaveStatusBadgeClass(status);
  }

  private resetApplyForm(): void {
    this.applyForm.reset({
      leaveType: LeaveType.Annual,
      startDate: '',
      endDate: '',
      reason: ''
    });
    this.selectedStartDate.set('');
    this.selectedEndDate.set('');
  }
}
