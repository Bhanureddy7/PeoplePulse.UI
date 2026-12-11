import {
  HttpContextToken,
  HttpErrorResponse,
  HttpInterceptorFn,
  HttpRequest
} from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, switchMap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../services/auth.service';

const PUBLIC_AUTH_PATHS = ['/auth/login', '/auth/refresh', '/auth/logout'];
const IS_REFRESH_RETRY = new HttpContextToken<boolean>(() => false);

function normalizeBaseUrl(url: string): string {
  return url.split('?')[0].replace(/\/+$/, '').toLowerCase();
}

function isApiRequest(url: string): boolean {
  const normalizedUrl = normalizeBaseUrl(url);
  const normalizedApiBase = normalizeBaseUrl(environment.apiBaseUrl);
  return (
    normalizedUrl === normalizedApiBase ||
    normalizedUrl.startsWith(`${normalizedApiBase}/`)
  );
}

function isPublicAuthRequest(url: string): boolean {
  const normalizedUrl = normalizeBaseUrl(url);
  const normalizedApiBase = normalizeBaseUrl(environment.apiBaseUrl);
  return PUBLIC_AUTH_PATHS.some((path) => normalizedUrl === `${normalizedApiBase}${path}`);
}

function attachAccessToken(request: HttpRequest<unknown>, accessToken: string): HttpRequest<unknown> {
  return request.clone({
    setHeaders: {
      Authorization: `Bearer ${accessToken}`
    }
  });
}

function redirectToLogin(router: Router): void {
  if (!router.url.startsWith('/login')) {
    void router.navigate(['/login']);
  }
}

export const jwtInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  const apiRequest = isApiRequest(req.url);
  const publicAuthRequest = isPublicAuthRequest(req.url);

  let outgoingRequest = req;

  if (apiRequest && !publicAuthRequest && !req.headers.has('Authorization')) {
    const accessToken = authService.getAccessToken();
    if (accessToken) {
      outgoingRequest = attachAccessToken(req, accessToken);
    }
  }

  return next(outgoingRequest).pipe(
    catchError((error: unknown) => {
      if (
        !(error instanceof HttpErrorResponse) ||
        error.status !== 401 ||
        !apiRequest ||
        publicAuthRequest
      ) {
        return throwError(() => error);
      }

      if (outgoingRequest.context.get(IS_REFRESH_RETRY)) {
        authService.clearSession();
        redirectToLogin(router);
        return throwError(() => error);
      }

      let refreshSucceeded = false;

      return authService.refreshToken().pipe(
        switchMap((loginResponse) => {
          refreshSucceeded = true;
          const retriedRequest = attachAccessToken(
            req.clone({
              context: req.context.set(IS_REFRESH_RETRY, true)
            }),
            loginResponse.accessToken
          );

          return next(retriedRequest);
        }),
        catchError((retryOrRefreshError: unknown) => {
          if (
            !refreshSucceeded ||
            (retryOrRefreshError instanceof HttpErrorResponse && retryOrRefreshError.status === 401)
          ) {
            authService.clearSession();
            redirectToLogin(router);
          }

          return throwError(() => retryOrRefreshError);
        })
      );
    })
  );
};
