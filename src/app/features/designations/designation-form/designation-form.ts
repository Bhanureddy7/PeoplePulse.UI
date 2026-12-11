import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CreateDesignationRequest } from '../../../core/models/lookup.models';
import { AuthService } from '../../../core/services/auth.service';
import { DesignationService } from '../../../core/services/designation.service';
import { extractApiErrorMessage } from '../../../core/utils/api-error.util';
import { hasWriteAccess } from '../../../core/utils/role.util';

@Component({
  selector: 'app-designation-form',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './designation-form.html',
  styleUrl: './designation-form.css'
})
export class DesignationForm implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  private readonly designationService = inject(DesignationService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly levelOptions = [1, 2, 3, 4, 5];
  protected readonly canManage = computed(() =>
    hasWriteAccess(this.authService.currentUser())
  );

  protected readonly designationId = signal<number | null>(null);
  protected readonly isEditMode = computed(() => this.designationId() !== null);

  protected readonly isLoading = signal(false);
  protected readonly isSubmitting = signal(false);
  protected readonly loadErrorMessage = signal<string | null>(null);
  protected readonly submitErrorMessage = signal<string | null>(null);

  protected readonly form = this.fb.group({
    title: ['', [Validators.required, Validators.maxLength(100)]],
    code: ['', [Validators.required, Validators.maxLength(20)]],
    level: [1, [Validators.required, Validators.min(1), Validators.max(5)]],
    description: ['', [Validators.maxLength(500)]],
    isActive: [true]
  });

  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam !== null) {
      const parsedId = Number(idParam);
      if (!Number.isInteger(parsedId) || parsedId <= 0) {
        this.loadErrorMessage.set('Invalid designation ID.');
        return;
      }

      this.designationId.set(parsedId);
    }

    if (!this.canManage()) {
      this.loadErrorMessage.set('You do not have permission to create or edit designations.');
      return;
    }

    const currentId = this.designationId();
    if (currentId !== null) {
      this.loadDesignation(currentId);
    }
  }

  protected isFieldInvalid(fieldName: 'title' | 'code' | 'level' | 'description'): boolean {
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
    const trimmedTitle = raw.title.trim();
    const trimmedCode = raw.code.trim().toUpperCase();

    if (!trimmedTitle) {
      this.form.controls.title.setErrors({ required: true });
      this.form.controls.title.markAsTouched();
      return;
    }

    if (!trimmedCode) {
      this.form.controls.code.setErrors({ required: true });
      this.form.controls.code.markAsTouched();
      return;
    }

    const request: CreateDesignationRequest = {
      title: trimmedTitle,
      code: trimmedCode,
      level: Number(raw.level),
      description: raw.description.trim() || null,
      isActive: raw.isActive
    };

    this.isSubmitting.set(true);

    const currentId = this.designationId();
    if (currentId === null) {
      this.designationService
        .createDesignation(request)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (created) => {
            this.isSubmitting.set(false);
            void this.router.navigate(['/designations', created.id]);
          },
          error: (error: HttpErrorResponse) => {
            this.isSubmitting.set(false);
            this.submitErrorMessage.set(
              extractApiErrorMessage(error, 'Failed to create designation.')
            );
          }
        });
      return;
    }

    this.designationService
      .updateDesignation(currentId, request)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.isSubmitting.set(false);
          void this.router.navigate(['/designations', currentId]);
        },
        error: (error: HttpErrorResponse) => {
          this.isSubmitting.set(false);
          this.submitErrorMessage.set(
            extractApiErrorMessage(error, 'Failed to update designation.')
          );
        }
      });
  }

  private loadDesignation(id: number): void {
    this.isLoading.set(true);
    this.loadErrorMessage.set(null);

    this.designationService
      .getDesignationById(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (desig) => {
          this.form.patchValue({
            title: desig.title,
            code: desig.code,
            level: desig.level,
            description: desig.description ?? '',
            isActive: desig.isActive
          });
          this.isLoading.set(false);
        },
        error: (error: HttpErrorResponse) => {
          this.isLoading.set(false);
          this.loadErrorMessage.set(
            extractApiErrorMessage(error, 'Failed to load designation details.')
          );
        }
      });
  }
}
