type Props = {
  filled?: boolean;
  className?: string;
};

/** Simple thumbs-up mark for likes (frames + comments). */
export function ThumbIcon({ filled = false, className = "h-4 w-4" }: Props) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M14.5 9V5.5A2.5 2.5 0 0 0 12 3l-3.2 6.4H5.8A1.8 1.8 0 0 0 4 11.2v6a1.8 1.8 0 0 0 1.8 1.8h9.55a2 2 0 0 0 1.95-1.55l1.5-6A2 2 0 0 0 16.85 9H14.5z" />
      <path d="M8.8 9.4V19" />
    </svg>
  );
}
