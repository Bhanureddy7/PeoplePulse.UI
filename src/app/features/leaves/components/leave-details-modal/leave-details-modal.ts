import { DatePipe } from '@angular/common';
import { Component, input, output } from '@angular/core';
import { LeaveRequestResponse, LeaveStatus, LeaveType } from '../../../../core/models/leave.models';
import {
  formatLeaveStatus,
  formatLeaveType,
  getLeaveStatusBadgeClass
} from '../../../../core/utils/leave-ui.util';

@Component({
  selector: 'app-leave-details-modal',
  imports: [DatePipe],
  templateUrl: './leave-details-modal.html',
  styleUrls: ['../../leaves-shared.css', './leave-details-modal.css']
})
export class LeaveDetailsModal {
  readonly isOpen = input(false);
  readonly isLoading = input(false);
  readonly errorMessage = input<string | null>(null);
  readonly leave = input<LeaveRequestResponse | null>(null);

  readonly closed = output<void>();

  protected onClose(): void {
    this.closed.emit();
  }

  protected formatType(type: LeaveType): string {
    return formatLeaveType(type);
  }

  protected formatStatus(status: LeaveStatus): string {
    return formatLeaveStatus(status);
  }

  protected getStatusClass(status: LeaveStatus): string {
    return getLeaveStatusBadgeClass(status);
  }
}
