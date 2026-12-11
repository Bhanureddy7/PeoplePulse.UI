import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { DEFAULT_PAGE_SIZE_OPTIONS } from '../../../core/utils/list-query.util';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { EMPTY, Subject, catchError, exhaustMap, filter, map, of, switchMap, timer } from 'rxjs';
import { PagedResult } from '../../../core/models/common.models';
import { SortOrder } from '../../../core/models/employee.models';
import {
  AdminResetPasswordResponse,
  RoleOption,
  UserResponse,
  UserSortField
} from '../../../core/models/user.models';
import { AuthService } from '../../../core/services/auth.service';
import { UserService } from '../../../core/services/user.service';
import { extractApiErrorMessage } from '../../../core/utils/api-error.util';
import { ConfirmDialog } from '../../../shared/components/confirm-dialog/confirm-dialog';

@Component({
  selector: 'app-user-list',
  imports: [DatePipe, RouterLink, ConfirmDialog],
  templateUrl: './user-list.html',
  styleUrl: './user-list.css'
})
export class UserListComponent implements OnInit {
  private readonly userService = inject(UserService);
  private readonly authService = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly searchInput$ = new Subject<{ term: string; immediate?: boolean }>();
  private readonly reloadTrigger$ = new Subject<void>();
  private readonly statusToggleTrigger$ = new Subject<{ user: UserResponse; nextStatus: boolean }>();
  private readonly resetPasswordTrigger$ = new Subject<UserResponse>();

  protected readonly currentUserId = computed(() => this.authService.currentUser()?.id ?? null);
  protected readonly roles = signal<RoleOption[]>([]);
  protected readonly pageSizeOptions = DEFAULT_PAGE_SIZE_OPTIONS;
  protected readonly sortFieldOptions: ReadonlyArray<{ value: UserSortField; label: string }> = [
    { value: 'username', label: 'Username' },
    { value: 'email', label: 'Email' },
    { value: 'isActive', label: 'Status' },
    { value: 'lastLoginAt', label: 'Last Login' },
    { value: 'createdAt', label: 'Created Date' }
  ];

  protected readonly search = signal('');
  protected readonly selectedRole = signal<string | null>(null);
  protected readonly selectedActiveStatus = signal<boolean | null>(null);
  protected readonly sortBy = signal<UserSortField>('username');
  protected readonly sortOrder = signal<SortOrder>('asc');
  protected readonly pageNumber = signal(1);
  protected readonly pageSize = signal(10);

  protected readonly pagedResult = signal<PagedResult<UserResponse>>({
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

  protected readonly statusTarget = signal<UserResponse | null>(null);
  protected readonly isUpdatingStatus = signal(false);
  protected readonly statusErrorMessage = signal<string | null>(null);

  protected readonly resetTarget = signal<UserResponse | null>(null);
  protected readonly isResettingPassword = signal(false);
  protected readonly resetErrorMessage = signal<string | null>(null);
  protected readonly resetResult = signal<AdminResetPasswordResponse | null>(null);
  protected readonly copiedTemporaryPassword = signal(false);

  protected readonly resetConfirmMessage = computed(() => {
    const target = this.resetTarget();
    if (!target) {
      return '';
    }

    return `Generate a new temporary password for '${target.username}'? Their active sessions will be revoked and they will be required to change it on next login.`;
  });

  protected readonly statusConfirmTitle = computed(() => {
    const target = this.statusTarget();
    if (!target) {
      return '';
    }

    return target.isActive ? 'Deactivate User Account' : 'Activate User Account';
  });

  protected readonly statusConfirmMessage = computed(() => {
    const target = this.statusTarget();
    if (!target) {
      return '';
    }

    return target.isActive
      ? `Are you sure you want to deactivate '${target.username}'? Their active refresh tokens will be revoked.`
      : `Are you sure you want to activate '${target.username}'?`;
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
        this.loadUsers();
      });

    this.reloadTrigger$
      .pipe(
        switchMap(() => {
          this.isLoading.set(true);
          this.errorMessage.set(null);

          return this.userService
            .getUsers({
              search: this.search(),
              role: this.selectedRole(),
              isActive: this.selectedActiveStatus(),
              sortBy: this.sortBy(),
              sortOrder: this.sortOrder(),
              pageNumber: this.pageNumber(),
              pageSize: this.pageSize()
            })
            .pipe(
              catchError((error: HttpErrorResponse) => {
                this.isLoading.set(false);
                this.errorMessage.set(
                  extractApiErrorMessage(error, 'Failed to load user accounts.')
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

    this.statusToggleTrigger$
      .pipe(
        exhaustMap(({ user, nextStatus }) => {
          this.isUpdatingStatus.set(true);
          this.statusErrorMessage.set(null);

          return this.userService.setUserStatus(user.id, { isActive: nextStatus }).pipe(
            catchError((error: HttpErrorResponse) => {
              this.isUpdatingStatus.set(false);
              this.statusErrorMessage.set(
                extractApiErrorMessage(error, 'Failed to update user account status.')
              );
              return EMPTY;
            })
          );
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((updated) => {
        this.isUpdatingStatus.set(false);
        this.statusTarget.set(null);
        this.successMessage.set(
          `User '${updated.username}' has been ${updated.isActive ? 'activated' : 'deactivated'}.`
        );
        this.loadUsers();
      });

    this.resetPasswordTrigger$
      .pipe(
        exhaustMap((user) => {
          this.isResettingPassword.set(true);
          this.resetErrorMessage.set(null);

          return this.userService.resetPassword(user.id).pipe(
            catchError((error: HttpErrorResponse) => {
              this.isResettingPassword.set(false);
              this.resetErrorMessage.set(
                extractApiErrorMessage(error, 'Failed to reset user password.')
              );
              return EMPTY;
            })
          );
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((result) => {
        this.isResettingPassword.set(false);
        this.resetTarget.set(null);
        this.copiedTemporaryPassword.set(false);
        this.resetResult.set(result);
      });

    this.userService
      .getRoles()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (roles) => this.roles.set(roles),
        error: () => {
          console.warn('Role filter options could not be loaded.');
        }
      });

    this.loadUsers();
  }

  protected loadUsers(): void {
    this.reloadTrigger$.next();
  }

  protected onSearchChange(value: string): void {
    this.searchInput$.next({ term: value });
  }

  protected onRoleFilterChange(value: string): void {
    this.selectedRole.set(value || null);
    this.pageNumber.set(1);
    this.loadUsers();
  }

  protected onActiveFilterChange(value: string): void {
    if (value === 'true') {
      this.selectedActiveStatus.set(true);
    } else if (value === 'false') {
      this.selectedActiveStatus.set(false);
    } else {
      this.selectedActiveStatus.set(null);
    }

    this.pageNumber.set(1);
    this.loadUsers();
  }

  protected onSortFieldChange(value: string): void {
    this.sortBy.set(value as UserSortField);
    this.pageNumber.set(1);
    this.loadUsers();
  }

  protected onSortOrderChange(value: string): void {
    this.sortOrder.set(value as SortOrder);
    this.pageNumber.set(1);
    this.loadUsers();
  }

  protected toggleColumnSort(field: UserSortField): void {
    if (this.sortBy() === field) {
      this.sortOrder.update((order) => (order === 'asc' ? 'desc' : 'asc'));
    } else {
      this.sortBy.set(field);
      this.sortOrder.set('asc');
    }

    this.pageNumber.set(1);
    this.loadUsers();
  }

  protected getSortIndicator(field: UserSortField): string {
    if (this.sortBy() !== field) {
      return '';
    }

    return this.sortOrder() === 'asc' ? '↑' : '↓';
  }

  protected resetFilters(): void {
    this.search.set('');
    this.searchInput$.next({ term: '', immediate: true });
    this.selectedRole.set(null);
    this.selectedActiveStatus.set(null);
    this.sortBy.set('username');
    this.sortOrder.set('asc');
    this.pageNumber.set(1);
    this.pageSize.set(10);
    this.loadUsers();
  }

  protected onPageSizeChange(value: string): void {
    this.pageSize.set(Number(value));
    this.pageNumber.set(1);
    this.loadUsers();
  }

  protected goToPage(targetPage: number): void {
    if (targetPage < 1 || targetPage > this.pagedResult().totalPages) {
      return;
    }

    this.pageNumber.set(targetPage);
    this.loadUsers();
  }

  protected openStatusDialog(user: UserResponse): void {
    if (user.id === this.currentUserId()) {
      return;
    }

    this.statusErrorMessage.set(null);
    this.statusTarget.set(user);
  }

  protected closeStatusDialog(): void {
    if (this.isUpdatingStatus()) {
      return;
    }

    this.statusTarget.set(null);
    this.statusErrorMessage.set(null);
  }

  protected confirmStatusChange(): void {
    const target = this.statusTarget();
    if (!target || this.isUpdatingStatus()) {
      return;
    }

    this.statusToggleTrigger$.next({
      user: target,
      nextStatus: !target.isActive
    });
  }

  protected openResetDialog(user: UserResponse): void {
    if (user.id === this.currentUserId()) {
      return;
    }

    this.resetErrorMessage.set(null);
    this.resetTarget.set(user);
  }

  protected closeResetDialog(): void {
    if (this.isResettingPassword()) {
      return;
    }

    this.resetTarget.set(null);
    this.resetErrorMessage.set(null);
  }

  protected confirmResetPassword(): void {
    const target = this.resetTarget();
    if (!target || this.isResettingPassword()) {
      return;
    }

    this.resetPasswordTrigger$.next(target);
  }

  protected closeTemporaryPasswordModal(): void {
    this.resetResult.set(null);
    this.copiedTemporaryPassword.set(false);
  }

  protected copyTemporaryPassword(): void {
    const temp = this.resetResult()?.temporaryPassword;
    if (!temp || !navigator.clipboard) {
      return;
    }

    void navigator.clipboard.writeText(temp).then(() => {
      this.copiedTemporaryPassword.set(true);
    });
  }
}
