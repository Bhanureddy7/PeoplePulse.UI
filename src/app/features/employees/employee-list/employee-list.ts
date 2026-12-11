import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { DEFAULT_PAGE_SIZE_OPTIONS } from '../../../core/utils/list-query.util';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import {
  EMPTY,
  Subject,
  catchError,
  exhaustMap,
  filter,
  forkJoin,
  map,
  of,
  switchMap,
  timer
} from 'rxjs';
import { PagedResult } from '../../../core/models/common.models';
import {
  EMPLOYEE_STATUS_OPTIONS,
  Employee,
  EmployeeSortField,
  EmployeeStatus,
  SortOrder
} from '../../../core/models/employee.models';
import { DepartmentDto, DesignationDto } from '../../../core/models/lookup.models';
import { AuthService } from '../../../core/services/auth.service';
import { DepartmentLookup, DepartmentService } from '../../../core/services/department.service';
import { DesignationLookup, DesignationService } from '../../../core/services/designation.service';
import { EmployeeService } from '../../../core/services/employee.service';
import { extractApiErrorMessage } from '../../../core/utils/api-error.util';
import { formatEmployeeStatus, getStatusBadgeClass } from '../../../core/utils/employee-ui.util';
import { hasWriteAccess } from '../../../core/utils/role.util';
import { ConfirmDialog } from '../../../shared/components/confirm-dialog/confirm-dialog';

@Component({
  selector: 'app-employee-list',
  imports: [DatePipe, RouterLink, ConfirmDialog],
  templateUrl: './employee-list.html',
  styleUrl: './employee-list.css'
})
export class EmployeeList implements OnInit {
  private readonly employeeService = inject(EmployeeService);
  private readonly departmentService = inject(DepartmentService);
  private readonly designationService = inject(DesignationService);
  private readonly authService = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly searchInput$ = new Subject<{ term: string; immediate?: boolean }>();
  private readonly reloadTrigger$ = new Subject<void>();
  private readonly deleteTrigger$ = new Subject<Employee>();

  protected readonly statusOptions = EMPLOYEE_STATUS_OPTIONS;
  protected readonly sortFieldOptions: ReadonlyArray<{ value: EmployeeSortField; label: string }> = [
    { value: 'employeeCode', label: 'Employee Code' },
    { value: 'firstName', label: 'First Name' },
    { value: 'lastName', label: 'Last Name' },
    { value: 'dateOfJoining', label: 'Joining Date' },
    { value: 'createdAt', label: 'Created Date' }
  ];
  protected readonly pageSizeOptions = DEFAULT_PAGE_SIZE_OPTIONS;

  protected readonly canManage = computed(() =>
    hasWriteAccess(this.authService.currentUser())
  );

  protected readonly departments = signal<DepartmentLookup[]>([]);
  protected readonly designations = signal<DesignationLookup[]>([]);

  protected readonly search = signal('');
  protected readonly selectedDepartmentId = signal<number | null>(null);
  protected readonly selectedDesignationId = signal<number | null>(null);
  protected readonly selectedStatus = signal<EmployeeStatus | null>(null);
  protected readonly sortBy = signal<EmployeeSortField>('employeeCode');
  protected readonly sortOrder = signal<SortOrder>('asc');
  protected readonly pageNumber = signal(1);
  protected readonly pageSize = signal(10);

  protected readonly pagedResult = signal<PagedResult<Employee>>({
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

  protected readonly employeeToDelete = signal<Employee | null>(null);
  protected readonly isDeleting = signal(false);
  protected readonly deleteErrorMessage = signal<string | null>(null);

  protected readonly deleteConfirmationMessage = computed(() => {
    const target = this.employeeToDelete();
    if (!target) {
      return '';
    }

    return `Are you sure you want to delete ${target.firstName} ${target.lastName} (${target.employeeCode})? This performs a soft delete and hides the employee from active records.`;
  });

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
        this.loadEmployees();
      });

    this.reloadTrigger$
      .pipe(
        switchMap(() => {
          this.isLoading.set(true);
          this.errorMessage.set(null);

          return this.employeeService
            .getEmployees({
              search: this.search(),
              departmentId: this.selectedDepartmentId(),
              designationId: this.selectedDesignationId(),
              status: this.selectedStatus(),
              sortBy: this.sortBy(),
              sortOrder: this.sortOrder(),
              pageNumber: this.pageNumber(),
              pageSize: this.pageSize()
            })
            .pipe(
              catchError((error: HttpErrorResponse) => {
                this.isLoading.set(false);
                this.errorMessage.set(
                  extractApiErrorMessage(error, 'Failed to load employees. Please try again.')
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

    this.deleteTrigger$
      .pipe(
        exhaustMap((target) => {
          this.isDeleting.set(true);
          this.deleteErrorMessage.set(null);

          return this.employeeService.deleteEmployee(target.id).pipe(
            map(() => target),
            catchError((error: HttpErrorResponse) => {
              this.isDeleting.set(false);
              this.deleteErrorMessage.set(
                extractApiErrorMessage(error, 'Failed to delete employee.')
              );
              return EMPTY;
            })
          );
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((target) => {
        this.isDeleting.set(false);
        this.employeeToDelete.set(null);
        this.successMessage.set(
          `Employee ${target.firstName} ${target.lastName} (${target.employeeCode}) was deleted.`
        );

        if (this.pagedResult().items.length === 1 && this.pageNumber() > 1) {
          this.pageNumber.update((page) => page - 1);
        }

        this.loadEmployees();
      });

    this.loadLookups();
    this.loadEmployees();
  }

  protected onSearchChange(value: string): void {
    this.searchInput$.next({ term: value });
  }

  protected onDepartmentFilterChange(value: string): void {
    this.selectedDepartmentId.set(value ? Number(value) : null);
    this.pageNumber.set(1);
    this.loadEmployees();
  }

  protected onDesignationFilterChange(value: string): void {
    this.selectedDesignationId.set(value ? Number(value) : null);
    this.pageNumber.set(1);
    this.loadEmployees();
  }

  protected onStatusFilterChange(value: string): void {
    this.selectedStatus.set(value ? (value as EmployeeStatus) : null);
    this.pageNumber.set(1);
    this.loadEmployees();
  }

  protected onSortFieldChange(value: string): void {
    this.sortBy.set(value as EmployeeSortField);
    this.pageNumber.set(1);
    this.loadEmployees();
  }

  protected onSortOrderChange(value: string): void {
    this.sortOrder.set(value as SortOrder);
    this.pageNumber.set(1);
    this.loadEmployees();
  }

  protected toggleColumnSort(field: EmployeeSortField): void {
    if (this.sortBy() === field) {
      this.sortOrder.update((order) => (order === 'asc' ? 'desc' : 'asc'));
    } else {
      this.sortBy.set(field);
      this.sortOrder.set('asc');
    }

    this.pageNumber.set(1);
    this.loadEmployees();
  }

  protected onPageSizeChange(value: string): void {
    this.pageSize.set(Number(value));
    this.pageNumber.set(1);
    this.loadEmployees();
  }

  protected goToPage(targetPage: number): void {
    if (targetPage < 1 || targetPage > this.pagedResult().totalPages) {
      return;
    }

    this.pageNumber.set(targetPage);
    this.loadEmployees();
  }

  protected resetFilters(): void {
    this.search.set('');
    this.searchInput$.next({ term: '', immediate: true });
    this.selectedDepartmentId.set(null);
    this.selectedDesignationId.set(null);
    this.selectedStatus.set(null);
    this.sortBy.set('employeeCode');
    this.sortOrder.set('asc');
    this.pageNumber.set(1);
    this.pageSize.set(10);
    this.loadEmployees();
  }

  protected openDeleteDialog(employee: Employee): void {
    this.deleteErrorMessage.set(null);
    this.employeeToDelete.set(employee);
  }

  protected closeDeleteDialog(): void {
    this.employeeToDelete.set(null);
    this.deleteErrorMessage.set(null);
  }

  protected confirmDelete(): void {
    const target = this.employeeToDelete();
    if (!target || this.isDeleting()) {
      return;
    }

    this.deleteTrigger$.next(target);
  }

  protected getSortIndicator(field: EmployeeSortField): string {
    if (this.sortBy() !== field) {
      return '';
    }

    return this.sortOrder() === 'asc' ? '↑' : '↓';
  }

  protected formatStatus(status: EmployeeStatus): string {
    return formatEmployeeStatus(status);
  }

  protected getStatusClass(status: EmployeeStatus): string {
    return getStatusBadgeClass(status);
  }

  protected loadEmployees(): void {
    this.reloadTrigger$.next();
  }

  private loadLookups(): void {
    forkJoin({
      departments: this.departmentService.getDepartmentLookup(),
      designations: this.designationService.getDesignationLookup()
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ departments, designations }) => {
          this.departments.set(departments);
          this.designations.set(designations);
        },
        error: () => {
          console.warn('Department and designation filter options could not be loaded.');
        }
      });
  }
}
