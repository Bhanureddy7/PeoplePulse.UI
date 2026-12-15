import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  PayslipItem,
  PayrollService,
  SalaryStructureItem
} from '../../../core/services/payroll.service';

@Component({
  selector: 'app-payroll-management',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="pay-page">
      <div class="pay-header">
        <div>
          <h2>Payroll Management</h2>
          <p class="pay-sub">Configure employee salary structures and generate monthly payslips</p>
        </div>
        <div class="pay-gen">
          <input type="number" [(ngModel)]="genMonth" min="1" max="12" style="width:70px" />
          <input type="number" [(ngModel)]="genYear" min="2020" max="2100" style="width:90px" />
          <button type="button" class="pay-btn-primary" (click)="generate()" [disabled]="generating()">
            {{ generating() ? 'Generating...' : 'Generate Payslips' }}
          </button>
        </div>
      </div>

      @if (message()) {
        <div class="pay-alert">{{ message() }}</div>
      }

      <section class="pay-card">
        <h3>Set / Update Employee Salary</h3>
        <form class="pay-form" (ngSubmit)="saveSalary()">
          <input type="number" [(ngModel)]="empId" name="empId" placeholder="Employee ID" required />
          <input type="number" [(ngModel)]="basic" name="basic" placeholder="Basic Salary" required />
          <input type="number" [(ngModel)]="hra" name="hra" placeholder="HRA" required />
          <input type="number" [(ngModel)]="allowances" name="allowances" placeholder="Allowances" required />
          <input type="number" [(ngModel)]="deductions" name="deductions" placeholder="Deductions" required />
          <button type="submit" class="pay-btn-primary" [disabled]="saving()">
            {{ saving() ? 'Saving...' : 'Save Salary' }}
          </button>
        </form>
      </section>

      <section class="pay-card">
        <h3>Salary Structures</h3>
        @if (salaries().length === 0) {
          <p class="pay-empty">No salary structures configured yet.</p>
        } @else {
          <table class="pay-table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Basic</th>
                <th>HRA</th>
                <th>Allowances</th>
                <th>Deductions</th>
                <th>Net Salary</th>
              </tr>
            </thead>
            <tbody>
              @for (s of salaries(); track s.id) {
                <tr>
                  <td>{{ s.employeeName }} ({{ s.employeeCode }})</td>
                  <td>{{ s.basicSalary | number:'1.2-2' }}</td>
                  <td>{{ s.hra | number:'1.2-2' }}</td>
                  <td>{{ s.allowances | number:'1.2-2' }}</td>
                  <td>{{ s.deductions | number:'1.2-2' }}</td>
                  <td><strong>{{ s.netSalary | number:'1.2-2' }}</strong></td>
                </tr>
              }
            </tbody>
          </table>
        }
      </section>

      <section class="pay-card">
        <h3>Generated Payslips</h3>
        @if (payslips().length === 0) {
          <p class="pay-empty">No payslips generated yet.</p>
        } @else {
          <table class="pay-table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Period</th>
                <th>Gross</th>
                <th>Deductions</th>
                <th>Net Pay</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              @for (p of payslips(); track p.id) {
                <tr>
                  <td>{{ p.employeeName }} ({{ p.employeeCode }})</td>
                  <td>{{ p.month }}/{{ p.year }}</td>
                  <td>{{ p.grossPay | number:'1.2-2' }}</td>
                  <td>{{ p.totalDeductions | number:'1.2-2' }}</td>
                  <td><strong>{{ p.netPay | number:'1.2-2' }}</strong></td>
                  <td><span class="pay-badge">{{ p.status }}</span></td>
                </tr>
              }
            </tbody>
          </table>
        }
      </section>
    </div>
  `,
  styles: [`
    .pay-page { padding: 1.5rem; display: flex; flex-direction: column; gap: 1.25rem; }
    .pay-header { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 1rem; }
    .pay-header h2 { margin: 0; font-size: 1.4rem; color: #0f172a; }
    .pay-sub { margin: 0.2rem 0 0; font-size: 0.85rem; color: #64748b; }
    .pay-gen { display: flex; gap: 0.5rem; align-items: center; }
    .pay-gen input, .pay-form input { padding: 0.45rem 0.65rem; border: 1px solid #cbd5e1; border-radius: 8px; font-size: 0.85rem; }
    .pay-btn-primary { background: #2563eb; color: #fff; border: none; border-radius: 8px; padding: 0.5rem 1rem; font-size: 0.85rem; font-weight: 500; cursor: pointer; }
    .pay-card { background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 1.25rem; overflow-x: auto; }
    .pay-card h3 { margin: 0 0 0.9rem; font-size: 1rem; color: #0f172a; }
    .pay-form { display: flex; flex-wrap: wrap; gap: 0.6rem; }
    .pay-table { width: 100%; border-collapse: collapse; font-size: 0.88rem; }
    .pay-table th, .pay-table td { padding: 0.65rem 0.75rem; text-align: left; border-bottom: 1px solid #f1f5f9; }
    .pay-table th { background: #f8fafc; color: #475569; font-size: 0.78rem; text-transform: uppercase; }
    .pay-badge { background: #dcfce7; color: #166534; padding: 0.15rem 0.5rem; border-radius: 999px; font-size: 0.75rem; font-weight: 600; }
    .pay-alert { background: #eff6ff; border: 1px solid #bfdbfe; color: #1e40af; padding: 0.75rem 1rem; border-radius: 8px; font-size: 0.88rem; }
    .pay-empty { color: #64748b; font-size: 0.88rem; margin: 0; }
  `]
})
export class PayrollManagementComponent implements OnInit {
  private readonly service = inject(PayrollService);

  protected readonly salaries = signal<SalaryStructureItem[]>([]);
  protected readonly payslips = signal<PayslipItem[]>([]);
  protected readonly saving = signal(false);
  protected readonly generating = signal(false);
  protected readonly message = signal<string | null>(null);

  protected empId: number | null = null;
  protected basic = 0;
  protected hra = 0;
  protected allowances = 0;
  protected deductions = 0;

  protected genMonth = new Date().getMonth() + 1;
  protected genYear = new Date().getFullYear();

  ngOnInit(): void {
    this.load();
  }

  private load(): void {
    this.service.getSalaries().subscribe({ next: (s) => this.salaries.set(s) });
    this.service.getAllPayslips().subscribe({ next: (p) => this.payslips.set(p) });
  }

  protected saveSalary(): void {
    if (!this.empId) return;
    this.saving.set(true);
    this.service.upsertSalary({
      employeeId: this.empId,
      basicSalary: this.basic,
      hra: this.hra,
      allowances: this.allowances,
      deductions: this.deductions
    }).subscribe({
      next: () => {
        this.message.set('Salary structure saved.');
        this.saving.set(false);
        this.load();
      },
      error: () => {
        this.message.set('Failed to save salary structure.');
        this.saving.set(false);
      }
    });
  }

  protected generate(): void {
    this.generating.set(true);
    this.service.generateMonthlyPayroll(this.genMonth, this.genYear).subscribe({
      next: (res) => {
        this.message.set(`Generated ${res.generatedCount} payslip(s) for ${res.month}/${res.year}.`);
        this.generating.set(false);
        this.load();
      },
      error: () => {
        this.message.set('Failed to generate payslips.');
        this.generating.set(false);
      }
    });
  }
}
