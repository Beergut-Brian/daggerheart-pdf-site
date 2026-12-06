import type { BookId, Cite, Src } from "./types";

export const BOOK_SLUG: Record<BookId, string> = { core: "core-rulebook", "hope-and-fear": "hope-and-fear" };
/** Book names for the accessible name: "Core rulebook page 46". */
export const BOOK_NAME: Record<BookId, string> = { core: "Core rulebook", "hope-and-fear": "Hope and Fear" };
export const BOOK_LABEL: Record<BookId, string> = { core: "Core", "hope-and-fear": "H&F" };

/** The reader link for a PDF page: /resources/<slug>?p=<pdf>. The pdf page is the printed page + 1. */
export const bookPageHref = (slug: string, pdfPage: number): string => `/resources/${slug}?p=${pdfPage}`;

/** A cite chip for a source: label uses the printed page, the link uses the pdf page. */
export function citeOf(src: Src): Cite {
  const label = BOOK_LABEL[src.book];
  const printed = src.page ?? src.pdf - 1;
  return { label: `${label} p.${printed}`, href: bookPageHref(BOOK_SLUG[src.book], src.pdf), aria: `${BOOK_NAME[src.book]} page ${printed}, opens in a new tab`, title: `${BOOK_NAME[src.book]} page ${printed}` };
}

/** Source of a rule printed on a core page. */
export const core = (page: number): Src => ({ book: "core", page, pdf: page + 1 });
export const hf = (page: number): Src => ({ book: "hope-and-fear", page, pdf: page + 1 });
