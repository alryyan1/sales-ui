// src/components/purchases/manage-items/PurchaseReturnDialog.tsx
import React, { useEffect, useMemo, useState } from "react";
import {
  Box,
  Button,
  Dialog,
  DialogContent,
  TextField,
  Typography,
  CircularProgress,
  Divider,
  IconButton,
  Chip,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Checkbox,
  Paper,
  Tooltip,
  Alert,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
} from "@mui/material";
import { RotateCcw, X, Minus, Plus, PackageX } from "lucide-react";
import purchaseReturnService, {
  PurchaseReturnItemInput,
} from "@/services/purchaseReturnService";
import purchaseService, { Purchase, PurchaseItem } from "@/services/purchaseService";
import { formatNumber } from "@/constants";
import { toast } from "sonner";

interface PurchaseReturnDialogProps {
  open: boolean;
  onClose: () => void;
  purchase: Purchase;
  onSuccess: () => void;
}

interface ReturnRow {
  product_id: number;
  maxQty: number;
  unitCost: number;
  returnQuantity: number;
}

const RETURN_REASONS = [
  "منتج تالف / معيب",
  "منتج منتهي الصلاحية",
  "خطأ في الطلبية",
  "صنف خاطئ تم استلامه",
  "فائض عن الحاجة",
  "أخرى",
];

const availableToReturn = (item: PurchaseItem): number => {
  const remainingOfInvoice = (item.quantity ?? 0) - (item.quantity_returned ?? 0);
  const stock = item.available_stock ?? 0;
  return Math.max(0, Math.min(remainingOfInvoice, stock));
};

export const PurchaseReturnDialog: React.FC<PurchaseReturnDialogProps> = ({
  open,
  onClose,
  purchase,
  onSuccess,
}) => {
  const [items, setItems] = useState<PurchaseItem[]>([]);
  const [loadingItems, setLoadingItems] = useState(false);
  const [rows, setRows] = useState<Record<number, ReturnRow>>({});
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) {
      setItems([]);
      setRows({});
      setReason("");
      return;
    }
    let cancelled = false;
    setLoadingItems(true);
    purchaseService
      .getPurchaseItems(purchase.id, 1, 1000)
      .then((res) => {
        if (!cancelled) setItems(res.data || []);
      })
      .catch(() => {
        if (!cancelled) toast.error("فشل تحميل أصناف الفاتورة");
      })
      .finally(() => {
        if (!cancelled) setLoadingItems(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, purchase.id]);

  const returnableItems = useMemo(
    () => items.filter((i) => availableToReturn(i) > 0),
    [items],
  );

  const toggleRow = (item: PurchaseItem): void => {
    const pid = item.product_id;
    const max = availableToReturn(item);
    setRows((prev) => {
      const next = { ...prev };
      if (next[pid]) {
        delete next[pid];
      } else {
        next[pid] = {
          product_id: pid,
          maxQty: max,
          unitCost: Number(item.unit_cost) || 0,
          returnQuantity: max,
        };
      }
      return next;
    });
  };

  const setRowQuantity = (productId: number, value: number): void => {
    setRows((prev) => {
      const entry = prev[productId];
      if (!entry) return prev;
      const clamped = Math.max(1, Math.min(entry.maxQty, Math.floor(value) || 1));
      return { ...prev, [productId]: { ...entry, returnQuantity: clamped } };
    });
  };

  const allSelected =
    returnableItems.length > 0 && returnableItems.every((i) => rows[i.product_id]);

  const toggleSelectAll = (): void => {
    if (allSelected) {
      setRows({});
      return;
    }
    const next: Record<number, ReturnRow> = {};
    returnableItems.forEach((item) => {
      const max = availableToReturn(item);
      next[item.product_id] = {
        product_id: item.product_id,
        maxQty: max,
        unitCost: Number(item.unit_cost) || 0,
        returnQuantity: max,
      };
    });
    setRows(next);
  };

  const selectedList = useMemo(
    () => Object.values(rows).filter((r) => r.returnQuantity >= 1),
    [rows],
  );

  const totalValue = useMemo(
    () => selectedList.reduce((sum, r) => sum + r.returnQuantity * r.unitCost, 0),
    [selectedList],
  );

  const totalUnits = useMemo(
    () => selectedList.reduce((sum, r) => sum + r.returnQuantity, 0),
    [selectedList],
  );

  const canSubmit = !submitting && selectedList.length > 0 && reason.trim() !== "";

  const handleSubmit = async (): Promise<void> => {
    if (selectedList.length === 0) {
      toast.error("اختر صنفاً واحداً على الأقل للإرجاع");
      return;
    }
    if (!reason.trim()) {
      toast.error("سبب الإرجاع مطلوب");
      return;
    }
    const returnItems: PurchaseReturnItemInput[] = selectedList.map((r) => ({
      product_id: r.product_id,
      quantity: r.returnQuantity,
    }));
    try {
      setSubmitting(true);
      await purchaseReturnService.createPurchaseReturn({
        purchase_id: purchase.id,
        reason: reason.trim(),
        items: returnItems,
      });
      toast.success("تم إنشاء مردود المشتريات بنجاح");
      onSuccess();
      onClose();
    } catch (err: unknown) {
      const friendly =
        (err as { friendlyMessage?: string })?.friendlyMessage ||
        "فشل إنشاء مردود المشتريات. حاول مرة أخرى.";
      toast.error(friendly);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDialogClose = (): void => {
    if (submitting) return;
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={handleDialogClose}
      maxWidth="md"
      fullWidth
      PaperProps={{ sx: { borderRadius: 2, overflow: "hidden", height: "85vh" } }}
    >
      {/* Header */}
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 1.5,
          px: 3,
          py: 1.75,
          bgcolor: "error.main",
          color: "error.contrastText",
        }}
      >
        <RotateCcw size={20} />
        <Typography variant="subtitle1" fontWeight={700} sx={{ flex: 1 }}>
          إنشاء مردود مشتريات — فاتورة #{purchase.id}
        </Typography>
        <IconButton size="small" onClick={handleDialogClose} disabled={submitting} sx={{ color: "inherit" }}>
          <X size={18} />
        </IconButton>
      </Box>

      <DialogContent sx={{ p: 0, display: "flex", flexDirection: "column", bgcolor: "background.default" }}>
        <Box sx={{ flex: 1, overflowY: "auto", px: 3, py: 2 }}>
          {loadingItems ? (
            <Box sx={{ display: "flex", justifyContent: "center", py: 6 }}>
              <CircularProgress size={28} />
            </Box>
          ) : returnableItems.length === 0 ? (
            <Alert severity="info" icon={<PackageX size={18} />} sx={{ mt: 1 }}>
              لا توجد أصناف قابلة للإرجاع في هذه الفاتورة حالياً (إما تم إرجاعها بالكامل أو غير متوفرة في المخزون).
            </Alert>
          ) : (
            <TableContainer component={Paper} variant="outlined" dir="ltr" sx={{ borderRadius: 1.5 }}>
              <Table size="small">
                <TableHead>
                  <TableRow sx={{ "& th": { fontWeight: 700, bgcolor: "background.default" } }}>
                    <TableCell padding="checkbox">
                      <Checkbox
                        size="small"
                        checked={allSelected}
                        indeterminate={selectedList.length > 0 && !allSelected}
                        onChange={toggleSelectAll}
                      />
                    </TableCell>
                    <TableCell>الصنف</TableCell>
                    <TableCell align="center">تكلفة الوحدة</TableCell>
                    <TableCell align="center">مشترى</TableCell>
                    <TableCell align="center">أُرجع سابقاً</TableCell>
                    <TableCell align="center">متاح للإرجاع</TableCell>
                    <TableCell align="center" sx={{ minWidth: 140 }}>
                      كمية الإرجاع
                    </TableCell>
                    <TableCell align="right">قيمة المردود</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {items.map((item) => {
                    const pid = item.product_id;
                    const unitCost = Number(item.unit_cost) || 0;
                    const purchasedQty = item.quantity ?? 0;
                    const returnedBefore = item.quantity_returned ?? 0;
                    const maxQty = availableToReturn(item);
                    const row = rows[pid];
                    const isBlocked = maxQty <= 0;

                    return (
                      <TableRow
                        key={item.id ?? pid}
                        hover={!isBlocked}
                        onClick={() => !isBlocked && toggleRow(item)}
                        selected={!!row}
                        sx={{ cursor: isBlocked ? "default" : "pointer", opacity: isBlocked ? 0.5 : 1 }}
                      >
                        <TableCell padding="checkbox">
                          <Checkbox
                            size="small"
                            checked={!!row}
                            disabled={isBlocked}
                            onClick={(e) => e.stopPropagation()}
                            onChange={() => toggleRow(item)}
                          />
                        </TableCell>
                        <TableCell sx={{ maxWidth: 220 }}>
                          <Typography variant="body2" fontSize="0.82rem" fontWeight={row ? 700 : 400} noWrap dir="auto">
                            {item.product_name ?? item.product?.name ?? `#${pid}`}
                          </Typography>
                          {isBlocked && (
                            <Typography variant="caption" color="text.secondary">
                              غير متاح للإرجاع
                            </Typography>
                          )}
                        </TableCell>
                        <TableCell align="center">{formatNumber(unitCost, 2)}</TableCell>
                        <TableCell align="center">{purchasedQty}</TableCell>
                        <TableCell align="center">{returnedBefore > 0 ? returnedBefore : "—"}</TableCell>
                        <TableCell align="center">
                          <Chip
                            label={maxQty}
                            size="small"
                            color={maxQty > 0 ? "default" : "error"}
                            variant="outlined"
                            sx={{ height: 20, fontSize: "0.72rem" }}
                          />
                        </TableCell>
                        <TableCell align="center" onClick={(e) => e.stopPropagation()}>
                          {row ? (
                            <Stack direction="row" alignItems="center" justifyContent="center" spacing={0.5}>
                              <IconButton
                                size="small"
                                disabled={row.returnQuantity <= 1}
                                onClick={() => setRowQuantity(pid, row.returnQuantity - 1)}
                              >
                                <Minus size={13} />
                              </IconButton>
                              <TextField
                                size="small"
                                type="number"
                                value={row.returnQuantity}
                                onChange={(e) => setRowQuantity(pid, Number(e.target.value))}
                                inputProps={{
                                  min: 1,
                                  max: maxQty,
                                  step: 1,
                                  style: { textAlign: "center", padding: "4px" },
                                }}
                                sx={{ width: 54 }}
                              />
                              <IconButton
                                size="small"
                                disabled={row.returnQuantity >= maxQty}
                                onClick={() => setRowQuantity(pid, row.returnQuantity + 1)}
                              >
                                <Plus size={13} />
                              </IconButton>
                            </Stack>
                          ) : (
                            <Typography variant="caption" color="text.disabled">
                              —
                            </Typography>
                          )}
                        </TableCell>
                        <TableCell align="right">
                          {row ? (
                            <Typography variant="body2" fontWeight={700} color="error.main" dir="ltr">
                              {formatNumber(row.returnQuantity * unitCost, 2)}
                            </Typography>
                          ) : (
                            <Typography variant="caption" color="text.disabled">
                              —
                            </Typography>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </TableContainer>
          )}

          <Typography
            variant="caption"
            color="text.secondary"
            fontWeight={700}
            sx={{ display: "block", mt: 3, mb: 1, textTransform: "uppercase", letterSpacing: 0.5 }}
          >
            تفاصيل المردود
          </Typography>
          <FormControl size="small" fullWidth required>
            <InputLabel>سبب الإرجاع</InputLabel>
            <Select
              value={reason}
              label="سبب الإرجاع"
              onChange={(e) => setReason(e.target.value)}
            >
              {RETURN_REASONS.map((r) => (
                <MenuItem key={r} value={r}>
                  {r}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Box>
      </DialogContent>

      {/* Footer */}
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 2,
          px: 3,
          py: 1.5,
          borderTop: 1,
          borderColor: "divider",
          bgcolor: "background.paper",
        }}
      >
        <Stack direction="row" spacing={3} sx={{ flex: 1 }}>
          <Box>
            <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
              الأصناف
            </Typography>
            <Typography variant="subtitle2" fontWeight={700}>
              {selectedList.length}
              {totalUnits > 0 && (
                <Typography component="span" variant="caption" color="text.secondary">
                  {" "}
                  ({totalUnits} وحدة)
                </Typography>
              )}
            </Typography>
          </Box>
          <Divider orientation="vertical" flexItem />
          <Box>
            <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
              إجمالي قيمة المردود
            </Typography>
            <Typography variant="h6" fontWeight={800} color="error.main" dir="ltr">
              {formatNumber(totalValue, 2)}
            </Typography>
          </Box>
        </Stack>

        <Button onClick={handleDialogClose} disabled={submitting} color="inherit" sx={{ textTransform: "none" }}>
          إلغاء
        </Button>
        <Tooltip title={!canSubmit && !submitting ? "اختر صنفاً واحداً على الأقل وحدد سبب الإرجاع" : ""}>
          <span>
            <Button
              onClick={handleSubmit}
              variant="contained"
              color="error"
              disabled={!canSubmit}
              startIcon={submitting ? <CircularProgress size={14} color="inherit" /> : <RotateCcw size={15} />}
              sx={{ textTransform: "none", "& .MuiButton-startIcon": { ml: "6px" } }}
            >
              {submitting ? "جاري الحفظ..." : "تأكيد المردود"}
            </Button>
          </span>
        </Tooltip>
      </Box>
    </Dialog>
  );
};

export default PurchaseReturnDialog;
