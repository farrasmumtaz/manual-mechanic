/* Shared by the account menu and the profile page, so the menu does not pull the whole page into the first load. */
export type ProfileSection = 'profil' | 'appearance' | 'security';
export const PROFILE_ICONS: Record<ProfileSection, string> = {
  profil: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21a8 8 0 0 1 16 0',
  appearance: 'M12 3a9 9 0 1 0 0 18V3ZM12 3a9 9 0 0 1 0 18',
  security: 'M12 3 5 6v5c0 5 3 8 7 10 4-2 7-5 7-10V6l-7-3ZM9 12l2 2 4-4',
};
export const EXIT_ICON = 'M14 4h5v16h-5M10 8l-4 4 4 4M6 12h9';
export function Icon({ path }: { path: string }) {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={path} /></svg>;
}
