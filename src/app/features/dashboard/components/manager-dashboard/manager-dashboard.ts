import { DatePipe } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ManagerDashboard as ManagerDashboardData } from '../../../../core/models/dashboard.models';
import { EmployeeStatus } from '../../../../core/models/employee.models';
import { formatEmployeeStatus, getStatusBadgeClass } from '../../../../core/utils/employee-ui.util';
import {
  buildDonutGradient,
  buildStatusDonutSegments,
  getInitials
} from '../../utils/dashboard-chart.util';

@Component({
  selector: 'app-manager-dashboard',
  imports: [DatePipe, RouterLink],
  templateUrl: './manager-dashboard.html',
  styleUrls: ['../../dashboard-shared.css', './manager-dashboard.css']
})
export class ManagerDashboard {
  readonly dashboard = input.required<ManagerDashboardData>();

  protected readonly statusSegments = computed(() => {
    const data = this.dashboard();
    return buildStatusDonutSegments({
      active: data.activeTeamMembers,
      onLeave: data.onLeaveTeamMembers,
      inactive: data.inactiveTeamMembers,
      terminated: data.terminatedTeamMembers
    });
  });

  protected readonly teamDonutGradient = computed(() =>
    buildDonutGradient(this.statusSegments())
  );

  protected getInitials(name: string): string {
    return getInitials(name);
  }

  protected formatStatus(status: EmployeeStatus): string {
    return formatEmployeeStatus(status);
  }

  protected getStatusClass(status: EmployeeStatus): string {
    return getStatusBadgeClass(status);
  }
}
