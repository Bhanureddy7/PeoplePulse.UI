import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PagedResult } from '../models/common.models';
import { Employee } from '../models/employee.models';
import {
  CreateDesignationRequest,
  DesignationDto,
  LookupQueryParameters,
  UpdateDesignationRequest
} from '../models/lookup.models';

export interface DesignationLookup {
  id: number;
  title: string;
  level: number;
  isActive?: boolean;
}

@Injectable({
  providedIn: 'root'
})
export class DesignationService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiBaseUrl}/designations`;
  private readonly employeesApiUrl = `${environment.apiBaseUrl}/employees`;

  getDesignations(query: LookupQueryParameters = {}): Observable<PagedResult<DesignationDto>> {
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

    return this.http.get<PagedResult<DesignationDto>>(this.apiUrl, { params });
  }

  getDesignationLookup(): Observable<DesignationLookup[]> {
    return this.http.get<DesignationLookup[]>(`${this.apiUrl}/lookup`);
  }

  getDesignationById(id: number): Observable<DesignationDto> {
    return this.http.get<DesignationDto>(`${this.apiUrl}/${id}`);
  }

  createDesignation(request: CreateDesignationRequest): Observable<DesignationDto> {
    return this.http.post<DesignationDto>(this.apiUrl, request);
  }

  updateDesignation(id: number, request: UpdateDesignationRequest): Observable<void> {
    return this.http.put<void>(`${this.apiUrl}/${id}`, request);
  }

  deactivateDesignation(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }

  getDesignationEmployees(
    designationId: number,
    pageSize = 100
  ): Observable<PagedResult<Employee>> {
    const params = new HttpParams()
      .set('designationId', designationId)
      .set('pageNumber', 1)
      .set('pageSize', pageSize);

    return this.http.get<PagedResult<Employee>>(this.employeesApiUrl, { params });
  }
}
