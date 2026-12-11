import { DatePipe } from '@angular/common';
import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EmployeeDashboard as EmployeeDashboardData } from '../../../../core/models/dashboard.models';
import { EmployeeStatus } from '../../../../core/models/employee.models';
import { formatEmployeeStatus, getStatusBadgeClass } from '../../../../core/utils/employee-ui.util';

@Component({
  selector: 'app-employee-dashboard',
  imports: [DatePipe, RouterLink],
  templateUrl: './employee-dashboard.html',
  styleUrls: ['../../dashboard-shared.css', './employee-dashboard.css']
})
export class EmployeeDashboard {
  readonly dashboard = input.required<EmployeeDashboardData>();

  protected formatStatus(status: EmployeeStatus): string {
    return formatEmployeeStatus(status);
  }

  protected getStatusClass(status: EmployeeStatus): string {
    return getStatusBadgeClass(status);
  }
}
