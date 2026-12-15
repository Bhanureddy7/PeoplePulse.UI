import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface Holiday {
  id: number;
  name: string;
  date: string;
  description?: string | null;
  isOptional: boolean;
}

export interface CreateHolidayRequest {
  name: string;
  date: string;
  description?: string | null;
  isOptional: boolean;
}

export interface Announcement {
  id: number;
  title: string;
  message: string;
  createdBy: string;
  createdAt: string;
  expiresAt?: string | null;
}

export interface CreateAnnouncementRequest {
  title: string;
  message: string;
  expiresAt?: string | null;
}

@Injectable({ providedIn: 'root' })
export class HolidayAnnouncementService {
  private readonly http = inject(HttpClient);
  private readonly holidaysUrl = `${environment.apiBaseUrl}/holidays`;
  private readonly announcementsUrl = `${environment.apiBaseUrl}/announcements`;

  getHolidays(year?: number): Observable<Holiday[]> {
    const url = year ? `${this.holidaysUrl}?year=${year}` : this.holidaysUrl;
    return this.http.get<Holiday[]>(url);
  }

  createHoliday(payload: CreateHolidayRequest): Observable<Holiday> {
    return this.http.post<Holiday>(this.holidaysUrl, payload);
  }

  deleteHoliday(id: number): Observable<void> {
    return this.http.delete<void>(`${this.holidaysUrl}/${id}`);
  }

  getAnnouncements(): Observable<Announcement[]> {
    return this.http.get<Announcement[]>(this.announcementsUrl);
  }

  createAnnouncement(payload: CreateAnnouncementRequest): Observable<Announcement> {
    return this.http.post<Announcement>(this.announcementsUrl, payload);
  }

  deleteAnnouncement(id: number): Observable<void> {
    return this.http.delete<void>(`${this.announcementsUrl}/${id}`);
  }
}
