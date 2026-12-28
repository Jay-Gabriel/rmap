import { router } from 'expo-router';
import { UserCircle } from '@phosphor-icons/react';
import { theme } from '../theme';

export function AccountSwitcher(_: { variant?: string }) {
  return (
    <button
      type="button"
      className="rmap-btn-surface"
      onClick={() => router.push('/manage')}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        height: 36,
        padding: '0 13px',
        borderRadius: 999,
        fontSize: 13,
        fontWeight: 600,
        fontFamily: "'Be Vietnam Pro', system-ui, sans-serif",
        color: theme.textPrimary,
        cursor: 'pointer',
        whiteSpace: 'nowrap',
      }}
    >
      <UserCircle size={17} weight="regular" color={theme.textSecondary} />
      <span>Quản lý hồ sơ</span>
    </button>
  );
}
