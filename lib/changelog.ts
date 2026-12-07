export type ChangelogEntry = {
  version: string;
  date: string;
  title: string;
  items: string[];
};

/** Current shipped product version shown in the app. */
export const GALLERY_VERSION = "1.2.3";

export const CHANGELOG: ChangelogEntry[] = [
  {
    version: "1.2.3",
    date: "2026-12-07",
    title: "Announcement banner, frame refresh, and header layout",
    items: [
      "Site announcement banner: clearer layout, Hide keeps a Show control, and the banner no longer blinks when you switch walls.",
      "Open frames and wall thumbs stay painted during live refreshes (no blank flash).",
      "Desktop header stays above page titles — GALLERY no longer sits on top of labels like Player wall.",
    ],
  },
  {
    version: "1.2.2",
    date: "2026-12-07",
    title: "Self-like rules, layouts, ideas, admin tags, announcements",
    items: [
      "You cannot like your own frames or your own comments.",
      "Existing self-likes on frames and comments are cleared when the update boots.",
      "You cannot subscribe to your own wall; leftover self-subscriptions are cleared.",
      "Phone layout: sticky top bar, bottom tabs, slide-over menu; iPad layout: fixed left rail and two-column walls.",
      "Signed-in players can send site ideas to admins; staff read them on the admin desk.",
      "Admin-wall frames also appear on that admin's player wall, marked with a navy Made by admin tag.",
      "Player walls show subscriber count.",
      "Players can send announcements to their subscribers (Alerts); staff keep a weekly moderation log that resets Sunday 00:00 Dutch time.",
      "Admins can send an Alert announcement to every player account.",
    ],
  },
  {
    version: "1.2.1",
    date: "2026-12-06",
    title: "Staff notices, Featured alerts, and admin download settings",
    items: [
      "Alerts: staff actions against you (frame take-down, wall hide — not bans) send a notification.",
      "Alerts: when your work is set as admin favorite of all time or this week, you get a Featured notification.",
      "Admin frames: same visibility and public-download choices as player frames (upload + edit).",
    ],
  },
  {
    version: "1.2.0",
    date: "2026-12-06",
    title: "Alerts, moderation, Featured, downloads, and gallery discovery",
    items: [
      "Alerts: when someone replies to your comment, you get a notification naming who replied; clicking it opens that frame and scrolls to the reply.",
      "Avatars: missing avatar files no longer 404 in the console; the route serves a letter fallback, and Settings/header only treat a real uploaded file as your avatar.",
      "Settings: the unsaved-changes dialog Save button actually saves avatar/username, then continues to the page you were opening.",
      "Admin announcements: staff can publish a site-wide banner; visitors can hide it on their device.",
      "Moderation: admins can take down a frame (forced private for N days or forever) and revoke that take-down.",
      "Moderation: admins can hide a player wall for up to 7 days, ban accounts for a set number of days, and revoke either from the admin desk.",
      "Player and admin galleries: search bar plus category sorts (newest, oldest, most liked, most comments, title, downloadable, most downloaded).",
      "Player upload: clear public-download choice (clean original, no watermark, filename = frame title) or no download.",
      "Download counts shown on frames and walls.",
      "Featured page: newest admin frame, admin favorite of all time, admin favorite of this week, most downloaded all time. Admins set favorites from a frame page.",
    ],
  },
  {
    version: "1.1.0",
    date: "2026-12-06",
    title: "Settings polish, ownership rules, and Changelog in the header",
    items: [
      "Changelog link in the top header (with Alerts / Library / Settings) and a dedicated /changelog page.",
      "Settings: avatar preview updates as soon as a file is chosen; Save still required to keep it.",
      "Settings: leaving the page with unsaved avatar or username changes shows a confirm dialog.",
      "Header avatar stays in sync when Settings saves or removes an avatar.",
      "Admin wall: only the admin who hung a frame can edit or delete it, or pin comments on it (not other admins).",
    ],
  },
  {
    version: "1.0.0",
    date: "2026-12-06",
    title: "First release",
    items: [
      "Dual walls: Admins gallery and Player gallery, with personal walls at /u/[username].",
      "Player accounts: register, sign in, desk upload, settings, and username changes.",
      "Admin desk: hang staff frames, list/warn/delete players; admin usernames get matching player accounts and stay signed into the player desk while admin is active.",
      "Username watermark on on-site display frames; optional public download of originals for player frames.",
      "Signed media URLs, canvas display, anti-copy / DevTools deterrents, and AI rules pages.",
      "Frame likes with a thumb control (available on the wall without opening a frame); counts refresh live.",
      "Comments on expanded frames: post, reply, like comments; artwork owners can pin one top-level comment.",
      "Subscribe to a player wall; signed-in visitors get site Alerts when that person hangs a new public frame.",
      "My library: subscribed artists (open wall / unsubscribe) and favorited works (open / unfavorite). Favorite is separate from like.",
      "Avatars in Settings for players and admins; one image per username shared across player and admin views.",
      "Frame visibility: public (on walls), link only (unlisted — open via /p/... only), or private (owner and staff only).",
      "Persistent storage under DATA_DIR (catalog, players, social, notify, avatars, uploads) for Railway volumes.",
    ],
  },
];
