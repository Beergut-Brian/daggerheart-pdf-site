import { afterEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import SiteNav from "../../app/components/SiteNav";
import { books } from "../../app/books";

vi.mock("next/navigation", () => ({ usePathname: () => "/resources" }));

afterEach(() => vi.unstubAllEnvs());

describe("SiteNav", () => {
  it("lists the books only in the Resources dropdown, not in the bar", () => {
    const html = renderToStaticMarkup(createElement(SiteNav, { current: "resources" }));
    for (const b of books) expect(html).toContain(`href="/resources/${b.slug}"`);
    const bar = html.slice(0, html.indexOf('<ul id="nav-books-menu"'));
    for (const b of books) expect(bar).not.toContain(`/resources/${b.slug}`);
    expect(html).not.toContain("nav-divider");
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain('aria-controls="nav-books-menu"');
    expect(html).toContain('aria-current="page"');
  });

  it("draws no account circle with accounts off, and a sign-in icon with the current path when on", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "");
    expect(renderToStaticMarkup(createElement(SiteNav))).not.toContain("nav-account");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:1");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_x");
    const on = renderToStaticMarkup(createElement(SiteNav));
    expect(on).toContain('aria-label="Sign in"');
    expect(on).toContain('href="/signin?next=%2Fresources"');
  });

  it("keeps /changelog, /ideas and /admin out of the menu", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:1");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_x");
    const html = renderToStaticMarkup(createElement(SiteNav));
    for (const p of ["/changelog", "/ideas", "/admin"]) expect(html).not.toContain(`href="${p}`);
  });
});
