import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PagedResult } from '../models/common.models';
import {
  CreateEmployeeRequest,
  Employee,
  EmployeeQueryParameters,
  UpdateEmployeeRequest
} from '../models/employee.models';

export interface EmployeeLookup {
  id: number;
  employeeCode: string;
  firstName: string;
  lastName: string;
}

@Injectable({
  providedIn: 'root'
})
export class EmployeeService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiBaseUrl}/employees`;

  getEmployees(query: EmployeeQueryParameters = {}): Observable<PagedResult<Employee>> {
    let params = new HttpParams();

    if (query.search?.trim()) {
      params = params.set('search', query.search.trim());
    }

    if (query.departmentId != null) {
      params = params.set('departmentId', query.departmentId);
    }

    if (query.designationId != null) {
      params = params.set('designationId', query.designationId);
    }

    if (query.status) {
      params = params.set('status', query.status);
    }

    if (query.sortBy) {
      params = params.set('sortBy', query.sortBy);
    }

    if (query.sortOrder) {
      params = params.set('sortOrder', query.sortOrder);
    }

    if (query.pageNumber !== undefined) {
      params = params.set('pageNumber', query.pageNumber);
    }

    if (query.pageSize !== undefined) {
      params = params.set('pageSize', query.pageSize);
    }

    return this.http.get<PagedResult<Employee>>(this.apiUrl, { params });
  }

  getEmployeeLookup(
    search?: string,
    pageNumber = 1,
    pageSize = 50
  ): Observable<PagedResult<EmployeeLookup>> {
    let params = new HttpParams()
      .set('pageNumber', pageNumber)
      .set('pageSize', pageSize);

    if (search?.trim()) {
      params = params.set('search', search.trim());
    }

    return this.http.get<PagedResult<EmployeeLookup>>(`${this.apiUrl}/lookup`, { params });
  }

  getEmployeeById(id: number): Observable<Employee> {
    return this.http.get<Employee>(`${this.apiUrl}/${id}`);
  }

  createEmployee(request: CreateEmployeeRequest): Observable<Employee> {
    return this.http.post<Employee>(this.apiUrl, request);
  }

  updateEmployee(id: number, request: UpdateEmployeeRequest): Observable<void> {
    return this.http.put<void>(`${this.apiUrl}/${id}`, request);
  }

  deleteEmployee(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }

  getDirectReports(managerId: number): Observable<Employee[]> {
    return this.http.get<Employee[]>(`${this.apiUrl}/${managerId}/direct-reports`);
  }
}
