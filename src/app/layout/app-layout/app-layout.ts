import { Component, DestroyRef, HostListener, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { catchError, distinctUntilChanged, of, switchMap } from 'rxjs';
import { Employee, EmployeeStatus } from '../../core/models/employee.models';
import { AuthService } from '../../core/services/auth.service';
import { EmployeeService } from '../../core/services/employee.service';
import {
  formatEmployeeStatus,
  getInitials,
  getStatusBadgeClass
} from '../../core/utils/employee-ui.util';
import {
  ADMIN_ONLY_ROLES,
  TEAM_ATTENDANCE_ROLES,
  TEAM_LEAVE_ROLES,
  WRITE_ROLES,
  hasAnyRole,
  hasManagementAccess,
  resolvePrimaryDashboardRole
} from '../../core/utils/role.util';
import { NotificationBellComponent } from '../../shared/components/notification-bell/notification-bell';

interface NavItem {
  label: string;
  route: string;
}

@Component({
  selector: 'app-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, NotificationBellComponent],
  templateUrl: './app-layout.html',
  styleUrl: './app-layout.css'
})
export class AppLayout implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly employeeService = inject(EmployeeService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly currentUser = this.authService.currentUser;
  private readonly currentUser$ = toObservable(this.currentUser);

  protected readonly isSidebarOpen = signal(false);
  protected readonly isProfileMenuOpen = signal(false);
  protected readonly isLoggingOut = signal(false);
  protected readonly isLoadingProfile = signal(false);
  protected readonly linkedEmployee = signal<Employee | null>(null);

  protected readonly primaryRole = computed(() =>
    resolvePrimaryDashboardRole(this.currentUser())
  );

  protected readonly workspaceSubtitle = computed(() => {
    const role = this.primaryRole();
    return role ? `${role} Workspace` : 'Employee Portal';
  });

  protected readonly userRoleLabel = computed(() => {
    const roles = this.currentUser()?.roles;
    return roles && roles.length > 0 ? roles.join(', ') : 'User';
  });

  protected readonly profileDisplayName = computed(() => {
    const employee = this.linkedEmployee();
    if (employee) {
      return `${employee.firstName} ${employee.lastName}`;
    }

    return this.currentUser()?.username ?? 'User';
  });

  protected readonly profileInitials = computed(() =>
    getInitials(this.profileDisplayName())
  );

  protected readonly navItems = computed<readonly NavItem[]>(() => {
    const user = this.currentUser();
    const leaveItems: NavItem[] = [{ label: 'My Leaves', route: '/leaves/my' }];

    if (hasAnyRole(user, TEAM_LEAVE_ROLES)) {
      leaveItems.push({ label: 'Team Leaves', route: '/leaves/team' });
    }

    if (hasAnyRole(user, WRITE_ROLES)) {
      leaveItems.push({ label: 'All Leaves', route: '/leaves/all' });
    }

    const attendanceItems: NavItem[] = [{ label: 'My Attendance', route: '/attendance/my' }];

    if (hasAnyRole(user, TEAM_ATTENDANCE_ROLES)) {
      attendanceItems.push({ label: 'Team Attendance', route: '/attendance/team' });
    }

    if (hasAnyRole(user, WRITE_ROLES)) {
      attendanceItems.push({ label: 'All Attendance', route: '/attendance/all' });
    }

    if (hasManagementAccess(user)) {
      const managementItems: NavItem[] = [
        { label: 'Dashboard', route: '/dashboard' },
        { label: 'Employees', route: '/employees' },
        { label: 'Departments', route: '/departments' },
        { label: 'Designations', route: '/designations' },
        ...leaveItems,
        ...attendanceItems
      ];

      if (hasAnyRole(user, ADMIN_ONLY_ROLES)) {
        managementItems.push({ label: 'Users', route: '/users' });
        managementItems.push({ label: 'Payroll', route: '/payroll' });
        managementItems.push({ label: 'Audit Logs', route: '/audit-logs' });
      }

      managementItems.push({ label: 'Settings', route: '/settings' });
      return managementItems;
    }

    return [
      { label: 'Dashboard', route: '/dashboard' },
      {
        label: 'My Profile',
        route: user?.employeeId ? `/employees/${user.employeeId}` : '/settings'
      },
      ...leaveItems,
      ...attendanceItems,
      { label: 'My Payslips', route: '/my-payslips' },
      { label: 'Settings', route: '/settings' }
    ];
  });

  ngOnInit(): void {
    this.currentUser$
      .pipe(
        distinctUntilChanged((prev, curr) => prev?.id === curr?.id && prev?.employeeId === curr?.employeeId),
        switchMap((user) => {
          if (!user?.employeeId) {
            this.linkedEmployee.set(null);
            this.isLoadingProfile.set(false);
            return of(null);
          }

          this.isLoadingProfile.set(true);
          return this.employeeService.getEmployeeById(user.employeeId).pipe(
            catchError(() => {
              this.isLoadingProfile.set(false);
              return of(null);
            })
          );
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((employee) => {
        this.linkedEmployee.set(employee);
        this.isLoadingProfile.set(false);
      });
  }

  @HostListener('document:click', ['$event'])
  protected onDocumentClick(event: MouseEvent): void {
    if (!this.isProfileMenuOpen()) {
      return;
    }

    const target = event.target as HTMLElement | null;
    if (!target?.closest('.profile-menu-container')) {
      this.closeProfileMenu();
    }
  }

  @HostListener('document:keydown.escape')
  protected onEscapePressed(): void {
    this.closeProfileMenu();
  }

  protected toggleSidebar(): void {
    this.isSidebarOpen.update((open) => !open);
  }

  protected closeSidebar(): void {
    this.isSidebarOpen.set(false);
  }

  protected toggleProfileMenu(): void {
    this.isProfileMenuOpen.update((open) => !open);
  }

  protected closeProfileMenu(): void {
    this.isProfileMenuOpen.set(false);
  }

  protected formatStatus(status: EmployeeStatus): string {
    return formatEmployeeStatus(status);
  }

  protected getStatusClass(status: EmployeeStatus): string {
    return getStatusBadgeClass(status);
  }

  protected onLogout(): void {
    if (this.isLoggingOut()) {
      return;
    }

    this.isLoggingOut.set(true);
    this.authService.logout().subscribe(() => {
      this.isLoggingOut.set(false);
      this.closeProfileMenu();
      this.closeSidebar();
      void this.router.navigate(['/login']);
    });
  }
}
