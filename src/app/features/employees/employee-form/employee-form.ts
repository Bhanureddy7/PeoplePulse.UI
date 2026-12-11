import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import {
  CreateEmployeeRequest,
  EMPLOYEE_STATUS_OPTIONS,
  Employee,
  EmployeeStatus
} from '../../../core/models/employee.models';
import { DepartmentDto, DesignationDto } from '../../../core/models/lookup.models';
import { AuthService } from '../../../core/services/auth.service';
import { DepartmentLookup, DepartmentService } from '../../../core/services/department.service';
import { DesignationLookup, DesignationService } from '../../../core/services/designation.service';
import { EmployeeLookup, EmployeeService } from '../../../core/services/employee.service';
import { extractApiErrorMessage } from '../../../core/utils/api-error.util';
import { hasWriteAccess } from '../../../core/utils/role.util';

function employeeDateValidator(group: AbstractControl): ValidationErrors | null {
  const dobValue = group.get('dateOfBirth')?.value as string | undefined;
  const dojValue = group.get('dateOfJoining')?.value as string | undefined;

  if (!dobValue) {
    return null;
  }

  const todayStr = new Date().toISOString().slice(0, 10);
  if (dobValue >= todayStr) {
    return { dobNotInPast: true };
  }

  if (dojValue && dobValue >= dojValue) {
    return { dobAfterJoining: true };
  }

  return null;
}

@Component({
  selector: 'app-employee-form',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './employee-form.html',
  styleUrl: './employee-form.css'
})
export class EmployeeForm implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  private readonly employeeService = inject(EmployeeService);
  private readonly departmentService = inject(DepartmentService);
  private readonly designationService = inject(DesignationService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly statusOptions = EMPLOYEE_STATUS_OPTIONS;
  protected readonly canManage = computed(() =>
    hasWriteAccess(this.authService.currentUser())
  );

  protected readonly employeeId = signal<number | null>(null);
  protected readonly isEditMode = computed(() => this.employeeId() !== null);

  protected readonly departments = signal<DepartmentLookup[]>([]);
  protected readonly designations = signal<DesignationLookup[]>([]);
  protected readonly managers = signal<EmployeeLookup[]>([]);
  protected readonly existingDepartmentId = signal<number | null>(null);
  protected readonly existingDesignationId = signal<number | null>(null);

  protected readonly isLoading = signal(true);
  protected readonly isSubmitting = signal(false);
  protected readonly loadErrorMessage = signal<string | null>(null);
  protected readonly submitErrorMessage = signal<string | null>(null);

  protected readonly form = this.fb.group(
    {
      employeeCode: ['', [Validators.required, Validators.maxLength(20)]],
      firstName: ['', [Validators.required, Validators.maxLength(100)]],
      lastName: ['', [Validators.required, Validators.maxLength(100)]],
      workEmail: ['', [Validators.required, Validators.email, Validators.maxLength(256)]],
      phoneNumber: ['', [Validators.maxLength(20)]],
      dateOfBirth: [''],
      dateOfJoining: ['', [Validators.required]],
      status: ['Active' as EmployeeStatus, [Validators.required]],
      departmentId: ['', [Validators.required]],
      designationId: ['', [Validators.required]],
      managerId: ['']
    },
    { validators: employeeDateValidator }
  );

  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam !== null) {
      const parsedId = Number(idParam);
      if (!Number.isInteger(parsedId) || parsedId <= 0) {
        this.isLoading.set(false);
        this.loadErrorMessage.set('Invalid employee ID.');
        return;
      }

      this.employeeId.set(parsedId);
    }

    if (!this.canManage()) {
      this.isLoading.set(false);
      this.loadErrorMessage.set('You do not have permission to create or edit employees.');
      return;
    }

    this.loadFormData();
  }

  protected isFieldInvalid(
    fieldName:
      | 'employeeCode'
      | 'firstName'
      | 'lastName'
      | 'workEmail'
      | 'phoneNumber'
      | 'dateOfBirth'
      | 'dateOfJoining'
      | 'status'
      | 'departmentId'
      | 'designationId'
      | 'managerId'
  ): boolean {
    const control = this.form.controls[fieldName];
    return control.invalid && (control.dirty || control.touched);
  }

  protected onSubmit(): void {
    this.submitErrorMessage.set(null);

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.getRawValue();
    const request: CreateEmployeeRequest = {
      employeeCode: raw.employeeCode.trim().toUpperCase(),
      firstName: raw.firstName.trim(),
      lastName: raw.lastName.trim(),
      workEmail: raw.workEmail.trim().toLowerCase(),
      phoneNumber: raw.phoneNumber.trim() || null,
      dateOfBirth: raw.dateOfBirth || null,
      dateOfJoining: raw.dateOfJoining,
      status: raw.status,
      departmentId: Number(raw.departmentId),
      designationId: Number(raw.designationId),
      managerId: raw.managerId ? Number(raw.managerId) : null
    };

    this.isSubmitting.set(true);

    const currentId = this.employeeId();
    if (currentId === null) {
      this.employeeService
        .createEmployee(request)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (created) => {
            this.isSubmitting.set(false);
            void this.router.navigate(['/employees', created.id]);
          },
          error: (error: HttpErrorResponse) => {
            this.isSubmitting.set(false);
            this.submitErrorMessage.set(
              extractApiErrorMessage(error, 'Failed to create employee.')
            );
          }
        });
      return;
    }

    this.employeeService
      .updateEmployee(currentId, request)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.isSubmitting.set(false);
          void this.router.navigate(['/employees', currentId]);
        },
        error: (error: HttpErrorResponse) => {
          this.isSubmitting.set(false);
          this.submitErrorMessage.set(
            extractApiErrorMessage(error, 'Failed to update employee.')
          );
        }
      });
  }

  protected loadFormData(): void {
    this.isLoading.set(true);
    this.loadErrorMessage.set(null);

    const currentId = this.employeeId();

    const lookupRequests = {
      departments: this.departmentService.getDepartmentLookup(),
      designations: this.designationService.getDesignationLookup(),
      employees: this.employeeService.getEmployeeLookup()
    };

    if (currentId === null) {
      forkJoin(lookupRequests)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: ({ departments, designations, employees }) => {
            this.departments.set(departments);
            this.designations.set(designations);
            this.managers.set(this.filterSelectableManagers(employees.items, null));
            this.isLoading.set(false);
          },
          error: (error: HttpErrorResponse) => {
            this.isLoading.set(false);
            this.loadErrorMessage.set(
              extractApiErrorMessage(error, 'Failed to load form options.')
            );
          }
        });
      return;
    }

    forkJoin({
      ...lookupRequests,
      employee: this.employeeService.getEmployeeById(currentId)
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ departments, designations, employees, employee }) => {
          this.departments.set(
            this.ensureSelectedDepartment(departments, employee)
          );
          this.designations.set(
            this.ensureSelectedDesignation(designations, employee)
          );
          this.managers.set(
            this.filterSelectableManagers(employees.items, currentId, employee)
          );
          this.existingDepartmentId.set(employee.departmentId);
          this.existingDesignationId.set(employee.designationId);

          this.form.patchValue({
            employeeCode: employee.employeeCode,
            firstName: employee.firstName,
            lastName: employee.lastName,
            workEmail: employee.workEmail,
            phoneNumber: employee.phoneNumber ?? '',
            dateOfBirth: employee.dateOfBirth ? employee.dateOfBirth.slice(0, 10) : '',
            dateOfJoining: employee.dateOfJoining.slice(0, 10),
            status: employee.status,
            departmentId: String(employee.departmentId),
            designationId: String(employee.designationId),
            managerId: employee.managerId !== null ? String(employee.managerId) : ''
          });

          this.isLoading.set(false);
        },
        error: (error: HttpErrorResponse) => {
          this.isLoading.set(false);
          this.loadErrorMessage.set(
            extractApiErrorMessage(error, 'Failed to load employee details.')
          );
        }
      });
  }

  private filterSelectableManagers(
    employees: EmployeeLookup[],
    excludeId: number | null,
    currentEmployee?: Employee
  ): EmployeeLookup[] {
    const currentManagerId = currentEmployee?.managerId ?? null;
    const selectable = employees.filter((emp) => emp.id !== excludeId);

    if (
      currentEmployee &&
      currentManagerId !== null &&
      !selectable.some((emp) => emp.id === currentManagerId)
    ) {
      const nameParts = (currentEmployee.managerName ?? 'Assigned Manager')
        .trim()
        .split(/\s+/);
      const firstName = nameParts[0] || 'Assigned';
      const lastName = nameParts.slice(1).join(' ');

      selectable.unshift({
        id: currentManagerId,
        employeeCode: 'Current',
        firstName,
        lastName
      });
    }

    return selectable;
  }

  private ensureSelectedDepartment(
    departments: DepartmentLookup[],
    employee: Employee
  ): DepartmentLookup[] {
    if (departments.some((dept) => dept.id === employee.departmentId)) {
      return departments;
    }

    return [
      {
        id: employee.departmentId,
        name: employee.departmentName ?? `Department #${employee.departmentId}`,
        code: '',
        isActive: true
      },
      ...departments
    ];
  }

  private ensureSelectedDesignation(
    designations: DesignationLookup[],
    employee: Employee
  ): DesignationLookup[] {
    if (designations.some((desig) => desig.id === employee.designationId)) {
      return designations;
    }

    return [
      {
        id: employee.designationId,
        title: employee.designationTitle ?? `Designation #${employee.designationId}`,
        level: 1,
        isActive: true
      },
      ...designations
    ];
  }
}
