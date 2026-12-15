import { DataTexture, LinearFilter, LinearMipmapLinearFilter, SRGBColorSpace } from 'three';

/** One small mipmapped cell grid avoids hundreds of metallic strips shimmering at property scale. */
export function createPavilionCells(): DataTexture {
  const cell = 24;
  const width = 6 * cell;
  const height = 12 * cell;
  const pixels = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const offset = (y * width + x) * 4;
      // Fine brushed conductors on blue-black silicon, with a subtle alternating tile tone.
      const conductor = x % cell === 0 || y % cell === 0;
      const shade = (Math.floor(x / cell) + Math.floor(y / cell)) % 2;
      pixels[offset] = conductor ? 91 : 23 + shade;
      pixels[offset + 1] = conductor ? 119 : 49 + shade;
      pixels[offset + 2] = conductor ? 148 : 81 + 2 * shade;
      pixels[offset + 3] = 255;
    }
  }
  const texture = new DataTexture(pixels, width, height);
  texture.name = 'Pavilion photovoltaic cells';
  texture.colorSpace = SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}
