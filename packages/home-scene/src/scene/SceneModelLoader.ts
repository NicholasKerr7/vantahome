import { useLoader } from '@react-three/fiber';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { gunzipSync } from 'three/addons/libs/fflate.module.js';
import { getModelUrl, type ModelName } from '../embeddedHost';

interface PackedModel {
  bytes: number;
  gzip: string;
}

type PackedDocument = typeof globalThis & {
  __VANTAHOME_PACKED_MODELS?: Partial<Record<ModelName, PackedModel>>;
};

// Match the offline packager's per-model budget.
const MAX_BYTES = 12 * 1024 * 1024;

/** Newer WebViews can skip the intermediate binary string entirely. */
function base64Bytes(encoded: string): Uint8Array<ArrayBuffer> {
  const decoder = Uint8Array as typeof Uint8Array & { fromBase64?: (value: string) => Uint8Array<ArrayBuffer> };
  if (decoder.fromBase64) return decoder.fromBase64(encoded);
  const binary = atob(encoded);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

/** Inflate only the requested signed, self-contained GLB. Never keep a second decoded model cache. */
async function unpackModel(model?: PackedModel): Promise<ArrayBuffer> {
  if (!model || !Number.isInteger(model.bytes) || model.bytes < 12 || model.bytes > MAX_BYTES
    || typeof model.gzip !== 'string' || model.gzip.length > 2 * MAX_BYTES) {
    throw new Error('Missing or invalid offline model.');
  }
  const packed = base64Bytes(model.gzip);
  if (packed.length < 18 || new DataView(packed.buffer).getUint32(packed.length - 4, true) !== model.bytes) {
    throw new Error('Invalid offline model size.');
  }
  // Prefer asynchronous platform decompression. Older WebViews use Three's bundled inflater.
  const buffer = typeof DecompressionStream === 'function'
    ? await new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
    : gunzipSync(packed, { out: new Uint8Array(model.bytes) }).buffer;
  const header = new DataView(buffer);
  if (buffer.byteLength !== model.bytes || header.getUint32(0, true) !== 0x46546c67
    || header.getUint32(4, true) !== 2 || header.getUint32(8, true) !== model.bytes) {
    throw new Error('Invalid offline GLB.');
  }
  return buffer;
}

/** Cache by short model name, retaining the regular file loader for browser previews. */
export class SceneModelLoader extends GLTFLoader {
  /** Feed the parser directly so the WebView never fetches multi-megabyte data URLs. */
  override load(model: ModelName, onLoad: (asset: GLTF) => void, progress?: (event: ProgressEvent) => void, onError?: (error: unknown) => void): void {
    const packed = (globalThis as PackedDocument).__VANTAHOME_PACKED_MODELS;
    if (!packed) return super.load(getModelUrl(model), onLoad, progress, onError);
    void unpackModel(packed[model]).then((bytes) => this.parseAsync(bytes, '')).then(onLoad, onError);
  }
}

/** Fiber caches failed requests under the full key, including paired landscape loads. */
export function clearSceneModels(): void {
  for (const name of ['lower', 'ground', 'upper', 'exterior']) useLoader.clear(SceneModelLoader, name);
  useLoader.clear(SceneModelLoader, ['landscape', 'gate']);
  useLoader.clear(SceneModelLoader, ['landscape', 'exterior']);
}
