import { Component, OnInit, inject } from '@angular/core';
import { AttendanceService } from '../../../core/services/attendance.service';
import { AttendanceDetailsModal } from '../components/attendance-details-modal/attendance-details-modal';
import { createAttendanceListState } from '../components/attendance-list.state';
import { AttendanceRecordsSection } from '../components/attendance-records-section/attendance-records-section';

@Component({
  selector: 'app-team-attendance',
  imports: [AttendanceRecordsSection, AttendanceDetailsModal],
  templateUrl: './team-attendance.html',
  styleUrls: ['../attendance-shared.css']
})
export class TeamAttendanceComponent implements OnInit {
  private readonly attendanceService = inject(AttendanceService);

  protected readonly state = createAttendanceListState({
    fetchPage: (query) => this.attendanceService.getTeamAttendance(query),
    loadErrorFallback: 'Failed to load team attendance records.'
  });

  ngOnInit(): void {
    this.state.init();
    this.state.loadRecords();
  }
}
