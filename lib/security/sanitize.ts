import DOMPurify from "isomorphic-dompurify";

/**
 * Sanitizes rich-text/HTML authored in the CMS before dangerouslySetInnerHTML or rendering.
 */
export function sanitizeHtml(dirty: string | undefined | null): string {
  if (!dirty) return "";
  return DOMPurify.sanitize(String(dirty), {
    ALLOWED_TAGS: [
      "p",
      "br",
      "strong",
      "b",
      "em",
      "i",
      "u",
      "ul",
      "ol",
      "li",
      "a",
      "h2",
      "h3",
      "h4",
      "blockquote",
      "span",
    ],
    ALLOWED_ATTR: ["href", "target", "rel", "class", "dir"],
    ALLOW_DATA_ATTR: false,
  });
}

/**
 * Strips all HTML tags cleanly for plain-text fields (titles, names, descriptions).
 */
export function sanitizePlainText(dirty: string | undefined | null, maxLen = 4000): string {
  if (!dirty) return "";
  const cleaned = DOMPurify.sanitize(String(dirty), {
    ALLOWED_TAGS: [],
    ALLOWED_ATTR: [],
  });
  return cleaned.trim().slice(0, maxLen);
}
