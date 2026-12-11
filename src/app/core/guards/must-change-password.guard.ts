import { inject } from '@angular/core';
import { CanActivateChildFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

export const mustChangePasswordGuard: CanActivateChildFn = (_childRoute, state) => {
  const authService = inject(AuthService);
  if (!authService.mustChangePassword()) {
    return true;
  }

  if (state.url.startsWith('/settings')) {
    return true;
  }

  return inject(Router).createUrlTree(['/settings']);
};
