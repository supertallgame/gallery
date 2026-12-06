/** Known AI / training crawler user-agent fragments (case-insensitive). */
const AI_BOT_FRAGMENTS = [
  "gptbot",
  "chatgpt-user",
  "oai-searchbot",
  "claudebot",
  "anthropic-ai",
  "ccbot",
  "bytespider",
  "amazonbot",
  "applebot-extended",
  "google-extended",
  "googleother",
  "facebookbot",
  "meta-externalagent",
  "meta-externalfetcher",
  "cohere-ai",
  "diffbot",
  "omgili",
  "omgilibot",
  "peer39_crawler",
  "perplexitybot",
  "youbot",
  "img2dataset",
  "ai2bot",
  "webzio-extended",
  "timpibot",
  "nocatchbot",
  "petalbot",
  "semanticbot",
  "iaskspider",
  "kangaroo bot",
  "scrapy",
  "python-requests",
  "python-urllib",
  "aiohttp",
  "httpx",
  "go-http-client",
  "java/",
  "libwww-perl",
  "wget",
  "curl/",
  "dataforseobot",
];

export function isAiOrScraperAgent(userAgent: string | null): boolean {
  if (!userAgent) return true;
  const ua = userAgent.toLowerCase();
  return AI_BOT_FRAGMENTS.some((frag) => ua.includes(frag));
}

export const NO_AI_ROBOTS_HEADER = "noai, noimageai, noindex, nofollow";
