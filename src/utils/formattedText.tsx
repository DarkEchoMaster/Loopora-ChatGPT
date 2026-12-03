import React from 'react';

const COMMON_TLDS = new Set([
  'com', 'org', 'net', 'io', 'dev', 'app', 'co', 'ai', 'edu', 'gov', 'me', 'xyz',
  'info', 'fm', 'tv', 'gg', 'uk', 'ca', 'de', 'fr', 'jp', 'au', 'in', 'us', 'eu',
  'tech', 'design', 'studio', 'news', 'blog', 'shop', 'store', 'online', 'site',
  'cloud', 'so', 'to', 'ly', 'cc', 'sh', 'art', 'club', 'live', 'media', 'pro',
  'space', 'world', 'work', 'wiki', 'social', 'network', 'page', 'link', 'bio'
]);

const URL_CANDIDATE_REGEX = /((?:https?:\/\/|www\.)[^\s<]+|(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,24}(?:\/[^\s<]*)?)/gi;

const TOKEN_PATTERN = /((?:https?:\/\/|www\.)[^\s<]+|(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,24}(?:\/[^\s<]*)?|#[a-zA-Z0-9_]+|@[a-zA-Z0-9_]+)/gi;

export function normalizeSafeHttpUrl(rawCandidate: string): { displayUrl: string; href: string; trailing: string } | null {
  let clean = rawCandidate;
  let trailing = '';

  while (clean.length > 0) {
    const last = clean[clean.length - 1];
    if (/[.,!?;:'"<>]/.test(last)) {
      trailing = last + trailing;
      clean = clean.slice(0, -1);
    } else if (last === ')' || last === ']' || last === '}') {
      const openChar = last === ')' ? '(' : last === ']' ? '[' : '{';
      const opens = (clean.match(new RegExp(`\\${openChar}`, 'g')) || []).length;
      const closes = (clean.match(new RegExp(`\\${last}`, 'g')) || []).length;
      if (closes > opens) {
        trailing = last + trailing;
        clean = clean.slice(0, -1);
      } else {
        break;
      }
    } else {
      break;
    }
  }

  if (!clean) return null;

  const hasExplicitScheme = /^https?:\/\//i.test(clean);
  const hasWww = /^www\./i.test(clean);

  if (!hasExplicitScheme && !hasWww) {
    const hostPart = clean.split('/')[0].split('?')[0].split('#')[0];
    const labels = hostPart.split('.');
    if (labels.length < 2) return null;
    const tld = labels[labels.length - 1].toLowerCase();
    if (!COMMON_TLDS.has(tld)) return null;
  }

  const candidateHref = hasExplicitScheme ? clean : `https://${clean}`;

  try {
    const parsed = new URL(candidateHref);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    if (!parsed.hostname || !parsed.hostname.includes('.')) {
      return null;
    }
    return {
      displayUrl: clean,
      href: parsed.toString(),
      trailing
    };
  } catch {
    return null;
  }
}

export function stripUrlsFromText(text: string): string {
  return text.replace(URL_CANDIDATE_REGEX, (match) => {
    return normalizeSafeHttpUrl(match) ? ' ' : match;
  });
}

export function extractPostHashtags(text: string): string[] {
  const withoutUrls = stripUrlsFromText(text);
  const matches = withoutUrls.match(/#[a-zA-Z0-9_]+/g) || [];
  return Array.from(new Set(matches.map(t => t.slice(1))));
}

interface FormattedTextProps {
  text: string;
  onHashtagClick?: (tag: string) => void;
  onMentionClick?: (handle: string) => void;
}

export const FormattedText: React.FC<FormattedTextProps> = ({
  text,
  onHashtagClick,
  onMentionClick
}) => {
  if (!text) return null;

  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  const regex = new RegExp(TOKEN_PATTERN.source, 'gi');
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = regex.exec(text)) !== null) {
    const start = match.index;
    const token = match[0];

    // Avoid matching hashtags/mentions directly attached inside an email or identifier word
    if ((token.startsWith('#') || token.startsWith('@')) && start > 0) {
      const prevChar = text[start - 1];
      if (/[a-zA-Z0-9_/.]/.test(prevChar)) {
        continue;
      }
    }

    if (start > lastIndex) {
      nodes.push(text.slice(lastIndex, start));
    }

    if (token.startsWith('#') && token.length > 1) {
      const cleanTag = token.slice(1);
      nodes.push(
        <span
          key={`tag_${keyIdx++}`}
          onClick={(e) => {
            if (onHashtagClick) {
              e.stopPropagation();
              onHashtagClick(cleanTag);
            }
          }}
          className="text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer font-medium"
        >
          {token}
        </span>
      );
    } else if (token.startsWith('@') && token.length > 1) {
      const cleanHandle = token.slice(1);
      nodes.push(
        <span
          key={`mention_${keyIdx++}`}
          onClick={(e) => {
            if (onMentionClick) {
              e.stopPropagation();
              onMentionClick(cleanHandle);
            }
          }}
          className="text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer font-medium"
        >
          {token}
        </span>
      );
    } else {
      const normalized = normalizeSafeHttpUrl(token);
      if (normalized) {
        nodes.push(
          <React.Fragment key={`url_${keyIdx++}`}>
            <a
              href={normalized.href}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="text-emerald-600 dark:text-emerald-400 underline decoration-emerald-500/40 underline-offset-2 hover:decoration-emerald-500 font-medium break-all"
            >
              {normalized.displayUrl}
            </a>
            {normalized.trailing}
          </React.Fragment>
        );
      } else {
        nodes.push(token);
      }
    }

    lastIndex = start + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return <>{nodes}</>;
};
