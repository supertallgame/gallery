export type NavLink = {
  href: string;
  label: string;
  /** Match this path prefix for active state (defaults to href). */
  match?: string;
  /** Show only when a player session exists. */
  player?: boolean;
  /** Show only when an admin session exists. */
  admin?: boolean;
  /** Show only when signed out as a player. */
  guest?: boolean;
  /** Primary destinations for phone bottom tabs / pad rail. */
  primary?: boolean;
};

export const PRIMARY_NAV: NavLink[] = [
  { href: "/", label: "Home", primary: true },
  { href: "/admins", label: "Admins", match: "/admins", primary: true },
  { href: "/players", label: "Players", match: "/players", primary: true },
  { href: "/featured", label: "Featured", match: "/featured", primary: true },
];

export const PLAYER_NAV: NavLink[] = [
  {
    href: "/players/library",
    label: "Library",
    match: "/players/library",
    player: true,
    primary: true,
  },
  {
    href: "/players/desk",
    label: "Desk",
    match: "/players/desk",
    player: true,
    primary: true,
  },
  {
    href: "/players/settings",
    label: "Settings",
    match: "/players/settings",
    player: true,
  },
];

export const GUEST_NAV: NavLink[] = [
  { href: "/players/login", label: "Sign in", guest: true, primary: true },
];

export const EXTRA_NAV: NavLink[] = [
  { href: "/changelog", label: "Changelog", match: "/changelog" },
  { href: "/admin", label: "Admin", match: "/admin", admin: true },
];

export function linkIsActive(pathname: string, link: NavLink): boolean {
  const match = link.match || link.href;
  if (match === "/") return pathname === "/";
  return pathname === match || pathname.startsWith(`${match}/`);
}
