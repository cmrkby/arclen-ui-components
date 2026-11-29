/** Public surface used by Studio Loader from the included Paper Shaders 0.0.80 runtime. */
type Uniforms = Record<string, boolean | number | number[] | number[][] | HTMLImageElement | undefined>;
export declare class ShaderMount {
  constructor(parent: HTMLElement, fragment: string, uniforms: Uniforms, context?: WebGLContextAttributes,
    speed?: number, frame?: number, minPixelRatio?: number, maxPixelCount?: number, mipmaps?: string[]);
  canvasElement: HTMLCanvasElement;
  setUniforms(uniforms: Uniforms): void;
  setSpeed(speed: number): void;
  dispose(): void;
}
export declare const gemSmokeFragmentShader: string;
export declare const GemSmokeShapes: {readonly diamond: 3};
export declare const ShaderFitOptions: {readonly contain: 1};
export declare function getShaderColorFromString(color: string): [number, number, number, number];
