// src/components/settings/InsuranceCompaniesSettings.tsx
// Self-contained CRUD for insurance companies — saves independently of the
// main settings form (like PdfReportBrandingSettings). The dialog is portaled
// outside the settings <form>, so pressing Enter here never submits it.
import React, { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { isAxiosError } from "axios";
import { useTranslation } from "react-i18next";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";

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
import { SettingsSection } from "./shared/SettingsSection";

import insuranceCompanyService, {
  InsuranceCompany,
  InsuranceCompanyFormData,
} from "@/services/insuranceCompanyService";

const EMPTY_FORM: InsuranceCompanyFormData = { name: "", phone: "", email: "" };

export const InsuranceCompaniesSettings: React.FC = () => {
  const { t } = useTranslation("adminSettings");

  const [companies, setCompanies] = useState<InsuranceCompany[]>([]);
  const [loading, setLoading] = useState(true);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<InsuranceCompany | null>(null);
  const [formData, setFormData] =
    useState<InsuranceCompanyFormData>(EMPTY_FORM);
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
    });
    setFieldErrors({});
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!formData.name.trim()) {
      setFieldErrors({ name: [t("insurance.nameRequired")] });
      return;
    }
    const payload: InsuranceCompanyFormData = {
      name: formData.name.trim(),
      phone: formData.phone?.trim() || null,
      email: formData.email?.trim() || null,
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
                  <TableHead className="w-24" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={4} className="py-8 text-center">
                      <Loader2 className="mx-auto size-5 animate-spin text-muted-foreground" />
                    </TableCell>
                  </TableRow>
                ) : companies.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={4}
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
          <DialogContent dir="rtl" className="sm:max-w-md">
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
