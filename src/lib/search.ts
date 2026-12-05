import type { BootlyGroup, BootlyItem, SearchEngine } from '@/types/bootly';
import { extractHostname, isSafeHttpUrl } from './url';

export interface SearchMatch {
  item: BootlyItem;
  groupTitle: string;
  score: number;
}

function scoreField(text: string, query: string, exactWeight: number, prefixWeight: number, containsWeight: number): number {
  if (!text) return 0;
  const lower = text.toLowerCase();
  if (lower === query) return exactWeight;
  if (lower.startsWith(query)) return prefixWeight;
  const idx = lower.indexOf(query);
  if (idx !== -1) {
    // Slightly favor earlier matches
    return containsWeight - Math.min(idx, 20) * 0.2;
  }
  return 0;
}

/**
 * Subsequence fuzzy match score for compact latin abbreviations (e.g. "uk" -> "Uptime Kuma").
 */
function fuzzySubsequenceScore(text: string, query: string): number {
  if (!text || query.length < 2) return 0;
  const lower = text.toLowerCase();
  let qi = 0;
  let consecutive = 0;
  let maxConsecutive = 0;

  for (let i = 0; i < lower.length && qi < query.length; i += 1) {
    if (lower[i] === query[qi]) {
      qi += 1;
      consecutive += 1;
      if (consecutive > maxConsecutive) maxConsecutive = consecutive;
    } else {
      consecutive = 0;
    }
  }
  if (qi < query.length) return 0;
  return 12 + maxConsecutive * 3;
}

/**
 * Fast, ranked local search across all Bootly sites.
 * Supports multi-token space-separated queries and matches title, description,
 * URL/LAN hostname, tags, and group title.
 */
export function searchSites(
  items: readonly BootlyItem[],
  groups: readonly BootlyGroup[],
  rawQuery: string,
  limit?: number,
): SearchMatch[] {
  const trimmed = rawQuery.trim().toLowerCase();
  if (!trimmed) return [];

  const groupMap = new Map<string, string>();
  for (const g of groups) {
    groupMap.set(g.id, g.title);
  }

  const tokens = trimmed.split(/\s+/).filter(Boolean);
  const results: SearchMatch[] = [];

  for (const item of items) {
    const groupTitle = groupMap.get(item.groupId) ?? '';
    const hostname = extractHostname(item.url);
    const lanHost = item.lanUrl ? extractHostname(item.lanUrl) : '';
    const tagsJoined = (item.tags ?? []).join(' ');

    let totalScore = 0;
    let allTokensMatched = true;

    for (const token of tokens) {
      let tokenScore = 0;

      tokenScore = Math.max(
        tokenScore,
        scoreField(item.title, token, 140, 110, 82),
        scoreField(tagsJoined, token, 95, 85, 68),
        scoreField(hostname, token, 80, 72, 58),
        scoreField(lanHost, token, 75, 68, 54),
        scoreField(item.description ?? '', token, 65, 58, 46),
        scoreField(groupTitle, token, 45, 40, 32),
        scoreField(item.url, token, 40, 36, 26),
      );

      if (tokenScore === 0) {
        tokenScore = Math.max(
          fuzzySubsequenceScore(item.title, token),
          fuzzySubsequenceScore(hostname, token) * 0.8,
        );
      }

      if (tokenScore <= 0) {
        allTokensMatched = false;
        break;
      }
      totalScore += tokenScore;
    }

    if (allTokensMatched && totalScore > 0) {
      // Bonus for full-string title prefix match when multi-token
      if (tokens.length > 1 && item.title.toLowerCase().includes(trimmed)) {
        totalScore += 30;
      }
      results.push({ item, groupTitle, score: totalScore });
    }
  }

  results.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.item.order - b.item.order;
  });

  return typeof limit === 'number' ? results.slice(0, limit) : results;
}

/**
 * Builds an external web search URL from an engine template (`%s` placeholder).
 */
export function buildSearchUrl(engine: SearchEngine, query: string): string | null {
  const trimmed = query.trim();
  if (!trimmed) return null;
  if (!engine.urlTemplate || !engine.urlTemplate.includes('%s')) return null;

  const encoded = encodeURIComponent(trimmed);
  const built = engine.urlTemplate.replace('%s', encoded);
  return isSafeHttpUrl(built) ? built : null;
}
