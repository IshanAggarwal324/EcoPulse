// Theme preference is presentation-only state: the system setting by default,
// or the user's explicit choice from the shell toggle.
const KEY = 'ecopulse.theme';

const prefersDark = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-color-scheme: dark)').matches;

export const getTheme = () => {
  try {
    const stored = localStorage.getItem(KEY);
    if (stored === 'light' || stored === 'dark') return stored;
  } catch {
    // Storage can be unavailable (private browsing); fall through.
  }
  return prefersDark() ? 'dark' : 'light';
};

export const applyTheme = (theme = getTheme()) => {
  document.documentElement.dataset.theme = theme;
};

export const setTheme = (theme) => {
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    // Best-effort only.
  }
  applyTheme(theme);
};
