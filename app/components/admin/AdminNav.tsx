"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/changelog", label: "Changelog" },
  { href: "/admin/ideas", label: "Ideas board" },
];

export default function AdminNav() {
  const path = usePathname();
  const on = (href: string) => (href === "/admin" ? path === "/admin" : path === href || path.startsWith(href + "/"));
  return (
    <nav className="ad-nav" aria-label="Admin">
      <span className="tag">GM admin</span>
      <ul>
        {LINKS.map((l) => <li key={l.href}><Link href={l.href} aria-current={on(l.href) ? "page" : undefined}>{l.label}</Link></li>)}
        <li><Link href="/changelog">View the changelog</Link></li>
      </ul>
    </nav>
  );
}
