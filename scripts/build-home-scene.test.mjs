import assert from 'node:assert/strict';
import { gunzipSync } from 'node:zlib';
import { test } from 'node:test';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { MODEL_NAMES, retireLegacyLabPages, contentSecurityPolicy, createNativeHtml, escapeScriptContent, sha256, validateGlb, validateWebBuild } from './build-home-scene.mjs';

/** Create the minimum web artifact inventory and always remove temporary test files. */
async function withWebBuild(run) {
  const root = await mkdtemp(join(tmpdir(), 'vantahome-card-package-'));
  try {
    await mkdir(join(root, 'models'));
    await mkdir(join(root, 'assets'));
    for (const file of ['index.html', 'embedded.html', 'models/site-layout.json', ...MODEL_NAMES.map((name) => `models/${name}.glb`)]) {
      await writeFile(join(root, file), 'fixture');
    }
    await run(root);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

/** Build a JPEG boundary fixture; image decoding is separately checked in the browser sweep. */
function jpegBoundary(bytes = 32) {
  const buffer = Buffer.alloc(bytes);
  buffer.writeUInt16BE(0xffd8, 0);
  buffer.writeUInt16BE(0xffd9, bytes - 2);
  return buffer;
}

test('requires the published model metadata to match the same layout used by the renderer', async () => {
  await withWebBuild(async (root) => {
    await writeFile(join(root, 'models/site-layout.json'), 'stale');
    await assert.rejects(validateWebBuild(root, 'fixture'), /does not match the scene layout/u);
  });
});

test('packages bounded card references while rejecting unrelated or malformed image output', async () => {
  await withWebBuild(async (root) => {
    const path = join(root, 'assets/device-tv-abcd.jpg');
    await writeFile(path, jpegBoundary());
    assert.equal((await validateWebBuild(root, 'fixture'))['assets/device-tv-abcd.jpg'].bytes, 32);
    await writeFile(path, '<svg>not a JPEG</svg>');
    await assert.rejects(validateWebBuild(root, 'fixture'), /complete JPEG/u);
    await rm(path);
    await writeFile(join(root, 'assets/unrelated.jpg'), jpegBoundary());
    await assert.rejects(validateWebBuild(root, 'fixture'), /Unexpected generated web asset/u);
  });
});

test('rejects oversized individual and combined card artwork payloads', async () => {
  await withWebBuild(async (root) => {
    const path = join(root, 'assets/room-living-abcd.jpg');
    await writeFile(path, jpegBoundary(128 * 1024 + 1));
    await assert.rejects(validateWebBuild(root, 'fixture'), /128 KiB/u);
    await rm(path);
    for (let index = 0; index < 17; index += 1) {
      await writeFile(join(root, `assets/device-${index}-abcd.jpg`), jpegBoundary(128 * 1024));
    }
    await assert.rejects(validateWebBuild(root, 'fixture'), /2 MiB combined/u);
  });
});

/** Construct a minimal valid GLB to exercise the packaging boundary without large fixtures. */
function glb(document) {
  const json = JSON.stringify(document);
  const padded = json.padEnd(Math.ceil(Buffer.byteLength(json) / 4) * 4, ' ');
  const bytes = Buffer.alloc(20 + Buffer.byteLength(padded));
  bytes.write('glTF');
  bytes.writeUInt32LE(2, 4);
  bytes.writeUInt32LE(bytes.length, 8);
  bytes.writeUInt32LE(Buffer.byteLength(padded), 12);
  bytes.writeUInt32LE(0x4e4f534a, 16);
  bytes.write(padded, 20);
  return bytes;
}

test('validates complete self-contained version 2 model files', () => {
  assert.doesNotThrow(() => validateGlb(glb({ asset: { version: '2.0' }, images: [{ uri: 'data:image/png;base64,AAAA' }] }), 'model'));
  assert.throws(() => validateGlb(Buffer.from('glTF'), 'model'), /complete GLB/u);
  const truncated = glb({ asset: { version: '2.0' } });
  truncated.writeUInt32LE(truncated.length + 4, 8);
  assert.throws(() => validateGlb(truncated, 'model'), /complete GLB/u);
});

test('rejects model dependencies that would bypass offline packaging', () => {
  for (const extension of ['KHR_draco_mesh_compression', 'EXT_meshopt_compression', 'KHR_texture_basisu']) {
    assert.throws(() => validateGlb(glb({ asset: { version: '2.0' }, extensionsUsed: [extension] }), 'model'), /compressed exports/u);
  }
  for (const uri of ['https://example.com/texture.png', '../texture.png', 'file:///tmp/model.bin']) {
    assert.throws(() => validateGlb(glb({ asset: { version: '2.0' }, images: [{ uri }] }), 'model'), /external model resources/u);
  }
  assert.throws(() => validateGlb(glb({ asset: { version: '2.0' }, buffers: [{ uri: 'model.bin' }] }), 'model'), /external model resources/u);
});

test('escapes closing script text without changing case or embedded string values', () => {
  const source = 'globalThis.sample="</script><script>alert(1)</script>";';
  const escaped = escapeScriptContent(source);
  assert.equal(escaped.includes('</script'), false);
  assert.equal(escaped, 'globalThis.sample="<\\/script><script>alert(1)<\\/script>";');
  assert.equal(escapeScriptContent('"</ScRiPt>"'), '"<\\/ScRiPt>"');
});

test('native HTML contains only content-hashed scripts and every embedded model', () => {
  const bytes = glb({ asset: { version: '2.0' } });
  const models = Object.fromEntries(MODEL_NAMES.map((name) => [name, bytes]));
  const html = createNativeHtml('globalThis.sample="</script>";', 'body{color:white}', models);
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/gu)].map((match) => match[1]);
  assert.equal(scripts.length, 2);
  assert.equal(html.includes('globalThis.__VANTAHOME_EMBEDDED__=true'), true);
  for (const script of scripts) assert.ok(html.includes(`'sha256-${sha256(script, 'base64')}'`));
  const packed = JSON.parse(scripts[0].split('__VANTAHOME_PACKED_MODELS=')[1].slice(0, -1));
  assert.deepEqual(Object.keys(packed), MODEL_NAMES);
  for (const name of MODEL_NAMES) {
    assert.equal(packed[name].bytes, bytes.length);
    assert.deepEqual(gunzipSync(Buffer.from(packed[name].gzip, 'base64')), bytes);
  }
  assert.equal(html.includes('data:model/gltf-binary'), false);
  assert.equal(html.includes('src="'), false);
  assert.equal(html.includes('localhost'), false);
  assert.equal(html, createNativeHtml('globalThis.sample="</script>";', 'body{color:white}', models));
});

test('native packaging rejects missing models and hostile closing style sequences', () => {
  assert.throws(() => createNativeHtml('', '', {}), /Missing embedded model/u);
  const models = Object.fromEntries(MODEL_NAMES.map((name) => [name, Buffer.from('fixture')]));
  assert.throws(() => createNativeHtml('', '</style><script>', models), /closing style tag/u);
});

test('CSP permits only local resource decoding and the known weather provider', () => {
  const native = contentSecurityPolicy(["'sha256-example'"], true);
  assert.ok(native.includes('connect-src data: blob: https://api.open-meteo.com'));
  assert.ok(native.includes("default-src 'none'"));
  assert.equal(native.includes('unsafe-eval'), false);
  assert.equal(native.includes("script-src 'unsafe-inline'"), false);
  assert.equal(native.includes("'self'"), false);
  assert.ok(contentSecurityPolicy(["'self'"]).includes("connect-src 'self' data: blob: https://api.open-meteo.com"));
});

test('an upgrade removes only legacy generated comparison pages, never unrelated files', async () => {
  await withWebBuild(async (root) => {
    const folder = join(root, 'public/renderer-lab');
    const page = join(folder, 'bedroom.html');
    const extra = join(folder, 'property.html');
    await mkdir(folder, { recursive: true });
    await writeFile(page, '<script>window.__VANTA_LAB_MODELS__={}</script>');
    await writeFile(extra, 'custom page');
    await assert.rejects(retireLegacyLabPages(root), /Unexpected file/);
    assert.equal(await readFile(extra, 'utf8'), 'custom page');
    await rm(extra);
    await retireLegacyLabPages(root);
    await assert.rejects(readFile(page), { code: 'ENOENT' });
    await retireLegacyLabPages(root);
  });
});
