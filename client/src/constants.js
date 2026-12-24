export const DEFAULT_AVATAR = '/images/download.jpeg';

export const CATEGORIES = [
  { value: 'reviews', label: 'Reviews' },
  { value: 'news', label: 'News' },
  { value: 'guides', label: 'Guides' },
  { value: 'stories', label: 'Stories' },
  { value: 'ai', label: 'AI & Tech' },
  { value: 'discovery', label: 'Discovery' },
  { value: 'space', label: 'Space' },
  { value: 'biology', label: 'Biology' },
  { value: 'chemistry', label: 'Chemistry' },
  { value: 'mathematics', label: 'Mathematics' },
  { value: 'geography', label: 'Geography' },
  { value: 'environment', label: 'Environment' },
  { value: 'weather', label: 'Weather' },
  { value: 'vehicles', label: 'Vehicles' },
  { value: 'languages', label: 'Languages' },
  { value: 'animals', label: 'Animals' },
  { value: 'trees', label: 'Trees' },
];

export const CATEGORY_LABEL_MAP = Object.fromEntries(
  CATEGORIES.map((c) => [c.value, c.label])
);

export function getCategoryLabel(value) {
  return CATEGORY_LABEL_MAP[value] || value || 'General';
}
