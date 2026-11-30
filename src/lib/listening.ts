import type { DictationResult } from "./types";

const CONTRACTIONS: [RegExp, string][] = [
  [/^won't$/, "will not"],
  [/^can't$/, "can not"],
  [/^shan't$/, "shall not"],
  [/^(\p{L}+)n't$/u, "$1 not"],
  [/^(\p{L}+)'re$/u, "$1 are"],
  [/^(\p{L}+)'ve$/u, "$1 have"],
  [/^(\p{L}+)'ll$/u, "$1 will"],
  [/^(\p{L}+)'d$/u, "$1 would"],
  [/^i'm$/, "i am"],
  [/^cannot$/, "can not"],
];

function expand(word: string) {
  for (const [pattern, replacement] of CONTRACTIONS) {
    if (pattern.test(word)) return word.replace(pattern, replacement).split(" ");
  }
  return [word];
}

/**
 * Words without case or punctuation, with contractions spelled out,
 * so "I've", "i’ve" and "I have" all match.
 */
export function normalizeWords(text: string) {
  return text
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/[^\p{L}\p{N}'\s-]/gu, " ")
    .split(/\s+/)
    .map((w) => w.replace(/^['-]+|['-]+$/g, ""))
    .filter(Boolean)
    .flatMap(expand);
}

/**
 * Compares what the person typed with the original, word by word
 * (longest common subsequence), and gives a score from 0 to 100.
 */
export function checkDictation(original: string, answer: string): DictationResult {
  const shown = original.split(/\s+/).filter(Boolean);
  // Each written word of the original can stand for more than one word ("I've" = "i have").
  const expected: { word: string; token: number }[] = shown.flatMap((w, token) =>
    normalizeWords(w).map((word) => ({ word, token })),
  );
  const given = normalizeWords(answer);

  const n = expected.length;
  const m = given.length;
  const lcs = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      lcs[i][j] = expected[i].word === given[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
    }
  }

  const heard = new Array<boolean>(n).fill(false);
  const extra: string[] = [];
  let i = 0;
  let j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && expected[i].word === given[j]) {
      heard[i] = true;
      i++;
      j++;
    } else if (j < m && (i === n || lcs[i][j + 1] >= lcs[i + 1][j])) {
      extra.push(given[j]);
      j++;
    } else {
      i++;
    }
  }

  const words = shown.map((text, token) => ({
    text,
    ok: expected.every((e, k) => e.token !== token || heard[k]),
  }));
  const right = heard.filter(Boolean).length;
  const score = n === 0 ? 0 : Math.round((right / (n + extra.length * 0.5)) * 100);
  return { words, extra, score: Math.min(100, score) };
}
