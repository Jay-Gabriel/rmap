import { Linking } from 'react-native';

export function isSafeHttpsUrl(url: string | null | undefined): url is string {
  if (typeof url !== 'string' || url.trim().length === 0) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' && parsed.hostname.length > 0;
  } catch {
    return false;
  }
}

export function openSafeHttpsUrl(url: string | null | undefined): boolean {
  if (!isSafeHttpsUrl(url)) return false;
  void Linking.openURL(url.trim());
  return true;
}
