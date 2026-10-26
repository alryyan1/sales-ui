// src/components/layouts/UserMenu.tsx
import React from "react";
import { Link as RouterLink } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  AlertTriangle,
  BarChart3,
  ChevronDown,
  LogOut,
  Settings as SettingsIcon,
  ShieldCheck,
  UserCircle,
  Warehouse,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/context/AuthContext";
import { useSettings } from "@/context/SettingsContext";
import { User } from "@/services/authService";
import { adminNavItems, reportNavItems } from "./navItems";
import { NavItem } from "./types";

interface UserMenuProps {
  user: User;
}

// Report routes that only make sense when expiry-date tracking is enabled.
const EXPIRY_ONLY_ROUTES = [
  "/reports/moved-expired-products",
  "/reports/low-stock-products",
];

// Report routes that only make sense for pharmacies (insurance claims).
const PHARMACY_ONLY_ROUTES = ["/reports/insurance-claims"];

const UserMenu: React.FC<UserMenuProps> = ({ user }) => {
  const { handleLogout } = useAuth();
  const { t } = useTranslation("navigation");
  const { t: tSidebar } = useTranslation("sidebar");
  const { t: tCommon } = useTranslation("common");
  const { getSetting } = useSettings();

  const displayName = user.name || user.username || tCommon("userAccount");
  const roleLabel = user.roles && user.roles.length > 0 ? user.roles.join("، ") : null;

  const hasNavAccess = (route: string): boolean => {
    if (user.username === "superadmin" || user.allowed_navs === null) {
      return true;
    }
    return user.allowed_navs?.includes(route) ?? false;
  };

  const hideExpiryDate = getSetting("hide_expiry_date", false);
  const isPharmacy = getSetting("business_type", "equipment") === "pharmacy";

  // Recursively filter nav items: drop expiry-only routes when disabled, drop
  // routes the user isn't allowed to see, and keep a parent (children) item
  // only if it still has at least one visible child.
  const filterReportItems = (items: NavItem[]): NavItem[] =>
    items.reduce<NavItem[]>((acc, item) => {
      if (hideExpiryDate && EXPIRY_ONLY_ROUTES.includes(item.to)) return acc;
      if (!isPharmacy && PHARMACY_ONLY_ROUTES.includes(item.to)) return acc;
      if (item.children && item.children.length > 0) {
        const filteredChildren = filterReportItems(item.children);
        if (filteredChildren.length > 0) {
          acc.push({ ...item, children: filteredChildren });
        }
        return acc;
      }
      if (hasNavAccess(item.to)) acc.push(item);
      return acc;
    }, []);

  const reports = filterReportItems(reportNavItems);
  const adminItems = adminNavItems.filter((item) => hasNavAccess(item.to));

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={tCommon("userAccount")}
          className="flex h-9 max-w-[280px] items-center gap-1.5 rounded-full px-3 text-sm font-medium transition-colors hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <UserCircle className="size-4 shrink-0 text-muted-foreground" />
          <span className="min-w-0 flex-1 truncate">{displayName}</span>
          {roleLabel && (
            <span className="hidden shrink-0 truncate rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-normal text-muted-foreground sm:inline-block">
              {roleLabel}
            </span>
          )}
          <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="flex flex-col gap-1">
          <span className="truncate">{user.name || user.username}</span>
          {user.warehouse ? (
            <RouterLink
              to={`/admin/warehouses/${user.warehouse.id}/products`}
              className="flex items-center gap-1 text-xs font-normal text-primary hover:underline"
            >
              <Warehouse className="size-3 shrink-0" />
              <span className="truncate">{user.warehouse.name}</span>
            </RouterLink>
          ) : (
            <span className="flex items-center gap-1 text-xs font-normal text-destructive">
              <AlertTriangle className="size-3 shrink-0" />
              لا يوجد مستودع
            </span>
          )}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <RouterLink to="/admin/settings">
            <SettingsIcon />
            {t("settings")}
          </RouterLink>
        </DropdownMenuItem>
        {reports.length > 0 && (
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>
              <BarChart3 className="me-2 size-4 text-muted-foreground" />
              {t("reports")}
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent className="max-h-[70vh] overflow-y-auto">
              {reports.map((item) =>
                item.children && item.children.length > 0 ? (
                  <DropdownMenuSub key={item.label}>
                    <DropdownMenuSubTrigger>
                      {tSidebar(item.label)}
                    </DropdownMenuSubTrigger>
                    <DropdownMenuSubContent className="max-h-[70vh] overflow-y-auto">
                      {item.children.map((child) => (
                        <DropdownMenuItem key={child.to} asChild>
                          <RouterLink to={child.to}>
                            {tSidebar(child.label)}
                          </RouterLink>
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuSubContent>
                  </DropdownMenuSub>
                ) : (
                  <DropdownMenuItem key={item.to} asChild>
                    <RouterLink to={item.to}>{tSidebar(item.label)}</RouterLink>
                  </DropdownMenuItem>
                ),
              )}
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        )}
        {adminItems.length > 0 && (
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>
              <ShieldCheck className="me-2 size-4 text-muted-foreground" />
              {t("admin")}
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent className="max-h-[70vh] overflow-y-auto">
              {adminItems.map((item) => (
                <DropdownMenuItem key={item.to} asChild>
                  <RouterLink to={item.to}>{tSidebar(item.label)}</RouterLink>
                </DropdownMenuItem>
              ))}
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onClick={() => handleLogout()}>
          <LogOut />
          {t("logout")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export default UserMenu;
