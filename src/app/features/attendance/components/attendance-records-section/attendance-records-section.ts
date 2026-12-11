import { Component, computed, input, output } from '@angular/core';
import { DepartmentLookup } from '../../../../core/services/department.service';
import { DEFAULT_PAGE_SIZE_OPTIONS } from '../../../../core/utils/list-query.util';
import {
  ATTENDANCE_STATUS_OPTIONS,
  AttendanceResponse,
  AttendanceSortField,
  AttendanceStatus
} from '../../../../core/models/attendance.models';
import { PagedResult } from '../../../../core/models/common.models';
import { SortOrder } from '../../../../core/models/employee.models';
import { DepartmentDto } from '../../../../core/models/lookup.models';
import {
  ATTENDANCE_SORT_FIELD_OPTIONS,
  formatAttendanceDate,
  formatAttendanceStatus,
  formatKolkataTime,
  formatWorkingDuration,
  getAttendanceStatusBadgeClass
} from '../../../../core/utils/attendance-ui.util';

@Component({
  selector: 'app-attendance-records-section',
  imports: [],
  templateUrl: './attendance-records-section.html',
  styleUrls: ['../../attendance-shared.css']
})
export class AttendanceRecordsSection {
  readonly pagedResult = input.required<PagedResult<AttendanceResponse>>();
  readonly departments = input<readonly DepartmentLookup[]>([]);
  readonly isLoading = input(false);
  readonly errorMessage = input<string | null>(null);

  readonly search = input('');
  readonly selectedStatus = input<AttendanceStatus | null>(null);
  readonly selectedDepartmentId = input<number | null>(null);
  readonly fromDate = input<string | null>(null);
  readonly toDate = input<string | null>(null);
  readonly dateRangeError = input<string | null>(null);
  readonly sortBy = input<AttendanceSortField>('attendanceDate');
  readonly sortDirection = input<SortOrder>('desc');
  readonly pageSize = input(10);

  readonly idPrefix = input('attendance');
  readonly loadingMessage = input('Loading attendance records...');
  readonly emptyMessage = input('No attendance records match the current filters.');

  readonly searchChanged = output<string>();
  readonly statusChanged = output<string>();
  readonly departmentChanged = output<string>();
  readonly fromDateChanged = output<string>();
  readonly toDateChanged = output<string>();
  readonly sortByChanged = output<string>();
  readonly sortDirectionChanged = output<string>();
  readonly columnSortToggled = output<AttendanceSortField>();
  readonly filtersReset = output<void>();
  readonly pageSizeChanged = output<string>();
  readonly pageChanged = output<number>();
  readonly retryRequested = output<void>();
  readonly viewDetailsRequested = output<number>();

  protected readonly statusOptions = ATTENDANCE_STATUS_OPTIONS;
  protected readonly sortFieldOptions = ATTENDANCE_SORT_FIELD_OPTIONS;
  protected readonly pageSizeOptions = DEFAULT_PAGE_SIZE_OPTIONS;

  protected readonly hasActiveFilters = computed(() =>
    Boolean(
      this.search().trim() ||
        this.selectedStatus() ||
        this.selectedDepartmentId() != null ||
        this.fromDate() ||
        this.toDate()
    )
  );

  protected getSortIndicator(field: AttendanceSortField): string {
    if (this.sortBy() !== field) {
      return '';
    }

    return this.sortDirection() === 'asc' ? '↑' : '↓';
  }

  protected formatDate(value: string | null | undefined): string {
    return formatAttendanceDate(value);
  }

  protected formatTime(value: string | null | undefined): string {
    return formatKolkataTime(value);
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
