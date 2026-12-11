import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { EMPTY, Subject, catchError, exhaustMap, forkJoin, map, switchMap } from 'rxjs';
import { Employee, EmployeeStatus } from '../../../core/models/employee.models';
import { AuthService } from '../../../core/services/auth.service';
import { EmployeeService } from '../../../core/services/employee.service';
import { extractApiErrorMessage } from '../../../core/utils/api-error.util';
import { formatEmployeeStatus, getStatusBadgeClass } from '../../../core/utils/employee-ui.util';
import { hasManagementAccess, hasWriteAccess } from '../../../core/utils/role.util';
import { ConfirmDialog } from '../../../shared/components/confirm-dialog/confirm-dialog';

@Component({
  selector: 'app-employee-details',
  imports: [DatePipe, RouterLink, ConfirmDialog],
  templateUrl: './employee-details.html',
  styleUrl: './employee-details.css'
})
export class EmployeeDetails implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  private readonly employeeService = inject(EmployeeService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly deleteTrigger$ = new Subject<Employee>();

  protected readonly canManage = computed(() =>
    hasWriteAccess(this.authService.currentUser())
  );

  protected readonly canViewManagementDetails = computed(() =>
    hasManagementAccess(this.authService.currentUser())
  );

  protected readonly employee = signal<Employee | null>(null);
  protected readonly directReports = signal<Employee[]>([]);
  protected readonly isLoading = signal(true);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly isDeleteDialogOpen = signal(false);
  protected readonly isDeleting = signal(false);
  protected readonly deleteErrorMessage = signal<string | null>(null);

  protected readonly deleteConfirmationMessage = computed(() => {
    const emp = this.employee();
    if (!emp) {
      return '';
    }

    return `Are you sure you want to delete ${emp.firstName} ${emp.lastName} (${emp.employeeCode})?`;
  });

  ngOnInit(): void {
    this.route.paramMap
      .pipe(
        switchMap((params) => {
          const id = Number(params.get('id'));
          if (!Number.isInteger(id) || id <= 0) {
            this.isLoading.set(false);
            this.errorMessage.set('Invalid employee ID.');
            return EMPTY;
          }

          this.isLoading.set(true);
          this.errorMessage.set(null);

          const currentUser = this.authService.currentUser();
          const canLoadDirectReports =
            hasWriteAccess(currentUser) ||
            (hasManagementAccess(currentUser) &&
              currentUser?.employeeId != null &&
              id === currentUser.employeeId);

          const detailsRequest$ = canLoadDirectReports
            ? forkJoin({
                employee: this.employeeService.getEmployeeById(id),
                directReports: this.employeeService.getDirectReports(id)
              })
            : this.employeeService.getEmployeeById(id).pipe(
                map((employee) => ({
                  employee,
                  directReports: [] as Employee[]
                }))
              );

          return detailsRequest$.pipe(
            catchError((error: HttpErrorResponse) => {
              this.isLoading.set(false);
              this.errorMessage.set(
                extractApiErrorMessage(error, 'Failed to load employee details.')
              );
              return EMPTY;
            })
          );
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(({ employee, directReports }) => {
        this.employee.set(employee);
        this.directReports.set(directReports);
        this.isLoading.set(false);
      });

    this.deleteTrigger$
      .pipe(
        exhaustMap((target) => {
          this.isDeleting.set(true);
          this.deleteErrorMessage.set(null);

          return this.employeeService.deleteEmployee(target.id).pipe(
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
      .subscribe(() => {
        this.isDeleting.set(false);
        this.isDeleteDialogOpen.set(false);
        void this.router.navigate(['/employees']);
      });
  }

  protected openDeleteDialog(): void {
    this.deleteErrorMessage.set(null);
    this.isDeleteDialogOpen.set(true);
  }

  protected closeDeleteDialog(): void {
    this.isDeleteDialogOpen.set(false);
    this.deleteErrorMessage.set(null);
  }

  protected confirmDelete(): void {
    const target = this.employee();
    if (!target || this.isDeleting()) {
      return;
    }

    this.deleteTrigger$.next(target);
  }

  protected formatStatus(status: EmployeeStatus): string {
    return formatEmployeeStatus(status);
  }

  protected getStatusClass(status: EmployeeStatus): string {
    return getStatusBadgeClass(status);
  }
}
