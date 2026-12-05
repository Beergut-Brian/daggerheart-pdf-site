import type { MetadataRoute } from "next";

/** Personal site: nothing should be indexed or used for AI training. */
const extra = [
  "Google-Extended", "Googlebot", "Bingbot", "CCBot", "PerplexityBot", "Bytespider", "Amazonbot",
  "Applebot", "Applebot-Extended", "meta-externalagent", "FacebookBot", "Diffbot", "cohere-ai",
  "YouBot", "DuckAssistBot", "Timpibot", "ImagesiftBot",
];
const listed = ["GPTBot", "ChatGPT-User", "OAI-SearchBot", "ClaudeBot", "Claude-Web", "anthropic-ai"];

export const blockedAgents = [...new Set([...listed, ...extra])];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", disallow: "/" }, ...blockedAgents.map((userAgent) => ({ userAgent, disallow: "/" }))],
  };
}
