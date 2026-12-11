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
  map,
  of,
  switchMap,
  timer
} from 'rxjs';
import { PagedResult } from '../../../core/models/common.models';
import { DepartmentDto } from '../../../core/models/lookup.models';
import { AuthService } from '../../../core/services/auth.service';
import { DepartmentService } from '../../../core/services/department.service';
import { extractApiErrorMessage } from '../../../core/utils/api-error.util';
import { hasWriteAccess } from '../../../core/utils/role.util';
import { ConfirmDialog } from '../../../shared/components/confirm-dialog/confirm-dialog';

type StatusFilter = '' | 'true' | 'false';

@Component({
  selector: 'app-department-list',
  imports: [DatePipe, RouterLink, ConfirmDialog],
  templateUrl: './department-list.html',
  styleUrl: './department-list.css'
})
export class DepartmentList implements OnInit {
  private readonly departmentService = inject(DepartmentService);
  private readonly authService = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly searchInput$ = new Subject<{ term: string; immediate?: boolean }>();
  private readonly reloadTrigger$ = new Subject<void>();
  private readonly toggleTrigger$ = new Subject<DepartmentDto>();

  protected readonly pageSizeOptions = DEFAULT_PAGE_SIZE_OPTIONS;
  protected readonly canManage = computed(() =>
    hasWriteAccess(this.authService.currentUser())
  );

  protected readonly search = signal('');
  protected readonly statusFilter = signal<StatusFilter>('');
  protected readonly pageNumber = signal(1);
  protected readonly pageSize = signal(10);

  protected readonly pagedResult = signal<PagedResult<DepartmentDto>>({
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

  protected readonly departmentToToggle = signal<DepartmentDto | null>(null);
  protected readonly isTogglingStatus = signal(false);
  protected readonly toggleErrorMessage = signal<string | null>(null);

  protected readonly toggleDialogTitle = computed(() =>
    this.departmentToToggle()?.isActive ? 'Deactivate Department' : 'Activate Department'
  );

  protected readonly toggleDialogConfirmLabel = computed(() =>
    this.departmentToToggle()?.isActive ? 'Deactivate' : 'Activate'
  );

  protected readonly toggleDialogProcessingLabel = computed(() =>
    this.departmentToToggle()?.isActive ? 'Deactivating...' : 'Activating...'
  );

  protected readonly toggleDialogMessage = computed(() => {
    const dept = this.departmentToToggle();
    if (!dept) {
      return '';
    }

    return dept.isActive
      ? `Are you sure you want to deactivate ${dept.name} (${dept.code})? Inactive departments cannot be assigned to new employees.`
      : `Are you sure you want to reactivate ${dept.name} (${dept.code})?`;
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
        this.loadDepartments();
      });

    this.reloadTrigger$
      .pipe(
        switchMap(() => {
          this.isLoading.set(true);
          this.errorMessage.set(null);

          const currentStatus = this.statusFilter();
          const isActive =
            currentStatus === '' ? undefined : currentStatus === 'true';

          return this.departmentService
            .getDepartments({
              search: this.search(),
              isActive,
              pageNumber: this.pageNumber(),
              pageSize: this.pageSize()
            })
            .pipe(
              catchError((error: HttpErrorResponse) => {
                this.isLoading.set(false);
                this.errorMessage.set(
                  extractApiErrorMessage(error, 'Failed to load departments. Please try again.')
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

    this.toggleTrigger$
      .pipe(
        exhaustMap((target) => {
          this.isTogglingStatus.set(true);
          this.toggleErrorMessage.set(null);

          const request$ = target.isActive
            ? this.departmentService.deactivateDepartment(target.id)
            : this.departmentService.updateDepartment(target.id, {
                name: target.name,
                code: target.code,
                description: target.description,
                isActive: true
              });

          return request$.pipe(
            map(() => target),
            catchError((error: HttpErrorResponse) => {
              this.isTogglingStatus.set(false);
              this.toggleErrorMessage.set(
                extractApiErrorMessage(error, 'Failed to update department status.')
              );
              return EMPTY;
            })
          );
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((target) => {
        this.isTogglingStatus.set(false);
        this.departmentToToggle.set(null);
        this.successMessage.set(
          `Department ${target.name} (${target.code}) was ${
            target.isActive ? 'deactivated' : 'activated'
          }.`
        );
        this.loadDepartments();
      });

    this.loadDepartments();
  }

  protected onSearchChange(value: string): void {
    this.searchInput$.next({ term: value });
  }

  protected onStatusFilterChange(value: string): void {
    this.statusFilter.set(value as StatusFilter);
    this.pageNumber.set(1);
    this.loadDepartments();
  }

  protected onPageSizeChange(value: string): void {
    this.pageSize.set(Number(value));
    this.pageNumber.set(1);
    this.loadDepartments();
  }

  protected goToPage(targetPage: number): void {
    if (targetPage < 1 || targetPage > this.pagedResult().totalPages) {
      return;
    }

    this.pageNumber.set(targetPage);
    this.loadDepartments();
  }

  protected resetFilters(): void {
    this.search.set('');
    this.searchInput$.next({ term: '', immediate: true });
    this.statusFilter.set('');
    this.pageNumber.set(1);
    this.pageSize.set(10);
    this.loadDepartments();
  }

  protected openToggleDialog(department: DepartmentDto): void {
    this.toggleErrorMessage.set(null);
    this.departmentToToggle.set(department);
  }

  protected closeToggleDialog(): void {
    this.departmentToToggle.set(null);
    this.toggleErrorMessage.set(null);
  }

  protected confirmStatusToggle(): void {
    const target = this.departmentToToggle();
    if (!target || this.isTogglingStatus()) {
      return;
    }

    this.toggleTrigger$.next(target);
  }

  protected loadDepartments(): void {
    this.reloadTrigger$.next();
  }
}
