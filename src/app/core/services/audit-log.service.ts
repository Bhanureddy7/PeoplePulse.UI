import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface AuditLogItem {
  id: number;
  userId?: number | null;
  username: string;
  action: string;
  entityName: string;
  entityId?: number | null;
  details?: string | null;
  timestamp: string;
}

@Injectable({ providedIn: 'root' })
export class AuditLogService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/audit-logs`;

  getAuditLogs(search?: string, action?: string): Observable<AuditLogItem[]> {
    let params = new HttpParams();
    if (search?.trim()) params = params.set('search', search.trim());
    if (action?.trim()) params = params.set('action', action.trim());
    return this.http.get<AuditLogItem[]>(this.baseUrl, { params });
  }
}
