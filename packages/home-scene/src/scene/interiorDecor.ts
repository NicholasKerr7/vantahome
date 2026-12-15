import { BufferGeometry, Float32BufferAttribute, Shape, ShapeGeometry } from 'three';
import type { InteriorBuilder, Point } from './interiorBuilder';

/** A local print plane keeps the cut-paper relief, shadow gap and slim bronze frame aligned on any wall. */
export function addArt(b: InteriorBuilder, center: Point, width: number, height: number, yaw: number, variant: number) {
  const [x, y, z] = center;
  const c = Math.cos(yaw), s = Math.sin(yaw);
  /** Coordinates on the print run from zero at bottom left to one at top right. */
  function at(u: number, v: number, depth: number): Point {
    return [x + (u - 0.5) * width * c + depth * s, y + (v - 0.5) * height, z - (u - 0.5) * width * s + depth * c];
  }
  b.box('wood', '#38251e', at(0.5, 0.5, 0.019), [width, height, 0.038], 0.004, yaw);
  b.box('metal', '#c29b63', at(0.5, 0.5, 0.037), [width - 0.014, height - 0.014, 0.008], 0, yaw);
  b.box('matte', '#eedcc2', at(0.5, 0.5, 0.042), [width - 0.033, height - 0.033, 0.004], 0, yaw);
  let depth = 0.0445;
  /** Overlapping contour layers sit just proud of their canvas. */
  function paper(shape: Shape, tint: string) {
    const surface = new ShapeGeometry(shape, 16);
    surface.translate(-0.5, -0.5, 0).scale(width, height, 1).rotateY(yaw).translate(...at(0.5, 0.5, depth));
    b.mesh('matte', tint, surface);
    depth += 0.0007;
  }
  /** Keep a circular sun on either a portrait or landscape canvas. */
  function disk(u: number, v: number, r: number, tint: string) {
    const sun = new Shape();
    sun.absellipse(u, v, r / width, r / height, 0, 2 * Math.PI, false, 0);
    paper(sun, tint);
  }
  if (variant === 0) {
    disk(0.67, 0.69, Math.min(width, height) * 0.156, '#cc784b');
    const dunes = new Shape();
    dunes.moveTo(0.065, 0.52);
    dunes.bezierCurveTo(0.28, 0.79, 0.42, 0.36, 0.935, 0.55);
    dunes.lineTo(0.935, 0.07); dunes.lineTo(0.065, 0.07);
    paper(dunes, '#c2a080');
    const shore = new Shape();
    shore.moveTo(0.065, 0.29);
    shore.bezierCurveTo(0.46, 0.19, 0.55, 0.57, 0.935, 0.44);
    shore.lineTo(0.935, 0.07); shore.lineTo(0.065, 0.07);
    paper(shore, '#495c58');
    const hill = new Shape();
    hill.moveTo(0.065, 0.41);
    hill.bezierCurveTo(0.38, 0.41, 0.47, 0.06, 0.935, 0.19);
    hill.lineTo(0.935, 0.07); hill.lineTo(0.065, 0.07);
    paper(hill, '#283333');
    for (let i = 0; i < 5; i++) {
      const h = 0.422 - i * 0.025;
      b.tube('metal', '#ceac73', [at(0.07, h, 0.048), at(0.28, h - 0.054, 0.048),
        at(0.55, h - 0.186, 0.048), at(0.93, h - 0.17, 0.048)], 0.0024);
    }
  } else {
    const arch = new Shape();
    arch.moveTo(0.09, 0.105); arch.lineTo(0.09, 0.5);
    arch.bezierCurveTo(0.09, 1.04, 0.63, 1.04, 0.63, 0.5);
    arch.lineTo(0.63, 0.105);
    paper(arch, '#a45136');
    disk(0.713, 0.71, Math.min(width, height) * 0.114, '#d49b52');
    const pool = new Shape();
    pool.moveTo(0.25, 0.105); pool.bezierCurveTo(0.25, 0.35, 0.8, 0.31, 0.91, 0.73);
    pool.lineTo(0.91, 0.105);
    paper(pool, '#304643');
    for (let i = 0; i < 7; i++) {
      const r = 0.06 + i * 0.022;
      const points = [at(0.39 - r, 0.15, 0.048)];
      for (let k = 0; k <= 10; k++) {
        const angle = Math.PI * k / 10;
        points.push(at(0.39 - r * Math.cos(angle), 0.51 + 1.36 * r * Math.sin(angle), 0.048));
      }
      points.push(at(0.39 + r, 0.15, 0.048));
      b.tube('matte', '#efd6a6', points, 0.003);
    }
  }
}

/** Build folded leaves along gently spreading stems. The vase stays independent of the foliage. */
export function addPlant(b: InteriorBuilder, [x, y, z]: Point, height: number, width: number) {
  for (let branch = 0; branch < 7; branch++) {
    const angle = branch * 2.4;
    const dx = Math.cos(angle), dz = Math.sin(angle);
    const spread = (0.055 + branch * 0.029) * width;
    const rise = height * (0.86 - 0.071 * branch);
    b.rod('leaf', '#524d26', [x, y, z], [x + dx * spread, y + rise, z + dz * spread], width * 0.005, 5);
    for (let i = 0; i < 3; i++) {
      const along = 0.56 + i * 0.217;
      const a = angle + [0.8, -0.89, 0][i];
      const u = Math.cos(a), v = Math.sin(a);
      const vertices: number[] = [];
      const indices: number[] = [];
      for (let j = 0; j <= 5; j++) {
        const t = j / 5;
        const length = width * t * (0.185 + 0.029 * i);
        const half = Math.sin(t * Math.PI) * width * 0.064;
        const h = y + rise * along + height * (Math.sin(t * 2.6) * 0.097 + t * (0.06 - 0.014 * branch));
        for (const edge of [-1, 0, 1]) {
          vertices.push(x + dx * spread * along + u * length - v * half * edge, h - Math.abs(edge) * half * 0.43,
            z + dz * spread * along + v * length + u * half * edge);
        }
        const n = j * 3;
        if (n) indices.push(n-3,n-2,n, n,n-2,n+1, n-2,n-1,n+1, n+1,n-1,n+2);
      }
      const blade = new BufferGeometry();
      blade.setAttribute('position', new Float32BufferAttribute(vertices, 3));
      blade.setIndex(indices);
      b.mesh('leaf', ['#46593b', '#69804a', '#354d3a', '#617449'][(i + branch) % 4], blade);
    }
  }
}

/** Scalloped reading chair with a low brass swivel base and a cushion aligned to the backrest. */
export function addSwivelChair(b: InteriorBuilder, x: number, z: number, yaw: number,
  [base, seat, back, trim]: [string, string, string, string]) {
  b.drum('metal', '#493b30', [x, 0.065, z], [0.543, 0.096, 0.543]);
  b.drum('metal', '#b98b54', [x, 0.117, z], [0.582, 0.016, 0.582]);
  b.lathe('fabric', base, [x, 0.123, z], [
    [0, 0], [0.295, 0], [0.359, 0.021], [0.402, 0.119], [0.403, 0.171], [0.373, 0.208], [0, 0.208],
  ]);
  b.lathe('fabric', seat, [x, 0.319, z], [
    [0, 0], [0.312, 0], [0.352, 0.029], [0.359, 0.086], [0.338, 0.14], [0.278, 0.155], [0, 0.154],
  ]);
  const seam: Point[] = [];
  for (let i = -7; i <= 7; i++) {
    const a = yaw + i * 0.237;
    const height = 0.627 - 0.223 * (i / 7) ** 2;
    const sx = Math.sin(a), sz = Math.cos(a);
    b.box('fabric', back, [x + 0.385 * sx, 0.235 + height / 2, z + 0.385 * sz],
      [0.133, height, 0.145], 0.058, [0.085, a, 0]);
    seam.push([x + 0.412 * sx, 0.23 + height, z + 0.412 * sz]);
  }
  b.tube('fabric', trim, seam, 0.008);
  b.box('fabric', '#cfb898', [x + Math.sin(yaw) * 0.19, 0.603, z + Math.cos(yaw) * 0.19], [0.425, 0.284, 0.142], 0.07, [0.29, yaw, 0.053]);
}
