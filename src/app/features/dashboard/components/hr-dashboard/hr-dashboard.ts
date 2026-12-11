import { DatePipe } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  DashboardSummary,
  DepartmentEmployeeCount,
  RecentEmployee
} from '../../../../core/models/dashboard.models';
import {
  buildDonutGradient,
  buildStatusDonutSegments,
  calculatePercentage,
  getInitials,
  mapDepartmentDonutSegments
} from '../../utils/dashboard-chart.util';

@Component({
  selector: 'app-hr-dashboard',
  imports: [DatePipe, RouterLink],
  templateUrl: './hr-dashboard.html',
  styleUrls: ['../../dashboard-shared.css', './hr-dashboard.css']
})
export class HrDashboard {
  readonly summary = input.required<DashboardSummary>();
  readonly departmentSummary = input.required<DepartmentEmployeeCount[]>();
  readonly recentHires = input.required<RecentEmployee[]>();

  protected readonly activeSharePercent = computed(() =>
    calculatePercentage(this.summary().activeEmployees, this.summary().totalEmployees)
  );

  protected readonly departmentSegments = computed(() =>
    mapDepartmentDonutSegments(this.departmentSummary())
  );

  protected readonly departmentTotal = computed(() =>
    this.departmentSummary().reduce((sum, dept) => sum + dept.employeeCount, 0)
  );

  protected readonly departmentDonutGradient = computed(() =>
    buildDonutGradient(this.departmentSegments())
  );

  protected readonly statusSegments = computed(() => {
    const stats = this.summary();
    return buildStatusDonutSegments({
      active: stats.activeEmployees,
      onLeave: stats.onLeaveEmployees,
      inactive: stats.inactiveEmployees,
      terminated: stats.terminatedEmployees
    });
  });

  protected readonly statusDonutGradient = computed(() =>
    buildDonutGradient(this.statusSegments())
  );

  protected getInitials(name: string): string {
    return getInitials(name);
  }
}
