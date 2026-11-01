// src/components/pos/SalePatientSection.tsx
// Insured patient on the current POS sale: "register patient" dialog, the linked
// patient's details, and the co-pay percentage (only shown once a patient is linked).
import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  IconButton,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import CheckIcon from "@mui/icons-material/Check";
import CloseIcon from "@mui/icons-material/Close";
import LocalHospitalIcon from "@mui/icons-material/LocalHospital";
import { toast } from "sonner";

import saleService, { Sale } from "@/services/saleService";
import insuranceCompanyService, { InsuranceCompany } from "@/services/insuranceCompanyService";
import { getErrorMessage } from "@/lib/axios";

interface SalePatientSectionProps {
  sale: Sale;
  /** Only the sale's creator may edit it (same rule as discount). */
  canEdit: boolean;
  onSaleUpdated: (sale: Sale) => void;
}

export const SalePatientSection: React.FC<SalePatientSectionProps> = ({
  sale,
  canEdit,
  onSaleUpdated,
}) => {
  const { t } = useTranslation("saleSummaryPanel");
  const { t: tCommon } = useTranslation("common");

  const [dialogOpen, setDialogOpen] = useState(false);
  const [companies, setCompanies] = useState<InsuranceCompany[]>([]);
  const [companiesLoading, setCompaniesLoading] = useState(false);
  const [name, setName] = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [companyId, setCompanyId] = useState<number | "">("");
  const [subCompanyId, setSubCompanyId] = useState<number | "">("");
  const [saving, setSaving] = useState(false);

  const selectedCompany = companies.find((c) => c.id === companyId);
  const subCompanies = selectedCompany?.sub_companies ?? [];

  const [copayValue, setCopayValue] = useState("");
  const [copayLoading, setCopayLoading] = useState(false);
  const [removing, setRemoving] = useState(false);

  const hasPayments = (sale.payments?.length ?? 0) > 0;
  const patient = sale.patient;
  const copay = sale.copay_percentage;
  // Fixed co-pay is set by the insurance company on registration and locked here.
  const isFixedCopay = patient?.copay_type === "fixed";

  useEffect(() => {
    setCopayValue("");
  }, [sale.id]);

  const openDialog = async () => {
    setName("");
    setCardNumber("");
    setCompanyId("");
    setSubCompanyId("");
    setDialogOpen(true);
    setCompaniesLoading(true);
    try {
      setCompanies(await insuranceCompanyService.getAll());
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setCompaniesLoading(false);
    }
  };

  const handleRegister = async () => {
    if (!name.trim() || !cardNumber.trim() || companyId === "") {
      toast.error(t("patientFieldsRequired"));
      return;
    }
    setSaving(true);
    try {
      const updated = await saleService.attachPatient(sale.id, {
        name: name.trim(),
        insurance_card_number: cardNumber.trim(),
        insurance_company_id: Number(companyId),
        insurance_sub_company_id: subCompanyId === "" ? null : Number(subCompanyId),
      });
      onSaleUpdated(updated);
      setDialogOpen(false);
      toast.success(t("patientRegistered"));
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleRemovePatient = async () => {
    setRemoving(true);
    try {
      onSaleUpdated(await saleService.detachPatient(sale.id));
      toast.success(t("patientRemoved"));
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setRemoving(false);
    }
  };

  const handleApplyCopay = async (value: number | null) => {
    if (value !== null && (!Number.isFinite(value) || value < 0 || value > 100)) {
      toast.error(t("copayBetween0And100"));
      return;
    }
    setCopayLoading(true);
    try {
      onSaleUpdated(await saleService.updateSaleCopay(sale.id, value));
      setCopayValue("");
      toast.success(value === null ? t("copayRemoved") : t("copayApplied"));
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setCopayLoading(false);
    }
  };

  return (
    <>
      {!patient ? (
        <Button
          size="small"
          variant="outlined"
          startIcon={<LocalHospitalIcon sx={{ fontSize: 16 }} />}
          onClick={openDialog}
          disabled={!canEdit || hasPayments}
          sx={{ fontSize: "0.75rem" }}
        >
          {t("registerPatient")}
        </Button>
      ) : (
        <Box
          sx={{
            minWidth: 0,
            borderRadius: 1,
            border: "1px solid",
            borderColor: "grey.200",
            borderInlineStart: "3px solid",
            borderInlineStartColor: "info.main",
            bgcolor: "#f8fbff",
            px: 1,
            py: 0.6,
          }}
        >
          {/* Line 1: icon · patient name · co-pay badge · remove */}
          <Stack direction="row" alignItems="center" gap={0.75} sx={{ minWidth: 0 }}>
            <LocalHospitalIcon sx={{ fontSize: 16, color: "info.main", flexShrink: 0 }} />
            <Typography sx={{ fontSize: "0.78rem", flex: 1, minWidth: 0 }} fontWeight={700} noWrap title={patient.name}>
              {patient.name}
            </Typography>
            {copay != null && (
              <Chip
                size="small"
                label={`${t("copayShort")} ${copay}%`}
                color="info"
                sx={{ height: 18, fontSize: "0.65rem", fontWeight: 700, flexShrink: 0 }}
              />
            )}
            <Tooltip title={t("removePatient")}>
              <span>
                <IconButton
                  size="small"
                  onClick={handleRemovePatient}
                  disabled={!canEdit || hasPayments || removing}
                  sx={{ p: 0.25, color: "text.disabled", "&:hover": { color: "error.main" } }}
                >
                  {removing ? <CircularProgress size={12} color="inherit" /> : <CloseIcon sx={{ fontSize: 14 }} />}
                </IconButton>
              </span>
            </Tooltip>
          </Stack>

          {/* Line 2: company · card number */}
          <Typography
            sx={{ fontSize: "0.68rem", mt: 0.25 }}
            color="text.secondary"
            noWrap
            title={`${patient.insurance_company_name ?? ""}${patient.insurance_sub_company_name ? ` / ${patient.insurance_sub_company_name}` : ""} — ${patient.insurance_card_number}`}
          >
            {patient.insurance_company_name ?? "—"}
            {patient.insurance_sub_company_name && ` / ${patient.insurance_sub_company_name}`}
            {"  ·  "}
            <span dir="ltr">{patient.insurance_card_number}</span>
          </Typography>

          {/* Co-pay — works like a percentage discount: the patient pays only this share. */}
          {!hasPayments && !isFixedCopay && (
            <Stack direction="row" alignItems="center" gap={0.5} sx={{ mt: 0.6 }}>
              <Typography sx={{ fontSize: "0.7rem", flex: 1 }} color="text.secondary">
                {t("copayLabel")}
              </Typography>
              <TextField
                size="small"
                type="number"
                placeholder={copay != null ? String(copay) : "%"}
                value={copayValue}
                onChange={(e) => setCopayValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && copayValue.trim()) handleApplyCopay(Number(copayValue));
                }}
                inputProps={{ min: 0, max: 100, step: 1 }}
                sx={{ width: 64, bgcolor: "white", "& .MuiInputBase-input": { fontSize: "0.8rem", fontWeight: 700, py: "3px", px: 1, textAlign: "center" } }}
                disabled={!canEdit || copayLoading}
              />
              <IconButton
                size="small"
                onClick={() => handleApplyCopay(Number(copayValue))}
                disabled={!canEdit || copayLoading || !copayValue.trim() || (sale.items?.length ?? 0) === 0}
                sx={{ bgcolor: "success.main", color: "white", "&:hover": { bgcolor: "success.dark" }, "&.Mui-disabled": { bgcolor: "grey.200" }, width: 24, height: 24, borderRadius: 1 }}
              >
                {copayLoading ? <CircularProgress size={12} color="inherit" /> : <CheckIcon sx={{ fontSize: 14 }} />}
              </IconButton>
              {copay != null && (
                <Button
                  size="small"
                  variant="text"
                  color="error"
                  onClick={() => handleApplyCopay(null)}
                  disabled={!canEdit || copayLoading}
                  sx={{ fontSize: "0.65rem", px: 0.5, minWidth: 0, whiteSpace: "nowrap" }}
                >
                  {tCommon("cancel")}
                </Button>
              )}
            </Stack>
          )}
        </Box>
      )}

      <Dialog open={dialogOpen} onClose={() => !saving && setDialogOpen(false)} fullWidth maxWidth="xs" dir="rtl">
        <DialogTitle sx={{ fontSize: "1rem", fontWeight: 700 }}>{t("registerPatient")}</DialogTitle>
        <DialogContent>
          <Stack gap={2} sx={{ pt: 1 }}>
            <TextField
              size="small"
              label={t("patientNameLabel")}
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus
              required
            />
            <TextField
              size="small"
              label={t("insuranceCardLabel")}
              value={cardNumber}
              onChange={(e) => setCardNumber(e.target.value)}
              inputProps={{ dir: "ltr" }}
              required
            />
            <FormControl size="small" required>
              <InputLabel>{t("insuranceCompanyLabel")}</InputLabel>
              <Select
                value={companyId}
                label={t("insuranceCompanyLabel")}
                onChange={(e) => {
                  setCompanyId(e.target.value as number);
                  setSubCompanyId("");
                }}
                disabled={companiesLoading}
              >
                {companies.map((c) => (
                  <MenuItem key={c.id} value={c.id}>
                    {c.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            {selectedCompany?.copay_type === "fixed" && (
              <Typography variant="caption" color="info.dark" fontWeight={700}>
                {t("fixedCopayNotice", { percent: selectedCompany.copay_percentage ?? 0 })}
              </Typography>
            )}
            {/* Optional — only offered when the chosen company has sub-companies. */}
            {subCompanies.length > 0 && (
              <FormControl size="small">
                <InputLabel>{t("insuranceSubCompanyLabel")}</InputLabel>
                <Select
                  value={subCompanyId}
                  label={t("insuranceSubCompanyLabel")}
                  onChange={(e) => setSubCompanyId(e.target.value as number | "")}
                >
                  <MenuItem value="">
                    <em>{t("noSubCompany")}</em>
                  </MenuItem>
                  {subCompanies.map((s) => (
                    <MenuItem key={s.id} value={s.id}>
                      {s.name}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            )}
            {!companiesLoading && companies.length === 0 && (
              <Typography variant="caption" color="error">
                {t("noInsuranceCompanies")}
              </Typography>
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)} disabled={saving}>
            {tCommon("cancel")}
          </Button>
          <Button variant="contained" onClick={handleRegister} disabled={saving}>
            {saving ? <CircularProgress size={16} color="inherit" /> : t("savePatient")}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};
