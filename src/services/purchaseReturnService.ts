// src/services/purchaseReturnService.ts
import apiClient, {
  getValidationErrors,
  getErrorMessage,
  ApiErrorResponse,
} from "../lib/axios";
import { AxiosError } from "axios";
import { Product } from "./productService";
import { User } from "./authService";

export interface PurchaseReturnItemInput {
  product_id: number;
  quantity: number;
}

export interface CreatePurchaseReturnData {
  purchase_id: number;
  reason?: string | null;
  items: PurchaseReturnItemInput[];
}

export interface PurchaseReturnItem {
  id: number;
  product_id: number;
  quantity: number;
  unit_cost: number | string;
  product?: Pick<Product, "id" | "name" | "sku">;
}

export interface PurchaseReturn {
  id: number;
  user_id: number;
  purchase_id: number;
  supplier_id: number | null;
  warehouse_id: number | null;
  reason: string | null;
  created_at: string;
  updated_at?: string;
  user?: Pick<User, "id" | "name">;
  purchase?: {
    id: number;
    reference_number?: string | null;
    purchase_date?: string;
    currency?: string | null;
  };
  supplier?: { id: number; name: string };
  items?: PurchaseReturnItem[];
}

const purchaseReturnService = {
  /**
   * Create a new purchase return.
   */
  createPurchaseReturn: async (
    data: CreatePurchaseReturnData,
  ): Promise<PurchaseReturn> => {
    try {
      const response = await apiClient.post<{ purchase_return: PurchaseReturn }>(
        "/purchase-returns",
        data,
      );
      return response.data.purchase_return;
    } catch (error) {
      const axiosError = error as AxiosError<ApiErrorResponse>;
      console.error("Error creating purchase return:", error);
      (axiosError as any).validationErrors = getValidationErrors(axiosError);
      (axiosError as any).friendlyMessage = getErrorMessage(
        axiosError,
        "فشل إنشاء مردود المشتريات.",
      );
      throw axiosError;
    }
  },

  /**
   * Get purchase returns with optional filters.
   */
  getPurchaseReturns: async (params: {
    page?: number;
    per_page?: number;
    supplier_id?: number | null;
    purchase_id?: number | null;
    user_id?: number | null;
    start_date?: string | null;
    end_date?: string | null;
  } = {}): Promise<{ data: PurchaseReturn[]; meta?: any }> => {
    const searchParams = new URLSearchParams();
    searchParams.append("page", String(params.page ?? 1));
    searchParams.append("per_page", String(params.per_page ?? 15));
    if (params.supplier_id) searchParams.append("supplier_id", String(params.supplier_id));
    if (params.purchase_id) searchParams.append("purchase_id", String(params.purchase_id));
    if (params.user_id) searchParams.append("user_id", String(params.user_id));
    if (params.start_date) searchParams.append("start_date", params.start_date);
    if (params.end_date) searchParams.append("end_date", params.end_date);

    const res = await apiClient.get<any>(`/purchase-returns?${searchParams.toString()}`);
    const body = res.data;
    return {
      data: body.data ?? [],
      meta: body.meta ?? body,
    };
  },

  getErrorMessage,
  getValidationErrors,
};

export default purchaseReturnService;
