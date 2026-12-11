export interface LookupQueryParameters {
  search?: string;
  isActive?: boolean;
  pageNumber?: number;
  pageSize?: number;
}

export interface DepartmentDto {
  id: number;
  name: string;
  code: string;
  description: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string | null;
}

export interface CreateDepartmentRequest {
  name: string;
  code: string;
  description: string | null;
  isActive: boolean;
}

export type UpdateDepartmentRequest = CreateDepartmentRequest;

export interface DesignationDto {
  id: number;
  title: string;
  code: string;
  level: number;
  description: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string | null;
}

export interface CreateDesignationRequest {
  title: string;
  code: string;
  level: number;
  description: string | null;
  isActive: boolean;
}

export type UpdateDesignationRequest = CreateDesignationRequest;
