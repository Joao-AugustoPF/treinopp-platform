import type { SettingsState } from './types';

// Os nomes são os mesmos disponíveis no seletor de fontes.
export const alternateFontFamilies = [
  'Public Sans Variable',
  'DM Sans Variable',
  'Nunito Sans Variable',
];

function isOption<T extends string>(value: unknown, options: readonly T[]): value is T {
  return typeof value === 'string' && options.some((option) => option === value);
}

export function normalizeSettings(value: unknown, defaults: SettingsState): SettingsState {
  if (!value || typeof value !== 'object' || Array.isArray(value) || !defaults.version) {
    return { ...defaults };
  }

  const input = value as Record<string, unknown>;
  // O painel anterior gravava a fonte padrão até ao mudar apenas a largura do menu.
  const versaoAnterior =
    typeof input.version === 'string' && `${input.version}-inter` === defaults.version;
  if (!Object.hasOwn(input, 'version') || (!versaoAnterior && input.version !== defaults.version)) {
    return { ...defaults };
  }
  const settings = { ...defaults };

  if (isOption(input.colorScheme, ['light', 'dark'] as const))
    settings.colorScheme = input.colorScheme;
  if (isOption(input.direction, ['ltr', 'rtl'] as const)) settings.direction = input.direction;
  if (isOption(input.contrast, ['default', 'hight'] as const)) settings.contrast = input.contrast;
  if (isOption(input.navLayout, ['vertical', 'horizontal', 'mini'] as const)) {
    settings.navLayout = input.navLayout;
  }
  if (isOption(input.navColor, ['integrate', 'apparent'] as const))
    settings.navColor = input.navColor;
  if (
    isOption(input.primaryColor, [
      'default',
      'preset1',
      'preset2',
      'preset3',
      'preset4',
      'preset5',
    ] as const)
  ) {
    settings.primaryColor = input.primaryColor;
  }
  if (typeof input.compactLayout === 'boolean') settings.compactLayout = input.compactLayout;
  if (
    typeof input.fontSize === 'number' &&
    Number.isInteger(input.fontSize) &&
    input.fontSize >= 12 &&
    input.fontSize <= 20
  ) {
    settings.fontSize = input.fontSize;
  }
  const fonts = defaults.fontFamily
    ? [defaults.fontFamily, ...alternateFontFamilies]
    : alternateFontFamilies;
  const fonteAnterior = versaoAnterior && input.fontFamily === 'Public Sans Variable';
  if (!fonteAnterior && isOption(input.fontFamily, fonts)) settings.fontFamily = input.fontFamily;

  return settings;
}

export function deserializeSettings(
  raw: string | null | undefined,
  defaults: SettingsState
): SettingsState {
  if (!raw) return { ...defaults };

  try {
    const value: unknown = JSON.parse(raw);
    return normalizeSettings(value, defaults);
  } catch {
    return { ...defaults };
  }
}
