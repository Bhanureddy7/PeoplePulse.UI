import { HttpErrorResponse } from '@angular/common/http';
import { DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, Observable, Subject, catchError, filter, map, of, switchMap, timer } from 'rxjs';
import {
  AttendanceQueryParameters,
  AttendanceResponse,
  AttendanceSortField,
  AttendanceStatus
} from '../../../core/models/attendance.models';
import { PagedResult } from '../../../core/models/common.models';
import { SortOrder } from '../../../core/models/employee.models';
import { DepartmentDto } from '../../../core/models/lookup.models';
import { AttendanceService } from '../../../core/services/attendance.service';
import { DepartmentLookup, DepartmentService } from '../../../core/services/department.service';
import { extractApiErrorMessage } from '../../../core/utils/api-error.util';

export interface AttendanceListConfig {
  fetchPage: (query: AttendanceQueryParameters) => Observable<PagedResult<AttendanceResponse>>;
  loadErrorFallback: string;
}

export function createAttendanceListState(config: AttendanceListConfig) {
  const attendanceService = inject(AttendanceService);
  const departmentService = inject(DepartmentService);
  const destroyRef = inject(DestroyRef);

  const searchInput$ = new Subject<{ term: string; immediate?: boolean }>();
  const reloadTrigger$ = new Subject<void>();
  const detailsTrigger$ = new Subject<number>();

  const departments = signal<DepartmentLookup[]>([]);
  const search = signal('');
  const selectedStatus = signal<AttendanceStatus | null>(null);
  const selectedDepartmentId = signal<number | null>(null);
  const fromDate = signal<string | null>(null);
  const toDate = signal<string | null>(null);
  const sortBy = signal<AttendanceSortField>('attendanceDate');
  const sortDirection = signal<SortOrder>('desc');
  const pageNumber = signal(1);
  const pageSize = signal(10);

  const dateRangeError = signal<string | null>(null);
  const isLoading = signal(true);
  const errorMessage = signal<string | null>(null);

  const pagedResult = signal<PagedResult<AttendanceResponse>>({
    items: [],
    pageNumber: 1,
    pageSize: 10,
    totalCount: 0,
    totalPages: 0,
    hasPreviousPage: false,
    hasNextPage: false
  });

  const isDetailsOpen = signal(false);
  const isLoadingDetails = signal(false);
  const detailsErrorMessage = signal<string | null>(null);
  const selectedAttendance = signal<AttendanceResponse | null>(null);

  function hasInvalidDateRange(): boolean {
    const from = fromDate();
    const to = toDate();
    return Boolean(from && to && to < from);
  }

  function loadRecords(): void {
    reloadTrigger$.next();
  }

  function init(): void {
    searchInput$
      .pipe(
        switchMap(({ term, immediate }) =>
          immediate ? of(term) : timer(300).pipe(map(() => term))
        ),
        filter((term) => term !== search()),
        takeUntilDestroyed(destroyRef)
      )
      .subscribe((term) => {
        search.set(term);
        pageNumber.set(1);
        loadRecords();
      });

    reloadTrigger$
      .pipe(
        switchMap(() => {
          if (hasInvalidDateRange()) {
            dateRangeError.set('To Date cannot be earlier than From Date.');
            isLoading.set(false);
            return EMPTY;
          }

          dateRangeError.set(null);
          isLoading.set(true);
          errorMessage.set(null);

          return config
            .fetchPage({
              search: search(),
              status: selectedStatus(),
              departmentId: selectedDepartmentId(),
              fromDate: fromDate(),
              toDate: toDate(),
              sortBy: sortBy(),
              sortOrder: sortDirection(),
              pageNumber: pageNumber(),
              pageSize: pageSize()
            })
            .pipe(
              catchError((error: HttpErrorResponse) => {
                isLoading.set(false);
                errorMessage.set(extractApiErrorMessage(error, config.loadErrorFallback));
                return EMPTY;
              })
            );
        }),
        takeUntilDestroyed(destroyRef)
      )
      .subscribe((result) => {
        pagedResult.set(result);
        isLoading.set(false);
      });

    detailsTrigger$
      .pipe(
        switchMap((attendanceId) => {
          isLoadingDetails.set(true);
          detailsErrorMessage.set(null);
          selectedAttendance.set(null);

          return attendanceService.getAttendanceById(attendanceId).pipe(
            catchError((error: HttpErrorResponse) => {
              isLoadingDetails.set(false);
              detailsErrorMessage.set(
                extractApiErrorMessage(error, 'Failed to load attendance details.')
              );
              return EMPTY;
            })
          );
        }),
        takeUntilDestroyed(destroyRef)
      )
      .subscribe((record) => {
        selectedAttendance.set(record);
        isLoadingDetails.set(false);
      });

    departmentService
      .getDepartmentLookup()
      .pipe(takeUntilDestroyed(destroyRef))
      .subscribe({
        next: (items) => departments.set(items),
        error: () => {
          console.warn('Department filter options could not be loaded.');
        }
      });
  }

  return {
    departments,
    search,
    selectedStatus,
    selectedDepartmentId,
    fromDate,
    toDate,
    sortBy,
    sortDirection,
    pageNumber,
    pageSize,
    dateRangeError,
    isLoading,
    errorMessage,
    pagedResult,
    isDetailsOpen,
    isLoadingDetails,
    detailsErrorMessage,
    selectedAttendance,
    init,
    loadRecords,
    onSearchChange(value: string): void {
      searchInput$.next({ term: value });
    },
    onStatusFilterChange(value: string): void {
      selectedStatus.set(value ? (value as AttendanceStatus) : null);
      pageNumber.set(1);
      loadRecords();
    },
    onDepartmentFilterChange(value: string): void {
      selectedDepartmentId.set(value ? Number(value) : null);
      pageNumber.set(1);
      loadRecords();
    },
    onFromDateChange(value: string): void {
      fromDate.set(value ? value : null);
      pageNumber.set(1);
      loadRecords();
    },
    onToDateChange(value: string): void {
      toDate.set(value ? value : null);
      pageNumber.set(1);
      loadRecords();
    },
    onSortFieldChange(value: string): void {
      sortBy.set(value as AttendanceSortField);
      pageNumber.set(1);
      loadRecords();
    },
    onSortDirectionChange(value: string): void {
      sortDirection.set(value as SortOrder);
      pageNumber.set(1);
      loadRecords();
    },
    toggleColumnSort(field: AttendanceSortField): void {
      if (sortBy() === field) {
        sortDirection.update((direction) => (direction === 'asc' ? 'desc' : 'asc'));
      } else {
        sortBy.set(field);
        sortDirection.set('desc');
      }

      pageNumber.set(1);
      loadRecords();
    },
    resetFilters(): void {
      search.set('');
      searchInput$.next({ term: '', immediate: true });
      selectedStatus.set(null);
      selectedDepartmentId.set(null);
      fromDate.set(null);
      toDate.set(null);
      dateRangeError.set(null);
      sortBy.set('attendanceDate');
      sortDirection.set('desc');
      pageNumber.set(1);
      pageSize.set(10);
      loadRecords();
    },
    onPageSizeChange(value: string): void {
      pageSize.set(Number(value));
      pageNumber.set(1);
      loadRecords();
    },
    goToPage(targetPage: number): void {
      if (targetPage < 1 || targetPage > pagedResult().totalPages) {
        return;
      }

      pageNumber.set(targetPage);
      loadRecords();
    },
    openDetailsModal(attendanceId: number): void {
      isDetailsOpen.set(true);
      detailsTrigger$.next(attendanceId);
    },
    closeDetailsModal(): void {
      isDetailsOpen.set(false);
      selectedAttendance.set(null);
      detailsErrorMessage.set(null);
    }
  };
}
