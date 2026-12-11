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
import { DesignationDto } from '../../../core/models/lookup.models';
import { AuthService } from '../../../core/services/auth.service';
import { DesignationService } from '../../../core/services/designation.service';
import { extractApiErrorMessage } from '../../../core/utils/api-error.util';
import { hasWriteAccess } from '../../../core/utils/role.util';
import { ConfirmDialog } from '../../../shared/components/confirm-dialog/confirm-dialog';

type StatusFilter = '' | 'true' | 'false';

@Component({
  selector: 'app-designation-list',
  imports: [DatePipe, RouterLink, ConfirmDialog],
  templateUrl: './designation-list.html',
  styleUrl: './designation-list.css'
})
export class DesignationList implements OnInit {
  private readonly designationService = inject(DesignationService);
  private readonly authService = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly searchInput$ = new Subject<{ term: string; immediate?: boolean }>();
  private readonly reloadTrigger$ = new Subject<void>();
  private readonly toggleTrigger$ = new Subject<DesignationDto>();

  protected readonly pageSizeOptions = DEFAULT_PAGE_SIZE_OPTIONS;
  protected readonly canManage = computed(() =>
    hasWriteAccess(this.authService.currentUser())
  );

  protected readonly search = signal('');
  protected readonly statusFilter = signal<StatusFilter>('');
  protected readonly pageNumber = signal(1);
  protected readonly pageSize = signal(10);

  protected readonly pagedResult = signal<PagedResult<DesignationDto>>({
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

  protected readonly designationToToggle = signal<DesignationDto | null>(null);
  protected readonly isTogglingStatus = signal(false);
  protected readonly toggleErrorMessage = signal<string | null>(null);

  protected readonly toggleDialogTitle = computed(() =>
    this.designationToToggle()?.isActive ? 'Deactivate Designation' : 'Activate Designation'
  );

  protected readonly toggleDialogConfirmLabel = computed(() =>
    this.designationToToggle()?.isActive ? 'Deactivate' : 'Activate'
  );

  protected readonly toggleDialogProcessingLabel = computed(() =>
    this.designationToToggle()?.isActive ? 'Deactivating...' : 'Activating...'
  );

  protected readonly toggleDialogMessage = computed(() => {
    const desig = this.designationToToggle();
    if (!desig) {
      return '';
    }

    return desig.isActive
      ? `Are you sure you want to deactivate ${desig.title} (${desig.code})? Inactive designations cannot be assigned to new employees.`
      : `Are you sure you want to reactivate ${desig.title} (${desig.code})?`;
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
        this.loadDesignations();
      });

    this.reloadTrigger$
      .pipe(
        switchMap(() => {
          this.isLoading.set(true);
          this.errorMessage.set(null);

          const currentStatus = this.statusFilter();
          const isActive =
            currentStatus === '' ? undefined : currentStatus === 'true';

          return this.designationService
            .getDesignations({
              search: this.search(),
              isActive,
              pageNumber: this.pageNumber(),
              pageSize: this.pageSize()
            })
            .pipe(
              catchError((error: HttpErrorResponse) => {
                this.isLoading.set(false);
                this.errorMessage.set(
                  extractApiErrorMessage(error, 'Failed to load designations. Please try again.')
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
            ? this.designationService.deactivateDesignation(target.id)
            : this.designationService.updateDesignation(target.id, {
                title: target.title,
                code: target.code,
                level: target.level,
                description: target.description,
                isActive: true
              });

          return request$.pipe(
            map(() => target),
            catchError((error: HttpErrorResponse) => {
              this.isTogglingStatus.set(false);
              this.toggleErrorMessage.set(
                extractApiErrorMessage(error, 'Failed to update designation status.')
              );
              return EMPTY;
            })
          );
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((target) => {
        this.isTogglingStatus.set(false);
        this.designationToToggle.set(null);
        this.successMessage.set(
          `Designation ${target.title} (${target.code}) was ${
            target.isActive ? 'deactivated' : 'activated'
          }.`
        );
        this.loadDesignations();
      });

    this.loadDesignations();
  }

  protected onSearchChange(value: string): void {
    this.searchInput$.next({ term: value });
  }

  protected onStatusFilterChange(value: string): void {
    this.statusFilter.set(value as StatusFilter);
    this.pageNumber.set(1);
    this.loadDesignations();
  }

  protected onPageSizeChange(value: string): void {
    this.pageSize.set(Number(value));
    this.pageNumber.set(1);
    this.loadDesignations();
  }

  protected goToPage(targetPage: number): void {
    if (targetPage < 1 || targetPage > this.pagedResult().totalPages) {
      return;
    }

    this.pageNumber.set(targetPage);
    this.loadDesignations();
  }

  protected resetFilters(): void {
    this.search.set('');
    this.searchInput$.next({ term: '', immediate: true });
    this.statusFilter.set('');
    this.pageNumber.set(1);
    this.pageSize.set(10);
    this.loadDesignations();
  }

  protected openToggleDialog(designation: DesignationDto): void {
    this.toggleErrorMessage.set(null);
    this.designationToToggle.set(designation);
  }

  protected closeToggleDialog(): void {
    this.designationToToggle.set(null);
    this.toggleErrorMessage.set(null);
  }

  protected confirmStatusToggle(): void {
    const target = this.designationToToggle();
    if (!target || this.isTogglingStatus()) {
      return;
    }

    this.toggleTrigger$.next(target);
  }

  protected loadDesignations(): void {
    this.reloadTrigger$.next();
  }
}
