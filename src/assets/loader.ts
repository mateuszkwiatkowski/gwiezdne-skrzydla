import type { Group } from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';

export class AssetError extends Error {
  constructor(
    message: string,
    readonly url: string,
  ) {
    super(message);
  }
}

const loader = new GLTFLoader();

/** Loads a GLB with progress (0..1). Rejects with AssetError if the file is missing or broken. */
export function loadGLB(url: string, onProgress?: (p: number) => void): Promise<GLTF & { scene: Group }> {
  return new Promise((resolve, reject) => {
    loader.load(
      url,
      (gltf) => resolve(gltf as GLTF & { scene: Group }),
      (e) => {
        if (e.lengthComputable && onProgress) onProgress(e.loaded / e.total);
      },
      (err) => reject(new AssetError(err instanceof Error ? err.message : String(err), url)),
    );
  });
}
