import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { PayslipItem, PayrollService } from '../../../core/services/payroll.service';

@Component({
  selector: 'app-my-payslips',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="my-pay-page">
      <div class="my-pay-header">
        <div>
          <h2>My Payslips</h2>
          <p class="my-pay-sub">View your monthly salary breakdown and net pay</p>
        </div>
        <button type="button" class="my-pay-btn" (click)="printPage()">Print / Save PDF</button>
      </div>

      @if (loading()) {
        <p class="my-pay-empty">Loading payslips...</p>
      } @else if (payslips().length === 0) {
        <div class="my-pay-card">
          <p class="my-pay-empty">No payslips available yet.</p>
        </div>
      } @else {
        <div class="my-pay-grid">
          @for (p of payslips(); track p.id) {
            <div class="my-pay-card">
              <div class="my-pay-card-head">
                <strong>{{ p.month }}/{{ p.year }}</strong>
                <span class="my-pay-badge">{{ p.status }}</span>
              </div>
              <div class="my-pay-row"><span>Basic Salary</span><span>{{ p.basicSalary | number:'1.2-2' }}</span></div>
              <div class="my-pay-row"><span>HRA</span><span>{{ p.hra | number:'1.2-2' }}</span></div>
              <div class="my-pay-row"><span>Allowances</span><span>{{ p.allowances | number:'1.2-2' }}</span></div>
              <div class="my-pay-row"><span>Gross Pay</span><span>{{ p.grossPay | number:'1.2-2' }}</span></div>
              <div class="my-pay-row"><span>Deductions</span><span>-{{ p.totalDeductions | number:'1.2-2' }}</span></div>
              <div class="my-pay-total"><span>Net Pay</span><strong>{{ p.netPay | number:'1.2-2' }}</strong></div>
            </div>
          }
        </div>
      }
    </div>
  `,
  styles: [`
    .my-pay-page { padding: 1.5rem; }
    .my-pay-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.25rem; }
    .my-pay-header h2 { margin: 0; font-size: 1.4rem; color: #0f172a; }
    .my-pay-sub { margin: 0.2rem 0 0; font-size: 0.85rem; color: #64748b; }
    .my-pay-btn { background: #2563eb; color: #fff; border: none; border-radius: 8px; padding: 0.45rem 0.9rem; font-size: 0.85rem; cursor: pointer; }
    .my-pay-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 1rem; }
    .my-pay-card { background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 1.25rem; }
    .my-pay-card-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.75rem; padding-bottom: 0.5rem; border-bottom: 1px solid #f1f5f9; }
    .my-pay-badge { background: #dcfce7; color: #166534; padding: 0.15rem 0.5rem; border-radius: 999px; font-size: 0.75rem; font-weight: 600; }
    .my-pay-row { display: flex; justify-content: space-between; font-size: 0.86rem; color: #334155; padding: 0.25rem 0; }
    .my-pay-total { display: flex; justify-content: space-between; font-size: 0.95rem; color: #0f172a; margin-top: 0.6rem; padding-top: 0.5rem; border-top: 1px solid #e2e8f0; }
    .my-pay-empty { color: #64748b; font-size: 0.9rem; margin: 0; }
  `]
})
export class MyPayslipsComponent implements OnInit {
  private readonly service = inject(PayrollService);

  protected readonly payslips = signal<PayslipItem[]>([]);
  protected readonly loading = signal(true);

  ngOnInit(): void {
    this.service.getMyPayslips().subscribe({
      next: (items) => {
        this.payslips.set(items);
        this.loading.set(false);
      },
      error: () => {
        this.payslips.set([]);
        this.loading.set(false);
      }
    });
  }

  protected printPage(): void {
    window.print();
  }
}
