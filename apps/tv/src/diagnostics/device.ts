import { audio } from './audio.ts';

/** Facts the browser reports about itself. */
export function describeDevice() {
  const gl = document.createElement('canvas').getContext('webgl2');
  const info = gl?.getExtension('WEBGL_debug_renderer_info');
  return {
    userAgent: navigator.userAgent,
    chromium: /Chrome\/(\d+)/.exec(navigator.userAgent)?.[1] ?? 'nieznany',
    viewport: `${innerWidth}×${innerHeight}`,
    pixelRatio: devicePixelRatio,
    cores: navigator.hardwareConcurrency,
    memoryGb: (navigator as { deviceMemory?: number }).deviceMemory ?? null,
    webgl2: !!gl,
    gpu: gl ? String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)) : null,
    webgpu: 'gpu' in navigator,
    audioSampleRate: audio.sampleRate,
    audioBaseLatencyMs: Math.round(audio.baseLatency * 1000),
    /** What the browser claims; the tapping test shows what it really is. */
    audioOutputLatencyMs: Math.round((audio.outputLatency || 0) * 1000),
  };
}
