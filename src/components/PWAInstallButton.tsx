import { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const handleClick = () => {
    if (isInstallable) {
      void install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="font-display cursor-pointer whitespace-nowrap shrink-0 border border-[#f5b301]/70 bg-[#111622]/90 px-5 py-3 text-sm font-bold tracking-[0.14em] text-[#fcd34d] transition-colors hover:bg-[#f5b301] hover:text-[#090c14]"
      >
        INSTALL APP
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(6, 9, 16, 0.86)' }}
        >
          <div
            className="w-full max-w-sm p-6 text-left"
            style={{
              backgroundColor: '#111622',
              border: '1px solid rgba(245, 179, 1, 0.45)',
              boxShadow: '0 24px 60px rgba(0, 0, 0, 0.7)',
            }}
          >
            <h3 className="font-display text-2xl font-bold tracking-[0.1em] text-[#f8fafc]">
              {isIOS ? 'INSTALL ON IPHONE' : 'INSTALL AS PHONE APP'}
            </h3>

            {isIOS ? (
              <ol className="mt-3 space-y-2 text-sm leading-relaxed text-slate-300">
                <li>1. Safari mein neeche <strong>Share</strong> button tap karein.</li>
                <li>2. <strong>Add to Home Screen</strong> select karein.</li>
                <li>3. Fullscreen app icon home screen par aa jayega.</li>
              </ol>
            ) : (
              <ol className="mt-3 space-y-2 text-sm leading-relaxed text-slate-300">
                <li>1. Chrome menu (<strong>⋮</strong>) kholein.</li>
                <li>2. <strong>Install app</strong> ya <strong>Add to Home screen</strong> tap karein.</li>
                <li>3. Game offline bhi fullscreen app ki tarah chalegi.</li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="font-display mt-5 w-full cursor-pointer bg-[#f5b301] py-2.5 text-sm font-bold tracking-[0.14em] text-[#090c14] transition-colors hover:bg-[#fcd34d]"
            >
              GOT IT
            </button>
          </div>
        </div>
      )}
    </>
  );
}
