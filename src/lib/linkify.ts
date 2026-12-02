export interface TextSegment {
  type: 'text' | 'link';
  text: string;
  href?: string;
}

// Matches http(s)://... or www.... URLs, stopping before whitespace, quotes, angle brackets, or Bengali dari (।)
const URL_REGEX = /(?:https?:\/\/|www\.)[^\s<>"'`।\u0964\u0965]+/gi;

function trimTrailingPunctuation(raw: string): { url: string; trailing: string } {
  let url = raw;
  let trailing = '';

  while (url.length > 0) {
    const last = url[url.length - 1];
    if ('.,;:!?'.includes(last)) {
      trailing = last + trailing;
      url = url.slice(0, -1);
      continue;
    }
    if (last === ')' || last === ']' || last === '}') {
      const openChar = last === ')' ? '(' : last === ']' ? '[' : '{';
      const opens = (url.match(new RegExp('\\' + openChar, 'g')) || []).length;
      const closes = (url.match(new RegExp('\\' + last, 'g')) || []).length;
      if (closes > opens) {
        trailing = last + trailing;
        url = url.slice(0, -1);
        continue;
      }
    }
    break;
  }

  return { url, trailing };
}

function toSafeHttpHref(rawUrl: string): string | null {
  const candidate = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    if (!parsed.hostname || !parsed.hostname.includes('.')) return null;
    return parsed.href;
  } catch {
    return null;
  }
}

export function splitTextWithLinks(input: string): TextSegment[] {
  const text = String(input || '');
  if (!text) return [];

  const segments: TextSegment[] = [];
  let lastIndex = 0;
  URL_REGEX.lastIndex = 0;

  let match: RegExpExecArray | null;
  while ((match = URL_REGEX.exec(text)) !== null) {
    const matchStart = match.index;
    const rawMatch = match[0];

    if (matchStart > lastIndex) {
      segments.push({ type: 'text', text: text.slice(lastIndex, matchStart) });
    }

    const { url, trailing } = trimTrailingPunctuation(rawMatch);
    const safeHref = url ? toSafeHttpHref(url) : null;

    if (safeHref) {
      segments.push({ type: 'link', text: url, href: safeHref });
      if (trailing) {
        segments.push({ type: 'text', text: trailing });
      }
    } else {
      segments.push({ type: 'text', text: rawMatch });
    }

    lastIndex = matchStart + rawMatch.length;
  }

  if (lastIndex < text.length) {
    segments.push({ type: 'text', text: text.slice(lastIndex) });
  }

  return segments;
}
