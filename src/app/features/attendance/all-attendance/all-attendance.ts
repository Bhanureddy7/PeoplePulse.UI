import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, Subject, catchError, switchMap } from 'rxjs';
import { AttendanceSummary } from '../../../core/models/attendance.models';
import { AttendanceService } from '../../../core/services/attendance.service';
import { ReportService } from '../../../core/services/report.service';
import { extractApiErrorMessage } from '../../../core/utils/api-error.util';
import { formatAttendanceDate, getKolkataTodayIsoDate } from '../../../core/utils/attendance-ui.util';
import { AttendanceDetailsModal } from '../components/attendance-details-modal/attendance-details-modal';
import { createAttendanceListState } from '../components/attendance-list.state';
import { AttendanceRecordsSection } from '../components/attendance-records-section/attendance-records-section';

@Component({
  selector: 'app-all-attendance',
  imports: [AttendanceRecordsSection, AttendanceDetailsModal],
  templateUrl: './all-attendance.html',
  styleUrls: ['../attendance-shared.css', './all-attendance.css']
})
export class AllAttendanceComponent implements OnInit {
  private readonly attendanceService = inject(AttendanceService);
  private readonly reportService = inject(ReportService);
  private readonly destroyRef = inject(DestroyRef);

  protected exportCsv(): void {
    this.reportService.downloadAttendanceCsv();
  }

  private readonly reloadSummary$ = new Subject<void>();

  protected readonly summaryDate = signal(getKolkataTodayIsoDate());
  protected readonly summary = signal<AttendanceSummary | null>(null);
  protected readonly isLoadingSummary = signal(true);
  protected readonly summaryErrorMessage = signal<string | null>(null);

  protected readonly state = createAttendanceListState({
    fetchPage: (query) => this.attendanceService.getCompanyAttendance(query),
    loadErrorFallback: 'Failed to load company attendance records.'
  });

  ngOnInit(): void {
    this.state.init();

    this.reloadSummary$
      .pipe(
        switchMap(() => {
          this.isLoadingSummary.set(true);
          this.summaryErrorMessage.set(null);

          return this.attendanceService.getAttendanceSummary(this.summaryDate()).pipe(
            catchError((error: HttpErrorResponse) => {
              this.isLoadingSummary.set(false);
              this.summaryErrorMessage.set(
                extractApiErrorMessage(error, 'Failed to load company attendance summary.')
              );
              return EMPTY;
            })
          );
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((summaryData) => {
        this.summary.set(summaryData);
        this.isLoadingSummary.set(false);
      });

    this.refreshAll();
  }

  protected refreshAll(): void {
    this.loadSummary();
    this.state.loadRecords();
  }

  protected loadSummary(): void {
    this.reloadSummary$.next();
  }

  protected onSummaryDateChange(value: string): void {
    this.summaryDate.set(value || getKolkataTodayIsoDate());
    this.loadSummary();
  }

  protected formatSummaryDate(value: string): string {
    return formatAttendanceDate(value);
  }
}
