import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  AttendanceQueryParameters,
  AttendanceResponse,
  AttendanceSummary,
  CheckInRequest,
  CheckOutRequest
} from '../models/attendance.models';
import { PagedResult } from '../models/common.models';

@Injectable({
  providedIn: 'root'
})
export class AttendanceService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiBaseUrl}/attendance`;

  checkIn(request: CheckInRequest = {}): Observable<AttendanceResponse> {
    return this.http.post<AttendanceResponse>(`${this.apiUrl}/check-in`, request);
  }

  checkOut(request: CheckOutRequest = {}): Observable<AttendanceResponse> {
    return this.http.put<AttendanceResponse>(`${this.apiUrl}/check-out`, request);
  }

  getMyAttendance(query: AttendanceQueryParameters = {}): Observable<PagedResult<AttendanceResponse>> {
    const params = this.buildQueryParams(query);
    return this.http.get<PagedResult<AttendanceResponse>>(`${this.apiUrl}/my`, { params });
  }

  getTeamAttendance(query: AttendanceQueryParameters = {}): Observable<PagedResult<AttendanceResponse>> {
    const params = this.buildQueryParams(query);
    return this.http.get<PagedResult<AttendanceResponse>>(`${this.apiUrl}/team`, { params });
  }

  getCompanyAttendance(query: AttendanceQueryParameters = {}): Observable<PagedResult<AttendanceResponse>> {
    const params = this.buildQueryParams(query);
    return this.http.get<PagedResult<AttendanceResponse>>(this.apiUrl, { params });
  }

  getAttendanceById(id: number): Observable<AttendanceResponse> {
    return this.http.get<AttendanceResponse>(`${this.apiUrl}/${id}`);
  }

  getAttendanceSummary(date?: string | null): Observable<AttendanceSummary> {
    let params = new HttpParams();
    if (date?.trim()) {
      params = params.set('date', date.trim());
    }

    return this.http.get<AttendanceSummary>(`${this.apiUrl}/summary`, { params });
  }

  private buildQueryParams(query: AttendanceQueryParameters): HttpParams {
    let params = new HttpParams();

    if (query.pageNumber !== undefined) {
      params = params.set('pageNumber', query.pageNumber);
    }

    if (query.pageSize !== undefined) {
      params = params.set('pageSize', query.pageSize);
    }

    if (query.status) {
      params = params.set('status', query.status);
    }

    if (query.fromDate?.trim()) {
      params = params.set('fromDate', query.fromDate.trim());
    }

    if (query.toDate?.trim()) {
      params = params.set('toDate', query.toDate.trim());
    }

    if (query.departmentId != null) {
      params = params.set('departmentId', query.departmentId);
    }

    if (query.search?.trim()) {
      params = params.set('search', query.search.trim());
    }

    if (query.sortBy) {
      params = params.set('sortBy', query.sortBy);
    }

    if (query.sortOrder) {
      params = params.set('sortOrder', query.sortOrder);
    }

    return params;
  }
}
