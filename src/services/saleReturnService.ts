// src/services/saleReturnService.ts
import apiClient, {
  getValidationErrors,
  getErrorMessage,
  ApiErrorResponse,
} from "../lib/axios";
import { AxiosError } from "axios";
import { Product } from "./productService";
import { User } from "./authService";
import type { PaymentMethod } from "@/lib/paymentMethods";

// --- Interfaces for simple POS sale returns ---

export interface SimpleSaleReturnItemInput {
  product_id: number;
  quantity: number;
  price: number;
}

export interface ReturnedPaymentSplit {
  method: PaymentMethod | string;
  amount: number;
}

export interface CreateSaleReturnData {
  sale_id: number;
  phone_number?: string | null;
  reason?: string | null;
  shift_id?: number | null;
  returned_payment_method: PaymentMethod;
  /** Optional split refund across several methods; amounts must sum to the return total. */
  returned_payments?: ReturnedPaymentSplit[] | null;
  /** Optional Bankak transaction number (رقم العملية). */
  reference_number?: string | null;
  items: SimpleSaleReturnItemInput[];
}

export interface SaleReturnItem {
  id: number;
  product_id: number;
  quantity: number;
  price: number | string;
  product?: Pick<Product, "id" | "name" | "sku">;
}

export interface SaleReturn {
  id: number;
  user_id: number;
  sale_id: number | null;
  phone_number: string | null;
  shift_id: number | null;
  reason: string | null;
  returned_payment_method: string;
  returned_payments?: ReturnedPaymentSplit[] | null;
  reference_number?: string | null;
  created_at: string;
  updated_at?: string;
  user?: Pick<User, "id" | "name">;
  sale?: { id: number; number?: number; sale_date?: string };
  items?: SaleReturnItem[];
}

/** Total refund value of a return (sum of item quantity × price). */
export function getSaleReturnTotal(r: SaleReturn): number {
  return (
    r.items?.reduce((acc, item) => acc + Number(item.price) * Number(item.quantity), 0) ?? 0
  );
}

/**
 * Refund amount per payment method. Uses the split in `returned_payments` when present,
 * otherwise the whole total goes to `returned_payment_method`. Mirrors SaleReturn::paymentBreakdown().
 */
export function getSaleReturnPaymentBreakdown(r: SaleReturn): Record<string, number> {
  if (Array.isArray(r.returned_payments) && r.returned_payments.length > 0) {
    const result: Record<string, number> = {};
    for (const split of r.returned_payments) {
      const method = (split.method || "cash").toLowerCase();
      result[method] = (result[method] ?? 0) + Number(split.amount || 0);
    }
    return result;
  }
  return { [(r.returned_payment_method || "cash").toLowerCase()]: getSaleReturnTotal(r) };
}

const saleReturnService = {
  /**
   * Create a new simple sale return (POS).
   */
  createSaleReturn: async (
    data: CreateSaleReturnData,
  ): Promise<SaleReturn> => {
    try {
      const response = await apiClient.post<{ sale_return: SaleReturn }>(
        "/sale-returns",
        data,
      );
      return response.data.sale_return;
    } catch (error) {
      const axiosError = error as AxiosError<ApiErrorResponse>;
      console.error("Error creating sale return:", error);
      // Surface validation / API messages up to callers
      (axiosError as any).validationErrors = getValidationErrors(axiosError);
      (axiosError as any).friendlyMessage = getErrorMessage(
        axiosError,
        "فشل إنشاء مردود المبيعات.",
      );
      throw axiosError;
    }
  },

  /**
   * Get sale returns for the current user with optional filters.
   */
  getSaleReturns: async (params: {
    page?: number;
    per_page?: number;
    shift_id?: number | null;
    user_id?: number | null;
    warehouse_id?: number | null;
    start_date?: string | null;
    end_date?: string | null;
  } = {}): Promise<{ data: SaleReturn[]; meta?: any }> => {
    const searchParams = new URLSearchParams();
    searchParams.append("page", String(params.page ?? 1));
    searchParams.append("per_page", String(params.per_page ?? 15));
    if (params.shift_id) searchParams.append("shift_id", String(params.shift_id));
    if (params.user_id) searchParams.append("user_id", String(params.user_id));
    if (params.warehouse_id) searchParams.append("warehouse_id", String(params.warehouse_id));
    if (params.start_date) searchParams.append("start_date", params.start_date);
    if (params.end_date) searchParams.append("end_date", params.end_date);

    const res = await apiClient.get<any>(`/sale-returns?${searchParams.toString()}`);
    const body = res.data;
    return {
      data: body.data ?? [],
      meta: body.meta ?? body,
    };
  },
};

export default saleReturnService;

