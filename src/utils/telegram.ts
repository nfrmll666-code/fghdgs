export type ThemeScheme = 'light' | 'dark';

interface TelegramWebApp {
  initData?: string;
  initDataUnsafe?: {
    user?: {
      id: number;
      first_name?: string;
      last_name?: string;
      username?: string;
    };
  };
  colorScheme?: ThemeScheme;
  themeParams?: Record<string, string>;
  isExpanded?: boolean;
  ready?: () => void;
  expand?: () => void;
  setHeaderColor?: (color: string) => void;
  setBackgroundColor?: (color: string) => void;
  onEvent?: (eventType: string, cb: () => void) => void;
  offEvent?: (eventType: string, cb: () => void) => void;
  openTelegramLink?: (url: string) => void;
  openLink?: (url: string) => void;
  sendData?: (data: string) => void;
  HapticFeedback?: {
    impactOccurred?: (style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft') => void;
    notificationOccurred?: (type: 'error' | 'success' | 'warning') => void;
    selectionChanged?: () => void;
  };
}

declare global {
  interface Window {
    Telegram?: {
      WebApp?: TelegramWebApp;
    };
  }
}

export function getTelegramWebApp(): TelegramWebApp | null {
  if (typeof window === 'undefined') return null;
  return window.Telegram?.WebApp ?? null;
}

export function detectAdaptiveColorScheme(): ThemeScheme {
  const tg = getTelegramWebApp();
  if (tg?.colorScheme === 'dark' || tg?.colorScheme === 'light') {
    return tg.colorScheme;
  }
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'light';
}

export function applyTelegramThemeToDocument(scheme: ThemeScheme): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (scheme === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }

  const tg = getTelegramWebApp();
  try {
    if (scheme === 'dark') {
      tg?.setHeaderColor?.('#0D0C0B');
      tg?.setBackgroundColor?.('#0D0C0B');
    } else {
      tg?.setHeaderColor?.('#F4F1EA');
      tg?.setBackgroundColor?.('#F4F1EA');
    }
  } catch {
    // older Telegram clients may ignore custom hex header colors
  }
}

export function triggerHaptic(type: 'light' | 'medium' | 'select' | 'success' = 'light'): void {
  const tg = getTelegramWebApp();
  try {
    if (type === 'select') {
      tg?.HapticFeedback?.selectionChanged?.();
    } else if (type === 'success') {
      tg?.HapticFeedback?.notificationOccurred?.('success');
    } else {
      tg?.HapticFeedback?.impactOccurred?.(type);
    }
  } catch {
    // ignore outside Telegram
  }
}

export function openExternalUrl(url: string): void {
  const tg = getTelegramWebApp();
  if (url.startsWith('https://t.me/') && tg?.openTelegramLink) {
    tg.openTelegramLink(url);
    return;
  }
  if (tg?.openLink) {
    tg.openLink(url);
    return;
  }
  const link = document.createElement('a');
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  link.remove();
}
