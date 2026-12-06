import { FrameDetail } from "@/components/frame-detail";

export default async function FramePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ comment?: string | string[] }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const raw = sp.comment;
  const focusCommentId =
    typeof raw === "string" && raw.trim()
      ? raw.trim()
      : Array.isArray(raw) && typeof raw[0] === "string"
        ? raw[0].trim()
        : null;

  return <FrameDetail id={id} focusCommentId={focusCommentId || null} />;
}
