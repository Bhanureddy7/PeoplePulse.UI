import { DepartmentEmployeeCount } from '../../../core/models/dashboard.models';

export interface DonutSegment {
  label: string;
  count: number;
  color: string;
  percentage: number;
}

export const DEPARTMENT_CHART_COLORS: readonly string[] = [
  '#2563eb',
  '#22c55e',
  '#f59e0b',
  '#8b5cf6',
  '#0d9488',
  '#ec4899',
  '#ef4444',
  '#6366f1'
];

export const STATUS_COLORS = {
  active: '#2563eb',
  onLeave: '#f59e0b',
  inactive: '#94a3b8',
  terminated: '#ef4444'
} as const;

export function calculatePercentage(part: number, total: number): number {
  if (total <= 0 || part <= 0) {
    return 0;
  }

  return Math.round((part / total) * 100);
}

export function buildDonutGradient(
  segments: ReadonlyArray<{ count: number; color: string }>,
  emptyColor = '#e2e8f0'
): string {
  const positiveSegments = segments.filter((segment) => segment.count > 0);
  const total = positiveSegments.reduce((sum, segment) => sum + segment.count, 0);

  if (total <= 0) {
    return emptyColor;
  }

  let currentAngle = 0;
  const stops: string[] = [];

  for (let i = 0; i < positiveSegments.length; i++) {
    const segment = positiveSegments[i];
    const isLast = i === positiveSegments.length - 1;
    const endAngle = isLast
      ? 360
      : Number((currentAngle + (segment.count / total) * 360).toFixed(2));

    stops.push(`${segment.color} ${currentAngle}deg ${endAngle}deg`);
    currentAngle = endAngle;
  }

  return `conic-gradient(${stops.join(', ')})`;
}

export function mapDepartmentDonutSegments(
  departments: ReadonlyArray<DepartmentEmployeeCount>
): DonutSegment[] {
  const total = departments.reduce((sum, dept) => sum + Math.max(0, dept.employeeCount), 0);

  return departments.map((dept, index) => ({
    label: dept.departmentName,
    count: dept.employeeCount,
    color: DEPARTMENT_CHART_COLORS[index % DEPARTMENT_CHART_COLORS.length],
    percentage: calculatePercentage(dept.employeeCount, total)
  }));
}

export function buildStatusDonutSegments(counts: {
  active: number;
  onLeave: number;
  inactive: number;
  terminated: number;
}): DonutSegment[] {
  const total = counts.active + counts.onLeave + counts.inactive + counts.terminated;
  const rows: Array<{ label: string; count: number; color: string }> = [
    { label: 'Active', count: counts.active, color: STATUS_COLORS.active },
    { label: 'On Leave', count: counts.onLeave, color: STATUS_COLORS.onLeave },
    { label: 'Inactive', count: counts.inactive, color: STATUS_COLORS.inactive },
    { label: 'Terminated', count: counts.terminated, color: STATUS_COLORS.terminated }
  ];

  return rows.map((row) => ({
    ...row,
    percentage: calculatePercentage(row.count, total)
  }));
}

export { getInitials } from '../../../core/utils/employee-ui.util';
