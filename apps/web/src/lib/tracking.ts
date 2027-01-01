import {API} from './rmapStore';

export type EventName =
  | 'page_view' | 'filter_change' | 'search_query' | 'place_view' | 'save_place'
  | 'directions_click' | 'external_link_click' | 'video_click' | 'report_submit';

const SESSION_KEY = 'rmap_session_id';
const UTM_KEY = 'rmap_utm_source';
const GROUP_KEY = 'rmap_test_group';

const CONSENT_KEY = 'rmap_tracking_consent';
type Consent = 'granted' | 'denied';

export function getTrackingConsent(): Consent | null {
  try {
    const value = window.localStorage.getItem(CONSENT_KEY);
    return value === 'granted' || value === 'denied' ? value : null;
  } catch {
    return null;
  }
}

export function setTrackingConsent(choice: Consent): void {
  try {
    window.localStorage.setItem(CONSENT_KEY, choice);
  } catch {
    // Storage may be blocked. Keep tracking off without a saved grant.
  }
}

function getSessionId(): string {
  try {
    const existing = window.localStorage.getItem(SESSION_KEY);
    if (existing) return existing;
    const id = crypto.randomUUID();
    window.localStorage.setItem(SESSION_KEY, id);
    return id;
  } catch {
    return crypto.randomUUID();
  }
}

function getAttribution(): {utmSource: string | null; testGroup: 'guided' | 'organic'} {
  try {
    const params = new URLSearchParams(window.location.search);
    const utm = params.get('utm_source')?.trim().slice(0, 80);
    if (utm) window.sessionStorage.setItem(UTM_KEY, utm);
    if (params.get('group') === 'guided') window.sessionStorage.setItem(GROUP_KEY, 'guided');
    return {
      utmSource: utm || window.sessionStorage.getItem(UTM_KEY)?.slice(0, 80) || null,
      testGroup: window.sessionStorage.getItem(GROUP_KEY) === 'guided' ? 'guided' : 'organic',
    };
  } catch {
    return {utmSource: null, testGroup: 'organic'};
  }
}

export function trackEvent(
  eventName: EventName,
  opts?: {placeId?: string; metadata?: Record<string, string | number | boolean>},
): void {
  try {
    if (getTrackingConsent() !== 'granted' || typeof fetch !== 'function') return;
    const {utmSource, testGroup} = getAttribution();
    fetch(API + '/events', {
      method: 'POST',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      keepalive: true,
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        consent: true, sessionId: getSessionId(), testGroup, utmSource,
        entryType: document.referrer ? 'referral' : 'direct',
        eventName, placeId: opts?.placeId ?? null, metadata: opts?.metadata,
      }),
    }).catch(() => {});
  } catch {
    // Tracking must never break or slow down UI interactions.
  }
}
