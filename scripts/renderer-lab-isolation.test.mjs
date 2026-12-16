import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const lab = join(root, 'packages/renderer-lab');
const require = createRequire(import.meta.url);
const { resolveAppVariant } = require('../src/config/appVariant');
const { createMetroConfig } = require('./create-metro-config');
const cli = join(dirname(require.resolve('expo-modules-autolinking/package.json')), 'bin/expo-modules-autolinking.js');

test('switching app or public settings invalidates cached Expo transforms', () => {
  const original = process.env;
  try {
    process.env = { ...original, EXPO_PUBLIC_VANTA_MODE: 'demo', EXPO_PUBLIC_SUPABASE_URL: '' };
    const demo = createMetroConfig(root).cacheVersion;
    assert.notEqual(createMetroConfig(lab).cacheVersion, demo);
    process.env.EXPO_PUBLIC_VANTA_MODE = 'development';
    const development = createMetroConfig(root).cacheVersion;
    assert.notEqual(development, demo);
    process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://example.invalid';
    const configured = createMetroConfig(root).cacheVersion;
    assert.notEqual(configured, development);
    assert.ok(!configured.includes('example.invalid'));
    process.env.UNRELATED_TEST_SETTING = 'changed';
    assert.equal(createMetroConfig(root).cacheVersion, configured);
  } finally {
    process.env = original;
  }
});

/** Check actual native module discovery, including transitive dependencies hoisted by npm. */
function linkedModules(cwd, platform) {
  const output = execFileSync(process.execPath, [cli, 'react-native-config', '--json', '--platform', platform], {
    cwd, encoding: 'utf8', env: { ...process.env, EXPO_PUBLIC_ENABLE_RENDERER_LAB: 'true' },
  });
  return JSON.parse(output).dependencies;
}

for (const platform of ['ios', 'android']) {
  test(`${platform} links Filament and Worklets Core only in Lab`, () => {
    const home = linkedModules(root, platform);
    const comparison = linkedModules(lab, platform);
    for (const name of ['react-native-filament', 'react-native-worklets-core']) {
      assert.ok(!home[name], name);
      assert.ok(comparison[name], name);
    }
    for (const name of ['react-native-webview', 'react-native-worklets', 'react-native-svg']) {
      assert.ok(home[name] && comparison[name], name);
    }
  });
}

test('Lab uses its own install identity and keeps comparison pages out of the main export', () => {
  const { expo } = require('../packages/renderer-lab/app.json');
  for (const variant of ['production', 'preview']) {
    const identity = resolveAppVariant(variant);
    assert.notEqual(expo.ios.bundleIdentifier, identity.bundleIdentifier);
    assert.notEqual(expo.android.package, identity.bundleIdentifier);
    assert.notEqual(expo.scheme, identity.scheme);
  }
  assert.equal(existsSync(join(root, 'public/renderer-lab')), false);
  assert.doesNotMatch(readFileSync(join(root, 'ios/Podfile.lock'), 'utf8'), /react-native-(filament|worklets-core)/);
});
