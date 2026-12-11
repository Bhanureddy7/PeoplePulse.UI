import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PagedResult } from '../models/common.models';
import { Employee } from '../models/employee.models';
import {
  CreateDepartmentRequest,
  DepartmentDto,
  LookupQueryParameters,
  UpdateDepartmentRequest
} from '../models/lookup.models';

export interface DepartmentLookup {
  id: number;
  name: string;
  code: string;
  isActive?: boolean;
}

@Injectable({
  providedIn: 'root'
})
export class DepartmentService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiBaseUrl}/departments`;
  private readonly employeesApiUrl = `${environment.apiBaseUrl}/employees`;

  getDepartments(query: LookupQueryParameters = {}): Observable<PagedResult<DepartmentDto>> {
    let params = new HttpParams();

    if (query.search?.trim()) {
      params = params.set('search', query.search.trim());
    }

    if (query.isActive !== undefined) {
      params = params.set('isActive', query.isActive);
    }

    if (query.pageNumber !== undefined) {
      params = params.set('pageNumber', query.pageNumber);
    }

    if (query.pageSize !== undefined) {
      params = params.set('pageSize', query.pageSize);
    }

    return this.http.get<PagedResult<DepartmentDto>>(this.apiUrl, { params });
  }

  getDepartmentLookup(): Observable<DepartmentLookup[]> {
    return this.http.get<DepartmentLookup[]>(`${this.apiUrl}/lookup`);
  }

  getDepartmentById(id: number): Observable<DepartmentDto> {
    return this.http.get<DepartmentDto>(`${this.apiUrl}/${id}`);
  }

  createDepartment(request: CreateDepartmentRequest): Observable<DepartmentDto> {
    return this.http.post<DepartmentDto>(this.apiUrl, request);
  }

  updateDepartment(id: number, request: UpdateDepartmentRequest): Observable<void> {
    return this.http.put<void>(`${this.apiUrl}/${id}`, request);
  }

  deactivateDepartment(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }

  getDepartmentEmployees(departmentId: number): Observable<Employee[]> {
    return this.http.get<Employee[]>(`${this.employeesApiUrl}/department/${departmentId}`);
  }
}
