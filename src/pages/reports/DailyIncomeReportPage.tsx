import React, { useState, useEffect, useCallback } from "react";
import { format, getMonth, getYear } from "date-fns";
import { arSA, enUS } from "date-fns/locale";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useLanguage } from "@/context/LanguageContext";

// MUI Components
import {
  Box,
  Button,
  Card,
  CardContent,
  Typography,
  Select,
  MenuItem,
  FormControl,
  TableContainer,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  CircularProgress,
  Stack,
  IconButton,
  Divider,
} from "@mui/material";
import { alpha } from "@mui/material/styles";

// Lucide Icons
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  FileText,
  FileSpreadsheet,
  TrendingUp,
  Wallet,
  Banknote,
  Landmark,
  Receipt,
  Sparkles,
  BarChart3,
} from "lucide-react";

import apiClient from "@/lib/axios";
import { exportMonthlyRevenuePdf } from "@/services/exportService";
import { useFormatCurrency } from "@/hooks/useFormatCurrency";
import { toast } from "sonner";
import dayjs from "dayjs";

// --- Types ---
interface DailyReportEntry {
  date: string;
  total_sales: number;
  total_paid: number;
  total_cash: number;
  total_bank: number;
  total_expense: number;
  net: number;
}
interface MonthSummary {
  total_sales: number;
  total_paid: number;
  total_cash: number;
  total_bank: number;
  total_expense: number;
  net: number;
}
interface MonthlyRevenueReportData {
  year: number;
  month: number;
  month_name: string;
  daily_breakdown: DailyReportEntry[];
  month_summary: MonthSummary;
}

const DailyIncomeReportPage: React.FC = () => {
  const { t } = useTranslation("reports");
  const { t: tCommon } = useTranslation("common");
  const { direction, language } = useLanguage();
  const navigate = useNavigate();
  const formatCurrency = useFormatCurrency();

  const currentDate = new Date();
  const [selectedMonth, setSelectedMonth] = useState<number>(
    getMonth(currentDate) + 1,
  );
  const [selectedYear, setSelectedYear] = useState<number>(
    getYear(currentDate),
  );
  const [reportData, setReportData] = useState<MonthlyRevenueReportData | null>(
    null,
  );
  const [isLoading, setIsLoading] = useState(false);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [isExportingExcel, setIsExportingExcel] = useState(false);

  const fetchReport = useCallback(async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams();
      params.append("month", String(selectedMonth));
      params.append("year", String(selectedYear));

      const response = await apiClient.get<{ data: MonthlyRevenueReportData }>(
        `/reports/monthly-revenue?${params.toString()}`,
      );
      setReportData(response.data.data);
    } catch (error: any) {
      console.error("Error fetching monthly sales report:", error);
      toast.error(tCommon("error"), {
        description: error?.message || t("errorFetchingReportDefault"),
      });
      setReportData(null);
    } finally {
      setIsLoading(false);
    }
  }, [selectedMonth, selectedYear, t, tCommon]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const years = Array.from(
    { length: 5 },
    (_, i) => getYear(currentDate) - 2 + i,
  );
  const months = Array.from({ length: 12 }, (_, i) => i + 1);

  // Generate and Download PDF
  const handleGeneratePdf = async () => {
    if (!reportData) {
      toast.error(tCommon("error"), { description: t("noDataToExport") });
      return;
    }

    try {
      setIsGeneratingPdf(true);
      await exportMonthlyRevenuePdf(selectedYear, selectedMonth);
      toast.success(tCommon("success"), { description: t("pdfCreatedSuccess") });
    } catch (error) {
      console.error("Error generating PDF:", error);
      toast.error(tCommon("error"), {
        description: t("errorGeneratingPdfFile"),
      });
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  // Export to Excel
  const handleExportExcel = async () => {
    if (!reportData) {
      toast.error(tCommon("error"), { description: t("noDataToExport") });
      return;
    }

    try {
      setIsExportingExcel(true);
      const params = new URLSearchParams();
      params.append("month", String(selectedMonth));
      params.append("year", String(selectedYear));

      // Try monthly-revenue-excel endpoint
      const response = await apiClient.get(
        `/reports/monthly-revenue-excel?${params.toString()}`,
        {
          responseType: "blob",
        },
      );

      // Create blob URL and download
      const blob = new Blob([response.data], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${t("excelFilenameBase")}_${reportData.month_name}_${reportData.year}.xlsx`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      toast.success(tCommon("success"), { description: t("excelExportedSuccess") });
    } catch (error: any) {
      console.error("Error exporting Excel:", error);
      const errorMessage =
        error?.response?.status === 404
          ? t("endpointNotFoundExcel")
          : error?.response?.data?.message ||
            error?.message ||
            t("errorExportingExcelDefault");
      toast.error(tCommon("error"), {
        description: errorMessage,
      });
    } finally {
      setIsExportingExcel(false);
    }
  };

  return (
    <Box sx={{ display: "flex", flexDirection: "column", height: "100%" }}>
      {/* Header */}
      <Box sx={{ mb: 3 }}>
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          spacing={2}
          flexWrap="wrap"
        >
          <Stack direction="row" alignItems="center" spacing={2}>
            <IconButton
              onClick={() => navigate(-1)}
              sx={{
                border: 1,
                borderColor: "divider",
                "&:hover": {
                  borderColor: "primary.main",
                  bgcolor: "action.hover",
                },
              }}
            >
              {direction === "rtl" ? <ArrowRight size={20} /> : <ArrowLeft size={20} />}
            </IconButton>
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                width: 48,
                height: 48,
                borderRadius: 2.5,
                bgcolor: (theme) => alpha(theme.palette.primary.main, 0.12),
                color: "primary.main",
              }}
            >
              <BarChart3 size={24} />
            </Box>
            <Box>
              <Typography
                variant="h4"
                component="h1"
                sx={{ fontWeight: 700, letterSpacing: "-0.02em", lineHeight: 1.2 }}
              >
                {t("dailyIncomeReportTitle")}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {t("dailyIncomeReportSubtitle")}
              </Typography>
            </Box>
          </Stack>

          <Stack direction="row" spacing={1.5}>
            <Button
              variant="outlined"
              startIcon={
                isExportingExcel ? (
                  <CircularProgress size={16} />
                ) : (
                  <FileSpreadsheet size={18} />
                )
              }
              onClick={handleExportExcel}
              disabled={isExportingExcel || !reportData}
              sx={{ borderRadius: 2.5, textTransform: "none", fontWeight: 600, px: 2.5 }}
            >
              {isExportingExcel ? t("exportingEllipsis") : t("exportExcelButton")}
            </Button>
            <Button
              variant="contained"
              disableElevation
              startIcon={
                isGeneratingPdf ? (
                  <CircularProgress size={16} color="inherit" />
                ) : (
                  <FileText size={18} />
                )
              }
              onClick={handleGeneratePdf}
              disabled={isGeneratingPdf || !reportData}
              sx={{ borderRadius: 2.5, textTransform: "none", fontWeight: 600, px: 2.5 }}
            >
              {isGeneratingPdf ? t("generatingEllipsis") : t("exportPdf")}
            </Button>
          </Stack>
        </Stack>

        {/* Month/year filter pill */}
        <Stack
          direction="row"
          alignItems="center"
          spacing={1.5}
          sx={{
            mt: 2.5,
            p: 1,
            pl: 2,
            width: "fit-content",
            borderRadius: 999,
            bgcolor: (theme) => alpha(theme.palette.primary.main, 0.06),
          }}
        >
          <Calendar size={18} style={{ opacity: 0.6 }} />
          <FormControl size="small" sx={{ minWidth: 130 }}>
            <Select
              value={String(selectedMonth)}
              onChange={(e) => setSelectedMonth(Number(e.target.value))}
              variant="standard"
              disableUnderline
              sx={{ fontWeight: 600, fontSize: "0.9rem" }}
            >
              {months.map((m) => (
                <MenuItem key={m} value={String(m)}>
                  {format(new Date(2000, m - 1, 1), "MMMM", {
                    locale: language === "ar" ? arSA : enUS,
                  })}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <Divider orientation="vertical" flexItem sx={{ my: 0.5 }} />
          <FormControl size="small" sx={{ minWidth: 80 }}>
            <Select
              value={String(selectedYear)}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              variant="standard"
              disableUnderline
              sx={{ fontWeight: 600, fontSize: "0.9rem" }}
            >
              {years.map((y) => (
                <MenuItem key={y} value={String(y)}>
                  {y}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Stack>
      </Box>

      {isLoading ? (
        <Box
          sx={{
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            flex: 1,
            minHeight: 400,
          }}
        >
          <CircularProgress />
        </Box>
      ) : reportData ? (
        <Box
          sx={{
            display: "flex",
            flexDirection: "column",
            gap: 3,
            flex: 1,
            minHeight: 0,
          }}
        >
          {/* Summary Cards */}
          {reportData.daily_breakdown.length > 0 && (
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: {
                  xs: "repeat(2, 1fr)",
                  sm: "repeat(3, 1fr)",
                  md: "repeat(6, 1fr)",
                },
                gap: 2,
              }}
            >
              {[
                {
                  label: t("totalSales"),
                  value: reportData.month_summary.total_sales,
                  color: "#1976d2",
                  icon: TrendingUp,
                },
                {
                  label: t("totalPaidColumn"),
                  value: reportData.month_summary.total_paid,
                  color: "#0288d1",
                  icon: Wallet,
                },
                {
                  label: t("totalCashColumn"),
                  value: reportData.month_summary.total_cash,
                  color: "#ed6c02",
                  icon: Banknote,
                },
                {
                  label: t("totalBankColumn"),
                  value: reportData.month_summary.total_bank,
                  color: "#9c27b0",
                  icon: Landmark,
                },
                {
                  label: t("totalExpensesColumn"),
                  value: reportData.month_summary.total_expense,
                  color: "#d32f2f",
                  icon: Receipt,
                },
                {
                  label: t("netColumn"),
                  value: reportData.month_summary.net,
                  color: "#2e7d32",
                  icon: Sparkles,
                },
              ].map((stat) => (
                <Card
                  key={stat.label}
                  sx={{
                    borderRadius: 3,
                    boxShadow: "none",
                    bgcolor: (theme) => alpha(stat.color, theme.palette.mode === "dark" ? 0.16 : 0.08),
                    borderInlineStart: `4px solid ${stat.color}`,
                  }}
                >
                  <CardContent
                    sx={{
                      py: 2,
                      display: "flex",
                      alignItems: "center",
                      gap: 1.5,
                      "&:last-child": { pb: 2 },
                    }}
                  >
                    <Box
                      sx={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        width: 40,
                        height: 40,
                        borderRadius: "50%",
                        bgcolor: alpha(stat.color, 0.16),
                        color: stat.color,
                        flexShrink: 0,
                      }}
                    >
                      <stat.icon size={20} />
                    </Box>
                    <Box sx={{ minWidth: 0 }}>
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        sx={{ display: "block", fontWeight: 500 }}
                      >
                        {stat.label}
                      </Typography>
                      <Typography
                        variant="h6"
                        sx={{ fontWeight: 700, color: stat.color, lineHeight: 1.3 }}
                        noWrap
                      >
                        {formatCurrency(stat.value)}
                      </Typography>
                    </Box>
                  </CardContent>
                </Card>
              ))}
            </Box>
          )}

          {/* Table Section */}
          <Card
            sx={{
              borderRadius: 3,
              boxShadow: 2,
              flex: 1,
              display: "flex",
              flexDirection: "column",
              minHeight: 0,
            }}
          >
            <CardContent
              sx={{
                p: 0,
                flex: 1,
                display: "flex",
                flexDirection: "column",
                minHeight: 0,
                "&:last-child": { pb: 0 },
              }}
            >
              <TableContainer sx={{ flex: 1, minHeight: 0, overflow: "auto" }}>
                <Table stickyHeader>
                  <TableHead>
                    <TableRow
                      sx={{
                        "& .MuiTableCell-root": {
                          fontWeight: 700,
                          py: 2,
                          fontSize: "0.875rem",
                          color: "text.secondary",
                          textTransform: "uppercase",
                          letterSpacing: "0.03em",
                          bgcolor: (theme) =>
                            theme.palette.mode === "dark"
                              ? theme.palette.grey[900]
                              : theme.palette.grey[50],
                          borderBottom: (theme) => `2px solid ${theme.palette.divider}`,
                        },
                      }}
                    >
                      <TableCell align="center">{t("dateColumn")}</TableCell>
                      <TableCell align="center">{t("totalSales")}</TableCell>
                      <TableCell align="center">{t("totalPaidColumn")}</TableCell>
                      <TableCell align="center">{t("totalCashColumn")}</TableCell>
                      <TableCell align="center">{t("totalBankColumn")}</TableCell>
                      <TableCell align="center">{t("totalExpensesColumn")}</TableCell>
                      <TableCell align="center">{t("netColumn")}</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {reportData.daily_breakdown.map((row) => {
                      const isToday = dayjs().format("YYYY-MM-DD") === row.date;
                      return (
                        <TableRow
                          key={row.date}
                          sx={{
                            bgcolor: isToday
                              ? (theme) => alpha(theme.palette.primary.main, 0.06)
                              : "inherit",
                            borderInlineStart: isToday ? 3 : 0,
                            borderColor: "primary.main",
                            borderStyle: "solid",
                            "&:hover": {
                              bgcolor: isToday
                                ? (theme) => alpha(theme.palette.primary.main, 0.12)
                                : "action.hover",
                            },
                            "&:nth-of-type(even)": isToday
                              ? {}
                              : { bgcolor: (theme) => alpha(theme.palette.text.primary, 0.015) },
                            transition: "background-color 0.15s ease",
                          }}
                        >
                          <TableCell
                            align="center"
                            sx={{ fontWeight: 500, py: 2, fontSize: "0.9rem" }}
                          >
                            {dayjs(row.date).format("DD/MM/YYYY")}
                          </TableCell>
                          <TableCell align="center" sx={{ py: 2, fontSize: "0.9rem" }}>
                            {formatCurrency(row.total_sales)}
                          </TableCell>
                          <TableCell align="center" sx={{ py: 2, fontSize: "0.9rem" }}>
                            {formatCurrency(row.total_paid)}
                          </TableCell>
                          <TableCell align="center" sx={{ py: 2, fontSize: "0.9rem" }}>
                            {formatCurrency(row.total_cash)}
                          </TableCell>
                          <TableCell align="center" sx={{ py: 2, fontSize: "0.9rem" }}>
                            {formatCurrency(row.total_bank)}
                          </TableCell>
                          <TableCell align="center" sx={{ py: 2, fontSize: "0.9rem" }}>
                            {formatCurrency(row.total_expense)}
                          </TableCell>
                          <TableCell
                            align="center"
                            sx={{
                              fontWeight: 700,
                              py: 2,
                              fontSize: "0.9rem",
                              color: "success.main",
                            }}
                          >
                            {formatCurrency(row.net)}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                    {/* Sum Row */}
                    {reportData.daily_breakdown.length > 0 && (
                      <TableRow
                        sx={{
                          "& .MuiTableCell-root": {
                            borderTop: 2,
                            borderColor: "primary.main",
                            bgcolor: (theme) =>
                              theme.palette.mode === "dark"
                                ? theme.palette.grey[800]
                                : theme.palette.grey[100],
                            position: "sticky",
                            bottom: 0,
                            zIndex: 1,
                          },
                        }}
                      >
                        <TableCell
                          align="center"
                          sx={{
                            fontWeight: 700,
                            py: 2,
                            fontSize: "1rem",
                            color: "primary.main",
                          }}
                        >
                          {t("totalRowLabel")}
                        </TableCell>
                        <TableCell align="center" sx={{ fontWeight: 700, py: 2, fontSize: "1rem" }}>
                          {formatCurrency(reportData.month_summary.total_sales)}
                        </TableCell>
                        <TableCell align="center" sx={{ fontWeight: 700, py: 2, fontSize: "1rem" }}>
                          {formatCurrency(reportData.month_summary.total_paid)}
                        </TableCell>
                        <TableCell align="center" sx={{ fontWeight: 700, py: 2, fontSize: "1rem" }}>
                          {formatCurrency(reportData.month_summary.total_cash)}
                        </TableCell>
                        <TableCell align="center" sx={{ fontWeight: 700, py: 2, fontSize: "1rem" }}>
                          {formatCurrency(reportData.month_summary.total_bank)}
                        </TableCell>
                        <TableCell align="center" sx={{ fontWeight: 700, py: 2, fontSize: "1rem" }}>
                          {formatCurrency(reportData.month_summary.total_expense)}
                        </TableCell>
                        <TableCell
                          align="center"
                          sx={{ fontWeight: 700, py: 2, fontSize: "1rem", color: "success.main" }}
                        >
                          {formatCurrency(reportData.month_summary.net)}
                        </TableCell>
                      </TableRow>
                    )}
                    {reportData.daily_breakdown.length === 0 && (
                      <TableRow>
                        <TableCell
                          colSpan={7}
                          align="center"
                          sx={{ py: 8, fontSize: "1rem" }}
                        >
                          <Typography variant="body2" color="text.secondary">
                            {t("noDataForThisMonth")}
                          </Typography>
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
            </CardContent>
          </Card>
        </Box>
      ) : (
        <Card
          sx={{
            borderRadius: 3,
            boxShadow: 2,
            textAlign: "center",
            py: 8,
          }}
        >
          <CardContent>
            <Typography variant="h6" color="text.secondary" sx={{ mb: 1 }}>
              {t("noDataAvailable")}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {t("selectMonthYearToViewReport")}
            </Typography>
          </CardContent>
        </Card>
      )}
    </Box>
  );
};

export default DailyIncomeReportPage;
