import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { EMPTY, catchError, distinctUntilChanged, of, switchMap } from 'rxjs';
import { Employee, EmployeeStatus } from '../../core/models/employee.models';
import { AuthService } from '../../core/services/auth.service';
import { EmployeeService } from '../../core/services/employee.service';
import { extractApiErrorMessage } from '../../core/utils/api-error.util';
import {
  formatEmployeeStatus,
  getInitials,
  getStatusBadgeClass
} from '../../core/utils/employee-ui.util';
import { resolvePrimaryDashboardRole } from '../../core/utils/role.util';
import { passwordComplexityValidator } from '../../core/utils/password-validation.util';

function passwordMatchAndDifferenceValidator(group: AbstractControl): ValidationErrors | null {
  const currentPassword = group.get('currentPassword')?.value as string | undefined;
  const newPassword = group.get('newPassword')?.value as string | undefined;
  const confirmPassword = group.get('confirmPassword')?.value as string | undefined;
  const errors: ValidationErrors = {};

  if (newPassword && confirmPassword && newPassword !== confirmPassword) {
    errors['passwordMismatch'] = true;
  }

  if (currentPassword && newPassword && currentPassword === newPassword) {
    errors['sameAsCurrent'] = true;
  }

  return Object.keys(errors).length > 0 ? errors : null;
}

@Component({
  selector: 'app-settings',
  imports: [DatePipe, RouterLink, ReactiveFormsModule],
  templateUrl: './settings.html',
  styleUrl: './settings.css'
})
export class Settings implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly authService = inject(AuthService);
  private readonly employeeService = inject(EmployeeService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly currentUser = this.authService.currentUser;
  protected readonly mustChangePassword = this.authService.mustChangePassword;
  private readonly currentUser$ = toObservable(this.currentUser);

  protected readonly primaryRole = computed(() =>
    resolvePrimaryDashboardRole(this.currentUser())
  );

  protected readonly displayName = computed(() => {
    const employee = this.linkedEmployee();
    if (employee) {
      return `${employee.firstName} ${employee.lastName}`;
    }

    return this.currentUser()?.username ?? 'User';
  });

  protected readonly initials = computed(() => getInitials(this.displayName()));

  protected readonly linkedEmployee = signal<Employee | null>(null);
  protected readonly isLoadingEmployee = signal(false);
  protected readonly employeeError = signal<string | null>(null);
  protected readonly isLoggingOut = signal(false);

  protected readonly showCurrentPassword = signal(false);
  protected readonly showNewPassword = signal(false);
  protected readonly showConfirmPassword = signal(false);
  protected readonly isChangingPassword = signal(false);
  protected readonly passwordSuccessMessage = signal<string | null>(null);
  protected readonly passwordErrorMessage = signal<string | null>(null);

  protected readonly changePasswordForm = this.fb.group(
    {
      currentPassword: ['', [Validators.required]],
      newPassword: [
        '',
        [
          Validators.required,
          Validators.minLength(8),
          Validators.maxLength(128),
          passwordComplexityValidator
        ]
      ],
      confirmPassword: ['', [Validators.required]]
    },
    { validators: passwordMatchAndDifferenceValidator }
  );

  ngOnInit(): void {
    this.currentUser$
      .pipe(
        distinctUntilChanged((prev, curr) => prev?.id === curr?.id && prev?.employeeId === curr?.employeeId),
        switchMap((user) => {
          this.employeeError.set(null);

          if (!user?.employeeId) {
            this.linkedEmployee.set(null);
            this.isLoadingEmployee.set(false);
            return of(null);
          }

          this.isLoadingEmployee.set(true);
          return this.employeeService.getEmployeeById(user.employeeId).pipe(
            catchError((error: HttpErrorResponse) => {
              this.isLoadingEmployee.set(false);
              this.linkedEmployee.set(null);
              this.employeeError.set(
                extractApiErrorMessage(error, 'Failed to load linked employee profile.')
              );
              return EMPTY;
            })
          );
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((employee) => {
        this.linkedEmployee.set(employee);
        this.isLoadingEmployee.set(false);
      });
  }

  protected formatStatus(status: EmployeeStatus): string {
    return formatEmployeeStatus(status);
  }

  protected getStatusClass(status: EmployeeStatus): string {
    return getStatusBadgeClass(status);
  }

  protected onSignOut(): void {
    if (this.isLoggingOut()) {
      return;
    }

    this.isLoggingOut.set(true);
    this.authService.logout().subscribe(() => {
      this.isLoggingOut.set(false);
      void this.router.navigate(['/login']);
    });
  }

  protected onChangePassword(): void {
    if (this.isChangingPassword()) {
      return;
    }

    this.passwordSuccessMessage.set(null);
    this.passwordErrorMessage.set(null);
    this.changePasswordForm.markAllAsTouched();

    if (this.changePasswordForm.invalid) {
      return;
    }

    const raw = this.changePasswordForm.getRawValue();
    this.isChangingPassword.set(true);

    this.authService
      .changePassword({
        currentPassword: raw.currentPassword,
        newPassword: raw.newPassword,
        confirmPassword: raw.confirmPassword
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.isChangingPassword.set(false);
          this.changePasswordForm.reset({
            currentPassword: '',
            newPassword: '',
            confirmPassword: ''
          });
          this.passwordSuccessMessage.set('Your password has been updated successfully.');
        },
        error: (error: HttpErrorResponse) => {
          this.isChangingPassword.set(false);
          this.passwordErrorMessage.set(
            extractApiErrorMessage(error, 'Failed to change password. Please try again.')
          );
        }
      });
  }
}
