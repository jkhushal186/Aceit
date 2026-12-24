import type { UserProfile } from '../types/trading';

/**
 * Generates a deterministic person portrait URL derived from the logged-in
 * user's email, PAN, or full name so the profile button and PAN card always
 * show a consistent person avatar tied to their account identity.
 */
export function getProfileAvatarUrl(profile: UserProfile | null): string | null {
  if (!profile || profile.authMethod === 'guest') return null;
  if (profile.avatarUrl) return profile.avatarUrl;
  const seed = (profile.email || profile.pan || profile.fullName || profile.phone || 'ace-trader')
    .trim()
    .toLowerCase();
  return `https://api.dicebear.com/9.x/personas/svg?seed=${encodeURIComponent(seed)}&backgroundColor=d1d4f9,b6e3f4,c0aede,ffd5dc,ffdfbf`;
}

export function getProfileInitials(profile: UserProfile | null): string {
  if (!profile || profile.authMethod === 'guest') return 'GU';
  const source = (profile.fullName || profile.email?.split('@')[0] || 'AT').trim();
  const parts = source.split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}
