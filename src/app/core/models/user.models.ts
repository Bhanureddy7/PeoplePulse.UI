import { SortOrder } from './employee.models';

export type UserSortField = 'username' | 'email' | 'isActive' | 'lastLoginAt' | 'createdAt';

export interface RoleOption {
  id: number;
  name: string;
  description: string | null;
}

export interface UserResponse {
  id: number;
  username: string;
  email: string;
  isActive: boolean;
  lastLoginAt: string | null;
  employeeId: number;
  employeeCode: string | null;
  employeeName: string | null;
  roles: string[];
  createdAt: string;
  updatedAt: string | null;
}

export interface CreateUserRequest {
  username: string;
  email: string;
  password: string;
  employeeId: number | null;
  roleIds: number[];
  isActive: boolean;
}

export interface UpdateUserRequest {
  username: string;
  email: string;
  employeeId: number | null;
  roleIds: number[];
  isActive: boolean;
}

export interface SetUserStatusRequest {
  isActive: boolean;
}

export interface AdminResetPasswordResponse {
  userId: number;
  username: string;
  temporaryPassword: string;
  mustChangePassword: boolean;
}

export interface UserQueryParameters {
  pageNumber?: number;
  pageSize?: number;
  search?: string;
  role?: string | null;
  isActive?: boolean | null;
  sortBy?: UserSortField;
  sortOrder?: SortOrder;
}
