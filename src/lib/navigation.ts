import {
  LayoutDashboard,
  PanelsTopLeft,
  SlidersHorizontal,
  UsersRound,
  WalletCards,
  ReceiptText,
  UserRound,
  Settings2,
  ScrollText,
  Sparkles,
  UserRoundPlus,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
};

export const adminNavigation: { label: string; items: NavItem[] }[] = [
  {
    label: "Overview",
    items: [{ label: "System overview", href: "/admin", icon: LayoutDashboard }],
  },
  {
    label: "Catalog & tools",
    items: [
      { label: "Apps & software", href: "/admin/apps-software", icon: PanelsTopLeft },
      { label: "Services & features", href: "/admin/services-features", icon: SlidersHorizontal },
    ],
  },
  {
    label: "Users & economy",
    items: [
      { label: "Users & referrals", href: "/admin/users-referrals", icon: UsersRound },
      { label: "Plans & points", href: "/admin/plans-points", icon: WalletCards },
      { label: "Payments & receipts", href: "/admin/payments-receipts", icon: ReceiptText },
    ],
  },
  {
    label: "Platform",
    items: [
      { label: "Platform settings", href: "/admin/platform-settings", icon: Settings2 },
      { label: "Audit log", href: "/admin/audit-log", icon: ScrollText },
    ],
  },
];

export const accountNavigation: { label: string; items: NavItem[] }[] = [
  {
    label: "Account",
    items: [
      { label: "Profile", href: "/account/profile", icon: UserRound },
      { label: "Settings", href: "/account/settings", icon: Settings2 },
    ],
  },
  {
    label: "Wallet & growth",
    items: [
      { label: "Points & wallet", href: "/account/points-wallet", icon: Sparkles },
      { label: "Payments & receipts", href: "/account/payments-receipts", icon: ReceiptText },
      { label: "Invites & referrals", href: "/account/invites-referrals", icon: UserRoundPlus },
    ],
  },
];
