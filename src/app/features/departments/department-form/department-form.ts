import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CreateDepartmentRequest } from '../../../core/models/lookup.models';
import { AuthService } from '../../../core/services/auth.service';
import { DepartmentService } from '../../../core/services/department.service';
import { extractApiErrorMessage } from '../../../core/utils/api-error.util';
import { hasWriteAccess } from '../../../core/utils/role.util';

@Component({
  selector: 'app-department-form',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './department-form.html',
  styleUrl: './department-form.css'
})
export class DepartmentForm implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  private readonly departmentService = inject(DepartmentService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly canManage = computed(() =>
    hasWriteAccess(this.authService.currentUser())
  );

  protected readonly departmentId = signal<number | null>(null);
  protected readonly isEditMode = computed(() => this.departmentId() !== null);

  protected readonly isLoading = signal(false);
  protected readonly isSubmitting = signal(false);
  protected readonly loadErrorMessage = signal<string | null>(null);
  protected readonly submitErrorMessage = signal<string | null>(null);

  protected readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(100)]],
    code: ['', [Validators.required, Validators.maxLength(20)]],
    description: ['', [Validators.maxLength(500)]],
    isActive: [true]
  });

  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam !== null) {
      const parsedId = Number(idParam);
      if (!Number.isInteger(parsedId) || parsedId <= 0) {
        this.loadErrorMessage.set('Invalid department ID.');
        return;
      }

      this.departmentId.set(parsedId);
    }

    if (!this.canManage()) {
      this.loadErrorMessage.set('You do not have permission to create or edit departments.');
      return;
    }

    const currentId = this.departmentId();
    if (currentId !== null) {
      this.loadDepartment(currentId);
    }
  }

  protected isFieldInvalid(fieldName: 'name' | 'code' | 'description'): boolean {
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
    const trimmedName = raw.name.trim();
    const trimmedCode = raw.code.trim().toUpperCase();

    if (!trimmedName) {
      this.form.controls.name.setErrors({ required: true });
      this.form.controls.name.markAsTouched();
      return;
    }

    if (!trimmedCode) {
      this.form.controls.code.setErrors({ required: true });
      this.form.controls.code.markAsTouched();
      return;
    }

    const request: CreateDepartmentRequest = {
      name: trimmedName,
      code: trimmedCode,
      description: raw.description.trim() || null,
      isActive: raw.isActive
    };

    this.isSubmitting.set(true);

    const currentId = this.departmentId();
    if (currentId === null) {
      this.departmentService
        .createDepartment(request)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (created) => {
            this.isSubmitting.set(false);
            void this.router.navigate(['/departments', created.id]);
          },
          error: (error: HttpErrorResponse) => {
            this.isSubmitting.set(false);
            this.submitErrorMessage.set(
              extractApiErrorMessage(error, 'Failed to create department.')
            );
          }
        });
      return;
    }

    this.departmentService
      .updateDepartment(currentId, request)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.isSubmitting.set(false);
          void this.router.navigate(['/departments', currentId]);
        },
        error: (error: HttpErrorResponse) => {
          this.isSubmitting.set(false);
          this.submitErrorMessage.set(
            extractApiErrorMessage(error, 'Failed to update department.')
          );
        }
      });
  }

  private loadDepartment(id: number): void {
    this.isLoading.set(true);
    this.loadErrorMessage.set(null);

    this.departmentService
      .getDepartmentById(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (dept) => {
          this.form.patchValue({
            name: dept.name,
            code: dept.code,
            description: dept.description ?? '',
            isActive: dept.isActive
          });
          this.isLoading.set(false);
        },
        error: (error: HttpErrorResponse) => {
          this.isLoading.set(false);
          this.loadErrorMessage.set(
            extractApiErrorMessage(error, 'Failed to load department details.')
          );
        }
      });
  }
}
