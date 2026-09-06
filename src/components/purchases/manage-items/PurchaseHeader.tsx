// src/components/purchases/manage-items/PurchaseHeader.tsx
import React from "react";
import { ArrowLeft, Plus, Receipt, Building2, CalendarDays, RotateCcw } from "lucide-react";
// Shadcn UI Components
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Dialog, DialogContent } from "@/components/ui/dialog";

// Custom Components & Utils
import PurchaseSummaryDialog from "@/components/purchases/PurchaseSummaryDialog";
import { useFormatCurrency } from "@/hooks/useFormatCurrency";
import { formatDate } from "@/constants";
import { Purchase } from "@/services/purchaseService";
import { PurchaseSummary } from "./types";
import { cn } from "@/lib/utils";
import { useTranslation } from "react-i18next";

interface PurchaseHeaderProps {
  purchase: Purchase;
  summary: PurchaseSummary;
  isReadOnly: boolean;
  onBack: () => void;
  onOpenAddDialog: () => void;
  onOpenReturnDialog: () => void;
  onStatusChange: (status: "pending" | "ordered" | "received") => void;
  isStatusPending: boolean;
  summaryDialogOpen: boolean;
  onCloseSummaryDialog: () => void;
  onExportPdf: () => void;
  markupPercentage?: number;
  onMarkupChange?: (value: number) => void;
}

const PurchaseHeader: React.FC<PurchaseHeaderProps> = ({
  purchase,
  summary,
  isReadOnly,
  onBack,
  onOpenAddDialog,
  onOpenReturnDialog,
  onStatusChange,
  isStatusPending,
  summaryDialogOpen,
  onCloseSummaryDialog,
  onExportPdf,
  markupPercentage = 20,
  onMarkupChange,
}) => {
  const formatCurrency = useFormatCurrency();
  const { t } = useTranslation("purchases");

  return (
    <div className="bg-white border rounded-xl shadow-sm p-4 mb-6">
      <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4">
        {/* Title & Back */}
        <div className="flex items-center gap-4">
          <Button
            variant="ghost"
            size="icon"
            onClick={onBack}
            className="hover:bg-slate-100 rounded-full"
          >
            <ArrowLeft className="h-5 w-5 text-slate-600" />
          </Button>

          <div>
            <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <Receipt className="h-5 w-5 text-blue-600" />
              {t("managePurchaseItems")}
              <span className="text-slate-400 font-normal">#{purchase.id}</span>
            </h1>
            <div className="flex items-center gap-2 text-slate-500 mt-1">
              <Building2 className="h-3.5 w-3.5" />
              <span className="text-sm font-medium">
                {purchase.supplier_name || "—"}
              </span>
            </div>
            <div className="flex items-center gap-2 text-slate-500 mt-1">
              <CalendarDays className="h-3.5 w-3.5" />
              <span className="text-sm font-medium">
                {formatDate(purchase.purchase_date, "en-US")}
              </span>
            </div>
            <div className="mt-2">
              <span className="text-lg font-bold text-slate-900">
                {purchase.currency || "SDG"}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 w-full xl:w-auto">
          {/* Summary Stats */}
          <div className="flex items-center gap-2 self-start sm:self-center">
            <div className="bg-blue-50 text-blue-700 px-3 py-1.5 rounded-lg flex flex-col items-center min-w-[80px]">
              <span className="text-lg font-bold leading-none">
                {summary.totalItems}
              </span>
              <span className="text-[10px] opacity-80 font-medium">
                {t("totalItems")}
              </span>
            </div>
            <div className="bg-emerald-50 text-emerald-700 px-3 py-1.5 rounded-lg flex flex-col items-center min-w-[100px]">
              <span className="text-lg font-bold leading-none">
                {formatCurrency(summary.totalCost, purchase.currency)}
              </span>
              <span className="text-[10px] opacity-80 font-medium">
                {t("totalCost")}
              </span>
            </div>
          </div>

          {/* Actions Toolbar */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* Markup Percentage Input */}
            <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-md px-2 py-1 h-9">
              <span className="text-xs font-medium text-slate-500 whitespace-nowrap">
                {t("markupPercentageLabel")}
              </span>
              <input
                type="number"
                min="0"
                max="1000"
                value={markupPercentage}
                onChange={(e) => onMarkupChange?.(Number(e.target.value))}
                className="w-12 text-sm font-bold bg-transparent text-center focus:outline-none"
              />
            </div>

            <div className="h-8 w-px bg-slate-200 mx-1 hidden sm:block" />

            {/* Status Select */}
            <Select
              value={purchase.status}
              onValueChange={(value) =>
                onStatusChange(value as "received" | "pending" | "ordered")
              }
              disabled={isStatusPending || isReadOnly}
            >
              <SelectTrigger
                className={cn(
                  "w-[130px] h-9 transition-colors",
                  purchase.status === "received" &&
                    "bg-green-50 text-green-700 border-green-200",
                  purchase.status === "pending" &&
                    "bg-amber-50 text-amber-700 border-amber-200",
                  purchase.status === "ordered" &&
                    "bg-blue-50 text-blue-700 border-blue-200",
                )}
              >
                <SelectValue placeholder={t("status")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="pending">{t("status_pending")}</SelectItem>
                <SelectItem value="ordered">{t("status_ordered")}</SelectItem>
                <SelectItem value="received">{t("status_received")}</SelectItem>
              </SelectContent>
            </Select>

            <div className="h-8 w-px bg-slate-200 mx-1 hidden sm:block" />

            {!isReadOnly && (
              <>
                <Button
                  onClick={onOpenAddDialog}
                  size="sm"
                  className="bg-blue-600 hover:bg-blue-700 text-white shadow-sm"
                >
                  <Plus className="h-4 w-4 ml-1.5" />
                  {t("addItem")}
                </Button>
              </>
            )}

            {isReadOnly && (
              <Button
                onClick={onOpenReturnDialog}
                size="sm"
                variant="outline"
                className="border-red-200 text-red-700 hover:bg-red-50"
              >
                <RotateCcw className="h-4 w-4 ml-1.5" />
                {t("createReturn")}
              </Button>
            )}

            <Button onClick={onExportPdf}>{t("printInvoiceButton")}</Button>

            <Dialog
              open={summaryDialogOpen}
              onOpenChange={(open) => !open && onCloseSummaryDialog()}
            >
              <DialogContent className="max-w-2xl">
                <PurchaseSummaryDialog
                  summary={summary}
                  supplierName={purchase.supplier_name || "—"}
                  currency={purchase.currency}
                />
              </DialogContent>
            </Dialog>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PurchaseHeader;
