/** Navy badge for admin-wall frames shown on a player wall / mixed lists. */
export function AdminMadeTag({ className = "" }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center rounded-sm bg-[#001f4d] px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.14em] text-[#e8eef8] ${className}`.trim()}
    >
      Made by admin
    </span>
  );
}
