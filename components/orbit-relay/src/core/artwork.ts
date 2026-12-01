import {arclenSymbol,symbols} from '../../../patch-panel/src/core/artwork';

export {arclenSymbol};

const providers = ['Perplexity','ChatGPT','Grok','Claude','Google Gemini','Qwen','DeepSeek','Mistral'];
const providerMarks = new Map(providers.map((name,index)=>[name.toLowerCase().replaceAll(' ',''),symbols[index]]));

const paths: Record<string, string> = {
  flare: "M11 2h2l1.5 6 4.8-3.5 1.4 1.4-3.2 4.7L23 12v1.8l-5.9 1.1 3 4.6-1.5 1.4-4.6-3.3-1.4 5.2h-2l-1.2-5.7-4.6 3.2-1.4-1.5 3.4-4.6L1 12.9v-2l6-1.2-3-4.5 1.5-1.4 4.4 3.3z",
  fold: "M2 3h20l-9 9H3zM3 14h10v9z",
  crest: "M2 18 12 2l10 16h-5l-5-8-5 8zM6 20h12v2H6z",
  orbit: "M12 2a10 10 0 1 0 10 10h-4a6 6 0 1 1-6-6zM16 2h6v6h-6z",
  stair: "M2 16h6V9h6V3h8v7h-6v7h-6v5H2z",
  petal: "M12 12C-3 9 7-5 12 9c6-14 16-1 3 3 14 6 1 15-3 3-5 13-17 1 0-3z",
  arc: "M2 20V12a10 10 0 0 1 20 0v8h-5v-8a5 5 0 1 0-10 0v8z",
  notch:"M2 3h9v9H2zM13 3h9v9h-9zM2 14h9v8H2zM13 14h9l-9 9z",
  prism:"M12 1 23 18l-11 5L1 18zm0 7L6 16l6-2 6 2z",
  pulse:"M1 12h4l4-9h3l2 13 3-8h3l3 5v3h-4l-1-2-4 9h-3L9 10l-2 5H1z",
  coil:"M12 2a10 10 0 1 0 10 10h-4a6 6 0 1 1-6-6h5V2zm0 7a3 3 0 1 0 0 6h5v-3h-4V9z",
  lattice:"M5 2h4v4h6V2h4v4h3v4h-3v4h3v4h-3v4h-4v-4H9v4H5v-4H2v-4h3v-4H2V6h3zm4 8v4h6v-4z",
  delta:"M2 21 12 2l10 19H13l-2-4h4l-3-6-5 10z",
  crescent:"M17 2A10 10 0 1 0 22 16a9 9 0 0 1-5-14z",
  signal:"M2 17h4v5H2zm6-5h4v10H8zm6-5h4v15h-4zm6-5h3v20h-3z",
  kite:"M12 1 23 11 12 16 1 11zm-8 14 8 4 8-4-8 9z",
};

export function artwork(key:string) {
  const provider=providerMarks.get(key);
  if(provider)return provider.replace('<svg ','<svg fill="currentColor" aria-hidden="true" ');
  const path = Object.hasOwn(paths, key) ? paths[key] : paths.flare;
  return `<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" fill-rule="evenodd"><path d="${path}"/></svg>`;
}

export const artworkChoices = Object.fromEntries([
  ...providers.map(name=>[name.toLowerCase().replaceAll(' ',''),name]),
  ...Object.keys(paths).map(key=>[key,key[0].toUpperCase()+key.slice(1)]),
]);
