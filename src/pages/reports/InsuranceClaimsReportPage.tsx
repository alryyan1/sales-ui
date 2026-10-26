// src/pages/reports/InsuranceClaimsReportPage.tsx
// المطالبة — amounts each insurance company owes on insured sales (invoice total
// minus the patient's co-pay share), summarized per company with full invoice details.
// Pharmacy-only: hidden from the reports menu for other business types.
import React, { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import {
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";

import reportService, { InsuranceClaimsReport } from "@/services/reportService";
import insuranceCompanyService, { InsuranceCompany } from "@/services/insuranceCompanyService";
import { getErrorMessage } from "@/lib/axios";
import { formatNumber, CURRENCY_DECIMALS } from "@/constants";
import { useSettings } from "@/context/SettingsContext";

const toYmd = (d: Date) => {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const SummaryCard: React.FC<{ label: string; value: string; color?: string }> = ({ label, value, color }) => (
  <Card variant="outlined" sx={{ flex: 1, minWidth: 160 }}>
    <CardContent sx={{ p: 2, textAlign: "center", "&:last-child": { pb: 2 } }}>
      <Typography variant="caption" color="text.secondary">
        {label}
      </Typography>
      <Typography variant="h6" sx={{ fontWeight: 700, color }}>
        {value}
      </Typography>
    </CardContent>
  </Card>
);

const InsuranceClaimsReportPage: React.FC = () => {
  const { t } = useTranslation("reports");
  const { getSetting } = useSettings();
  const currencyDecimals = CURRENCY_DECIMALS[getSetting("currency_code", "SDG") as string] ?? 0;
  const money = (n: number) => formatNumber(n, currencyDecimals);

  const now = new Date();
  const [startDate, setStartDate] = useState(toYmd(new Date(now.getFullYear(), now.getMonth(), 1)));
  const [endDate, setEndDate] = useState(toYmd(new Date(now.getFullYear(), now.getMonth() + 1, 0)));
  const [companyId, setCompanyId] = useState<number | "">("");
  const [companies, setCompanies] = useState<InsuranceCompany[]>([]);

  const [report, setReport] = useState<InsuranceClaimsReport | null>(null);
  const [loading, setLoading] = useState(false);

  const [excelLoading, setExcelLoading] = useState(false);

  const filterParams = () => ({
    start_date: startDate || undefined,
    end_date: endDate || undefined,
    insurance_company_id: companyId === "" ? undefined : companyId,
  });

  const fetchReport = async () => {
    setLoading(true);
    try {
      setReport(await reportService.getInsuranceClaims(filterParams()));
    } catch (err) {
      toast.error(getErrorMessage(err));
      setReport(null);
    } finally {
      setLoading(false);
    }
  };

  const handleExportExcel = async () => {
    setExcelLoading(true);
    try {
      await reportService.downloadInsuranceClaimsExcel(filterParams());
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setExcelLoading(false);
    }
  };

  useEffect(() => {
    insuranceCompanyService.getAll().then(setCompanies).catch(() => {});
    fetchReport();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    fetchReport();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [companyId]);

  // Invoice details grouped by company, in the same order as the company summary.
  const salesByCompany = useMemo(() => {
    const groups = new Map<number, InsuranceClaimsReport["sales"]>();
    for (const sale of report?.sales ?? []) {
      const list = groups.get(sale.insurance_company_id) ?? [];
      list.push(sale);
      groups.set(sale.insurance_company_id, list);
    }
    return groups;
  }, [report]);

  const totals = report?.totals;

  // Company whose invoice details are shown in the dialog (opened by clicking its row).
  const [selectedCompanyId, setSelectedCompanyId] = useState<number | null>(null);
  const selectedCompany = report?.companies.find((c) => c.insurance_company_id === selectedCompanyId) ?? null;

  return (
    <Box sx={{ p: 2 }} dir="rtl">
      <Stack spacing={2}>
        <Typography variant="h5" component="h2" sx={{ fontWeight: 700 }}>
          {t("insuranceClaims.title")}
        </Typography>

        {/* Filters */}
        <Stack direction="row" gap={1.5} alignItems="flex-end" flexWrap="wrap">
          <TextField
            type="date"
            label={t("insuranceClaims.startDate")}
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            size="small"
            InputLabelProps={{ shrink: true }}
          />
          <TextField
            type="date"
            label={t("insuranceClaims.endDate")}
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            size="small"
            InputLabelProps={{ shrink: true }}
          />
          <FormControl size="small" sx={{ minWidth: 200 }}>
            <InputLabel>{t("insuranceClaims.company")}</InputLabel>
            <Select
              value={companyId}
              label={t("insuranceClaims.company")}
              onChange={(e) => setCompanyId(e.target.value as number | "")}
            >
              <MenuItem value="">{t("insuranceClaims.allCompanies")}</MenuItem>
              {companies.map((c) => (
                <MenuItem key={c.id} value={c.id}>
                  {c.name}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <Button
            variant="contained"
            onClick={fetchReport}
            disabled={loading}
            startIcon={loading ? <CircularProgress size={16} color="inherit" /> : undefined}
          >
            {t("insuranceClaims.apply")}
          </Button>
          <Button
            variant="outlined"
            color="success"
            onClick={handleExportExcel}
            disabled={excelLoading}
            startIcon={excelLoading ? <CircularProgress size={16} color="inherit" /> : undefined}
          >
            {t("insuranceClaims.exportExcel")}
          </Button>
        </Stack>

        {/* Totals */}
        <Stack direction="row" gap={1.5} flexWrap="wrap">
          <SummaryCard label={t("insuranceClaims.invoicesCount")} value={formatNumber(totals?.invoices_count ?? 0)} />
          <SummaryCard label={t("insuranceClaims.originalTotal")} value={money(totals?.total_before_copay ?? 0)} />
          <SummaryCard label={t("insuranceClaims.patientShare")} value={money(totals?.patient_share ?? 0)} color="info.dark" />
          <SummaryCard label={t("insuranceClaims.claimAmount")} value={money(totals?.claim_amount ?? 0)} color="success.dark" />
        </Stack>

        {loading && !report ? (
          <Box sx={{ py: 6, textAlign: "center" }}>
            <CircularProgress size={24} />
          </Box>
        ) : !report || report.sales.length === 0 ? (
          <Card variant="outlined">
            <CardContent sx={{ py: 6, textAlign: "center" }}>
              <Typography variant="body2" color="text.secondary">
                {t("insuranceClaims.empty")}
              </Typography>
            </CardContent>
          </Card>
        ) : (
          <>
            {/* Per-company summary */}
            <Card variant="outlined">
              <CardContent sx={{ p: 0, "&:last-child": { pb: 0 } }}>
                <Typography sx={{ fontWeight: 700, px: 2, pt: 1.5 }}>{t("insuranceClaims.companiesSummary")}</Typography>
                <Box sx={{ overflowX: "auto" }}>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell align="right">{t("insuranceClaims.company")}</TableCell>
                        <TableCell align="center">{t("insuranceClaims.invoicesCount")}</TableCell>
                        <TableCell align="center">{t("insuranceClaims.originalTotal")}</TableCell>
                        <TableCell align="center">{t("insuranceClaims.patientShare")}</TableCell>
                        <TableCell align="center">{t("insuranceClaims.claimAmount")}</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {report.companies.map((c) => (
                        <TableRow
                          key={c.insurance_company_id}
                          hover
                          onClick={() => setSelectedCompanyId(c.insurance_company_id)}
                          sx={{ cursor: "pointer" }}
                        >
                          <TableCell align="right" sx={{ fontWeight: 600 }}>
                            {c.insurance_company_name}
                          </TableCell>
                          <TableCell align="center">{formatNumber(c.invoices_count)}</TableCell>
                          <TableCell align="center">{money(c.total_before_copay)}</TableCell>
                          <TableCell align="center" sx={{ color: "info.dark" }}>{money(c.patient_share)}</TableCell>
                          <TableCell align="center" sx={{ color: "success.dark", fontWeight: 700 }}>
                            {money(c.claim_amount)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </Box>
              </CardContent>
            </Card>

            <Typography variant="caption" color="text.secondary">
              {t("insuranceClaims.clickCompanyHint")}
            </Typography>
          </>
        )}
      </Stack>

      {/* Invoice details of the clicked company */}
      <Dialog
        open={!!selectedCompany}
        onClose={() => setSelectedCompanyId(null)}
        fullWidth
        maxWidth="lg"
        dir="rtl"
      >
        {selectedCompany && (
          <>
            <DialogTitle sx={{ fontWeight: 700 }}>
              {t("insuranceClaims.detailsFor", { company: selectedCompany.insurance_company_name })}
            </DialogTitle>
            <DialogContent dividers sx={{ p: 0 }}>
              <Box sx={{ overflowX: "auto" }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell align="center">{t("insuranceClaims.invoiceNo")}</TableCell>
                  <TableCell align="center">{t("insuranceClaims.date")}</TableCell>
                  <TableCell align="right">{t("insuranceClaims.patient")}</TableCell>
                  <TableCell align="center">{t("insuranceClaims.cardNumber")}</TableCell>
                  <TableCell align="center">{t("insuranceClaims.originalTotal")}</TableCell>
                  <TableCell align="center">{t("insuranceClaims.copay")}</TableCell>
                  <TableCell align="center">{t("insuranceClaims.patientShare")}</TableCell>
                  <TableCell align="center">{t("insuranceClaims.claimAmount")}</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {(salesByCompany.get(selectedCompany.insurance_company_id) ?? []).map((s) => (
                  <TableRow key={s.id} hover>
                    <TableCell align="center">#{s.id}</TableCell>
                    <TableCell align="center">{s.sale_date}</TableCell>
                    <TableCell align="right">{s.patient_name}</TableCell>
                    <TableCell align="center">
                      <span dir="ltr">{s.insurance_card_number}</span>
                    </TableCell>
                    <TableCell align="center">{money(s.total_before_copay)}</TableCell>
                    <TableCell align="center">
                      {s.copay_percentage != null ? `${s.copay_percentage}%` : "—"}
                    </TableCell>
                    <TableCell align="center" sx={{ color: "info.dark" }}>{money(s.patient_share)}</TableCell>
                    <TableCell align="center" sx={{ color: "success.dark", fontWeight: 700 }}>
                      {money(s.claim_amount)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
              <TableFooter>
                <TableRow>
                  <TableCell colSpan={4} align="right" sx={{ fontWeight: 700 }}>
                    {t("insuranceClaims.total")}
                  </TableCell>
                  <TableCell align="center" sx={{ fontWeight: 700 }}>{money(selectedCompany.total_before_copay)}</TableCell>
                  <TableCell />
                  <TableCell align="center" sx={{ fontWeight: 700 }}>{money(selectedCompany.patient_share)}</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 700, color: "success.dark" }}>
                    {money(selectedCompany.claim_amount)}
                  </TableCell>
                </TableRow>
              </TableFooter>
            </Table>
              </Box>
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setSelectedCompanyId(null)}>{t("insuranceClaims.close")}</Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </Box>
  );
};

export default InsuranceClaimsReportPage;
