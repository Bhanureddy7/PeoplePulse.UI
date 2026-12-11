import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PagedResult } from '../models/common.models';
import {
  AdminResetPasswordResponse,
  CreateUserRequest,
  RoleOption,
  SetUserStatusRequest,
  UpdateUserRequest,
  UserQueryParameters,
  UserResponse
} from '../models/user.models';

@Injectable({
  providedIn: 'root'
})
export class UserService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiBaseUrl}/users`;

  getUsers(query: UserQueryParameters = {}): Observable<PagedResult<UserResponse>> {
    let params = new HttpParams();

    if (query.pageNumber !== undefined) {
      params = params.set('pageNumber', query.pageNumber);
    }

    if (query.pageSize !== undefined) {
      params = params.set('pageSize', query.pageSize);
    }

    if (query.search?.trim()) {
      params = params.set('search', query.search.trim());
    }

    if (query.role?.trim()) {
      params = params.set('role', query.role.trim());
    }

    if (query.isActive !== undefined && query.isActive !== null) {
      params = params.set('isActive', query.isActive);
    }

    if (query.sortBy) {
      params = params.set('sortBy', query.sortBy);
    }

    if (query.sortOrder) {
      params = params.set('sortOrder', query.sortOrder);
    }

    return this.http.get<PagedResult<UserResponse>>(this.apiUrl, { params });
  }

  getUserById(id: number): Observable<UserResponse> {
    return this.http.get<UserResponse>(`${this.apiUrl}/${id}`);
  }

  getRoles(): Observable<RoleOption[]> {
    return this.http.get<RoleOption[]>(`${this.apiUrl}/roles`);
  }

  createUser(request: CreateUserRequest): Observable<UserResponse> {
    return this.http.post<UserResponse>(this.apiUrl, request);
  }

  updateUser(id: number, request: UpdateUserRequest): Observable<UserResponse> {
    return this.http.put<UserResponse>(`${this.apiUrl}/${id}`, request);
  }

  setUserStatus(id: number, request: SetUserStatusRequest): Observable<UserResponse> {
    return this.http.put<UserResponse>(`${this.apiUrl}/${id}/status`, request);
  }

  resetPassword(id: number): Observable<AdminResetPasswordResponse> {
    return this.http.post<AdminResetPasswordResponse>(`${this.apiUrl}/${id}/reset-password`, {});
  }
}
