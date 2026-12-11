import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { ApiProblemDetails } from '../../../core/models/auth.models';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule],
  templateUrl: './login.html',
  styleUrl: './login.css'
})
export class Login implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly isSubmitting = signal(false);
  protected readonly showPassword = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly loginForm = this.fb.group({
    usernameOrEmail: ['', [Validators.required, Validators.maxLength(256)]],
    password: ['', [Validators.required]]
  });

  ngOnInit(): void {
    if (this.authService.isAuthenticated()) {
      void this.router.navigate(['/dashboard']);
    }
  }

  protected togglePasswordVisibility(): void {
    this.showPassword.update((visible) => !visible);
  }

  protected isFieldInvalid(fieldName: 'usernameOrEmail' | 'password'): boolean {
    const control = this.loginForm.controls[fieldName];
    return control.invalid && (control.dirty || control.touched);
  }

  protected onSubmit(): void {
    this.errorMessage.set(null);

    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    const { usernameOrEmail, password } = this.loginForm.getRawValue();
    const trimmedIdentifier = usernameOrEmail.trim();
    if (!trimmedIdentifier) {
      this.loginForm.controls.usernameOrEmail.setErrors({ required: true });
      this.loginForm.controls.usernameOrEmail.markAsTouched();
      return;
    }

    this.isSubmitting.set(true);

    this.authService
      .login({
        usernameOrEmail: trimmedIdentifier,
        password
      })
      .subscribe({
        next: (response) => {
          this.isSubmitting.set(false);
          const targetRoute = response.user.mustChangePassword ? '/settings' : '/dashboard';
          void this.router.navigate([targetRoute]);
        },
        error: (error: HttpErrorResponse) => {
          this.isSubmitting.set(false);
          this.errorMessage.set(this.extractErrorMessage(error));
        }
      });
  }

  private extractErrorMessage(error: HttpErrorResponse): string {
    if (error.status === 0) {
      return `Unable to reach the API server (${environment.apiBaseUrl}). Please check your connection and try again.`;
    }

    const problem = error.error as ApiProblemDetails | null | undefined;

    if (error.status === 429) {
      return problem?.detail || 'Too many login attempts. Please wait a minute and try again.';
    }

    if (error.status === 401) {
      return problem?.detail || 'Invalid username or password.';
    }

    if (error.status === 400) {
      if (problem?.detail) {
        return problem.detail;
      }

      if (problem?.errors) {
        const firstMessages = Object.values(problem.errors).flat();
        if (firstMessages.length > 0) {
          return firstMessages[0];
        }
      }

      return 'Please check your login details and try again.';
    }

    return problem?.detail || 'An unexpected error occurred while signing in. Please try again.';
  }
}
