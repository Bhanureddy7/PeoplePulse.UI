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
import { DesignationDto } from '../../../core/models/lookup.models';
import { AuthService } from '../../../core/services/auth.service';
import { DesignationService } from '../../../core/services/designation.service';
import { extractApiErrorMessage } from '../../../core/utils/api-error.util';
import { formatEmployeeStatus, getStatusBadgeClass } from '../../../core/utils/employee-ui.util';
import { hasWriteAccess } from '../../../core/utils/role.util';
import { ConfirmDialog } from '../../../shared/components/confirm-dialog/confirm-dialog';

@Component({
  selector: 'app-designation-details',
  imports: [DatePipe, RouterLink, ConfirmDialog],
  templateUrl: './designation-details.html',
  styleUrl: './designation-details.css'
})
export class DesignationDetails implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly authService = inject(AuthService);
  private readonly designationService = inject(DesignationService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly reloadTrigger$ = new Subject<void>();
  private readonly toggleTrigger$ = new Subject<DesignationDto>();

  protected readonly canManage = computed(() =>
    hasWriteAccess(this.authService.currentUser())
  );

  protected readonly designation = signal<DesignationDto | null>(null);
  protected readonly employees = signal<Employee[]>([]);
  protected readonly totalAssignedEmployees = signal(0);
  protected readonly isLoading = signal(true);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly successMessage = signal<string | null>(null);

  protected readonly isToggleDialogOpen = signal(false);
  protected readonly isTogglingStatus = signal(false);
  protected readonly toggleErrorMessage = signal<string | null>(null);

  protected readonly toggleDialogTitle = computed(() =>
    this.designation()?.isActive ? 'Deactivate Designation' : 'Activate Designation'
  );

  protected readonly toggleDialogConfirmLabel = computed(() =>
    this.designation()?.isActive ? 'Deactivate' : 'Activate'
  );

  protected readonly toggleDialogProcessingLabel = computed(() =>
    this.designation()?.isActive ? 'Deactivating...' : 'Activating...'
  );

  protected readonly toggleDialogMessage = computed(() => {
    const desig = this.designation();
    if (!desig) {
      return '';
    }

    return desig.isActive
      ? `Are you sure you want to deactivate ${desig.title} (${desig.code})?`
      : `Are you sure you want to reactivate ${desig.title} (${desig.code})?`;
  });

  ngOnInit(): void {
    combineLatest([this.route.paramMap, this.reloadTrigger$.pipe(startWith(undefined))])
      .pipe(
        switchMap(([params]) => {
          const id = Number(params.get('id'));
          if (!Number.isInteger(id) || id <= 0) {
            this.isLoading.set(false);
            this.errorMessage.set('Invalid designation ID.');
            return EMPTY;
          }

          this.isLoading.set(true);
          this.errorMessage.set(null);

          return forkJoin({
            designation: this.designationService.getDesignationById(id),
            employeesPage: this.designationService.getDesignationEmployees(id, 100)
          }).pipe(
            catchError((error: HttpErrorResponse) => {
              this.isLoading.set(false);
              this.errorMessage.set(
                extractApiErrorMessage(error, 'Failed to load designation details.')
              );
              return EMPTY;
            })
          );
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(({ designation, employeesPage }) => {
        this.designation.set(designation);
        this.employees.set(employeesPage.items);
        this.totalAssignedEmployees.set(employeesPage.totalCount);
        this.isLoading.set(false);
      });

    this.toggleTrigger$
      .pipe(
        exhaustMap((desig) => {
          this.isTogglingStatus.set(true);
          this.toggleErrorMessage.set(null);

          const request$ = desig.isActive
            ? this.designationService.deactivateDesignation(desig.id)
            : this.designationService.updateDesignation(desig.id, {
                title: desig.title,
                code: desig.code,
                level: desig.level,
                description: desig.description,
                isActive: true
              });

          return request$.pipe(
            map(() => desig),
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
      .subscribe((desig) => {
        this.isTogglingStatus.set(false);
        this.isToggleDialogOpen.set(false);
        this.successMessage.set(
          `Designation was ${desig.isActive ? 'deactivated' : 'activated'}.`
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
    const desig = this.designation();
    if (!desig || this.isTogglingStatus()) {
      return;
    }

    this.toggleTrigger$.next(desig);
  }

  protected formatStatus(status: EmployeeStatus): string {
    return formatEmployeeStatus(status);
  }

  protected getStatusClass(status: EmployeeStatus): string {
    return getStatusBadgeClass(status);
  }
}
