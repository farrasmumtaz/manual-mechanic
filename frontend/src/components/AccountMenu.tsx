import { useEffect, useRef } from 'react';
import { roleName } from '../plain';
import type { AuthUser } from '../types';
import { useTheme } from '../useTheme';
import Avatar, { displayName } from './Avatar';
import PhotoButton from './PhotoButton';
import { EXIT_ICON, Icon, PROFILE_ICONS, type ProfileSection } from './profileSections';

/** Photo button at the end of the top bar; opens the shortcuts to the account pages. */
export default function AccountMenu({ user, active, loggingOut, onOpen, onGuide, logout }: { user: AuthUser; active: boolean; loggingOut: boolean; onOpen: (section?: ProfileSection) => void; onGuide: () => void; logout: () => Promise<void> }) {
  const details = useRef<HTMLDetailsElement>(null);
  const { theme, toggleTheme } = useTheme();
  useEffect(() => {
    const close = (event: PointerEvent) => { if (details.current && !details.current.contains(event.target as Node)) details.current.open = false; };
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape' && details.current?.open) { details.current.open = false; details.current.querySelector('summary')?.focus(); } };
    document.addEventListener('pointerdown', close); document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', escape); };
  }, []);
  const pick = (action: () => void) => () => { if (details.current) details.current.open = false; action(); };
  const item = (label: string, icon: string, action: () => void) => <button type="button" className="account-item" onClick={pick(action)}><Icon path={icon} /><span>{label}</span></button>;
  return <details className={`account-menu${active ? ' is-active' : ''}`} ref={details}>
    <summary aria-label="Buka menu profil" title="Profil"><Avatar user={user} /></summary>
    <div className="account-panel">
      <div className="account-who"><PhotoButton user={user} /><div><b translate="no">{displayName(user)}</b><span>{roleName[user.role]}</span></div></div>
      <div className="account-group">
        {item('Profil saya', PROFILE_ICONS.profil, () => onOpen())}
        {item('Tampilan dan bahasa', PROFILE_ICONS.appearance, () => onOpen('appearance'))}
        {item('Keamanan', PROFILE_ICONS.security, () => onOpen('security'))}
      </div>
      <div className="account-group">
        <label className="account-item"><Icon path="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" /><span>Mode gelap</span>
          <button type="button" role="switch" aria-checked={theme === 'dark'} aria-label="Mode gelap" className={`switch ${theme === 'dark' ? 'on' : ''}`} onClick={toggleTheme} />
        </label>
        {item('Buka panduan', 'M5 4h13v16H7a2 2 0 0 1-2-2V4ZM5 18a2 2 0 0 1 2-2h11M9 8h5', onGuide)}
      </div>
      <div className="account-group">
        <button type="button" className="account-item is-exit" disabled={loggingOut} onClick={pick(() => void logout())}><Icon path={EXIT_ICON} /><span>{loggingOut ? 'Sedang keluar…' : 'Keluar'}</span></button>
      </div>
    </div>
  </details>;
}
