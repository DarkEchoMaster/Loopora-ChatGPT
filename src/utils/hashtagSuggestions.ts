const STOP_WORDS = new Set([
  'a', 'about', 'above', 'after', 'again', 'against', 'all', 'almost', 'alone', 'along',
  'already', 'also', 'although', 'always', 'am', 'among', 'an', 'and', 'another', 'any',
  'anybody', 'anyone', 'anything', 'anyway', 'are', 'aren', 'around', 'as', 'at', 'away',
  'back', 'bad', 'be', 'because', 'been', 'before', 'being', 'below', 'best', 'better',
  'between', 'beyond', 'big', 'both', 'but', 'by', 'can', 'cannot', 'cant', 'come',
  'could', 'couldn', 'day', 'days', 'did', 'didn', 'different', 'do', 'does', 'doesn',
  'doing', 'don', 'done', 'down', 'during', 'each', 'early', 'easy', 'else', 'end',
  'enough', 'even', 'ever', 'every', 'everyone', 'everything', 'few', 'find', 'first',
  'for', 'found', 'from', 'full', 'get', 'getting', 'give', 'go', 'going', 'good', 'got',
  'great', 'had', 'has', 'have', 'having', 'he', 'her', 'here', 'hers', 'herself', 'hey',
  'him', 'himself', 'his', 'how', 'however', 'i', 'if', 'im', 'in', 'into', 'is', 'isn',
  'it', 'its', 'itself', 'just', 'keep', 'kind', 'know', 'last', 'late', 'later', 'least',
  'less', 'let', 'like', 'likely', 'little', 'long', 'look', 'looking', 'lot', 'lots',
  'made', 'make', 'making', 'many', 'may', 'maybe', 'me', 'mean', 'might', 'mine', 'more',
  'most', 'mostly', 'much', 'must', 'my', 'myself', 'near', 'need', 'never', 'new',
  'next', 'nice', 'no', 'none', 'nor', 'not', 'nothing', 'now', 'of', 'off', 'often',
  'oh', 'ok', 'okay', 'old', 'on', 'once', 'one', 'only', 'onto', 'or', 'other', 'others',
  'our', 'ours', 'out', 'over', 'own', 'part', 'people', 'perhaps', 'place', 'put',
  'quite', 'rather', 'really', 'right', 'said', 'same', 'saw', 'say', 'saying', 'says',
  'see', 'seem', 'seems', 'seen', 'several', 'she', 'should', 'shouldn', 'show', 'since',
  'small', 'so', 'some', 'somebody', 'someone', 'something', 'sometimes', 'soon', 'still',
  'such', 'sure', 'take', 'taking', 'tell', 'than', 'thank', 'thanks', 'that', 'thats',
  'the', 'their', 'theirs', 'them', 'themselves', 'then', 'there', 'these', 'they',
  'thing', 'things', 'think', 'thinking', 'this', 'those', 'though', 'thought', 'three',
  'through', 'time', 'to', 'today', 'together', 'tomorrow', 'tonight', 'too', 'took',
  'try', 'trying', 'two', 'under', 'until', 'up', 'upon', 'us', 'use', 'used', 'using',
  'very', 'want', 'wanted', 'was', 'wasn', 'way', 'ways', 'we', 'week', 'well', 'went',
  'were', 'weren', 'what', 'when', 'where', 'whether', 'which', 'while', 'who', 'whole',
  'whom', 'whose', 'why', 'will', 'with', 'within', 'without', 'won', 'work', 'working',
  'would', 'wouldn', 'yeah', 'year', 'years', 'yes', 'yesterday', 'yet', 'you', 'your',
  'yours', 'yourself', 'ive', 'youre', 'theyre', 'dont', 'didnt', 'wont', 'cant', 'isnt'
]);

const TOPIC_CLUSTERS: Array<{ keywords: string[]; tags: string[] }> = [
  {
    keywords: ['coffee', 'espresso', 'latte', 'matcha', 'tea', 'cafe', 'roast', 'barista', 'cappuccino'],
    tags: ['CoffeeTime', 'CafeCulture', 'MorningBrew']
  },
  {
    keywords: ['food', 'cook', 'cooking', 'recipe', 'bake', 'baking', 'dinner', 'lunch', 'breakfast', 'brunch', 'pasta', 'bread', 'chef', 'kitchen', 'meal', 'restaurant', 'pizza', 'ramen'],
    tags: ['SlowFood', 'HomeCooking', 'Culinary']
  },
  {
    keywords: ['architecture', 'building', 'facade', 'concrete', 'timber', 'pavilion', 'studio', 'minimalist', 'interior', 'furniture', 'craft', 'woodwork', 'nordic'],
    tags: ['ArchitectureNow', 'NordicCraft', 'SpatialDesign']
  },
  {
    keywords: ['design', 'ui', 'ux', 'figma', 'typography', 'font', 'layout', 'grid', 'palette', 'branding', 'wireframe', 'prototype', 'system'],
    tags: ['DesignSystems', 'Typography', 'ProductDesign']
  },
  {
    keywords: ['code', 'coding', 'react', 'typescript', 'javascript', 'css', 'html', 'api', 'software', 'app', 'web', 'frontend', 'backend', 'bug', 'deploy', 'ship', 'github', 'opensource', 'ai'],
    tags: ['WebDev', 'BuildInPublic', 'SoftwareEngineering']
  },
  {
    keywords: ['photo', 'photos', 'photography', 'camera', 'lens', '35mm', 'film', 'analog', 'portrait', 'sunset', 'sunrise', 'golden', 'shot', 'light', 'shadow', 'street'],
    tags: ['Photography', 'FilmPhotography', 'VisualStorytelling']
  },
  {
    keywords: ['music', 'song', 'album', 'vinyl', 'guitar', 'piano', 'synth', 'audio', 'sound', 'beat', 'track', 'concert', 'playlist', 'podcast'],
    tags: ['SpatialAudio', 'NowPlaying', 'SoundDesign']
  },
  {
    keywords: ['run', 'running', 'hike', 'hiking', 'trail', 'gym', 'workout', 'yoga', 'bike', 'cycling', 'swim', 'fitness', 'marathon', 'walk'],
    tags: ['Fitness', 'TrailTime', 'ActiveLife']
  },
  {
    keywords: ['travel', 'trip', 'flight', 'city', 'mountain', 'beach', 'ocean', 'forest', 'roadtrip', 'train', 'explore', 'weekend', 'island'],
    tags: ['TravelNotes', 'Wanderlust', 'WeekendExplore']
  },
  {
    keywords: ['book', 'books', 'read', 'reading', 'write', 'writing', 'essay', 'journal', 'novel', 'poem', 'notes', 'library'],
    tags: ['ReadingList', 'WritingCommunity', 'FieldNotes']
  },
  {
    keywords: ['art', 'paint', 'painting', 'sketch', 'draw', 'drawing', 'illustration', 'gallery', 'museum', 'ceramic', 'sculpture', 'canvas'],
    tags: ['CreativeProcess', 'Illustration', 'ContemporaryArt']
  },
  {
    keywords: ['startup', 'founder', 'launch', 'product', 'community', 'team', 'feedback', 'roadmap', 'release', 'update'],
    tags: ['ProductLaunch', 'StartupLife', 'CreatorCommunity']
  }
];

function toTagCase(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9]/g, '');
  if (!cleaned) return '';
  if (/^[A-Z0-9]+$/.test(cleaned) && cleaned.length <= 5) {
    return cleaned;
  }
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1).toLowerCase();
}

export function extractHashtagsFromText(text: string): string[] {
  const withoutUrls = text.replace(/(?:https?:\/\/|www\.)\S+/gi, ' ');
  const matches = withoutUrls.match(/#([a-zA-Z0-9_]+)/g) || [];
  return Array.from(new Set(matches.map(m => m.slice(1))));
}

export function suggestHashtagsFromPost(params: {
  content: string;
  pollQuestion?: string;
  pollOptions?: string[];
  hasImages?: boolean;
  trendingTags?: string[];
  maxSuggestions?: number;
}): string[] {
  const {
    content,
    pollQuestion = '',
    pollOptions = [],
    hasImages = false,
    trendingTags = [],
    maxSuggestions = 8
  } = params;

  const combinedText = [content, pollQuestion, ...pollOptions]
    .join(' ')
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/@[a-zA-Z0-9_]+/g, ' ')
    .replace(/#[a-zA-Z0-9_]+/g, ' ')
    .trim();

  if (!combinedText) {
    if (hasImages) {
      return ['Photography', 'VisualStorytelling', 'DailyFrame', 'Snapshot'];
    }
    return [];
  }

  // Tokenize raw words preserving original casing for acronym/proper-noun hints
  const rawTokens = combinedText
    .split(/[^a-zA-Z0-9']+/)
    .map(t => t.replace(/^'+|'+$/g, '').replace(/'/g, ''))
    .filter(Boolean);

  const lowerTokens = rawTokens.map(t => t.toLowerCase());
  const candidates = new Map<string, number>();

  const addCandidate = (tag: string, score: number) => {
    const clean = tag.replace(/[^a-zA-Z0-9_]/g, '');
    if (clean.length < 3 || clean.length > 28 || /^\d+$/.test(clean)) return;
    const existingKey = Array.from(candidates.keys()).find(
      k => k.toLowerCase() === clean.toLowerCase()
    );
    const key = existingKey || clean;
    candidates.set(key, Math.max(candidates.get(key) || 0, score));
  };

  // 1. Phrase / Bigram extraction from adjacent meaningful words
  for (let i = 0; i < rawTokens.length - 1; i++) {
    const w1 = lowerTokens[i];
    const w2 = lowerTokens[i + 1];
    if (
      w1.length >= 3 &&
      w2.length >= 3 &&
      !STOP_WORDS.has(w1) &&
      !STOP_WORDS.has(w2) &&
      w1 !== w2
    ) {
      const compound = `${toTagCase(rawTokens[i])}${toTagCase(rawTokens[i + 1])}`;
      if (compound.length >= 6 && compound.length <= 24) {
        const bothCapitalized =
          /^[A-Z]/.test(rawTokens[i]) && /^[A-Z]/.test(rawTokens[i + 1]);
        addCandidate(compound, bothCapitalized ? 9.5 : 6.5);
      }
    }
  }

  // 2. Frequency-weighted meaningful single keywords from the post text
  const freq = new Map<string, number>();
  for (const lt of lowerTokens) {
    if (lt.length >= 3 && !STOP_WORDS.has(lt) && !/^\d+$/.test(lt)) {
      freq.set(lt, (freq.get(lt) || 0) + 1);
    }
  }

  for (let i = 0; i < rawTokens.length; i++) {
    const raw = rawTokens[i];
    const lower = lowerTokens[i];
    if (lower.length < 3 || STOP_WORDS.has(lower) || /^\d+$/.test(lower)) continue;

    const count = freq.get(lower) || 1;
    const isProperOrAcronym = /^[A-Z][a-zA-Z0-9]+$/.test(raw) || /^[A-Z]{2,5}$/.test(raw);
    const lengthBonus = Math.min(lower.length, 12) * 0.25;
    const score = 5 + (count - 1) * 2 + lengthBonus + (isProperOrAcronym ? 1.8 : 0);

    addCandidate(toTagCase(raw), score);
  }

  // 3. Semantic topic matches derived from keywords present in the text
  const tokenSet = new Set(lowerTokens);
  for (const cluster of TOPIC_CLUSTERS) {
    const matches = cluster.keywords.filter(kw => tokenSet.has(kw));
    if (matches.length > 0) {
      cluster.tags.forEach((tag, idx) => {
        addCandidate(tag, 7.5 + matches.length * 1.4 - idx * 0.6);
      });
    }
  }

  // 4. Boost matching community trending tags if their words overlap with the post text
  for (const trend of trendingTags) {
    const cleanTrend = trend.replace(/^#/, '');
    const trendLower = cleanTrend.toLowerCase();
    const matched = Array.from(tokenSet).some(
      tok => tok.length >= 4 && (trendLower.includes(tok) || tok.includes(trendLower))
    );
    if (matched) {
      addCandidate(cleanTrend, 8.8);
    }
  }

  // 5. If poll is present, add CommunityPoll if text exists
  if (pollQuestion.trim().length > 0) {
    addCandidate('CommunityPoll', 6.0);
  }

  return Array.from(candidates.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, maxSuggestions)
    .map(([tag]) => tag);
}

export function toggleHashtagInText(
  text: string,
  tag: string,
  maxChars: number = 400
): string {
  const cleanTag = tag.replace(/^#/, '');
  const escaped = cleanTag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const existingRegex = new RegExp(`(^|\\s)#${escaped}(?=\\s|$)`, 'i');

  if (existingRegex.test(text)) {
    return text
      .replace(new RegExp(`(^|\\s)#${escaped}(?=\\s|$)`, 'ig'), '$1')
      .replace(/[ \t]{2,}/g, ' ')
      .replace(/ +\n/g, '\n')
      .trimEnd();
  }

  const addition = `#${cleanTag}`;
  const needsSpace = text.length > 0 && !/\s$/.test(text);
  const appended = `${text}${needsSpace ? ' ' : ''}${addition}`;
  if (appended.length > maxChars) {
    return text;
  }
  return appended;
}
