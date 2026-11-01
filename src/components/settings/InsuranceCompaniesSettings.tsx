// src/components/settings/InsuranceCompaniesSettings.tsx
// Self-contained CRUD for insurance companies — saves independently of the
// main settings form (like PdfReportBrandingSettings). The dialog is portaled
// outside the settings <form>, so pressing Enter here never submits it.
import React, { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { isAxiosError } from "axios";
import { useTranslation } from "react-i18next";
import { Loader2, Pencil, Plus, Trash2, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { SettingsSection } from "./shared/SettingsSection";
import { useFormatCurrency } from "@/hooks/useFormatCurrency";

import insuranceCompanyService, {
  CopayType,
  InsuranceCompany,
  InsuranceCompanyFormData,
  InsuranceSubCompany,
} from "@/services/insuranceCompanyService";

// Numbers are kept as strings while editing so the inputs can be cleared.
interface FormState {
  name: string;
  phone: string;
  email: string;
  invoice_cap: string;
  copay_type: CopayType;
  copay_percentage: string;
  sub_companies: InsuranceSubCompany[];
}

const EMPTY_FORM: FormState = {
  name: "",
  phone: "",
  email: "",
  invoice_cap: "",
  copay_type: "variable",
  copay_percentage: "",
  // Always start with one (possibly blank) sub-company field.
  sub_companies: [{ name: "" }],
};

export const InsuranceCompaniesSettings: React.FC = () => {
  const { t } = useTranslation("adminSettings");
  const formatCurrency = useFormatCurrency();

  const [companies, setCompanies] = useState<InsuranceCompany[]>([]);
  const [loading, setLoading] = useState(true);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<InsuranceCompany | null>(null);
  const [formData, setFormData] = useState<FormState>(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [saving, setSaving] = useState(false);

  const [deleting, setDeleting] = useState<InsuranceCompany | null>(null);
  const [deletingInProgress, setDeletingInProgress] = useState(false);

  const loadCompanies = useCallback(async () => {
    setLoading(true);
    try {
      setCompanies(await insuranceCompanyService.getAll());
    } catch (err) {
      toast.error(
        insuranceCompanyService.getErrorMessage(err, t("insurance.loadError")),
      );
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    loadCompanies();
  }, [loadCompanies]);

  const openCreate = () => {
    setEditing(null);
    setFormData(EMPTY_FORM);
    setFieldErrors({});
    setDialogOpen(true);
  };

  const openEdit = (company: InsuranceCompany) => {
    setEditing(company);
    setFormData({
      name: company.name,
      phone: company.phone ?? "",
      email: company.email ?? "",
      invoice_cap:
        company.invoice_cap !== null ? String(company.invoice_cap) : "",
      copay_type: company.copay_type ?? "variable",
      copay_percentage:
        company.copay_percentage !== null ? String(company.copay_percentage) : "",
      sub_companies: company.sub_companies?.length
        ? company.sub_companies.map((s) => ({ ...s }))
        : [{ name: "" }],
    });
    setFieldErrors({});
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!formData.name.trim()) {
      setFieldErrors({ name: [t("insurance.nameRequired")] });
      return;
    }
    const capText = formData.invoice_cap.trim();
    const invoiceCap = capText === "" ? null : Number(capText);
    if (invoiceCap !== null && (isNaN(invoiceCap) || invoiceCap < 0)) {
      setFieldErrors({ invoice_cap: [t("insurance.invoiceCapInvalid")] });
      return;
    }
    const isFixedCopay = formData.copay_type === "fixed";
    const copayText = formData.copay_percentage.trim();
    const copayPercentage = Number(copayText);
    if (
      isFixedCopay &&
      (copayText === "" || isNaN(copayPercentage) || copayPercentage < 0 || copayPercentage > 100)
    ) {
      setFieldErrors({ copay_percentage: [t("insurance.copayPercentageInvalid")] });
      return;
    }
    const payload: InsuranceCompanyFormData = {
      name: formData.name.trim(),
      phone: formData.phone.trim() || null,
      email: formData.email.trim() || null,
      invoice_cap: invoiceCap,
      copay_type: formData.copay_type,
      copay_percentage: isFixedCopay ? copayPercentage : null,
      // Blank rows are ignored rather than rejected.
      sub_companies: formData.sub_companies
        .map((s) => ({ ...s, name: s.name.trim() }))
        .filter((s) => s.name !== ""),
    };

    setSaving(true);
    setFieldErrors({});
    try {
      if (editing) {
        await insuranceCompanyService.update(editing.id, payload);
      } else {
        await insuranceCompanyService.create(payload);
      }
      toast.success(t("insurance.saveSuccess"));
      setDialogOpen(false);
      loadCompanies();
    } catch (err) {
      const validationErrors = insuranceCompanyService.getValidationErrors(err);
      if (validationErrors) {
        setFieldErrors(validationErrors);
      } else {
        toast.error(
          insuranceCompanyService.getErrorMessage(
            err,
            t("insurance.saveError"),
          ),
        );
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setDeletingInProgress(true);
    try {
      await insuranceCompanyService.delete(deleting.id);
      toast.success(t("insurance.deleteSuccess"));
      setDeleting(null);
      loadCompanies();
    } catch (err) {
      if (isAxiosError(err) && err.response?.status === 409) {
        toast.error(t("insurance.deleteHasPatients"));
        setDeleting(null);
      } else {
        toast.error(
          insuranceCompanyService.getErrorMessage(
            err,
            t("insurance.deleteError"),
          ),
        );
      }
    } finally {
      setDeletingInProgress(false);
    }
  };

  const updateSubCompany = (index: number, name: string) =>
    setFormData((f) => ({
      ...f,
      sub_companies: f.sub_companies.map((s, i) =>
        i === index ? { ...s, name } : s,
      ),
    }));

  const addSubCompany = () =>
    setFormData((f) => ({
      ...f,
      sub_companies: [...f.sub_companies, { name: "" }],
    }));

  const removeSubCompany = (index: number) =>
    setFormData((f) => ({
      ...f,
      sub_companies: f.sub_companies.filter((_, i) => i !== index),
    }));

  // First server error reported for any sub_companies.N.name field.
  const subCompanyError = Object.entries(fieldErrors).find(([key]) =>
    key.startsWith("sub_companies"),
  )?.[1]?.[0];

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleSave();
    }
  };

  return (
    <div dir="rtl">
      <SettingsSection
        title={t("insurance.title")}
        description={t("insurance.description")}
      >
        <div className="space-y-4">
          <div className="flex justify-end">
            <Button type="button" size="sm" onClick={openCreate}>
              <Plus className="size-4" />
              {t("insurance.add")}
            </Button>
          </div>

          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-start">
                    {t("insurance.name")}
                  </TableHead>
                  <TableHead className="text-start">
                    {t("insurance.phone")}
                  </TableHead>
                  <TableHead className="text-start">
                    {t("insurance.email")}
                  </TableHead>
                  <TableHead className="text-start">
                    {t("insurance.subCompanies")}
                  </TableHead>
                  <TableHead className="text-start">
                    {t("insurance.invoiceCap")}
                  </TableHead>
                  <TableHead className="text-start">
                    {t("insurance.copay")}
                  </TableHead>
                  <TableHead className="w-24" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={7} className="py-8 text-center">
                      <Loader2 className="mx-auto size-5 animate-spin text-muted-foreground" />
                    </TableCell>
                  </TableRow>
                ) : companies.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={7}
                      className="py-8 text-center text-sm text-muted-foreground"
                    >
                      {t("insurance.empty")}
                    </TableCell>
                  </TableRow>
                ) : (
                  companies.map((company) => (
                    <TableRow key={company.id}>
                      <TableCell className="font-medium">
                        {company.name}
                      </TableCell>
                      <TableCell className="text-start">
                        <span dir="ltr">{company.phone || "—"}</span>
                      </TableCell>
                      <TableCell className="text-start">
                        <span dir="ltr">{company.email || "—"}</span>
                      </TableCell>
                      <TableCell className="text-start text-sm">
                        {company.sub_companies?.length
                          ? company.sub_companies.map((s) => s.name).join("، ")
                          : "—"}
                      </TableCell>
                      <TableCell className="text-start">
                        {company.invoice_cap !== null
                          ? formatCurrency(company.invoice_cap)
                          : t("insurance.noCap")}
                      </TableCell>
                      <TableCell className="text-start">
                        {company.copay_type === "fixed"
                          ? t("insurance.copayFixedValue", {
                              percent: company.copay_percentage ?? 0,
                            })
                          : t("insurance.copayVariable")}
                      </TableCell>
                      <TableCell>
                        <div className="flex justify-end gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => openEdit(company)}
                            title={t("insurance.edit")}
                          >
                            <Pencil className="size-4" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => setDeleting(company)}
                            title={t("insurance.delete")}
                          >
                            <Trash2 className="size-4 text-destructive" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </div>

        {/* Create / Edit dialog */}
        <Dialog
          open={dialogOpen}
          onOpenChange={(open) => !saving && setDialogOpen(open)}
        >
          <DialogContent dir="rtl" className="max-h-[90vh] overflow-y-auto sm:max-w-md">
            <DialogHeader>
              <DialogTitle>
                {editing ? t("insurance.edit") : t("insurance.add")}
              </DialogTitle>
            </DialogHeader>

            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="insurance-name">{t("insurance.name")} *</Label>
                <Input
                  id="insurance-name"
                  value={formData.name}
                  onChange={(e) =>
                    setFormData((f) => ({ ...f, name: e.target.value }))
                  }
                  onKeyDown={onKeyDown}
                  autoFocus
                />
                {fieldErrors.name && (
                  <p className="text-xs text-destructive">
                    {fieldErrors.name[0]}
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="insurance-sub-company-0">
                  {t("insurance.subCompanies")}{" "}
                  <span className="text-xs text-muted-foreground">
                    ({t("insurance.optional")})
                  </span>
                </Label>
                {formData.sub_companies.map((sub, index) => (
                  <div key={sub.id ?? `new-${index}`} className="flex gap-2">
                    <Input
                      id={`insurance-sub-company-${index}`}
                      value={sub.name}
                      onChange={(e) => updateSubCompany(index, e.target.value)}
                      onKeyDown={onKeyDown}
                    />
                    {/* The first row adds another field; extra rows can be removed. */}
                    {index === 0 ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        onClick={addSubCompany}
                        title={t("insurance.addSubCompany")}
                      >
                        <Plus className="size-4" />
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => removeSubCompany(index)}
                        title={t("insurance.removeSubCompany")}
                      >
                        <X className="size-4" />
                      </Button>
                    )}
                  </div>
                ))}
                {subCompanyError && (
                  <p className="text-xs text-destructive">{subCompanyError}</p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="insurance-phone">
                  {t("insurance.phone")}{" "}
                  <span className="text-xs text-muted-foreground">
                    ({t("insurance.optional")})
                  </span>
                </Label>
                <Input
                  id="insurance-phone"
                  dir="ltr"
                  value={formData.phone ?? ""}
                  onChange={(e) =>
                    setFormData((f) => ({ ...f, phone: e.target.value }))
                  }
                  onKeyDown={onKeyDown}
                />
                {fieldErrors.phone && (
                  <p className="text-xs text-destructive">
                    {fieldErrors.phone[0]}
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="insurance-email">
                  {t("insurance.email")}{" "}
                  <span className="text-xs text-muted-foreground">
                    ({t("insurance.optional")})
                  </span>
                </Label>
                <Input
                  id="insurance-email"
                  type="email"
                  dir="ltr"
                  value={formData.email ?? ""}
                  onChange={(e) =>
                    setFormData((f) => ({ ...f, email: e.target.value }))
                  }
                  onKeyDown={onKeyDown}
                />
                {fieldErrors.email && (
                  <p className="text-xs text-destructive">
                    {fieldErrors.email[0]}
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="insurance-invoice-cap">
                  {t("insurance.invoiceCap")}{" "}
                  <span className="text-xs text-muted-foreground">
                    ({t("insurance.optional")})
                  </span>
                </Label>
                <Input
                  id="insurance-invoice-cap"
                  type="number"
                  min={0}
                  step="any"
                  dir="ltr"
                  value={formData.invoice_cap}
                  onChange={(e) =>
                    setFormData((f) => ({ ...f, invoice_cap: e.target.value }))
                  }
                  onKeyDown={onKeyDown}
                />
                <p className="text-xs text-muted-foreground">
                  {t("insurance.invoiceCapHelp")}
                </p>
                {fieldErrors.invoice_cap && (
                  <p className="text-xs text-destructive">
                    {fieldErrors.invoice_cap[0]}
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label>{t("insurance.copay")}</Label>
                <RadioGroup
                  dir="rtl"
                  className="flex gap-6"
                  value={formData.copay_type}
                  onValueChange={(value) =>
                    setFormData((f) => ({ ...f, copay_type: value as CopayType }))
                  }
                >
                  <div className="flex items-center gap-2">
                    <RadioGroupItem value="variable" id="insurance-copay-variable" />
                    <Label htmlFor="insurance-copay-variable" className="font-normal">
                      {t("insurance.copayVariable")}
                    </Label>
                  </div>
                  <div className="flex items-center gap-2">
                    <RadioGroupItem value="fixed" id="insurance-copay-fixed" />
                    <Label htmlFor="insurance-copay-fixed" className="font-normal">
                      {t("insurance.copayFixed")}
                    </Label>
                  </div>
                </RadioGroup>
                {formData.copay_type === "fixed" ? (
                  <Input
                    id="insurance-copay-percentage"
                    type="number"
                    min={0}
                    max={100}
                    step="any"
                    dir="ltr"
                    placeholder="%"
                    value={formData.copay_percentage}
                    onChange={(e) =>
                      setFormData((f) => ({ ...f, copay_percentage: e.target.value }))
                    }
                    onKeyDown={onKeyDown}
                  />
                ) : null}
                <p className="text-xs text-muted-foreground">
                  {formData.copay_type === "fixed"
                    ? t("insurance.copayFixedHelp")
                    : t("insurance.copayVariableHelp")}
                </p>
                {fieldErrors.copay_percentage && (
                  <p className="text-xs text-destructive">
                    {fieldErrors.copay_percentage[0]}
                  </p>
                )}
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
                disabled={saving}
              >
                {t("insurance.cancel")}
              </Button>
              <Button type="button" onClick={handleSave} disabled={saving}>
                {saving && <Loader2 className="size-4 animate-spin" />}
                {t("insurance.save")}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Delete confirmation */}
        <AlertDialog
          open={!!deleting}
          onOpenChange={(open) =>
            !open && !deletingInProgress && setDeleting(null)
          }
        >
          <AlertDialogContent dir="rtl">
            <AlertDialogHeader>
              <AlertDialogTitle>
                {t("insurance.deleteConfirmTitle")}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {t("insurance.deleteConfirmMessage", {
                  name: deleting?.name ?? "",
                })}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={deletingInProgress}>
                {t("insurance.cancel")}
              </AlertDialogCancel>
              <AlertDialogAction
                onClick={(e) => {
                  e.preventDefault();
                  handleDelete();
                }}
                disabled={deletingInProgress}
                className="bg-destructive text-white hover:bg-destructive/90"
              >
                {deletingInProgress && (
                  <Loader2 className="size-4 animate-spin" />
                )}
                {t("insurance.delete")}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </SettingsSection>
    </div>
  );
};
