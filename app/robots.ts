import type { MetadataRoute } from "next";

/**
 * Personal site: nothing should be indexed or used for AI training.
 * Googlebot and Bingbot may crawl for now (Kaden, Dec 4): Google already indexed pages, and a crawler blocked here
 * never sees the noindex header and tag, so the pages would stay in results. Switch them to Disallow once
 * a site: search shows nothing (card daggerheart-noindex).
 */
export const recrawlAgents = ["Googlebot", "Bingbot"];
const extra = [
  "Google-Extended", "CCBot", "PerplexityBot", "Bytespider", "Amazonbot",
  "Applebot", "Applebot-Extended", "meta-externalagent", "FacebookBot", "Diffbot", "cohere-ai",
  "YouBot", "DuckAssistBot", "Timpibot", "ImagesiftBot",
];
const listed = ["GPTBot", "ChatGPT-User", "OAI-SearchBot", "ClaudeBot", "Claude-Web", "anthropic-ai"];

export const blockedAgents = [...new Set([...listed, ...extra])];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", disallow: "/" },
      ...recrawlAgents.map((userAgent) => ({ userAgent, allow: "/" })),
      ...blockedAgents.map((userAgent) => ({ userAgent, disallow: "/" })),
    ],
  };
}
