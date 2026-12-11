import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, catchError, finalize, map, of, shareReplay, tap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  AuthenticatedUser,
  ChangePasswordRequest,
  LoginRequest,
  LoginResponse,
  RefreshTokenRequest
} from '../models/auth.models';

const ACCESS_TOKEN_KEY = 'ems_access_token';
const REFRESH_TOKEN_KEY = 'ems_refresh_token';
const USER_KEY = 'ems_user';
const CLOCK_SKEW_BUFFER_MS = 30_000;

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly authApiUrl = `${environment.apiBaseUrl}/auth`;

  private readonly currentUserState = signal<AuthenticatedUser | null>(this.loadStoredUser());
  private refreshInFlight$: Observable<LoginResponse> | null = null;

  readonly currentUser = this.currentUserState.asReadonly();
  readonly mustChangePassword = computed(
    () => this.currentUserState()?.mustChangePassword === true
  );
  readonly isAuthenticated = computed(
    () => this.currentUserState() !== null && this.hasValidAccessToken()
  );

  login(request: LoginRequest): Observable<LoginResponse> {
    return this.http
      .post<LoginResponse>(`${this.authApiUrl}/login`, request)
      .pipe(tap((response) => this.persistSession(response)));
  }

  refreshToken(): Observable<LoginResponse> {
    if (this.refreshInFlight$) {
      return this.refreshInFlight$;
    }

    const currentRefreshToken = this.getRefreshToken();
    if (!currentRefreshToken) {
      this.clearSession();
      return throwError(() => new Error('No refresh token available.'));
    }

    const requestBody: RefreshTokenRequest = {
      refreshToken: currentRefreshToken
    };

    this.refreshInFlight$ = this.http
      .post<LoginResponse>(`${this.authApiUrl}/refresh`, requestBody)
      .pipe(
        tap((response) => this.persistSession(response)),
        catchError((error: unknown) => {
          this.clearSession();
          return throwError(() => error);
        }),
        finalize(() => {
          this.refreshInFlight$ = null;
        }),
        shareReplay(1)
      );

    return this.refreshInFlight$;
  }

  logout(): Observable<void> {
    const refreshToken = this.getRefreshToken();
    if (!refreshToken) {
      this.clearSession();
      return of(void 0);
    }

    return this.http
      .post<void>(`${this.authApiUrl}/logout`, { refreshToken })
      .pipe(
        catchError(() => of(void 0)),
        map(() => void 0),
        finalize(() => this.clearSession())
      );
  }

  changePassword(request: ChangePasswordRequest): Observable<void> {
    return this.http
      .post<void>(`${this.authApiUrl}/change-password`, request)
      .pipe(
        tap(() => {
          const current = this.currentUserState();
          if (current) {
            const updated: AuthenticatedUser = { ...current, mustChangePassword: false };
            localStorage.setItem(USER_KEY, JSON.stringify(updated));
            this.currentUserState.set(updated);
          }
        })
      );
  }

  getAccessToken(): string | null {
    return localStorage.getItem(ACCESS_TOKEN_KEY);
  }

  getRefreshToken(): string | null {
    return localStorage.getItem(REFRESH_TOKEN_KEY);
  }

  clearSession(): void {
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    this.currentUserState.set(null);
  }

  ensureValidSession(): Observable<boolean> {
    if (this.currentUserState() === null) {
      this.clearSession();
      return of(false);
    }

    if (this.hasValidAccessToken()) {
      return of(true);
    }

    if (!this.getRefreshToken()) {
      this.clearSession();
      return of(false);
    }

    return this.refreshToken().pipe(
      map(() => true),
      catchError(() => {
        this.clearSession();
        return of(false);
      })
    );
  }

  hasValidAccessToken(): boolean {
    const token = this.getAccessToken();
    if (!token) {
      return false;
    }

    const expMs = this.extractJwtExpirationMs(token);
    if (expMs === null) {
      return false;
    }

    return Date.now() + CLOCK_SKEW_BUFFER_MS < expMs;
  }

  private extractJwtExpirationMs(token: string): number | null {
    const parts = token.split('.');
    if (parts.length !== 3 || !parts[1]) {
      return null;
    }

    try {
      const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
      const payload = JSON.parse(atob(padded)) as { exp?: unknown };
      if (typeof payload.exp !== 'number' || !Number.isFinite(payload.exp)) {
        return null;
      }

      return payload.exp * 1000;
    } catch {
      return null;
    }
  }

  private persistSession(response: LoginResponse): void {
    localStorage.setItem(ACCESS_TOKEN_KEY, response.accessToken);
    localStorage.setItem(REFRESH_TOKEN_KEY, response.refreshToken);
    localStorage.setItem(USER_KEY, JSON.stringify(response.user));
    this.currentUserState.set(response.user);
  }

  private loadStoredUser(): AuthenticatedUser | null {
    const rawUser = localStorage.getItem(USER_KEY);
    const accessToken = localStorage.getItem(ACCESS_TOKEN_KEY);
    if (!rawUser || !accessToken) {
      return null;
    }

    try {
      const parsed = JSON.parse(rawUser) as Partial<AuthenticatedUser>;
      if (
        typeof parsed?.id !== 'number' ||
        typeof parsed?.username !== 'string' ||
        !Array.isArray(parsed?.roles)
      ) {
        return null;
      }

      return parsed as AuthenticatedUser;
    } catch {
      return null;
    }
  }
}
