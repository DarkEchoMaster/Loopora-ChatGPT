// Client-side profanity detection and censoring helpers for loopora groups.

const EXACT_BAD_WORDS = new Set([
  'anal',
  'anus',
  'arse',
  'arsehole',
  'ass',
  'asses',
  'asshat',
  'asshole',
  'assholes',
  'bastard',
  'bastards',
  'bitch',
  'bitches',
  'bitching',
  'bitchy',
  'blowjob',
  'bollocks',
  'boner',
  'boob',
  'boobs',
  'bullshit',
  'buttplug',
  'clit',
  'clitoris',
  'cock',
  'cocks',
  'cocksucker',
  'coon',
  'crap',
  'cum',
  'cumming',
  'cunt',
  'cunts',
  'damn',
  'dick',
  'dickhead',
  'dicks',
  'dildo',
  'dipshit',
  'douche',
  'douchebag',
  'dumbass',
  'dyke',
  'fag',
  'faggot',
  'faggots',
  'fags',
  'fuck',
  'fucked',
  'fucker',
  'fuckers',
  'fucking',
  'fucks',
  'fuckwit',
  'goddamn',
  'handjob',
  'hell',
  'hentai',
  'hoe',
  'hoes',
  'homo',
  'horny',
  'jackass',
  'jerkoff',
  'jizz',
  'kike',
  'kikes',
  'kunt',
  'milf',
  'motherfucker',
  'motherfucking',
  'muff',
  'nigga',
  'niggas',
  'nigger',
  'niggers',
  'nutsack',
  'orgasm',
  'paki',
  'pecker',
  'penis',
  'piss',
  'pissed',
  'pissing',
  'porn',
  'porno',
  'pornography',
  'prick',
  'pricks',
  'pussies',
  'pussy',
  'rape',
  'raped',
  'rapist',
  'retard',
  'retarded',
  'retards',
  'rimjob',
  'scrotum',
  'semen',
  'sex',
  'shit',
  'shithead',
  'shits',
  'shitting',
  'shitty',
  'skank',
  'slut',
  'sluts',
  'slutty',
  'spic',
  'spics',
  'spunk',
  'tit',
  'tits',
  'titties',
  'tranny',
  'twat',
  'vagina',
  'vulva',
  'wank',
  'wanker',
  'wetback',
  'whore',
  'whores'
]);

// Unambiguous stems checked as substrings inside longer tokens
const UNAMBIGUOUS_STEMS = [
  'asshole',
  'bastard',
  'bitch',
  'bullshit',
  'cocksuck',
  'cunt',
  'dickhead',
  'dipshit',
  'douchebag',
  'dumbass',
  'faggot',
  'fuck',
  'jackass',
  'motherfuck',
  'nigg',
  'shithead',
  'slut',
  'whore'
];

const LEET_MAP: Record<string, string> = {
  '0': 'o',
  '1': 'i',
  '!': 'i',
  '3': 'e',
  '4': 'a',
  '@': 'a',
  '$': 's',
  '5': 's',
  '7': 't',
  '+': 't'
};

function normalizeLeet(token: string): string {
  return token
    .toLowerCase()
    .split('')
    .map(ch => LEET_MAP[ch] ?? ch)
    .join('')
    .replace(/[^a-z]/g, '');
}

function collapseRepeats(word: string): string[] {
  // Produce both 2-char collapsed ("fuuuck" -> "fuuck") and 1-char collapsed ("fuuuck" -> "fuck")
  const maxTwo = word.replace(/(.)\1{2,}/g, '$1$1');
  const maxOne = word.replace(/(.)\1+/g, '$1');
  return maxTwo === maxOne ? [maxOne] : [maxTwo, maxOne];
}

export function isBadWordToken(rawToken: string): boolean {
  // Tokens already censored with asterisks should not trigger again
  if (!rawToken || rawToken.includes('*')) return false;

  const lowerAlphaOnly = rawToken.toLowerCase().replace(/[^a-z]/g, '');
  const leetNorm = normalizeLeet(rawToken);
  const candidates = new Set<string>();

  for (const base of [lowerAlphaOnly, leetNorm]) {
    if (!base || base.length < 2) continue;
    candidates.add(base);
    for (const collapsed of collapseRepeats(base)) {
      candidates.add(collapsed);
    }
  }

  for (const candidate of candidates) {
    if (EXACT_BAD_WORDS.has(candidate)) {
      return true;
    }
    if (UNAMBIGUOUS_STEMS.some(stem => candidate.includes(stem))) {
      return true;
    }
  }

  return false;
}

function maskToken(token: string): string {
  const match = token.match(/^([^a-zA-Z0-9@$!+]*)([a-zA-Z0-9@$!+]+)([^a-zA-Z0-9@$!+]*)$/);
  if (!match) {
    return '*'.repeat(Math.max(3, token.length));
  }
  const [, prefix, core, suffix] = match;
  if (core.length <= 2) {
    return `${prefix}${'*'.repeat(core.length)}${suffix}`;
  }
  return `${prefix}${core[0]}${'*'.repeat(core.length - 1)}${suffix}`;
}

// Detects spaced or dot/dash-separated single-character evasions like "f u c k" or "s.h.i.t"
const SPACED_EVASION_REGEX = /\b[a-zA-Z0-9@$!+](?:[\s._-]+[a-zA-Z0-9@$!+]){2,}\b/g;
const WORD_OR_TOKEN_REGEX = /[a-zA-Z0-9@$!+']+/g;

export function findBadWords(text: string): string[] {
  if (!text) return [];
  const found = new Set<string>();

  const spacedMatches = text.match(SPACED_EVASION_REGEX) || [];
  for (const span of spacedMatches) {
    const joined = span.replace(/[\s._-]+/g, '');
    if (isBadWordToken(joined)) {
      found.add(span);
    }
  }

  const tokens = text.match(WORD_OR_TOKEN_REGEX) || [];
  for (const token of tokens) {
    if (isBadWordToken(token)) {
      found.add(token);
    }
  }

  return Array.from(found);
}

export function censorText(text: string): string {
  if (!text) return text;

  let result = text.replace(SPACED_EVASION_REGEX, (span) => {
    const joined = span.replace(/[\s._-]+/g, '');
    if (isBadWordToken(joined)) {
      const compact = joined.replace(/[^a-zA-Z0-9]/g, '');
      return compact.length > 0 ? `${compact[0]}${'*'.repeat(Math.max(3, compact.length - 1))}` : '****';
    }
    return span;
  });

  result = result.replace(WORD_OR_TOKEN_REGEX, (token) => {
    return isBadWordToken(token) ? maskToken(token) : token;
  });

  return result;
}

export interface GroupModerationResult {
  isClean: boolean;
  nameViolations: string[];
  tagViolations: string[];
  descriptionViolations: string[];
  firstError: string | null;
}

export function checkGroupModeration(params: {
  name: string;
  tag?: string;
  description?: string;
}): GroupModerationResult {
  const nameViolations = findBadWords(params.name || '');
  const tagViolations = findBadWords(params.tag || '');
  const descriptionViolations = findBadWords(params.description || '');

  let firstError: string | null = null;
  if (nameViolations.length > 0) {
    firstError = 'Group name contains restricted language. Revise or censor it before continuing.';
  } else if (tagViolations.length > 0) {
    firstError = 'Topic hashtag contains restricted language. Choose a respectful tag.';
  } else if (descriptionViolations.length > 0) {
    firstError = 'Group description contains restricted language. Revise or censor it before continuing.';
  }

  return {
    isClean:
      nameViolations.length === 0 &&
      tagViolations.length === 0 &&
      descriptionViolations.length === 0,
    nameViolations,
    tagViolations,
    descriptionViolations,
    firstError
  };
}
