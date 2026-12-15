import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class ReportService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/reports`;

  downloadAttendanceCsv(): void {
    this.downloadFile(`${this.baseUrl}/attendance/export`, 'attendance-report.csv');
  }

  downloadLeavesCsv(): void {
    this.downloadFile(`${this.baseUrl}/leaves/export`, 'leaves-report.csv');
  }

  private downloadFile(url: string, filename: string): void {
    this.http.get(url, { responseType: 'blob' }).subscribe((blob) => {
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = filename;
      link.click();
      URL.revokeObjectURL(objectUrl);
    });
  }
}
