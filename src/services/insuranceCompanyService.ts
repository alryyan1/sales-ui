// src/services/insuranceCompanyService.ts
import apiClient, { getValidationErrors, getErrorMessage } from "../lib/axios";

export interface InsuranceCompany {
  id: number;
  name: string;
  phone: string | null;
  email: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface InsuranceCompanyFormData {
  name: string;
  phone?: string | null;
  email?: string | null;
}

const insuranceCompanyService = {
  getAll: async (search: string = ""): Promise<InsuranceCompany[]> => {
    const response = await apiClient.get<InsuranceCompany[]>("/admin/insurance-companies", {
      params: search ? { search } : undefined,
    });
    return response.data;
  },

  create: async (payload: InsuranceCompanyFormData): Promise<InsuranceCompany> => {
    const response = await apiClient.post<InsuranceCompany>("/admin/insurance-companies", payload);
    return response.data;
  },

  update: async (id: number, payload: Partial<InsuranceCompanyFormData>): Promise<InsuranceCompany> => {
    const response = await apiClient.put<InsuranceCompany>(`/admin/insurance-companies/${id}`, payload);
    return response.data;
  },

  delete: async (id: number): Promise<void> => {
    await apiClient.delete(`/admin/insurance-companies/${id}`);
  },

  getValidationErrors,
  getErrorMessage,
};

export default insuranceCompanyService;
