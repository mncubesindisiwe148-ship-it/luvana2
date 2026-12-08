/** Fixed choices for height, skin tone, what someone is looking for, and interests. Codes match the server. */

export interface SkinTone {
  code: string;
  label: string;
  color: string;
}

export const SKIN_TONES: SkinTone[] = [
  { code: 'FAIR', label: 'Fair', color: '#f8e0cf' },
  { code: 'LIGHT', label: 'Light', color: '#efc7a5' },
  { code: 'MEDIUM', label: 'Medium', color: '#d9a47a' },
  { code: 'OLIVE', label: 'Olive', color: '#c08d5f' },
  { code: 'BROWN', label: 'Brown', color: '#8d5a3b' },
  { code: 'DARK', label: 'Dark', color: '#4a2c1e' },
];

export interface Intention {
  code: string;
  label: string;
  emoji: string;
}

/** No casual / hook-up option on purpose. */
export const INTENTIONS: Intention[] = [
  { code: 'LONG_TERM', label: 'Long-term relationship', emoji: '💞' },
  { code: 'MARRIAGE', label: 'Marriage', emoji: '💍' },
  { code: 'SHORT_TERM_OPEN', label: 'Short-term, open to long', emoji: '🌱' },
  { code: 'FRIENDS_FIRST', label: 'Friends first', emoji: '🤝' },
  { code: 'FIGURING_OUT', label: 'Still figuring it out', emoji: '🧭' },
];

export interface InterestOption {
  code: string;
  label: string;
  emoji: string;
}

export const INTERESTS: InterestOption[] = [
  { code: 'MUSIC', label: 'Music', emoji: '🎵' },
  { code: 'SINGING', label: 'Singing', emoji: '🎤' },
  { code: 'DANCING', label: 'Dancing', emoji: '💃' },
  { code: 'TRAVEL', label: 'Travel', emoji: '✈️' },
  { code: 'ROAD_TRIPS', label: 'Road trips', emoji: '🚗' },
  { code: 'BEACH', label: 'Beach', emoji: '🏖️' },
  { code: 'HIKING', label: 'Hiking', emoji: '🥾' },
  { code: 'NATURE', label: 'Nature', emoji: '🌿' },
  { code: 'COOKING', label: 'Cooking', emoji: '🍳' },
  { code: 'FOODIE', label: 'Foodie', emoji: '🍜' },
  { code: 'BRAAI', label: 'Braai', emoji: '🔥' },
  { code: 'COFFEE', label: 'Coffee', emoji: '☕' },
  { code: 'FITNESS', label: 'Fitness', emoji: '💪' },
  { code: 'YOGA', label: 'Yoga', emoji: '🧘' },
  { code: 'FOOTBALL', label: 'Football', emoji: '⚽' },
  { code: 'READING', label: 'Reading', emoji: '📚' },
  { code: 'WRITING', label: 'Writing', emoji: '✍️' },
  { code: 'PODCASTS', label: 'Podcasts', emoji: '🎧' },
  { code: 'MOVIES', label: 'Movies', emoji: '🎬' },
  { code: 'GAMING', label: 'Gaming', emoji: '🎮' },
  { code: 'BOARD_GAMES', label: 'Board games', emoji: '🎲' },
  { code: 'ART', label: 'Art', emoji: '🎨' },
  { code: 'PHOTOGRAPHY', label: 'Photography', emoji: '📷' },
  { code: 'FASHION', label: 'Fashion', emoji: '👗' },
  { code: 'TECH', label: 'Tech', emoji: '💻' },
  { code: 'ANIMALS', label: 'Animals', emoji: '🐾' },
  { code: 'GARDENING', label: 'Gardening', emoji: '🌻' },
  { code: 'COMEDY', label: 'Comedy', emoji: '😂' },
  { code: 'VOLUNTEERING', label: 'Volunteering', emoji: '🤲' },
  { code: 'FAITH', label: 'Faith', emoji: '🙏' },
];

export const MIN_HEIGHT = 140;
export const MAX_HEIGHT = 220;
export const MIN_INTERESTS = 3;
export const MAX_INTERESTS = 8;

export const HEIGHTS: number[] = Array.from({ length: MAX_HEIGHT - MIN_HEIGHT + 1 }, (_, i) => MIN_HEIGHT + i);

export function skinTone(code: string | null | undefined): SkinTone | undefined {
  return SKIN_TONES.find((s) => s.code === code);
}

export function intention(code: string | null | undefined): Intention | undefined {
  return INTENTIONS.find((i) => i.code === code);
}

export function interest(code: string): InterestOption {
  return INTERESTS.find((i) => i.code === code) ?? { code, label: code, emoji: '✨' };
}
