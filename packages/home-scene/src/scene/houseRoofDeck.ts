import { BufferGeometry, Float32BufferAttribute, Mesh, MeshStandardMaterial, Vector3, type Group, type Object3D } from 'three';

/** Cover the authored horizontal slab up to its actual external edges, including the inset returns. */
export function addRoofDeck(source: Object3D, detail: Group) {
  const roof = source.getObjectByName('roof--chalk');
  if (!(roof instanceof Mesh)) return;
  roof.updateWorldMatrix(true, false);
  const vertices = roof.geometry.getAttribute('position');
  const indices = roof.geometry.getIndex();
  const points = [new Vector3(), new Vector3(), new Vector3()];
  const positions: number[] = [];
  for (let i = 0; i < (indices?.count ?? vertices.count); i += 3) {
    points.forEach((point, index) => point.fromBufferAttribute(vertices, indices?.getX(i + index) ?? i + index)
      .applyMatrix4(roof.matrixWorld));
    if (points.every((point) => Math.abs(point.y - 5.6896) < 0.002)) {
      for (const point of points) positions.push(point.x, point.y + 0.005, point.z);
    }
  }
  if (!positions.length) return;
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  const material = new MeshStandardMaterial({
    color: '#aaa295', roughness: 0.84, envMapIntensity: 0.56,
    // At Landscape distances the 5 mm finish can share a depth value with the white slab.
    // A fixed bias keeps the paving in front without pulling it over the fascia at shallow angles.
    polygonOffset: true, polygonOffsetUnits: -4,
  });
  // World-scale pavers. Prefilter the 10 mm joints as the camera pulls back to avoid moiré.
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = 'varying vec2 deckUV;\n' + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n deckUV = position.xz / vec2(1.04, 0.81);');
    shader.fragmentShader = 'varying vec2 deckUV;\n' + shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      vec2 cell = floor(deckUV);
      vec2 edge = 0.5 - abs(fract(deckUV) - 0.5);
      vec2 footprint = max(fwidth(deckUV), vec2(0.0001));
      vec2 joints = (1.0 - smoothstep(vec2(0.0), footprint + 0.006, edge))
        * min(vec2(1.0), vec2(0.012) / footprint);
      float variation = fract(sin(dot(cell, vec2(82.391, 77.534))) * 1724.37) - 0.5;
      diffuseColor.rgb *= 1.0 + variation * 0.083 - 0.5 * max(joints.x, joints.y);
    `);
  };
  material.customProgramCacheKey = () => 'house-roof-deck-v1';
  const deck = new Mesh(geometry, material);
  deck.name = 'house-roof-deck';
  deck.receiveShadow = true;
  detail.add(deck);
}
