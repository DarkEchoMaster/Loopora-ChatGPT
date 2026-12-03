import { Post, User, Comment, Conversation } from '../types';

export interface RankedPostResult {
  post: Post;
  score: number;
  reason?: string;
}

export interface LocalFriendMatch {
  user: User;
  distanceKm?: number;
  matchedArea?: string;
  isLocalMatch: boolean;
  score: number;
  reason: string;
}

export interface PeopleYouMayKnowMatch {
  user: User;
  score: number;
  reasons: string[];
  primaryReason: string;
  matchType: 'phone' | 'local' | 'network' | 'interest';
  isExactPhoneMatch: boolean;
}

export const normalizePhone = (raw?: string): string => {
  if (!raw) return '';
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  // Normalize 11-digit NANP numbers starting with 1 to 10 digits
  if (digits.length === 11 && digits.startsWith('1')) {
    return digits.slice(1);
  }
  return digits;
};

export const extractAreaCode = (normalizedDigits: string): string => {
  if (normalizedDigits.length >= 10) {
    return normalizedDigits.slice(0, 3);
  }
  return '';
};

export const parsePhoneNumbersList = (input: string): string[] => {
  if (!input.trim()) return [];
  return input
    .split(/[\n,;]+/)
    .map(part => normalizePhone(part))
    .filter(digits => digits.length >= 4);
};

export const haversineDistanceKm = (
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number => {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
};

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'your', 'about', 'have',
  'area', 'city', 'state', 'country', 'near', 'into', 'just', 'more', 'some'
]);

export const tokenizeText = (value?: string): string[] => {
  if (!value) return [];
  return value
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(token => token.length >= 3 && !STOP_WORDS.has(token));
};

export const tokenizeLocation = (location?: string): string[] => {
  if (!location) return [];
  return location
    .toLowerCase()
    .split(/[,\s/|-]+/)
    .map(t => t.trim())
    .filter(t => t.length >= 2);
};

const getPostTimestampMs = (post: Post): number => {
  const parts = post.id.split('_');
  const parsed = Number(parts[1]);
  if (Number.isFinite(parsed) && parsed > 1_000_000_000_000) {
    return parsed;
  }
  return Date.now() - 3 * 60 * 60 * 1000;
};

const getUserLocationMatch = (
  userA: { location?: string; coordinates?: { lat: number; lng: number }; phoneNumber?: string },
  userB: User
): { matched: boolean; distanceKm?: number; sharedLocationTokens: string[]; sameAreaCode: boolean } => {
  let distanceKm: number | undefined;
  if (userA.coordinates && userB.coordinates) {
    distanceKm = haversineDistanceKm(userA.coordinates, userB.coordinates);
  }

  const tokensA = tokenizeLocation(userA.location);
  const tokensB = tokenizeLocation(userB.location);
  const sharedLocationTokens = tokensA.filter(t => tokensB.includes(t));

  const phoneA = normalizePhone(userA.phoneNumber);
  const phoneB = normalizePhone(userB.phoneNumber);
  const areaA = extractAreaCode(phoneA);
  const areaB = extractAreaCode(phoneB);
  const sameAreaCode = Boolean(areaA && areaB && areaA === areaB);

  const matched =
    (typeof distanceKm === 'number' && distanceKm <= 120) ||
    sharedLocationTokens.length > 0 ||
    sameAreaCode;

  return { matched, distanceKm, sharedLocationTokens, sameAreaCode };
};

export const rankForYouPosts = (params: {
  posts: Post[];
  currentUser: User | null;
  allUsers: User[];
  followingIds: string[];
  comments: Record<string, Comment[]>;
  conversations: Conversation[];
  contactNumbers?: string[];
}): RankedPostResult[] => {
  const {
    posts,
    currentUser,
    allUsers,
    followingIds,
    comments,
    conversations,
    contactNumbers = []
  } = params;

  if (posts.length === 0) return [];

  const now = Date.now();
  const userById = new Map<string, User>(allUsers.map(u => [u.id, u]));

  // Build user interest profile from tags & keywords in liked, bookmarked, reposted, and commented posts
  const tagWeights = new Map<string, number>();
  const keywordWeights = new Map<string, number>();
  const authorAffinity = new Map<string, number>();

  if (currentUser) {
    for (const token of tokenizeText(currentUser.bio)) {
      keywordWeights.set(token, (keywordWeights.get(token) || 0) + 0.8);
    }
  }

  for (const conv of conversations) {
    if (conv.messages.length > 0) {
      authorAffinity.set(conv.participant.id, (authorAffinity.get(conv.participant.id) || 0) + 2.5);
    }
  }

  const userEngagedPostIds = new Set<string>();
  for (const post of posts) {
    const postComments = comments[post.id] || [];
    const userCommented = !!currentUser && postComments.some(c => c.author.id === currentUser.id);
    const interactionWeight =
      (post.likedByCurrentUser ? 1.5 : 0) +
      (post.bookmarkedByCurrentUser ? 2.0 : 0) +
      (post.repostedByCurrentUser ? 2.2 : 0) +
      (userCommented ? 2.4 : 0);

    if (interactionWeight > 0) {
      userEngagedPostIds.add(post.id);
      authorAffinity.set(post.author.id, (authorAffinity.get(post.author.id) || 0) + interactionWeight);
      for (const tag of post.tags || []) {
        const cleanTag = tag.toLowerCase();
        tagWeights.set(cleanTag, (tagWeights.get(cleanTag) || 0) + interactionWeight);
      }
      for (const kw of tokenizeText(post.content)) {
        keywordWeights.set(kw, (keywordWeights.get(kw) || 0) + interactionWeight * 0.35);
      }
    }
  }

  // Boost authors who participate in the same comment threads as the current user
  for (const postId of userEngagedPostIds) {
    const thread = comments[postId] || [];
    for (const c of thread) {
      if (!currentUser || c.author.id !== currentUser.id) {
        authorAffinity.set(c.author.id, (authorAffinity.get(c.author.id) || 0) + 1.4);
      }
    }
  }

  const normalizedContacts = new Set(
    contactNumbers.map(n => normalizePhone(n)).filter(n => n.length >= 4)
  );
  const currentAreaCode = currentUser ? extractAreaCode(normalizePhone(currentUser.phoneNumber)) : '';
  const currentEmail = (currentUser as (User & { email?: string }) | null)?.email || '';
  const currentDomain = currentEmail.includes('@') ? currentEmail.split('@')[1].toLowerCase() : '';
  const PUBLIC_EMAIL_DOMAINS = new Set(['gmail.com', 'yahoo.com', 'outlook.com', 'hotmail.com', 'icloud.com']);

  const scoredRaw = posts.map(post => {
    const author = userById.get(post.author.id) || post.author;
    const postTs = getPostTimestampMs(post);
    const ageHours = Math.max(0, (now - postTs) / (1000 * 60 * 60));

    // 1. Exponential recency decay (half-life ~18h)
    const recencyScore = Math.exp(-ageHours / 18) * 10;

    // 2. Engagement velocity
    const liveCommentsCount = Math.max(post.commentsCount, (comments[post.id] || []).length);
    const pollVotes = post.poll?.totalVotes || 0;
    const rawEngagement =
      post.likesCount * 1.0 +
      liveCommentsCount * 2.2 +
      post.repostsCount * 2.6 +
      post.bookmarksCount * 2.0 +
      pollVotes * 1.4;
    const engagementScore = Math.log1p(rawEngagement) * 2.4 * Math.exp(-ageHours / 96);

    // 3. Social graph, contact numbers & local area affinity
    let graphScore = 0;
    let reason: string | undefined;

    const isFollowing = followingIds.includes(author.id);
    const isSelf = !!currentUser && author.id === currentUser.id;
    const affinity = authorAffinity.get(author.id) || 0;

    if (isFollowing) {
      graphScore += 3.8;
      reason = 'Following';
    }
    if (affinity > 0 && !isSelf) {
      graphScore += Math.min(4.5, affinity * 0.9);
      if (!reason) reason = 'From people you interact with';
    }

    const authorPhone = normalizePhone(author.phoneNumber);
    if (authorPhone && normalizedContacts.has(authorPhone)) {
      graphScore += 4.2;
      reason = 'From your contacts';
    } else if (currentAreaCode && extractAreaCode(authorPhone) === currentAreaCode) {
      graphScore += 2.2;
      if (!reason) reason = 'Local area';
    }

    const authorEmail = (author as User & { email?: string }).email;
    if (
      currentDomain &&
      !PUBLIC_EMAIL_DOMAINS.has(currentDomain) &&
      authorEmail?.toLowerCase().endsWith(`@${currentDomain}`)
    ) {
      graphScore += 2.0;
      if (!reason) reason = 'People you may know';
    }

    if (currentUser && !isSelf) {
      const locMatch = getUserLocationMatch(currentUser, author);
      if (locMatch.matched) {
        graphScore += typeof locMatch.distanceKm === 'number' && locMatch.distanceKm <= 50 ? 3.2 : 2.4;
        if (!reason) reason = 'Near your area';
      }
    }

    // 4. Topic & hashtag interest score
    let topicScore = 0;
    let matchedTag: string | undefined;
    for (const tag of post.tags || []) {
      const w = tagWeights.get(tag.toLowerCase()) || 0;
      if (w > 0) {
        topicScore += Math.min(3.5, w * 1.1);
        if (!matchedTag) matchedTag = tag;
      }
    }
    for (const kw of tokenizeText(post.content)) {
      const w = keywordWeights.get(kw) || 0;
      if (w > 0) {
        topicScore += Math.min(1.5, w * 0.45);
      }
    }
    if (topicScore > 1.2 && !reason) {
      reason = matchedTag ? `Because you engage with #${matchedTag}` : 'Matches your interests';
    }

    // 5. Discovery boost for fresh posts from new/unfollowed creators matching local, contact, or interest signals
    const isFreshPost = ageHours <= 24;
    const hasRelevantSignal = graphScore > 0 || topicScore > 0.6;
    const discoveryBoost =
      !isFollowing && !isSelf && isFreshPost && hasRelevantSignal ? 1.8 : 0;

    // 6. Content richness boost
    const richnessScore =
      (post.images && post.images.length > 0 ? 1.1 : 0) +
      (post.poll ? 0.9 : 0) +
      (post.content.length > 60 ? 0.4 : 0);

    if (!reason && rawEngagement >= 5) {
      reason = 'Trending on Loopora';
    }

    const baseScore =
      recencyScore + engagementScore + graphScore + topicScore + discoveryBoost + richnessScore;

    return {
      post,
      baseScore,
      reason,
      authorId: author.id
    };
  });

  // 6. Author diversity re-ranking pass (prevents one author from taking consecutive top slots)
  const remaining = [...scoredRaw].sort((a, b) => b.baseScore - a.baseScore);
  const ranked: RankedPostResult[] = [];
  const authorCounts = new Map<string, number>();

  while (remaining.length > 0) {
    let bestIdx = 0;
    let bestAdjusted = -Infinity;
    const prevAuthorId = ranked.length > 0 ? ranked[ranked.length - 1].post.author.id : null;

    const windowSize = Math.min(remaining.length, 15);
    for (let i = 0; i < windowSize; i++) {
      const item = remaining[i];
      const priorCount = authorCounts.get(item.authorId) || 0;
      const consecutivePenalty = item.authorId === prevAuthorId ? 3.5 : 0;
      const adjusted = item.baseScore - priorCount * 2.0 - consecutivePenalty;
      if (adjusted > bestAdjusted) {
        bestAdjusted = adjusted;
        bestIdx = i;
      }
    }

    const [picked] = remaining.splice(bestIdx, 1);
    authorCounts.set(picked.authorId, (authorCounts.get(picked.authorId) || 0) + 1);
    ranked.push({
      post: picked.post,
      score: Number(bestAdjusted.toFixed(2)),
      reason: picked.reason
    });
  }

  return ranked;
};

export const findLocalFriends = (params: {
  currentUser: User | null;
  allUsers: User[];
  locationQuery?: string;
  customCoordinates?: { lat: number; lng: number } | null;
}): LocalFriendMatch[] => {
  const { currentUser, allUsers, locationQuery = '', customCoordinates = null } = params;
  const referenceCoords = customCoordinates || currentUser?.coordinates;
  const referenceLocation = locationQuery.trim() || currentUser?.location || '';
  const refTokens = tokenizeLocation(referenceLocation);
  const refAreaCode = currentUser ? extractAreaCode(normalizePhone(currentUser.phoneNumber)) : '';

  const candidates = allUsers.filter(u => !currentUser || u.id !== currentUser.id);

  return candidates
    .map((user): LocalFriendMatch => {
      let distanceKm: number | undefined;
      if (referenceCoords && user.coordinates) {
        distanceKm = haversineDistanceKm(referenceCoords, user.coordinates);
      }

      const userTokens = tokenizeLocation(user.location);
      const sharedTokens = refTokens.filter(t => userTokens.includes(t));
      const queryMatch =
        locationQuery.trim().length > 0 &&
        Boolean(user.location?.toLowerCase().includes(locationQuery.trim().toLowerCase()));

      const userAreaCode = extractAreaCode(normalizePhone(user.phoneNumber));
      const sameAreaCode = Boolean(refAreaCode && userAreaCode && refAreaCode === userAreaCode);

      let score = 0;
      let reason = user.location ? `Based in ${user.location}` : 'Active on Loopora';
      let isLocalMatch = false;

      if (typeof distanceKm === 'number') {
        if (distanceKm <= 25) {
          score += 95;
          isLocalMatch = true;
          reason = `${Math.max(1, Math.round(distanceKm))} km away`;
        } else if (distanceKm <= 100) {
          score += 72;
          isLocalMatch = true;
          reason = `${Math.round(distanceKm)} km from your area`;
        } else {
          score += Math.max(5, 35 - distanceKm / 100);
        }
      }

      if (queryMatch) {
        score += 80;
        isLocalMatch = true;
        reason = `In ${user.location}`;
      } else if (sharedTokens.length > 0) {
        score += 55 + sharedTokens.length * 15;
        isLocalMatch = true;
        reason = `Local to ${user.location}`;
      }

      if (sameAreaCode) {
        score += 32;
        isLocalMatch = true;
        if (!queryMatch && sharedTokens.length === 0 && typeof distanceKm !== 'number') {
          reason = `Same area code (${userAreaCode})`;
        }
      }

      return {
        user,
        distanceKm,
        matchedArea: user.location,
        isLocalMatch,
        score,
        reason
      };
    })
    .sort((a, b) => {
      if (a.isLocalMatch !== b.isLocalMatch) return a.isLocalMatch ? -1 : 1;
      return b.score - a.score;
    });
};

export const findPeopleYouMayKnow = (params: {
  currentUser: User | null;
  allUsers: (User & { email?: string })[];
  posts: Post[];
  comments: Record<string, Comment[]>;
  conversations: Conversation[];
  followingIds: string[];
  lookupQuery?: string;
  savedContactNumbers?: string[];
}): PeopleYouMayKnowMatch[] => {
  const {
    currentUser,
    allUsers,
    posts,
    comments,
    conversations,
    followingIds,
    lookupQuery = '',
    savedContactNumbers = []
  } = params;

  const trimmedQuery = lookupQuery.trim();
  const parsedQueryNumbers = parsePhoneNumbersList(trimmedQuery);
  const singleNormalizedQuery = normalizePhone(trimmedQuery);
  const queryIsPhoneLike =
    singleNormalizedQuery.length >= 4 && /^[\d\s()+\-.,;]+$/.test(trimmedQuery);
  const textQuery = trimmedQuery.toLowerCase().replace(/^@/, '');

  const normalizedSavedNumbers = new Set(
    savedContactNumbers.map(n => normalizePhone(n)).filter(n => n.length >= 4)
  );
  const currentPhone = currentUser ? normalizePhone(currentUser.phoneNumber) : '';
  const currentAreaCode = extractAreaCode(currentPhone);

  // Track user's interaction footprint across posts & comments
  const userEngagedPostIds = new Set<string>();
  const userEngagedAuthors = new Set<string>();
  const userInterestTags = new Set<string>();

  for (const post of posts) {
    const postComments = comments[post.id] || [];
    const commented = !!currentUser && postComments.some(c => c.author.id === currentUser.id);
    if (
      post.likedByCurrentUser ||
      post.bookmarkedByCurrentUser ||
      post.repostedByCurrentUser ||
      commented
    ) {
      userEngagedPostIds.add(post.id);
      userEngagedAuthors.add(post.author.id);
      for (const t of post.tags || []) {
        userInterestTags.add(t.toLowerCase());
      }
    }
  }
  if (currentUser) {
    for (const kw of tokenizeText(currentUser.bio)) {
      userInterestTags.add(kw);
    }
  }

  const dmParticipantIds = new Set(conversations.map(c => c.participant.id));

  const currentEmail = (currentUser as (User & { email?: string }) | null)?.email || '';
  const currentDomain = currentEmail.includes('@') ? currentEmail.split('@')[1].toLowerCase() : '';
  const PUBLIC_DOMAINS = new Set(['gmail.com', 'yahoo.com', 'outlook.com', 'hotmail.com', 'icloud.com']);

  const candidates = allUsers.filter(u => !currentUser || u.id !== currentUser.id);

  return candidates
    .map((candidate): PeopleYouMayKnowMatch => {
      const reasons: string[] = [];
      let score = 0;
      let matchType: 'phone' | 'local' | 'network' | 'interest' = 'network';
      let isExactPhoneMatch = false;

      const candidatePhone = normalizePhone(candidate.phoneNumber);
      const candidateArea = extractAreaCode(candidatePhone);

      // 1. Phone number matching (explicit lookup OR saved contact numbers OR shared area code)
      if (candidatePhone) {
        const matchesQueryPhone = parsedQueryNumbers.some(
          qNum =>
            candidatePhone === qNum ||
            (qNum.length >= 7 && candidatePhone.endsWith(qNum.slice(-7))) ||
            (queryIsPhoneLike && candidatePhone.includes(qNum))
        );

        const matchesSavedContact = normalizedSavedNumbers.has(candidatePhone);

        if (matchesQueryPhone || matchesSavedContact) {
          score += 120;
          isExactPhoneMatch = true;
          matchType = 'phone';
          reasons.push(matchesQueryPhone ? 'Matches phone number' : 'From your contacts');
        } else if (
          currentAreaCode &&
          candidateArea &&
          currentAreaCode === candidateArea
        ) {
          score += 22;
          matchType = 'phone';
          reasons.push(`Same area code (${candidateArea})`);
        } else if (
          queryIsPhoneLike &&
          singleNormalizedQuery.length >= 3 &&
          candidateArea === singleNormalizedQuery.slice(0, 3)
        ) {
          score += 35;
          matchType = 'phone';
          reasons.push(`Area code ${candidateArea}`);
        }
      }

      // 2. Account handle / name / email matching
      if (trimmedQuery && !queryIsPhoneLike) {
        const handleMatch = candidate.handle.toLowerCase().includes(textQuery);
        const nameMatch = candidate.name.toLowerCase().includes(textQuery);
        const emailMatch = candidate.email?.toLowerCase().includes(textQuery);
        if (handleMatch || nameMatch || emailMatch) {
          score += 85;
          reasons.push(`Account @${candidate.handle}`);
        }
      }

      if (
        currentDomain &&
        !PUBLIC_DOMAINS.has(currentDomain) &&
        candidate.email?.toLowerCase().endsWith(`@${currentDomain}`)
      ) {
        score += 26;
        reasons.push(`Same domain (@${currentDomain})`);
      }

      // 3. Local area matching
      if (currentUser) {
        const loc = getUserLocationMatch(currentUser, candidate);
        if (typeof loc.distanceKm === 'number' && loc.distanceKm <= 80) {
          score += 28;
          if (matchType !== 'phone') matchType = 'local';
          reasons.push(`${Math.max(1, Math.round(loc.distanceKm))} km away`);
        } else if (loc.sharedLocationTokens.length > 0 && candidate.location) {
          score += 24;
          if (matchType !== 'phone') matchType = 'local';
          reasons.push(`Near ${candidate.location}`);
        }
      }

      // 4. Shared post/comment interactions & DM history
      if (dmParticipantIds.has(candidate.id)) {
        score += 18;
        reasons.push('Connected in Messages');
      }

      if (userEngagedAuthors.has(candidate.id)) {
        score += 16;
        reasons.push('You engaged with their posts');
      }

      let sharedThreadCount = 0;
      for (const postId of userEngagedPostIds) {
        const thread = comments[postId] || [];
        if (thread.some(c => c.author.id === candidate.id)) {
          sharedThreadCount += 1;
        }
      }
      if (sharedThreadCount > 0) {
        score += Math.min(30, sharedThreadCount * 14);
        reasons.push(
          sharedThreadCount === 1
            ? 'Replied in same discussion'
            : `Replied in ${sharedThreadCount} shared discussions`
        );
      }

      // 5. Shared topics / interests
      const candidateTags = new Set<string>();
      for (const p of posts) {
        if (p.author.id === candidate.id) {
          for (const t of p.tags || []) candidateTags.add(t.toLowerCase());
        }
      }
      for (const kw of tokenizeText(candidate.bio)) {
        candidateTags.add(kw);
      }

      const sharedTopics = Array.from(candidateTags).filter(t => userInterestTags.has(t));
      if (sharedTopics.length > 0) {
        score += Math.min(24, sharedTopics.length * 8);
        if (matchType === 'network' && reasons.length === 0) matchType = 'interest';
        reasons.push(`Shared interest: #${sharedTopics[0]}`);
      }

      if (followingIds.includes(candidate.id)) {
        // Keep following accounts lower unless explicitly searched
        if (!trimmedQuery) score -= 12;
      } else {
        score += 4;
      }

      const primaryReason =
        reasons[0] ||
        (candidate.location ? `From ${candidate.location}` : 'Active on Loopora');

      return {
        user: candidate,
        score,
        reasons,
        primaryReason,
        matchType,
        isExactPhoneMatch
      };
    })
    .filter(item => {
      if (!trimmedQuery) return true;
      if (item.isExactPhoneMatch || item.score >= 30) return true;
      const lower = textQuery;
      return (
        item.user.name.toLowerCase().includes(lower) ||
        item.user.handle.toLowerCase().includes(lower) ||
        (item.user.location || '').toLowerCase().includes(lower)
      );
    })
    .sort((a, b) => b.score - a.score);
};
