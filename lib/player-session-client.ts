/** Browser-only player session sync (avatar, username) for the header. */

export const PLAYER_SESSION_EVENT = "gallery:player-session";

export type PlayerSessionDetail = {
  username?: string | null;
  avatarUrl?: string | null;
};

export function notifyPlayerSession(detail?: PlayerSessionDetail) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<PlayerSessionDetail>(PLAYER_SESSION_EVENT, {
      detail: detail || {},
    }),
  );
}

export function readPlayerSessionDetail(
  event: Event,
): PlayerSessionDetail | null {
  const custom = event as CustomEvent<PlayerSessionDetail>;
  if (!custom.detail || typeof custom.detail !== "object") return null;
  return custom.detail;
}
