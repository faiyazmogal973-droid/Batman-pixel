import { useEffect, useState } from 'react';

export function OfflineIndicator() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="pointer-events-none fixed bottom-3 left-3 z-50 border border-[#f5b301]/60 bg-[#0d1220]/95 px-3 py-1.5 font-mono-num text-[11px] font-bold tracking-[0.08em] text-[#fcd34d]"
    >
      OFFLINE MODE · CACHED PLAY
    </div>
  );
}
