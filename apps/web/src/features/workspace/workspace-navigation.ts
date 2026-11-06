import type { AuthShopMembership, PermissionCode } from "@girvii/contracts";
import {
  ClipboardList,
  CreditCard,
  FileBarChart,
  LayoutDashboard,
  Package,
  Settings,
  Users,
  UsersRound,
} from "lucide-react";

export const sections = [
  {
    label: "Workspace",
    pages: [
      {
        title: "Overview",
        path: "dashboard",
        icon: LayoutDashboard,
        permission: "dashboard:read",
        mode: "all",
      },
      {
        title: "Customers",
        path: "customers",
        icon: Users,
        permission: "customers:read",
        mode: "all",
      },
      {
        title: "Pawn tickets",
        path: "pawns",
        icon: ClipboardList,
        permission: "pawns:read",
        mode: "all",
      },
      {
        title: "Payments",
        path: "payments",
        icon: CreditCard,
        permission: "payments:read",
        mode: "demo",
      },
      {
        title: "Inventory",
        path: "inventory",
        icon: Package,
        permission: "inventory:read",
        mode: "demo",
      },
    ],
  },
  {
    label: "Management",
    pages: [
      {
        title: "Reports",
        path: "reports",
        icon: FileBarChart,
        permission: "reports:read",
        mode: "demo",
      },
      {
        title: "Team",
        path: "team",
        icon: UsersRound,
        permission: "employees:read",
        mode: "member",
      },
      {
        title: "Settings",
        path: "settings",
        icon: Settings,
        permission: "settings:read",
        mode: "all",
      },
    ],
  },
] as const;

export const supportHref = "mailto:support@girvii.com";

export function shopPath(shopId: string, subpath = "dashboard") {
  return "/app/" + encodeURIComponent(shopId) + "/" + subpath;
}

export function can(shop: AuthShopMembership, permission: PermissionCode) {
  return (
    shop.isOwner ||
    shop.role === "owner" ||
    shop.permissions.includes("*") ||
    shop.permissions.includes(permission)
  );
}
