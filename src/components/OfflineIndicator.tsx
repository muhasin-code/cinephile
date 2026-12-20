import { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 left-4 z-40 flex items-center gap-2 rounded-full border border-[var(--signal-warn)]/40 bg-[var(--surface)]/95 px-3.5 py-2 text-xs font-medium text-[var(--text)] shadow-lg backdrop-blur-md lg:bottom-5 lg:left-6"
    >
      <WifiOff className="h-3.5 w-3.5 text-[var(--signal-warn)]" />
      <span>Offline Mode — Using cached catalog</span>
    </div>
  );
}
