import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, forkJoin } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  DashboardOverview,
  DashboardSummary,
  DepartmentEmployeeCount,
  DesignationEmployeeCount,
  EmployeeDashboard,
  ManagerDashboard,
  RecentEmployee
} from '../models/dashboard.models';

@Injectable({
  providedIn: 'root'
})
export class DashboardService {
  private readonly http = inject(HttpClient);
  private readonly dashboardApiUrl = `${environment.apiBaseUrl}/dashboard`;

  getSummary(): Observable<DashboardSummary> {
    return this.http.get<DashboardSummary>(`${this.dashboardApiUrl}/summary`);
  }

  getDepartmentSummary(): Observable<DepartmentEmployeeCount[]> {
    return this.http.get<DepartmentEmployeeCount[]>(`${this.dashboardApiUrl}/department-summary`);
  }

  getDesignationSummary(): Observable<DesignationEmployeeCount[]> {
    return this.http.get<DesignationEmployeeCount[]>(`${this.dashboardApiUrl}/designation-summary`);
  }

  getRecentHires(count = 5): Observable<RecentEmployee[]> {
    const params = new HttpParams().set('count', count);
    return this.http.get<RecentEmployee[]>(`${this.dashboardApiUrl}/recent-hires`, { params });
  }

  getDashboardOverview(recentHiresCount = 5): Observable<DashboardOverview> {
    return forkJoin({
      summary: this.getSummary(),
      departmentSummary: this.getDepartmentSummary(),
      designationSummary: this.getDesignationSummary(),
      recentHires: this.getRecentHires(recentHiresCount)
    });
  }

  getManagerDashboard(recentCount = 5): Observable<ManagerDashboard> {
    const params = new HttpParams().set('count', recentCount);
    return this.http.get<ManagerDashboard>(`${this.dashboardApiUrl}/manager`, { params });
  }

  getEmployeeDashboard(): Observable<EmployeeDashboard> {
    return this.http.get<EmployeeDashboard>(`${this.dashboardApiUrl}/employee`);
  }
}
