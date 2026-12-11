import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { DEFAULT_PAGE_SIZE_OPTIONS } from '../../../core/utils/list-query.util';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { EMPTY, Subject, catchError, exhaustMap, filter, map, of, switchMap, timer } from 'rxjs';
import { PagedResult } from '../../../core/models/common.models';
import { SortOrder } from '../../../core/models/employee.models';
import {
  LEAVE_STATUS_OPTIONS,
  LEAVE_TYPE_OPTIONS,
  LeaveRequestResponse,
  LeaveSortField,
  LeaveStatus,
  LeaveType
} from '../../../core/models/leave.models';
import { AuthService } from '../../../core/services/auth.service';
import { LeaveService } from '../../../core/services/leave.service';
import { extractApiErrorMessage } from '../../../core/utils/api-error.util';
import {
  LEAVE_SORT_FIELD_OPTIONS,
  formatLeaveStatus,
  formatLeaveType,
  getLeaveStatusBadgeClass,
  noWhitespaceValidator
} from '../../../core/utils/leave-ui.util';
import { TEAM_LEAVE_ROLES, hasAnyRole } from '../../../core/utils/role.util';
import { LeaveDetailsModal } from '../components/leave-details-modal/leave-details-modal';

type ReviewAction = 'approve' | 'reject';

interface ReviewSubmission {
  leave: LeaveRequestResponse;
  action: ReviewAction;
  reviewerComments: string | null;
}

@Component({
  selector: 'app-team-leaves',
  imports: [DatePipe, ReactiveFormsModule, LeaveDetailsModal],
  templateUrl: './team-leaves.html',
  styleUrls: ['../leaves-shared.css', './team-leaves.css']
})
export class TeamLeaves implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly authService = inject(AuthService);
  private readonly leaveService = inject(LeaveService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly searchInput$ = new Subject<{ term: string; immediate?: boolean }>();
  private readonly reloadTrigger$ = new Subject<void>();
  private readonly reviewTrigger$ = new Subject<ReviewSubmission>();
  private readonly detailsTrigger$ = new Subject<number>();

  protected readonly statusOptions = LEAVE_STATUS_OPTIONS;
  protected readonly leaveTypeOptions = LEAVE_TYPE_OPTIONS;
  protected readonly sortFieldOptions = LEAVE_SORT_FIELD_OPTIONS;
  protected readonly pageSizeOptions = DEFAULT_PAGE_SIZE_OPTIONS;

  protected readonly search = signal('');
  protected readonly selectedStatus = signal<LeaveStatus | null>(null);
  protected readonly selectedLeaveType = signal<LeaveType | null>(null);
  protected readonly sortBy = signal<LeaveSortField>('appliedAt');
  protected readonly sortOrder = signal<SortOrder>('desc');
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

  // Review modal state (Approve / Reject confirmation)
  protected readonly reviewTarget = signal<LeaveRequestResponse | null>(null);
  protected readonly reviewAction = signal<ReviewAction>('approve');
  protected readonly isReviewing = signal(false);
  protected readonly reviewErrorMessage = signal<string | null>(null);

  protected readonly reviewForm = this.fb.group({
    reviewerComments: ['', [Validators.maxLength(500)]]
  });

  protected readonly reviewModalTitle = computed(() =>
    this.reviewAction() === 'approve' ? 'Confirm Leave Approval' : 'Confirm Leave Rejection'
  );

  // Details modal state
  protected readonly isDetailsOpen = signal(false);
  protected readonly isLoadingDetails = signal(false);
  protected readonly detailsErrorMessage = signal<string | null>(null);
  protected readonly selectedLeave = signal<LeaveRequestResponse | null>(null);

  ngOnInit(): void {
    this.searchInput$
      .pipe(
        switchMap(({ term, immediate }) =>
          immediate ? of(term) : timer(300).pipe(map(() => term))
        ),
        filter((term) => term !== this.search()),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((term) => {
        this.search.set(term);
        this.pageNumber.set(1);
        this.loadTeamLeaves();
      });

    this.reloadTrigger$
      .pipe(
        switchMap(() => {
          this.isLoading.set(true);
          this.errorMessage.set(null);

          return this.leaveService
            .getTeamLeaves({
              search: this.search(),
              status: this.selectedStatus(),
              leaveType: this.selectedLeaveType(),
              sortBy: this.sortBy(),
              sortOrder: this.sortOrder(),
              pageNumber: this.pageNumber(),
              pageSize: this.pageSize()
            })
            .pipe(
              catchError((error: HttpErrorResponse) => {
                this.isLoading.set(false);
                this.errorMessage.set(
                  extractApiErrorMessage(error, 'Failed to load team leave requests.')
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

    this.reviewTrigger$
      .pipe(
        exhaustMap((submission) => {
          this.isReviewing.set(true);
          this.reviewErrorMessage.set(null);

          const request$ =
            submission.action === 'approve'
              ? this.leaveService.approveLeave(submission.leave.id, {
                  reviewerComments: submission.reviewerComments
                })
              : this.leaveService.rejectLeave(submission.leave.id, {
                  reviewerComments: submission.reviewerComments
                });

          return request$.pipe(
            map((updated) => ({ updated, action: submission.action })),
            catchError((error: HttpErrorResponse) => {
              this.isReviewing.set(false);
              this.reviewErrorMessage.set(
                extractApiErrorMessage(
                  error,
                  `Failed to ${submission.action} leave request.`
                )
              );
              return EMPTY;
            })
          );
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(({ updated, action }) => {
        this.isReviewing.set(false);
        this.reviewTarget.set(null);
        this.reviewForm.reset({ reviewerComments: '' });
        const actionPastTense = action === 'approve' ? 'approved' : 'rejected';
        this.successMessage.set(
          `Leave request #${updated.id} for ${updated.employeeName} was ${actionPastTense}.`
        );

        if (
          this.selectedStatus() === LeaveStatus.Pending &&
          this.pagedResult().items.length === 1 &&
          this.pageNumber() > 1
        ) {
          this.pageNumber.update((page) => page - 1);
        }

        this.loadTeamLeaves();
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

    this.loadTeamLeaves();
  }

  protected loadTeamLeaves(): void {
    this.reloadTrigger$.next();
  }

  protected onSearchChange(value: string): void {
    this.searchInput$.next({ term: value });
  }

  protected onStatusFilterChange(value: string): void {
    this.selectedStatus.set(value ? (value as LeaveStatus) : null);
    this.pageNumber.set(1);
    this.loadTeamLeaves();
  }

  protected onLeaveTypeFilterChange(value: string): void {
    this.selectedLeaveType.set(value ? (value as LeaveType) : null);
    this.pageNumber.set(1);
    this.loadTeamLeaves();
  }

  protected onSortFieldChange(value: string): void {
    this.sortBy.set(value as LeaveSortField);
    this.pageNumber.set(1);
    this.loadTeamLeaves();
  }

  protected onSortOrderChange(value: string): void {
    this.sortOrder.set(value as SortOrder);
    this.pageNumber.set(1);
    this.loadTeamLeaves();
  }

  protected toggleColumnSort(field: LeaveSortField): void {
    if (this.sortBy() === field) {
      this.sortOrder.update((order) => (order === 'asc' ? 'desc' : 'asc'));
    } else {
      this.sortBy.set(field);
      this.sortOrder.set('desc');
    }

    this.pageNumber.set(1);
    this.loadTeamLeaves();
  }

  protected getSortIndicator(field: LeaveSortField): string {
    if (this.sortBy() !== field) {
      return '';
    }

    return this.sortOrder() === 'asc' ? '↑' : '↓';
  }

  protected resetFilters(): void {
    this.search.set('');
    this.searchInput$.next({ term: '', immediate: true });
    this.selectedStatus.set(null);
    this.selectedLeaveType.set(null);
    this.sortBy.set('appliedAt');
    this.sortOrder.set('desc');
    this.pageNumber.set(1);
    this.pageSize.set(10);
    this.loadTeamLeaves();
  }

  protected onPageSizeChange(value: string): void {
    this.pageSize.set(Number(value));
    this.pageNumber.set(1);
    this.loadTeamLeaves();
  }

  protected goToPage(targetPage: number): void {
    if (targetPage < 1 || targetPage > this.pagedResult().totalPages) {
      return;
    }

    this.pageNumber.set(targetPage);
    this.loadTeamLeaves();
  }

  protected canReviewLeave(leave: LeaveRequestResponse): boolean {
    const user = this.authService.currentUser();
    if (!hasAnyRole(user, TEAM_LEAVE_ROLES)) {
      return false;
    }

    if (leave.status !== LeaveStatus.Pending) {
      return false;
    }

    // Prevent managers/admins from approving or rejecting their own leave request.
    if (user?.employeeId != null && leave.employeeId === user.employeeId) {
      return false;
    }

    return true;
  }

  protected openReviewModal(action: ReviewAction, leave: LeaveRequestResponse): void {
    if (!this.canReviewLeave(leave)) {
      return;
    }

    this.reviewAction.set(action);
    this.reviewTarget.set(leave);
    this.reviewErrorMessage.set(null);

    const commentsControl = this.reviewForm.controls.reviewerComments;
    commentsControl.setValue('');
    commentsControl.setValidators(
      action === 'reject'
        ? [Validators.required, noWhitespaceValidator, Validators.maxLength(500)]
        : [Validators.maxLength(500)]
    );
    commentsControl.updateValueAndValidity();
    commentsControl.markAsUntouched();
  }

  protected closeReviewModal(): void {
    if (this.isReviewing()) {
      return;
    }

    this.reviewTarget.set(null);
    this.reviewErrorMessage.set(null);
  }

  protected onSubmitReview(): void {
    const target = this.reviewTarget();
    if (!target || this.isReviewing()) {
      return;
    }

    this.reviewForm.markAllAsTouched();
    if (this.reviewForm.invalid) {
      return;
    }

    const rawComments = this.reviewForm.controls.reviewerComments.value.trim();
    this.reviewTrigger$.next({
      leave: target,
      action: this.reviewAction(),
      reviewerComments: rawComments.length > 0 ? rawComments : null
    });
  }

  protected openDetailsModal(leaveId: number): void {
    this.isDetailsOpen.set(true);
    this.detailsTrigger$.next(leaveId);
  }

  protected closeDetailsModal(): void {
    this.isDetailsOpen.set(false);
    this.selectedLeave.set(null);
    this.detailsErrorMessage.set(null);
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
}
