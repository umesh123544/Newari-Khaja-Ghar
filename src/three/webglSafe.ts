import * as THREE from 'three';

let cachedIsSoftwareGl: boolean | null = null;

export function detectSoftwareGlFromContext(
  gl: WebGLRenderingContext | WebGL2RenderingContext | null | undefined
): boolean {
  if (!gl) return true;
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    const isSoft = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    cachedIsSoftwareGl = isSoft;
    return isSoft;
  } catch {
    return false;
  }
}

export function createSafeWebGLRenderer(preferAntialias = true): {
  renderer: THREE.WebGLRenderer;
  isSoftwareGl: boolean;
} {
  // Never allocate a throwaway canvas and call WEBGL_lose_context.loseContext():
  // Chromium counts synthetic context losses per origin and blocks subsequent WebGL creation.
  const useAntialias =
    preferAntialias && (cachedIsSoftwareGl === null ? true : !cachedIsSoftwareGl);
  const attempts: THREE.WebGLRendererParameters[] = [
    {
      antialias: useAntialias,
      powerPreference: cachedIsSoftwareGl ? 'default' : 'high-performance',
      failIfMajorPerformanceCaveat: false,
    },
    {
      antialias: false,
      powerPreference: 'default',
      failIfMajorPerformanceCaveat: false,
    },
    {
      antialias: false,
      powerPreference: 'low-power',
      failIfMajorPerformanceCaveat: false,
    },
  ];

  let lastError: unknown = null;
  for (const params of attempts) {
    try {
      const renderer = new THREE.WebGLRenderer(params);
      const gl = renderer.getContext();
      if (!gl || gl.isContextLost?.()) {
        renderer.dispose();
        continue;
      }
      const isSoftwareGl = detectSoftwareGlFromContext(gl);
      return { renderer, isSoftwareGl };
    } catch (err) {
      lastError = err;
    }
  }

  // Last-resort WebGL 1 fallback if WebGL 2 context creation is rejected
  try {
    const canvas = document.createElement('canvas');
    const gl1 = canvas.getContext('webgl', {
      antialias: false,
      powerPreference: 'default',
      failIfMajorPerformanceCaveat: false,
    });
    if (gl1 && !gl1.isContextLost?.()) {
      const renderer = new THREE.WebGLRenderer({ canvas, context: gl1 });
      const isSoftwareGl = detectSoftwareGlFromContext(gl1);
      return { renderer, isSoftwareGl };
    }
  } catch (err) {
    lastError = err;
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('THREE.WebGLRenderer: Error creating WebGL context.');
}
