import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { DEFAULT_PAGE_SIZE_OPTIONS } from '../../../core/utils/list-query.util';
import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, Subject, catchError, filter, map, of, switchMap, timer } from 'rxjs';
import { PagedResult } from '../../../core/models/common.models';
import { SortOrder } from '../../../core/models/employee.models';
import {
  LEAVE_STATUS_OPTIONS,
  LEAVE_TYPE_OPTIONS,
  LeaveRequestResponse,
  LeaveSortField,
  LeaveStatus,
  LeaveSummary,
  LeaveType
} from '../../../core/models/leave.models';
import { DepartmentDto } from '../../../core/models/lookup.models';
import { DepartmentLookup, DepartmentService } from '../../../core/services/department.service';
import { LeaveService } from '../../../core/services/leave.service';
import { ReportService } from '../../../core/services/report.service';
import { extractApiErrorMessage } from '../../../core/utils/api-error.util';
import {
  LEAVE_SORT_FIELD_OPTIONS,
  formatLeaveStatus,
  formatLeaveType,
  getLeaveStatusBadgeClass
} from '../../../core/utils/leave-ui.util';
import { LeaveDetailsModal } from '../components/leave-details-modal/leave-details-modal';

@Component({
  selector: 'app-all-leaves',
  imports: [DatePipe, LeaveDetailsModal],
  templateUrl: './all-leaves.html',
  styleUrls: ['../leaves-shared.css', './all-leaves.css']
})
export class AllLeaves implements OnInit {
  private readonly leaveService = inject(LeaveService);
  private readonly reportService = inject(ReportService);
  private readonly departmentService = inject(DepartmentService);
  private readonly destroyRef = inject(DestroyRef);

  protected exportCsv(): void {
    this.reportService.downloadLeavesCsv();
  }

  private readonly searchInput$ = new Subject<{ term: string; immediate?: boolean }>();
  private readonly reloadLeaves$ = new Subject<void>();
  private readonly reloadSummary$ = new Subject<void>();
  private readonly detailsTrigger$ = new Subject<number>();

  protected readonly statusOptions = LEAVE_STATUS_OPTIONS;
  protected readonly leaveTypeOptions = LEAVE_TYPE_OPTIONS;
  protected readonly sortFieldOptions = LEAVE_SORT_FIELD_OPTIONS;
  protected readonly pageSizeOptions = DEFAULT_PAGE_SIZE_OPTIONS;

  protected readonly departments = signal<DepartmentLookup[]>([]);
  protected readonly summary = signal<LeaveSummary | null>(null);
  protected readonly isLoadingSummary = signal(true);
  protected readonly summaryErrorMessage = signal<string | null>(null);

  protected readonly search = signal('');
  protected readonly selectedStatus = signal<LeaveStatus | null>(null);
  protected readonly selectedLeaveType = signal<LeaveType | null>(null);
  protected readonly selectedDepartmentId = signal<number | null>(null);
  protected readonly fromDate = signal<string | null>(null);
  protected readonly toDate = signal<string | null>(null);
  protected readonly sortBy = signal<LeaveSortField>('appliedAt');
  protected readonly sortOrder = signal<SortOrder>('desc');
  protected readonly pageNumber = signal(1);
  protected readonly pageSize = signal(10);

  protected readonly dateRangeError = signal<string | null>(null);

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
        this.loadCompanyLeaves();
      });

    this.reloadSummary$
      .pipe(
        switchMap(() => {
          this.isLoadingSummary.set(true);
          this.summaryErrorMessage.set(null);

          return this.leaveService.getLeaveSummary().pipe(
            catchError((error: HttpErrorResponse) => {
              this.isLoadingSummary.set(false);
              this.summaryErrorMessage.set(
                extractApiErrorMessage(error, 'Failed to load company leave summary.')
              );
              return EMPTY;
            })
          );
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((summaryData) => {
        this.summary.set(summaryData);
        this.isLoadingSummary.set(false);
      });

    this.reloadLeaves$
      .pipe(
        switchMap(() => {
          if (this.hasInvalidDateRange()) {
            this.dateRangeError.set('To Date cannot be earlier than From Date.');
            this.isLoading.set(false);
            return EMPTY;
          }

          this.dateRangeError.set(null);
          this.isLoading.set(true);
          this.errorMessage.set(null);

          return this.leaveService
            .getCompanyLeaves({
              search: this.search(),
              status: this.selectedStatus(),
              leaveType: this.selectedLeaveType(),
              departmentId: this.selectedDepartmentId(),
              fromDate: this.fromDate(),
              toDate: this.toDate(),
              sortBy: this.sortBy(),
              sortOrder: this.sortOrder(),
              pageNumber: this.pageNumber(),
              pageSize: this.pageSize()
            })
            .pipe(
              catchError((error: HttpErrorResponse) => {
                this.isLoading.set(false);
                this.errorMessage.set(
                  extractApiErrorMessage(error, 'Failed to load company leave records.')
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

    this.loadDepartments();
    this.refreshAll();
  }

  protected refreshAll(): void {
    this.reloadSummary$.next();
    this.loadCompanyLeaves();
  }

  protected loadCompanyLeaves(): void {
    this.reloadLeaves$.next();
  }

  protected onSearchChange(value: string): void {
    this.searchInput$.next({ term: value });
  }

  protected onStatusFilterChange(value: string): void {
    this.selectedStatus.set(value ? (value as LeaveStatus) : null);
    this.pageNumber.set(1);
    this.loadCompanyLeaves();
  }

  protected onLeaveTypeFilterChange(value: string): void {
    this.selectedLeaveType.set(value ? (value as LeaveType) : null);
    this.pageNumber.set(1);
    this.loadCompanyLeaves();
  }

  protected onDepartmentFilterChange(value: string): void {
    this.selectedDepartmentId.set(value ? Number(value) : null);
    this.pageNumber.set(1);
    this.loadCompanyLeaves();
  }

  protected onFromDateChange(value: string): void {
    this.fromDate.set(value ? value : null);
    this.pageNumber.set(1);
    this.loadCompanyLeaves();
  }

  protected onToDateChange(value: string): void {
    this.toDate.set(value ? value : null);
    this.pageNumber.set(1);
    this.loadCompanyLeaves();
  }

  protected onSortFieldChange(value: string): void {
    this.sortBy.set(value as LeaveSortField);
    this.pageNumber.set(1);
    this.loadCompanyLeaves();
  }

  protected onSortOrderChange(value: string): void {
    this.sortOrder.set(value as SortOrder);
    this.pageNumber.set(1);
    this.loadCompanyLeaves();
  }

  protected toggleColumnSort(field: LeaveSortField): void {
    if (this.sortBy() === field) {
      this.sortOrder.update((order) => (order === 'asc' ? 'desc' : 'asc'));
    } else {
      this.sortBy.set(field);
      this.sortOrder.set('desc');
    }

    this.pageNumber.set(1);
    this.loadCompanyLeaves();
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
    this.selectedDepartmentId.set(null);
    this.fromDate.set(null);
    this.toDate.set(null);
    this.dateRangeError.set(null);
    this.sortBy.set('appliedAt');
    this.sortOrder.set('desc');
    this.pageNumber.set(1);
    this.pageSize.set(10);
    this.loadCompanyLeaves();
  }

  protected onPageSizeChange(value: string): void {
    this.pageSize.set(Number(value));
    this.pageNumber.set(1);
    this.loadCompanyLeaves();
  }

  protected goToPage(targetPage: number): void {
    if (targetPage < 1 || targetPage > this.pagedResult().totalPages) {
      return;
    }

    this.pageNumber.set(targetPage);
    this.loadCompanyLeaves();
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

  private hasInvalidDateRange(): boolean {
    const from = this.fromDate();
    const to = this.toDate();
    return Boolean(from && to && to < from);
  }

  private loadDepartments(): void {
    this.departmentService
      .getDepartmentLookup()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (items) => this.departments.set(items),
        error: () => {
          console.warn('Department filter options could not be loaded.');
        }
      });
  }
}
