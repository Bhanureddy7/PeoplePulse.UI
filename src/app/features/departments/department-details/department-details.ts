import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  EMPTY,
  Subject,
  catchError,
  combineLatest,
  exhaustMap,
  forkJoin,
  map,
  startWith,
  switchMap
} from 'rxjs';
import { Employee, EmployeeStatus } from '../../../core/models/employee.models';
import { DepartmentDto } from '../../../core/models/lookup.models';
import { AuthService } from '../../../core/services/auth.service';
import { DepartmentService } from '../../../core/services/department.service';
import { extractApiErrorMessage } from '../../../core/utils/api-error.util';
import { formatEmployeeStatus, getStatusBadgeClass } from '../../../core/utils/employee-ui.util';
import { hasWriteAccess } from '../../../core/utils/role.util';
import { ConfirmDialog } from '../../../shared/components/confirm-dialog/confirm-dialog';

@Component({
  selector: 'app-department-details',
  imports: [DatePipe, RouterLink, ConfirmDialog],
  templateUrl: './department-details.html',
  styleUrl: './department-details.css'
})
export class DepartmentDetails implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly authService = inject(AuthService);
  private readonly departmentService = inject(DepartmentService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly reloadTrigger$ = new Subject<void>();
  private readonly toggleTrigger$ = new Subject<DepartmentDto>();

  protected readonly canManage = computed(() =>
    hasWriteAccess(this.authService.currentUser())
  );

  protected readonly department = signal<DepartmentDto | null>(null);
  protected readonly employees = signal<Employee[]>([]);
  protected readonly isLoading = signal(true);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly successMessage = signal<string | null>(null);

  protected readonly isToggleDialogOpen = signal(false);
  protected readonly isTogglingStatus = signal(false);
  protected readonly toggleErrorMessage = signal<string | null>(null);

  protected readonly toggleDialogTitle = computed(() =>
    this.department()?.isActive ? 'Deactivate Department' : 'Activate Department'
  );

  protected readonly toggleDialogConfirmLabel = computed(() =>
    this.department()?.isActive ? 'Deactivate' : 'Activate'
  );

  protected readonly toggleDialogProcessingLabel = computed(() =>
    this.department()?.isActive ? 'Deactivating...' : 'Activating...'
  );

  protected readonly toggleDialogMessage = computed(() => {
    const dept = this.department();
    if (!dept) {
      return '';
    }

    return dept.isActive
      ? `Are you sure you want to deactivate ${dept.name} (${dept.code})?`
      : `Are you sure you want to reactivate ${dept.name} (${dept.code})?`;
  });

  ngOnInit(): void {
    combineLatest([this.route.paramMap, this.reloadTrigger$.pipe(startWith(undefined))])
      .pipe(
        switchMap(([params]) => {
          const id = Number(params.get('id'));
          if (!Number.isInteger(id) || id <= 0) {
            this.isLoading.set(false);
            this.errorMessage.set('Invalid department ID.');
            return EMPTY;
          }

          this.isLoading.set(true);
          this.errorMessage.set(null);

          return forkJoin({
            department: this.departmentService.getDepartmentById(id),
            employees: this.departmentService.getDepartmentEmployees(id)
          }).pipe(
            catchError((error: HttpErrorResponse) => {
              this.isLoading.set(false);
              this.errorMessage.set(
                extractApiErrorMessage(error, 'Failed to load department details.')
              );
              return EMPTY;
            })
          );
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(({ department, employees }) => {
        this.department.set(department);
        this.employees.set(employees);
        this.isLoading.set(false);
      });

    this.toggleTrigger$
      .pipe(
        exhaustMap((dept) => {
          this.isTogglingStatus.set(true);
          this.toggleErrorMessage.set(null);

          const request$ = dept.isActive
            ? this.departmentService.deactivateDepartment(dept.id)
            : this.departmentService.updateDepartment(dept.id, {
                name: dept.name,
                code: dept.code,
                description: dept.description,
                isActive: true
              });

          return request$.pipe(
            map(() => dept),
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
      .subscribe((dept) => {
        this.isTogglingStatus.set(false);
        this.isToggleDialogOpen.set(false);
        this.successMessage.set(
          `Department was ${dept.isActive ? 'deactivated' : 'activated'}.`
        );
        this.reloadTrigger$.next();
      });
  }

  protected openToggleDialog(): void {
    this.toggleErrorMessage.set(null);
    this.isToggleDialogOpen.set(true);
  }

  protected closeToggleDialog(): void {
    this.isToggleDialogOpen.set(false);
    this.toggleErrorMessage.set(null);
  }

  protected confirmStatusToggle(): void {
    const dept = this.department();
    if (!dept || this.isTogglingStatus()) {
      return;
    }

    this.toggleTrigger$.next(dept);
  }

  protected formatStatus(status: EmployeeStatus): string {
    return formatEmployeeStatus(status);
  }

  protected getStatusClass(status: EmployeeStatus): string {
    return getStatusBadgeClass(status);
  }
}
