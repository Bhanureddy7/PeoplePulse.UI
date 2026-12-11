import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { passwordComplexityValidator } from '../../../core/utils/password-validation.util';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { Employee } from '../../../core/models/employee.models';
import { RoleOption } from '../../../core/models/user.models';
import { EmployeeLookup, EmployeeService } from '../../../core/services/employee.service';
import { UserService } from '../../../core/services/user.service';
import { extractApiErrorMessage } from '../../../core/utils/api-error.util';

@Component({
  selector: 'app-user-form',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './user-form.html',
  styleUrl: './user-form.css'
})
export class UserFormComponent implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly userService = inject(UserService);
  private readonly employeeService = inject(EmployeeService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly userId = signal<number | null>(null);
  protected readonly isEditMode = computed(() => this.userId() !== null);

  protected readonly roles = signal<RoleOption[]>([]);
  protected readonly employees = signal<EmployeeLookup[]>([]);
  protected readonly selectedRoleIds = signal<number[]>([]);
  protected readonly roleTouched = signal(false);

  protected readonly isLoading = signal(true);
  protected readonly isSaving = signal(false);
  protected readonly loadErrorMessage = signal<string | null>(null);
  protected readonly submitErrorMessage = signal<string | null>(null);

  protected readonly userForm = this.fb.group({
    username: ['', [Validators.required, Validators.maxLength(100)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(256)]],
    password: [
      '',
      [
        Validators.required,
        Validators.minLength(8),
        Validators.maxLength(128),
        passwordComplexityValidator
      ]
    ],
    employeeId: ['', [Validators.required]],
    isActive: [true]
  });

  ngOnInit(): void {
    const rawId = this.route.snapshot.paramMap.get('id');
    const parsedId = rawId ? Number(rawId) : null;

    if (rawId && (!parsedId || parsedId <= 0)) {
      this.loadErrorMessage.set('Invalid user ID.');
      this.isLoading.set(false);
      return;
    }

    this.userId.set(parsedId);

    if (this.isEditMode()) {
      this.userForm.controls.password.clearValidators();
      this.userForm.controls.password.updateValueAndValidity();
    }

    this.loadInitialData(parsedId);
  }

  protected isRoleSelected(roleId: number): boolean {
    return this.selectedRoleIds().includes(roleId);
  }

  protected onRoleToggle(roleId: number, checked: boolean): void {
    this.roleTouched.set(true);
    this.selectedRoleIds.update((current) => {
      if (checked) {
        return current.includes(roleId) ? current : [...current, roleId];
      }

      return current.filter((id) => id !== roleId);
    });
  }

  protected isFieldInvalid(field: 'username' | 'email' | 'password'): boolean {
    const control = this.userForm.controls[field];
    return control.invalid && (control.dirty || control.touched);
  }

  protected onSubmit(): void {
    if (this.isSaving() || this.isLoading()) {
      return;
    }

    this.submitErrorMessage.set(null);
    this.roleTouched.set(true);
    this.userForm.markAllAsTouched();

    if (this.userForm.invalid || this.selectedRoleIds().length === 0) {
      return;
    }

    const raw = this.userForm.getRawValue();
    const employeeId = raw.employeeId ? Number(raw.employeeId) : null;
    const roleIds = this.selectedRoleIds();

    this.isSaving.set(true);

    const request$ = this.isEditMode()
      ? this.userService.updateUser(this.userId()!, {
          username: raw.username.trim(),
          email: raw.email.trim(),
          employeeId,
          roleIds,
          isActive: raw.isActive
        })
      : this.userService.createUser({
          username: raw.username.trim(),
          email: raw.email.trim(),
          password: raw.password,
          employeeId,
          roleIds,
          isActive: raw.isActive
        });

    request$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.isSaving.set(false);
        void this.router.navigate(['/users']);
      },
      error: (error: HttpErrorResponse) => {
        this.isSaving.set(false);
        this.submitErrorMessage.set(
          extractApiErrorMessage(
            error,
            this.isEditMode() ? 'Failed to update user account.' : 'Failed to create user account.'
          )
        );
      }
    });
  }

  protected retryLoad(): void {
    this.loadInitialData(this.userId());
  }

  private loadInitialData(userId: number | null): void {
    this.isLoading.set(true);
    this.loadErrorMessage.set(null);

    forkJoin({
      roles: this.userService.getRoles(),
      employees: this.employeeService.getEmployeeLookup(),
      user: userId ? this.userService.getUserById(userId) : of(null)
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ roles, employees, user }) => {
          this.roles.set(roles);
          this.employees.set(employees.items);

          if (user) {
            this.userForm.patchValue({
              username: user.username,
              email: user.email,
              employeeId: user.employeeId ? String(user.employeeId) : '',
              isActive: user.isActive
            });

            const matchedRoleIds = roles
              .filter((role) => user.roles.includes(role.name))
              .map((role) => role.id);
            this.selectedRoleIds.set(matchedRoleIds);
          }

          this.isLoading.set(false);
        },
        error: (error: HttpErrorResponse) => {
          this.isLoading.set(false);
          this.loadErrorMessage.set(
            extractApiErrorMessage(error, 'Failed to load user form data.')
          );
        }
      });
  }
}
