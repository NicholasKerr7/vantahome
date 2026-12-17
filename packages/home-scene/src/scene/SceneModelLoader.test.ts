import { gzipSync } from 'node:zlib';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SceneModelLoader } from './SceneModelLoader';

/** One valid binary glTF with a named empty scene and no external resources. */
function packScene() {
  const json = JSON.stringify({ asset: { version: '2.0' }, scenes: [{ name: 'Ground' }], scene: 0 });
  const padded = json.padEnd(Math.ceil(json.length / 4) * 4);
  const bytes = Buffer.alloc(20 + padded.length);
  bytes.write('glTF');
  bytes.writeUInt32LE(2, 4);
  bytes.writeUInt32LE(bytes.length, 8);
  bytes.writeUInt32LE(padded.length, 12);
  bytes.write('JSON', 16);
  bytes.write(padded, 20);
  return { gzip: gzipSync(bytes).toString('base64'), bytes: bytes.length };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('offline scene models', () => {
  it.each([true, false])('loads only the requested floor without fetching (platform decompression %s)', async (native) => {
    const otherFloor = vi.fn();
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    vi.stubGlobal('__VANTAHOME_PACKED_MODELS', { ground: packScene(), get upper() { return otherFloor(); } });
    if (!native) vi.stubGlobal('DecompressionStream', undefined);
    const asset = await new SceneModelLoader().loadAsync('ground');
    expect(asset.scene.name).toBe('Ground');
    expect(otherFloor).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('rejects missing, oversized and corrupt local assets without attempting network recovery', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    const pack = packScene();
    const broken = { ...pack, gzip: gzipSync(Buffer.alloc(pack.bytes)).toString('base64') };
    const loader = new SceneModelLoader();
    for (const ground of [undefined, { ...pack, bytes: 14 * 1024 * 1024 }, { ...pack, bytes: 64 }, broken]) {
      vi.stubGlobal('__VANTAHOME_PACKED_MODELS', { ground });
      await expect(loader.loadAsync('ground')).rejects.toThrow(/offline/i);
    }
    expect(fetch).not.toHaveBeenCalled();
  });
});
