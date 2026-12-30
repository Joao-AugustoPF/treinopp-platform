import assert from 'node:assert/strict';
import test from 'node:test';

import { deserializeSettings } from '../../src/components/settings/settings-serialization.ts';

const defaults = {
  version: '1.0.0-inter',
  colorScheme: 'light',
  direction: 'ltr',
  contrast: 'default',
  navLayout: 'vertical',
  primaryColor: 'default',
  navColor: 'apparent',
  compactLayout: true,
  fontSize: 16,
  fontFamily: 'Inter Variable',
};

test('cookies ausentes, truncados ou com formato inválido retornam o padrão', () => {
  for (const raw of [
    undefined,
    null,
    '',
    '{"colorScheme":',
    'null',
    '[]',
    '[{}]',
    '42',
    'true',
    '"dark"',
  ]) {
    assert.deepEqual(deserializeSettings(raw, defaults), defaults);
  }
});

test('versões ausentes ou incompatíveis descartam todas as preferências', () => {
  for (const version of [undefined, null, 1, '0.9.0', '2.0.0']) {
    assert.deepEqual(
      deserializeSettings(JSON.stringify({ version, colorScheme: 'dark' }), defaults),
      defaults
    );
  }
});

test('preserva escolhas válidas no formato já usado pelo cookie', () => {
  const saved = {
    version: '1.0.0',
    colorScheme: 'dark',
    direction: 'rtl',
    contrast: 'hight',
    navLayout: 'mini',
    primaryColor: 'preset5',
    navColor: 'integrate',
    compactLayout: false,
    fontSize: 20,
    fontFamily: 'DM Sans Variable',
  };
  assert.deepEqual(deserializeSettings(JSON.stringify(saved), defaults), {
    ...saved,
    version: defaults.version,
  });
  for (const fontSize of [12, 20]) {
    assert.equal(
      deserializeSettings(JSON.stringify({ ...saved, fontSize }), defaults).fontSize,
      fontSize
    );
  }
});

test('campos inválidos usam seus padrões e campos inesperados são removidos', () => {
  const raw = JSON.stringify({
    version: '1.0.0',
    colorScheme: 'dark',
    direction: 'sideways',
    contrast: 'high',
    navLayout: ['vertical'],
    primaryColor: '__proto__',
    navColor: 'red',
    compactLayout: 'false',
    fontSize: 21,
    fontFamily: 'Arial; color: red',
    injected: '<style>body{display:none}</style>',
  });
  assert.deepEqual(deserializeSettings(raw, defaults), { ...defaults, colorScheme: 'dark' });
  for (const fontSize of [0, 11, 20.5, '16', null]) {
    const result = deserializeSettings(JSON.stringify({ version: '1.0.0', fontSize }), defaults);
    assert.equal(result.fontSize, 16);
  }
});

test('aceita todas as opções oferecidas pelo painel', () => {
  const choices = {
    colorScheme: ['light', 'dark'],
    direction: ['ltr', 'rtl'],
    contrast: ['default', 'hight'],
    navLayout: ['vertical', 'horizontal', 'mini'],
    primaryColor: ['default', 'preset1', 'preset2', 'preset3', 'preset4', 'preset5'],
    navColor: ['integrate', 'apparent'],
    fontFamily: [
      'Public Sans Variable',
      'Inter Variable',
      'DM Sans Variable',
      'Nunito Sans Variable',
    ],
  };
  for (const [field, values] of Object.entries(choices)) {
    for (const value of values) {
      const result = deserializeSettings(
        JSON.stringify({ version: defaults.version, [field]: value }),
        defaults
      );
      assert.equal(result[field], value, `${field}: ${value}`);
    }
  }
});

test('Inter substitui o padrão antigo sem alterar as outras escolhas salvas', () => {
  const cookies = {
    ...defaults,
    version: '1.0.0',
    colorScheme: 'dark',
    navLayout: 'mini',
    fontFamily: 'Public Sans Variable',
  };
  const atualizado = deserializeSettings(JSON.stringify(cookies), defaults);
  assert.deepEqual(atualizado, {
    ...cookies,
    version: defaults.version,
    fontFamily: 'Inter Variable',
  });
  const manual = { ...atualizado, fontFamily: 'Public Sans Variable' };
  assert.deepEqual(deserializeSettings(JSON.stringify(manual), defaults), manual);
});
