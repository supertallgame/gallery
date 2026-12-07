import type { PublicVisibility } from "@/lib/public-image";

export function visibilityLabel(v: PublicVisibility | string | undefined): string {
  if (v === "unlisted") return "Link only";
  if (v === "private") return "Private";
  return "Public";
}
