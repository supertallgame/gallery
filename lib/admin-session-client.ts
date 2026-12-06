/** Browser-only session sync so layout guards refresh after login/logout. */

export const ADMIN_SESSION_EVENT = "gallery:admin-session";

export type AdminSessionDetail = {
  admin: boolean;
  username: string | null;
};

export function notifyAdminSession(detail: AdminSessionDetail) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<AdminSessionDetail>(ADMIN_SESSION_EVENT, { detail }),
  );
}

export function readAdminSessionDetail(
  event: Event,
): AdminSessionDetail | null {
  const custom = event as CustomEvent<AdminSessionDetail>;
  if (!custom.detail || typeof custom.detail.admin !== "boolean") return null;
  return {
    admin: custom.detail.admin,
    username: custom.detail.username ?? null,
  };
}

/** Owner account that must always keep DevTools (F12) unrestricted. */
export function isDevToolsOwner(username: string | null | undefined): boolean {
  return (username || "").trim().toLowerCase() === "supertallgamer";
}
