'use client';

import { isEqual } from 'es-toolkit';
import { useRef, useMemo, useState, useEffect, useCallback } from 'react';
import { setCookie, setStorage, removeStorage } from 'minimal-shared/utils';

import { SettingsContext } from './settings-context';
import { SETTINGS_STORAGE_KEY } from '../settings-config';
import { normalizeSettings, deserializeSettings } from '../settings-serialization';

import type { SettingsState, SettingsProviderProps } from '../types';

export function SettingsProvider({
  children,
  cookieSettings,
  defaultSettings,
  storageKey = SETTINGS_STORAGE_KEY,
}: SettingsProviderProps) {
  const useCookie = !!cookieSettings;
  // O servidor fornece o estado inicial, inclusive na primeira renderização do cliente.
  const [state, updateState] = useState(() =>
    normalizeSettings(cookieSettings ?? defaultSettings, defaultSettings)
  );
  const currentState = useRef(state);
  const [openDrawer, setOpenDrawer] = useState(false);

  useEffect(() => {
    if (useCookie) return;

    let raw: string | null = null;
    try {
      raw = window.localStorage.getItem(storageKey);
    } catch {
      // O navegador pode bloquear o armazenamento local.
    }
    const restored = deserializeSettings(raw, defaultSettings);
    currentState.current = restored;
    updateState(restored);
  }, [defaultSettings, storageKey, useCookie]);

  const setState = useCallback(
    (update: Partial<SettingsState>) => {
      const next = normalizeSettings({ ...currentState.current, ...update }, defaultSettings);
      currentState.current = next;
      updateState(next);
      if (useCookie) setCookie(storageKey, next);
      else setStorage(storageKey, next);
    },
    [defaultSettings, storageKey, useCookie]
  );

  const setField = useCallback(
    (name: keyof SettingsState, value: SettingsState[keyof SettingsState]) => {
      setState({ [name]: value });
    },
    [setState]
  );

  const onReset = useCallback(() => {
    const next = { ...defaultSettings };
    currentState.current = next;
    updateState(next);
    if (useCookie) setCookie(storageKey, next);
    else removeStorage(storageKey);
  }, [defaultSettings, storageKey, useCookie]);

  const onToggleDrawer = useCallback(() => setOpenDrawer((prev) => !prev), []);
  const onCloseDrawer = useCallback(() => setOpenDrawer(false), []);
  const canReset = !isEqual(state, defaultSettings);

  const value = useMemo(
    () => ({
      canReset,
      onReset,
      openDrawer,
      onCloseDrawer,
      onToggleDrawer,
      state,
      setState,
      setField,
    }),
    [canReset, onReset, openDrawer, onCloseDrawer, onToggleDrawer, state, setState, setField]
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}
