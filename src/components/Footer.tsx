import { RefreshCw } from 'lucide-react';

interface FooterProps {
  footerText?: string;
  brand?: string;
  siteCount: number;
  groupCount: number;
  showDock: boolean;
  isRevalidating: boolean;
  onRefresh: () => void;
}

export function Footer({
  footerText,
  brand,
  siteCount,
  groupCount,
  showDock,
  isRevalidating,
  onRefresh,
}: FooterProps) {
  const displayFooter =
    footerText && footerText.trim()
      ? footerText.includes('Bootly')
        ? footerText
        : `${footerText} · Bootly`
      : `© ${new Date().getFullYear()} ${brand || '光溯星河'} · Bootly`;

  return (
    <footer
      className={`w-full max-w-[1060px] xl:max-w-[1240px] mx-auto px-3.5 sm:px-5 lg:px-7 xl:px-9 pt-10 flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-[11px] select-none ${
        showDock ? 'pb-28 sm:pb-32' : 'pb-10'
      }`}
      style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}
    >
      <span className="opacity-85">{displayFooter}</span>
      <span className="opacity-40" aria-hidden="true">
        //
      </span>
      <span className="tabular-nums opacity-80">
        {String(groupCount).padStart(2, '0')} SECTORS · {String(siteCount).padStart(3, '0')} NODES
      </span>
      <button
        type="button"
        onClick={onRefresh}
        disabled={isRevalidating}
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[2px] border border-transparent hover:border-[var(--border-subtle)] hover:bg-[var(--surface-subtle)] transition-colors opacity-75 hover:opacity-100 cursor-pointer"
        style={{ color: 'var(--text-secondary)' }}
        title="刷新导航数据"
        aria-label="刷新导航数据"
      >
        <RefreshCw
          size={10.5}
          strokeWidth={1.8}
          className={isRevalidating ? 'animate-spin' : ''}
        />
        <span>SYNC</span>
      </button>
    </footer>
  );
}
