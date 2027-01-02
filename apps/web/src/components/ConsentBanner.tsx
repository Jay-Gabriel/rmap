import {useEffect, useState} from 'react';
import {getTrackingConsent, setTrackingConsent} from '../lib/tracking';
import {theme} from '../theme';

const button = {
  minHeight: 40, padding: '0 16px', borderRadius: 8, cursor: 'pointer',
  font: 'inherit', fontWeight: 600, color: theme.textPrimary,
  border: '1px solid ' + theme.borderStrong, background: theme.surface,
};

export default function ConsentBanner() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const sync = () => setVisible(getTrackingConsent() === null);
    sync();
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  function choose(choice: 'granted' | 'denied') {
    setTrackingConsent(choice);
    setVisible(false);
  }

  if (!visible) return null;
  return (
    <aside aria-label="Thống kê ẩn danh" style={{
      display: 'flex', flexWrap: 'wrap', flexShrink: 0, alignItems: 'center',
      justifyContent: 'center', gap: '6px 20px', padding: '8px 16px',
      paddingBottom: 'calc(8px + env(safe-area-inset-bottom))',
      background: theme.background, borderTop: '1px solid ' + theme.borderStrong,
      color: theme.textSecondary, font: '14px/1.45 "Be Vietnam Pro", sans-serif',
    }}>
      <span style={{flex: '1 1 440px', maxWidth: 740}}>
        RMap dùng thống kê ẩn danh để giúp bạn tìm quán dễ hơn. RMap không lưu GPS hay thông tin cá nhân.
      </span>
      <div style={{display: 'flex', gap: 8}}>
        <button type="button" style={button} onClick={() => choose('denied')}>Từ chối</button>
        <button type="button" style={{...button, background: theme.primary}} onClick={() => choose('granted')}>Đồng ý</button>
      </div>
    </aside>
  );
}
