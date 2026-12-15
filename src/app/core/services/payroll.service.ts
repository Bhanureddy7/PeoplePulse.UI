import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface SalaryStructureItem {
  id: number;
  employeeId: number;
  employeeCode: string;
  employeeName: string;
  basicSalary: number;
  hra: number;
  allowances: number;
  deductions: number;
  netSalary: number;
  effectiveFrom: string;
}

export interface UpsertSalaryRequest {
  employeeId: number;
  basicSalary: number;
  hra: number;
  allowances: number;
  deductions: number;
}

export interface PayslipItem {
  id: number;
  employeeId: number;
  employeeCode: string;
  employeeName: string;
  month: number;
  year: number;
  basicSalary: number;
  hra: number;
  allowances: number;
  grossPay: number;
  totalDeductions: number;
  netPay: number;
  status: string;
  generatedAt: string;
}

export interface GeneratePayrollResult {
  generatedCount: number;
  month: number;
  year: number;
}

@Injectable({ providedIn: 'root' })
export class PayrollService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/payroll`;

  getSalaries(): Observable<SalaryStructureItem[]> {
    return this.http.get<SalaryStructureItem[]>(`${this.baseUrl}/salaries`);
  }

  upsertSalary(payload: UpsertSalaryRequest): Observable<SalaryStructureItem> {
    return this.http.post<SalaryStructureItem>(`${this.baseUrl}/salaries`, payload);
  }

  generateMonthlyPayroll(month: number, year: number): Observable<GeneratePayrollResult> {
    return this.http.post<GeneratePayrollResult>(`${this.baseUrl}/generate`, { month, year });
  }

  getMyPayslips(): Observable<PayslipItem[]> {
    return this.http.get<PayslipItem[]>(`${this.baseUrl}/my`);
  }

  getAllPayslips(): Observable<PayslipItem[]> {
    return this.http.get<PayslipItem[]>(`${this.baseUrl}/all`);
  }
}
