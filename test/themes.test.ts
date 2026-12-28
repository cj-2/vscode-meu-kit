import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chooseTheme, preferredKey, themeOptions } from '../src/features/tema/themes';

const installed = [
  { id: 'Light Modern', label: 'Light Modern', uiTheme: 'vs' },
  { id: 'Dark 2026', label: 'Dark 2026', uiTheme: 'vs-dark' },
  { id: 'Dark Modern', label: 'Dark Modern', uiTheme: 'vs-dark' },
  { id: 'Default High Contrast Light', label: 'HC', uiTheme: 'hc-light' },
  { label: 'Meu Claro', uiTheme: 'vs' },
  { label: 'Operator', uiTheme: 'vs-dark' },
  { label: 'Sem uiTheme' },
];

test('usa o preferido instalado e do modo certo, pelo id ou pelo nome', () => {
  assert.deepEqual(chooseTheme('Meu Claro', installed, 'light', false), { name: 'Meu Claro' });
  assert.deepEqual(chooseTheme('Sem uiTheme', installed, 'dark', false), { name: 'Sem uiTheme' });
});

test('preferido do modo errado ou não instalado vira embutido', () => {
  for (const name of ['Operator', 'Sumiu']) {
    assert.deepEqual(chooseTheme(name, installed, 'light', false), {
      name: 'Light Modern',
      rejected: name,
    });
  }
});

test('sem preferido, usa o embutido mais novo disponível', () => {
  assert.deepEqual(chooseTheme(undefined, installed, 'dark', false), { name: 'Dark 2026' });
  assert.deepEqual(chooseTheme('', installed, 'light', false), { name: 'Light Modern' });
});

test('alto contraste continua em alto contraste', () => {
  assert.equal(preferredKey('light', true), 'preferredHighContrastLightColorTheme');
  assert.equal(preferredKey('dark', true), 'preferredHighContrastColorTheme');
  assert.equal(chooseTheme(undefined, installed, 'light', true).name, 'Default High Contrast Light');
});

test('lista só os temas do modo, sem alto contraste nem repetidos', () => {
  const names = (mode: 'light' | 'dark') =>
    themeOptions([...installed, installed[0]], mode).map((option) => option.name);
  assert.deepEqual(names('light'), ['Light Modern', 'Meu Claro']);
  assert.deepEqual(names('dark'), ['Dark 2026', 'Dark Modern', 'Operator', 'Sem uiTheme']);
});
