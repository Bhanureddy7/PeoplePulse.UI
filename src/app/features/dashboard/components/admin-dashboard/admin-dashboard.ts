import { DatePipe } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  DashboardSummary,
  DepartmentEmployeeCount,
  DesignationEmployeeCount,
  RecentEmployee
} from '../../../../core/models/dashboard.models';
import {
  buildDonutGradient,
  calculatePercentage,
  getInitials,
  mapDepartmentDonutSegments
} from '../../utils/dashboard-chart.util';

@Component({
  selector: 'app-admin-dashboard',
  imports: [DatePipe, RouterLink],
  templateUrl: './admin-dashboard.html',
  styleUrls: ['../../dashboard-shared.css', './admin-dashboard.css']
})
export class AdminDashboard {
  readonly summary = input.required<DashboardSummary>();
  readonly departmentSummary = input.required<DepartmentEmployeeCount[]>();
  readonly designationSummary = input.required<DesignationEmployeeCount[]>();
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

  protected readonly maxDesignationCount = computed(() =>
    this.designationSummary().reduce((max, item) => Math.max(max, item.employeeCount), 0)
  );

  protected getColumnHeightPercent(count: number): number {
    const max = this.maxDesignationCount();
    if (max <= 0 || count <= 0) {
      return 0;
    }

    return Math.max(8, Math.round((count / max) * 100));
  }

  protected getInitials(name: string): string {
    return getInitials(name);
  }
}
