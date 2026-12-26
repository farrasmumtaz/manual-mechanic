import { useAvatar } from '../avatar';
import type { AuthUser } from '../types';

export const displayName = (user: AuthUser) => user.name?.trim() || user.username;

/** The account photo, or the initials when there is none. The name always stands next to it, so it is hidden from screen readers. */
export default function Avatar({ user, large = false }: { user: AuthUser; large?: boolean }) {
  const photo = useAvatar(user.username);
  const words = displayName(user).split(/\s+/);
  const initials = (words.length > 1 ? `${Array.from(words[0])[0]}${Array.from(words[words.length - 1])[0]}` : Array.from(words[0]).slice(0, 2).join('')).toLocaleUpperCase('id-ID');
  return <span className={`avatar${large ? ' is-large' : ''}`} aria-hidden="true" translate="no">{photo ? <img src={photo} alt="" /> : initials}</span>;
}
