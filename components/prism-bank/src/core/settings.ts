import manifest from "../../component.json";

export interface Settings {
  brightness: number;
  colorBalance: number;
  tipOpacity: number;
  hue: number;
  saturation: number;
  edge: 'bottom' | 'top';
  peakPosition: number;
  shoulder: number;
  overlap: number;
  easing: 'swift' | 'smooth' | 'linear';
  delay: number;
  hold: number;
  palette: 'daylight' | 'ultraviolet' | 'ember' | 'tidal' | 'opal' | 'kiln' | 'cinder' | 'custom';
  baseColor: string;
  lowShadow: string;
  upperShadow: string;
  midColor: string;
  upperMid: string;
  highlightColor: string;
  crestColor: string;
  tipColor: string;
  accentPeak: boolean;
  peakShadow: string;
  peakMid: string;
  peakLight: string;
  paper: string;
  columns: number;
  peak: number;
  softness: number;
  duration: number;
  playback: 'once' | 'loop' | 'still';
}
type Definition = {key:string;kind:string;default:string|number|boolean;min?:number;max?:number;maxLength?:number;step?:number;options?:Array<string|{value:string}>};
const definitions: readonly Definition[] = manifest.settings;
export const defaults = Object.freeze(Object.fromEntries(definitions.map(setting => [setting.key, setting.default]))) as Readonly<Settings>;

/** Reject invalid CSS values before they enter markup or inline styles. */
export function resolveSettings(input: unknown = {}): Settings {
 if (!input || typeof input !== 'object' || Array.isArray(input)) throw new TypeError('Settings must be an object');
 const values = input as Record<string, unknown>;
 const output = {...defaults} as Record<string, unknown>;
 for (const [key, value] of Object.entries(values)) {
  const definition = definitions.find(setting => setting.key === key);
  if (!definition) throw new TypeError('Unknown setting: ' + key);
  if (definition.kind === 'number') {
   if (typeof value !== 'number' || !Number.isFinite(value) || value < definition.min! || value > definition.max!) throw new RangeError('Invalid number: ' + key);
   if ((definition.step === 1 || key === 'columns') && !Number.isInteger(value)) throw new RangeError('Expected an integer for ' + key);
  } else if (definition.kind === 'text') {
   if (typeof value !== 'string' || value.length > definition.maxLength!) throw new TypeError('Invalid text: ' + key);
  } else if (definition.kind === 'boolean') {
   if (typeof value !== 'boolean') throw new TypeError('Invalid boolean: ' + key);
  } else if (definition.kind === 'select') {
   if (!definition.options!.some(option => (typeof option === 'string' ? option : option.value) === value)) throw new TypeError('Invalid selection: ' + key);
  } else if (definition.kind === 'color') {
   if (typeof value !== 'string' || !/^(?:transparent|#[0-9a-f]{6}(?:[0-9a-f]{2})?)$/i.test(value)) throw new TypeError('Invalid color: ' + key);
  }
  output[key] = value;
 }
 return output as unknown as Settings;
}
