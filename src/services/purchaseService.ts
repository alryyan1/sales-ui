// src/services/purchaseService.ts
import apiClient, { getValidationErrors, getErrorMessage } from "../lib/axios";
// Assuming PaginatedResponse is defined/exported from clientService or a shared types file
import { PaginatedResponse } from "./clientService";
import { Product } from "./productService"; // For purchase item details
import { Supplier } from "./supplierService"; // For purchase header details

export interface TaxDetail {
  label: string;
  amount: number | string;
}

// --- Interfaces ---

// Matches PurchaseItemResource structure

export interface PurchaseItem {
  id: number;
  product_id: number;
  product_name?: string;
  product_sku?: string;
  product_image_url?: string | null;
  batch_number: string | null;
  quantity: number; // Original quantity in STOCKING units
  /** @deprecated Stock is in product_warehouse only; may be 0 or omitted */
  remaining_quantity?: number;
  quantity_returned?: number; // Total quantity already returned to the supplier for this item
  available_stock?: number; // Current stock of this product in the purchase's warehouse
  unit_cost: string | number; // Cost per STOCKING unit
  cost_per_sellable_unit: string | number; // New: Cost per SELLABLE unit (calculated by backend)
  total_cost: string | number; // Original total cost (quantity_stocking * unit_cost_stocking)
  sale_price: string | number | null; // Intended sale price per SELLABLE unit for this batch
  sale_price_stocking_unit?: string | number | null; // Optional: sale price per STOCKING unit
  expiry_date: string | null; // Format YYYY-MM-DD
  product?: Product; // Optional full product details
}

// Data structure for updating an existing purchase
// It's often similar to CreatePurchaseData but items MUST have IDs if they are existing,
// or no ID if they are new items being added during the update.
export interface UpdatePurchaseData {
  currency?: string;
  tax_amount?: number | string;
  customs_amount?: number | string;
  tax_details?: TaxDetail[] | null;
  customs_details?: TaxDetail[] | null;
  // Items array can contain existing items (with ID) and new items (without ID)
  items?: Array<{
    id?: number | null; // ID of existing item to update, null/missing for new item
    product_id: number;
    batch_number?: string | null;
    quantity: number;
    unit_cost: number | string;
    sale_price?: number | string | null;
    expiry_date?: string | null;
    _destroy?: boolean; // Optional: If backend supports marking items for deletion
  }>;
  // Backend might not expect total_amount for update, as it will recalculate
}
export interface PurchasePayment {
  id: number;
  purchase_id: number;
  user_id: number | null;
  user?: { id: number; name: string };
  method: string;
  amount: string;
  payment_date: string; // Format YYYY-MM-DD
  reference_number: string | null;
  notes: string | null;
  created_at: string;
}

// Matches PurchaseResource structure
export interface Purchase {
  id: number;
  supplier_id: number | null; // Can be null if supplier deleted + set null constraint
  supplier_name?: string; // Included if eager loaded
  user_id: number | null; // Can be null if user deleted + set null constraint
  user_name?: string; // Included if eager loaded
  warehouse_id?: number | null; // Warehouse ID
  warehouse_name?: string; // Warehouse name if eager loaded
  purchase_date: string; // Format YYYY-MM-DD
  reference_number: string | null;
  status: "received" | "pending" | "ordered";
  total_amount: string; // Comes as string
  total_paid?: string | number; // Added from resource
  balance?: string | number; // Added from resource
  notes: string | null;
  currency?: string;
  tax_amount: string | number;
  customs_amount: string | number;
  tax_details?: TaxDetail[] | null;
  customs_details?: TaxDetail[] | null;
  created_at: string;
  items?: PurchaseItem[]; // Array of items, included if eager loaded (e.g., on show)
  supplier?: Supplier; // Optional: Full supplier details if loaded
  payments?: PurchasePayment[]; // Added from resource
}

// Data structure for creating a new purchase (matches backend validation)
export interface CreatePurchaseData {
  supplier_id: number;
  purchase_date: string;
  reference_number?: string | null;
  status: "received" | "pending" | "ordered";
  notes?: string | null;
  currency?: string; // Add currency here
  tax_amount?: number | string;
  customs_amount?: number | string;
  tax_details?: TaxDetail[] | null;
  customs_details?: TaxDetail[] | null;
  items: Array<{
    product_id: number;
    batch_number?: string | null; // New
    quantity: number;
    unit_cost: number | string; // Cost Price
    sale_price: number | string; // Required: Intended sale price per SELLABLE UNIT
    sale_price_stocking_unit?: number | string | null; // Optional: per STOCKING UNIT
    expiry_date?: string | null; // New: YYYY-MM-DD
  }>;
}
// --- Service Object ---
const purchaseService = {
  /**
   * Get paginated list of purchases.
   */
  getPurchases: async (
    page: number = 1,
    queryParams?: string,
  ): Promise<PaginatedResponse<Purchase>> => {
    try {
      const params = new URLSearchParams();

      // If queryParams is provided, use them directly
      if (queryParams) {
        const existingParams = new URLSearchParams(queryParams);
        existingParams.forEach((value, key) => {
          params.append(key, value);
        });
      } else {
        // Only add page if no queryParams provided
        params.append("page", page.toString());
      }

      const response = await apiClient.get<PaginatedResponse<Purchase>>(
        `/purchases?${params.toString()}`,
      );
      console.log("getPurchases response:", response.data);
      return response.data;
    } catch (error) {
      console.error("Error fetching purchases:", error);
      throw error;
    }
  },

  /**
   * Get a single purchase by ID (usually includes items).
   */
  getPurchase: async (id: number): Promise<Purchase> => {
    try {
      // Assuming API returns { purchase: { ... } }
      const response = await apiClient.get<{ purchase: Purchase }>(
        `/purchases/${id}`,
      );
      return response.data.purchase; // Adjust if needed
    } catch (error) {
      console.error(`Error fetching purchase ${id}:`, error);
      throw error;
    }
  },

  /**
   * Create a new purchase.
   */
  createPurchase: async (
    purchaseData: CreatePurchaseData,
  ): Promise<Purchase> => {
    try {
      // Assuming API returns { purchase: { ... } }
      const response = await apiClient.post<{ purchase: Purchase }>(
        "/purchases",
        purchaseData,
      );
      return response.data.purchase; // Adjust if needed
    } catch (error) {
      console.error("Error creating purchase:", error);
      throw error;
    }
  },

  /**
   * Delete a purchase (if allowed by backend).
   */
  deletePurchase: async (id: number): Promise<void> => {
    try {
      // Note: Backend controller might return 403 Forbidden
      await apiClient.delete(`/purchases/${id}`);
    } catch (error) {
      console.error(`Error deleting purchase ${id}:`, error);
      // Check for specific status codes if needed
      if (axios.isAxiosError(error) && error.response?.status === 403) {
        // Handle forbidden error specifically if desired
        console.warn("Deletion forbidden by server policy.");
        throw new Error(
          getErrorMessage(error, "Deleting purchases is not allowed."),
        ); // Throw specific message
      }
      throw error; // Rethrow other errors
    }
  },
  /**
   * Update an existing purchase.
   * NOTE: Backend 'update' method for purchases must be carefully designed
   * to handle stock reversals/reapplications if items are modified.
   * The current PurchaseController example has a simplified update.
   */
  updatePurchase: async (
    id: number,
    purchaseData: UpdatePurchaseData,
  ): Promise<Purchase> => {
    try {
      // Assuming API returns { purchase: { ... } } after successful update
      // The backend will need to handle diffing items, updating stock, etc.
      const response = await apiClient.put<{ purchase: Purchase }>(
        `/purchases/${id}`,
        purchaseData,
      );
      console.log(`updatePurchase response for ID ${id}:`, response.data);
      return response.data.purchase; // Adjust if your API returns the purchase object directly
    } catch (error) {
      console.error(`Error updating purchase ${id}:`, error);
      // Handle specific validation errors if backend returns them (e.g., stock issues)
      if (axios.isAxiosError(error) && error.response?.status === 422) {
        console.warn(
          `Validation error during purchase update for ID ${id}:`,
          error.response.data,
        );
      }
      throw error; // Rethrow for component/form handling
    }
  },

  /**
   * Get purchases with items for a specific product.
   */
  getPurchasesForProduct: async (productId: number): Promise<Purchase[]> => {
    try {
      const response = await apiClient.get<{ data: Purchase[] }>(
        `/purchases?product_id=${productId}&include_items=true`,
      );
      return response.data.data || [];
    } catch (error) {
      console.error(
        `Error fetching purchases for product ${productId}:`,
        error,
      );
      throw error;
    }
  },

  /**
   * Import purchase items from Excel file - Step 1: Upload file and get headers
   * @param file Excel file to upload
   * @returns Promise resolving to headers from Excel file
   */
  importPurchaseItemsStep1: async (
    file: File,
  ): Promise<{ headers: string[]; message: string }> => {
    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await apiClient.post(
        "/purchases/import-items",
        formData,
        {
          headers: {
            "Content-Type": "multipart/form-data",
          },
        },
      );

      return response.data;
    } catch (error) {
      console.error("Error uploading Excel file:", error);
      throw new Error(getErrorMessage(error));
    }
  },

  /**
   * Add a new item to a purchase.
   */
  addPurchaseItem: async (
    purchaseId: number,
    itemData: {
      product_id: number;
      batch_number?: string | null;
      quantity: number;
      unit_cost: number;
      sale_price: number;
      sale_price_stocking_unit?: number | null;
      expiry_date?: string | null;
    },
  ): Promise<{ purchase: Purchase }> => {
    try {
      const response = await apiClient.post(
        `/purchases/${purchaseId}/items`,
        itemData,
      );
      return response.data;
    } catch (error) {
      console.error("Error adding purchase item:", error);
      throw new Error(getErrorMessage(error));
    }
  },

  /**
   * Get paginated purchase items.
   */
  getPurchaseItems: async (
    purchaseId: number,
    page: number = 1,
    perPage: number = 15,
    search: string = "",
  ): Promise<PaginatedResponse<PurchaseItem>> => {
    try {
      const params = new URLSearchParams();
      params.append("page", page.toString());
      params.append("per_page", perPage.toString());
      if (search) params.append("search", search);

      const response = await apiClient.get<PaginatedResponse<PurchaseItem>>(
        `/purchases/${purchaseId}/items?${params.toString()}`,
      );
      return response.data;
    } catch (error) {
      console.error(`Error fetching items for purchase ${purchaseId}:`, error);
      throw error;
    }
  },

  /**
   * Update a specific purchase item.
   */
  updatePurchaseItem: async (
    purchaseId: number,
    itemId: number,
    itemData: {
      product_id: number;
      batch_number?: string | null;
      quantity: number;
      unit_cost: number;
      sale_price: number;
      sale_price_stocking_unit?: number | null;
      expiry_date?: string | null;
    },
  ): Promise<{ purchase: Purchase }> => {
    try {
      const response = await apiClient.put(
        `/purchases/${purchaseId}/items/${itemId}`,
        itemData,
      );
      return response.data;
    } catch (error) {
      console.error("Error updating purchase item:", error);
      throw new Error(getErrorMessage(error));
    }
  },

  /**
   * Delete a specific purchase item.
   */
  deletePurchaseItem: async (
    purchaseId: number,
    itemId: number,
  ): Promise<{ purchase: Purchase }> => {
    try {
      const response = await apiClient.delete(
        `/purchases/${purchaseId}/items/${itemId}`,
      );
      return response.data;
    } catch (error) {
      console.error("Error deleting purchase item:", error);
      throw new Error(getErrorMessage(error));
    }
  },

  /**
   * Delete all items with quantity = 0 for the specified purchase.
   */
  deleteZeroQuantityItems: async (
    purchaseId: number,
  ): Promise<{ purchase: Purchase; deleted_count: number }> => {
    try {
      const response = await apiClient.delete(
        `/purchases/${purchaseId}/items-zero-quantity`,
      );
      return response.data;
    } catch (error) {
      console.error("Error deleting zero quantity items:", error);
      throw new Error(getErrorMessage(error));
    }
  },

  /**
   * Add all products not currently in the purchase.
   */
  addAllMissingProducts: async (
    purchaseId: number,
  ): Promise<{ purchase: Purchase; added_count: number }> => {
    try {
      const response = await apiClient.post(
        `/purchases/${purchaseId}/add-all-missing-products`,
      );
      return response.data;
    } catch (error) {
      console.error("Error adding all missing products:", error);
      throw new Error(getErrorMessage(error));
    }
  },

  /**
   * Import purchase items from Excel file - Preview: Preview data with column mapping
   * @param file Excel file
   * @param columnMapping Mapping of purchase item fields to Excel columns
   * @param skipHeader Whether to skip the header row
   * @returns Promise resolving to preview data
   */
  importPurchaseItemsPreview: async (
    file: File,
    columnMapping: Record<string, string>,
    skipHeader: boolean = true,
  ): Promise<{ preview: Record<string, unknown>[] }> => {
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("skipHeader", skipHeader ? "1" : "0");

      // Add column mapping as JSON
      Object.entries(columnMapping).forEach(([field, column]) => {
        formData.append(`columnMapping[${field}]`, column);
      });

      const response = await apiClient.post(
        "/purchases/preview-import-items",
        formData,
        {
          headers: {
            "Content-Type": "multipart/form-data",
          },
          timeout: 60000, // 1 minute timeout for preview
        },
      );

      return response.data;
    } catch (error) {
      console.error("Error previewing import:", error);
      throw new Error(getErrorMessage(error));
    }
  },

  /**
   * Import purchase items from Excel file - Step 2: Process import with column mapping
   * @param file Excel file
   * @param columnMapping Mapping of purchase item fields to Excel columns
   * @param skipHeader Whether to skip the header row
   * @param purchaseId The purchase ID to add items to
   * @returns Promise resolving to import results
   */
  importPurchaseItemsStep2: async (
    file: File,
    columnMapping: Record<string, string>,
    skipHeader: boolean = true,
    purchaseId: number,
  ): Promise<{
    imported: number;
    errors: number;
    message: string;
    errorDetails: Record<string, unknown>[];
  }> => {
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("skipHeader", skipHeader ? "1" : "0");
      formData.append("purchase_id", purchaseId.toString());

      // Add column mapping as JSON
      Object.entries(columnMapping).forEach(([field, column]) => {
        formData.append(`columnMapping[${field}]`, column);
      });

      const response = await apiClient.post(
        "/purchases/process-import-items",
        formData,
        {
          headers: {
            "Content-Type": "multipart/form-data",
          },
          timeout: 300000, // 5 minutes timeout for large imports
        },
      );

      return response.data;
    } catch (error) {
      console.error("Error processing import:", error);
      throw new Error(getErrorMessage(error));
    }
  },

  /**
   * Get product by SKU
   */
  getProductBySku: async (sku: string): Promise<Product> => {
    try {
      const response = await apiClient.get(
        `/products/by-sku/${encodeURIComponent(sku)}`,
      );
      return response.data.product || response.data;
    } catch (error) {
      console.error("Error getting product by SKU:", error);
      throw error;
    }
  },

  /**
   * Get purchase payments (ledger)
   */
  getPayments: async (purchaseId: number): Promise<PurchasePayment[]> => {
    try {
      const response = await apiClient.get<{ payments: PurchasePayment[] }>(
        `/purchases/${purchaseId}/payments`,
      );
      return response.data.payments;
    } catch (error) {
      console.error(
        `Error fetching payments for purchase ${purchaseId}:`,
        error,
      );
      throw error;
    }
  },

  /**
   * Add a payment to a purchase
   */
  addPayment: async (
    purchaseId: number,
    paymentData: {
      amount: number | string;
      method: string;
      payment_date: string;
      reference_number?: string | null;
      notes?: string | null;
    },
  ): Promise<{ message: string; payment: PurchasePayment }> => {
    try {
      const response = await apiClient.post<{
        message: string;
        payment: PurchasePayment;
      }>(`/purchases/${purchaseId}/payments`, paymentData);
      return response.data;
    } catch (error) {
      console.error(`Error adding payment to purchase ${purchaseId}:`, error);
      throw error;
    }
  },

  // --- Error Helpers ---
  getValidationErrors,
  getErrorMessage,

  /**
   * Export tax and customs details to PDF.
   */
  exportTaxPdf: async (
    purchaseId: number,
    includeDetails: boolean = false,
  ): Promise<void> => {
    try {
      const response = await apiClient.get(
        `/purchases/${purchaseId}/export-tax-pdf`,
        {
          params: { include_details: includeDetails ? 1 : 0 },
          responseType: "blob",
        },
      );

      // Create a URL for the blob
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement("a");
      link.href = url;
      const filename = `${includeDetails ? "detailed_tax_" : "summary_tax_"}${purchaseId}.pdf`;
      link.setAttribute("download", filename);
      document.body.appendChild(link);
      link.click();

      // Cleanup
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error(
        `Error exporting tax PDF for purchase ${purchaseId}:`,
        error,
      );
      throw error;
    }
  },
};

export default purchaseService;

// Export types
export type {
  PurchaseItem as PurchaseItemType,
  Purchase as PurchaseType,
  CreatePurchaseData as CreatePurchaseDataType,
};

// Re-exporting AxiosError might be useful if components need it
import axios, { AxiosError as GlobalAxiosError } from "axios";
export type { GlobalAxiosError };
