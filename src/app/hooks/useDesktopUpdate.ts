import { useCallback, useEffect, useState } from 'react';

/** Bridges trusted Electron update notifications into the themed React overlay. */
export function useDesktopUpdate() {
  const [version, setVersion] = useState<string | null>(null);

  useEffect(() => {
    const bridge = window.quranApp?.updater;
    if (!bridge) return;

    return bridge.onAvailable((payload) => {
      const nextVersion = typeof payload?.version === 'string' ? payload.version.trim() : '';
            setVersion(nextVersion || '');
    });
  }, []);

  const respond = useCallback(async (accepted: boolean) => {
    const bridge = window.quranApp?.updater;
    if (!bridge) return false;
    try {
      return await bridge.respond(accepted);
    } catch {
      return false;
    }
  }, []);

  const accept = useCallback(() => {
    setVersion(null);
    void respond(true);
  }, [respond]);

  const dismiss = useCallback(() => {
    setVersion(null);
    void respond(false);
  }, [respond]);

  return { version, accept, dismiss };
}
