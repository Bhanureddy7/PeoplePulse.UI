import { HttpErrorResponse } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { ApiProblemDetails } from '../models/auth.models';

export function extractApiErrorMessage(
  error: HttpErrorResponse,
  fallbackMessage: string
): string {
  if (error.status === 0) {
    return `Unable to reach the API server (${environment.apiBaseUrl}). Please check your connection and try again.`;
  }

  if (error.status === 401) {
    return 'Your session has expired. Please sign in again.';
  }

  if (error.status === 403) {
    return 'You do not have permission to perform this action.';
  }

  const problem = error.error as ApiProblemDetails | null | undefined;
  if (problem?.detail) {
    return problem.detail;
  }

  if (problem?.errors) {
    const firstMessages = Object.values(problem.errors).flat();
    if (firstMessages.length > 0) {
      return firstMessages[0];
    }
  }

  if (error.status === 409) {
    return 'A conflicting update occurred. Please refresh and try again.';
  }

  return fallbackMessage;
}
