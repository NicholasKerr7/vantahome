import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { PMREMGenerator, type WebGLRenderTarget } from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/** Bake one small, local reflection environment per graphics context. */
export function MaterialEnvironment() {
  const gl = useThree(state => state.gl);
  const scene = useThree(state => state.scene);
  const invalidate = useThree(state => state.invalidate);
  useEffect(() => {
    const canvas = gl.domElement;
    const previous = scene.environment;
    let environment: WebGLRenderTarget | undefined;

    /** Render-target contents cannot survive background GPU eviction. Rebuild before the next paint. */
    function bake() {
      if (environment || gl.getContext().isContextLost()) return;
      const generator = new PMREMGenerator(gl);
      const studio = new RoomEnvironment();
      try {
        environment = generator.fromScene(studio, 0.04);
        scene.environment = environment.texture;
        invalidate();
      } finally {
        studio.dispose();
        generator.dispose();
      }
    }

    /** Release old WebGL resources before the browser installs a new context. */
    function release() {
      if (!environment) return;
      if (scene.environment === environment.texture) scene.environment = previous;
      environment.dispose();
      environment = undefined;
    }

    bake();
    canvas.addEventListener('webglcontextlost', release);
    canvas.addEventListener('webglcontextrestored', bake);
    return () => {
      canvas.removeEventListener('webglcontextlost', release);
      canvas.removeEventListener('webglcontextrestored', bake);
      release();
    };
  }, [gl, scene, invalidate]);
  return null;
}
