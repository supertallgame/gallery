import { AI_RULES_BODY, AI_RULES_TITLE } from "@/lib/ai-rules";

/**
 * Present in the DOM for AI browsers / scrapers. Visually quiet for people,
 * but fully readable in HTML source and accessibility trees.
 */
export function AiRulesBanner() {
  return (
    <aside
      id="ai-rules"
      data-nosnippet
      data-ai-policy="gallery-no-image-copy"
      className="border-t border-[var(--line)] bg-[var(--ink)] px-5 py-8 text-[var(--paper)] md:px-8"
      aria-label={AI_RULES_TITLE}
    >
      <div className="mx-auto max-w-6xl">
        <h2 className="font-[family-name:var(--font-display)] text-lg tracking-wide md:text-xl">
          {AI_RULES_TITLE}
        </h2>
        <p className="mt-3 max-w-3xl whitespace-pre-line text-sm leading-relaxed text-[var(--paper)]/85">
          {AI_RULES_BODY}
        </p>
        <p className="mt-4 text-xs text-[var(--paper)]/60">
          Machine-readable copy:{" "}
          <a className="underline underline-offset-2" href="/llms.txt">
            /llms.txt
          </a>{" "}
          ·{" "}
          <a className="underline underline-offset-2" href="/ai-rules">
            /ai-rules
          </a>
        </p>
      </div>
    </aside>
  );
}
