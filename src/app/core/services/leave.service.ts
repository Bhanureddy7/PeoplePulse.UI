import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PagedResult } from '../models/common.models';
import {
  ApplyLeaveRequest,
  LeaveQueryParameters,
  LeaveRequestResponse,
  LeaveSummary,
  ReviewLeaveRequest
} from '../models/leave.models';

@Injectable({
  providedIn: 'root'
})
export class LeaveService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiBaseUrl}/leaves`;

  applyLeave(request: ApplyLeaveRequest): Observable<LeaveRequestResponse> {
    return this.http.post<LeaveRequestResponse>(this.apiUrl, request);
  }

  getMyLeaves(query: LeaveQueryParameters = {}): Observable<PagedResult<LeaveRequestResponse>> {
    const params = this.buildQueryParams(query);
    return this.http.get<PagedResult<LeaveRequestResponse>>(`${this.apiUrl}/my`, { params });
  }

  getTeamLeaves(query: LeaveQueryParameters = {}): Observable<PagedResult<LeaveRequestResponse>> {
    const params = this.buildQueryParams(query);
    return this.http.get<PagedResult<LeaveRequestResponse>>(`${this.apiUrl}/team`, { params });
  }

  getCompanyLeaves(query: LeaveQueryParameters = {}): Observable<PagedResult<LeaveRequestResponse>> {
    const params = this.buildQueryParams(query);
    return this.http.get<PagedResult<LeaveRequestResponse>>(this.apiUrl, { params });
  }

  getLeaveById(id: number): Observable<LeaveRequestResponse> {
    return this.http.get<LeaveRequestResponse>(`${this.apiUrl}/${id}`);
  }

  approveLeave(id: number, request: ReviewLeaveRequest = {}): Observable<LeaveRequestResponse> {
    return this.http.put<LeaveRequestResponse>(`${this.apiUrl}/${id}/approve`, request);
  }

  rejectLeave(id: number, request: ReviewLeaveRequest): Observable<LeaveRequestResponse> {
    return this.http.put<LeaveRequestResponse>(`${this.apiUrl}/${id}/reject`, request);
  }

  cancelLeave(id: number): Observable<LeaveRequestResponse> {
    return this.http.put<LeaveRequestResponse>(`${this.apiUrl}/${id}/cancel`, {});
  }

  getLeaveSummary(): Observable<LeaveSummary> {
    return this.http.get<LeaveSummary>(`${this.apiUrl}/summary`);
  }

  private buildQueryParams(query: LeaveQueryParameters): HttpParams {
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

    if (query.leaveType) {
      params = params.set('leaveType', query.leaveType);
    }

    if (query.departmentId != null) {
      params = params.set('departmentId', query.departmentId);
    }

    if (query.search?.trim()) {
      params = params.set('search', query.search.trim());
    }

    if (query.fromDate?.trim()) {
      params = params.set('fromDate', query.fromDate.trim());
    }

    if (query.toDate?.trim()) {
      params = params.set('toDate', query.toDate.trim());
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
