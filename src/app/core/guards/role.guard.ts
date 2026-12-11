import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { hasAnyRole } from '../utils/role.util';

export const roleGuard: CanActivateFn = (route) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  return authService.ensureValidSession().pipe(
    map((isValid) => {
      if (!isValid) {
        return router.createUrlTree(['/login']);
      }

      const allowedRoles = (route.data['roles'] as readonly string[] | undefined) ?? [];
      if (allowedRoles.length === 0 || hasAnyRole(authService.currentUser(), allowedRoles)) {
        return true;
      }

      const fallbackRoute = (route.data['fallbackRoute'] as string | undefined) ?? '/dashboard';
      return router.createUrlTree([fallbackRoute]);
    }),
  );
};
