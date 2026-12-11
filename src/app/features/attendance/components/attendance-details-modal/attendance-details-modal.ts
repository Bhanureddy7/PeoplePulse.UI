import { Component, input, output } from '@angular/core';
import { AttendanceResponse, AttendanceStatus } from '../../../../core/models/attendance.models';
import {
  formatAttendanceDate,
  formatAttendanceStatus,
  formatKolkataDateTime,
  formatKolkataTime,
  formatWorkingDuration,
  getAttendanceStatusBadgeClass
} from '../../../../core/utils/attendance-ui.util';

@Component({
  selector: 'app-attendance-details-modal',
  imports: [],
  templateUrl: './attendance-details-modal.html',
  styleUrls: ['../../attendance-shared.css', './attendance-details-modal.css']
})
export class AttendanceDetailsModal {
  readonly isOpen = input(false);
  readonly isLoading = input(false);
  readonly errorMessage = input<string | null>(null);
  readonly attendance = input<AttendanceResponse | null>(null);

  readonly closed = output<void>();

  protected onClose(): void {
    this.closed.emit();
  }

  protected formatDate(value: string | null | undefined): string {
    return formatAttendanceDate(value);
  }

  protected formatTime(value: string | null | undefined): string {
    return formatKolkataTime(value);
  }

  protected formatDateTime(value: string | null | undefined): string {
    return formatKolkataDateTime(value);
  }

  protected formatDuration(totalMinutes: number | null | undefined): string {
    return formatWorkingDuration(totalMinutes);
  }

  protected formatStatus(status: AttendanceStatus): string {
    return formatAttendanceStatus(status);
  }

  protected getStatusClass(status: AttendanceStatus): string {
    return getAttendanceStatusBadgeClass(status);
  }
}
