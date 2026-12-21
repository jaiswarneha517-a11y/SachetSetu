export const SMS_MAX_LENGTH = 160;

export const LANGUAGES = ['en', 'hi', 'mr'];

export const LANGUAGE_LABELS = {
  en: 'English',
  hi: 'हिन्दी',
  mr: 'मराठी',
};

export const PROVENANCE = {
  AI_DRAFT: 'AI Draft - Unsent',
  HUMAN_VERIFIED: 'Human Verified',
  OFFICIAL_FEED: 'Official Feed',
  COMMUNITY_UNVERIFIED: 'Community Unverified',
};

export const SEVERITIES = ['HIGH', 'MODERATE', 'LOW', 'ALL_CLEAR'];

export const FEEDBACK_TYPES = [
  'Safe',
  'Waterlogged',
  'Need Tanker',
  'False Report',
];

export const LOW_CONFIDENCE_THRESHOLD = 2; // < 2 independent sources triggers hold
export const HIGH_SEVERITY_LEVELS = ['HIGH'];
