import { useState, useEffect, useCallback } from 'react';

import { Config } from '@/types';
import { loadConfig, saveConfig, loadConfigFromDB, saveConfigToDB } from '@/lib/config';

export function useConfig() {
  const [config, setConfigState] = useState<Config | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadConfigFromDB().then((cfg) => {
      setConfigState(cfg);
      setLoading(false);
    });
  }, []);

  const setConfig = useCallback((newConfig: Partial<Config>) => {
    setConfigState((prev) => {
      if (!prev) return prev;
      const updated = { ...prev, ...newConfig };
      saveConfig(updated);
      saveConfigToDB(updated);
      return updated;
    });
  }, []);

  const resetConfig = useCallback(() => {
    const defaults = loadConfig();
    setConfigState(defaults);
    saveConfig(defaults);
    saveConfigToDB(defaults);
  }, []);

  return { config, setConfig, resetConfig, loading };
}
