type ModerationCategory = 'threat' | 'hate_speech' | 'harassment' | 'spam' | 'inappropriate';

interface ModerationResult {
  flagged: boolean;
  category?: ModerationCategory;
  severity: 'low' | 'medium' | 'high';
  matchedTerms: string[];
  blocked: boolean;
}

const THREAT_PATTERNS = [
  /\b(kill|murder|attack|hurt|harm|destroy|stab|shoot|beat)\s+(you|him|her|them|u)\b/i,
  /\bi('ll|'m going to|will)\s+(kill|murder|hurt|attack|harm)\b/i,
  /\b(death\s+threat|threaten|threatening)\b/i,
  /\b(bomb|explode|burn\s+down)\b/i,
  /\byou('re| are)\s+(dead|finished)\b/i,
];

const HATE_SPEECH_PATTERNS = [
  /\b(n[i1]gg[ae3]r?|f[a4]gg?[o0]t|r[e3]t[a4]rd)\b/i,
  /\b(hate\s+all|kill\s+all)\s+(blacks?|whites?|jews?|muslims?|christians?|gays?)\b/i,
  /\b(go\s+back\s+to\s+(africa|your\s+country))\b/i,
  /\b(subhuman|inferior\s+race)\b/i,
];

const HARASSMENT_PATTERNS = [
  /\b(stupid|idiot|moron|dumb|loser|worthless)\s+(bitch|ass|piece\s+of)\b/i,
  /\b(shut\s+(the\s+f+ck|up)|f+ck\s+(you|off|u))\b/i,
  /\bgo\s+(die|kill\s+yourself)\b/i,
  /\b(kys|kill\s+yourself)\b/i,
];

const INAPPROPRIATE_WORDS = [
  'fuck', 'fucking', 'fucked', 'fucker',
  'shit', 'shitty', 'bullshit',
  'bitch', 'bastard', 'asshole', 'ass',
  'damn', 'crap', 'piss',
];

function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[0@]/g, 'o')
    .replace(/[1!|]/g, 'i')
    .replace(/[3]/g, 'e')
    .replace(/[4@]/g, 'a')
    .replace(/[5$]/g, 's')
    .replace(/[7]/g, 't')
    .replace(/\s+/g, ' ')
    .trim();
}

function checkPatterns(text: string, patterns: RegExp[]): string[] {
  const matches: string[] = [];
  const normalizedText = normalizeText(text);
  
  for (const pattern of patterns) {
    const match = normalizedText.match(pattern);
    if (match) {
      matches.push(match[0]);
    }
  }
  
  return matches;
}

function checkWords(text: string, words: string[]): string[] {
  const matches: string[] = [];
  const normalizedText = normalizeText(text);
  const textWords = normalizedText.split(/\s+/);
  
  for (const word of words) {
    if (textWords.some(w => w.includes(word.toLowerCase()))) {
      matches.push(word);
    }
  }
  
  return matches;
}

export function moderateContent(content: string): ModerationResult {
  const threatMatches = checkPatterns(content, THREAT_PATTERNS);
  if (threatMatches.length > 0) {
    return {
      flagged: true,
      category: 'threat',
      severity: 'high',
      matchedTerms: threatMatches,
      blocked: true,
    };
  }

  const hateSpeechMatches = checkPatterns(content, HATE_SPEECH_PATTERNS);
  if (hateSpeechMatches.length > 0) {
    return {
      flagged: true,
      category: 'hate_speech',
      severity: 'high',
      matchedTerms: hateSpeechMatches,
      blocked: true,
    };
  }

  const harassmentMatches = checkPatterns(content, HARASSMENT_PATTERNS);
  if (harassmentMatches.length > 0) {
    return {
      flagged: true,
      category: 'harassment',
      severity: 'high',
      matchedTerms: harassmentMatches,
      blocked: true,
    };
  }

  const inappropriateMatches = checkWords(content, INAPPROPRIATE_WORDS);
  if (inappropriateMatches.length > 0) {
    return {
      flagged: true,
      category: 'inappropriate',
      severity: 'medium',
      matchedTerms: inappropriateMatches,
      blocked: false,
    };
  }

  return {
    flagged: false,
    severity: 'low',
    matchedTerms: [],
    blocked: false,
  };
}

export function censorContent(content: string): string {
  let censored = content;
  
  for (const word of INAPPROPRIATE_WORDS) {
    const regex = new RegExp(`\\b${word}\\b`, 'gi');
    censored = censored.replace(regex, '*'.repeat(word.length));
  }
  
  return censored;
}

export type { ModerationCategory, ModerationResult };
