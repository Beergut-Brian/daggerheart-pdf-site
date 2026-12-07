import { afterEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import SiteNav, { NAV_FEEDBACK_LABEL } from "../../app/components/SiteNav";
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

  it("draws no account circle with accounts off, and a closed menu button when on", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "");
    expect(renderToStaticMarkup(createElement(SiteNav))).not.toContain("nav-account");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:1");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_x");
    const on = renderToStaticMarkup(createElement(SiteNav));
    // Changed on purpose (FB5): the circle is a button that opens a menu (Sign in is inside it, drawn when it opens).
    expect(on).toContain('aria-label="Account menu"');
    expect(on).toContain('aria-expanded="false"');
    expect(on).toContain('aria-controls="nav-account-menu"');
    expect(on).not.toContain("/signin");
  });

  // Changed on purpose (FB4): the Workshop tab now carries /changelog, /ideas/roadmap and /ideas. /admin stays out.
  it("has a Workshop tab with Changelog, Roadmap and Ideas Board, and keeps /admin out", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:1");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_x");
    const html = renderToStaticMarkup(createElement(SiteNav));
    expect(NAV_FEEDBACK_LABEL).toBe("Workshop");
    expect(html).toContain(`<a href="/ideas">${NAV_FEEDBACK_LABEL}</a>`);
    expect(html).toContain('aria-controls="nav-workshop-menu"');
    const menu = html.slice(html.indexOf('<ul id="nav-workshop-menu"'));
    for (const [href, label] of [["/changelog", "Changelog"], ["/ideas/roadmap", "Roadmap"], ["/ideas", "Ideas Board"]]) expect(menu).toContain(`href="${href}">${label}</a>`);
    expect(html).not.toContain('href="/admin');
  });

  it("marks the current Workshop page and the tab", () => {
    const html = renderToStaticMarkup(createElement(SiteNav, { current: "roadmap" }));
    expect(html).toContain('<a aria-current="page" href="/ideas/roadmap">Roadmap</a>');
    expect(html).toContain('<a aria-current="page" href="/ideas">Workshop</a>');
    expect(html).not.toContain('<a aria-current="page" href="/changelog"');
  });
});
