import manifest from "../../component.json";

export interface Settings {
  face: 'geist-serif' | 'serif' | 'sans';
  alignment: 'left' | 'center' | 'right';
  scale: number;
  tracking: number;
  lineHeight: number;
  wordGap: number;
  captionSize: number;
  captionOpacity: number;
  softness: number;
  breakup: number;
  rewetStrength: number;
  inset: number;
  captionGap: number;
  fibre: number;
  rewetTime: number;
  order: 'forward' | 'reverse' | 'together';
  delay: number;
  hold: number;
  headline: string;
  caption: string;
  showCaption: boolean;
  paper: string;
  ink: string;
  strength: number;
  dryTime: number;
  stagger: number;
  playback: 'once' | 'loop' | 'still';
  respond: boolean;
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
   if (definition.step === 1 && !Number.isInteger(value)) throw new RangeError('Expected an integer for ' + key);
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
