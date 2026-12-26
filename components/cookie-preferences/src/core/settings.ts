import manifest from '../../component.json';

export type Settings = {
  width: number;
  radius: number;
  frame: number;
  padding: number;
  alignment: 'start' | 'center';
  font: 'geist' | 'system' | 'serif' | 'inherit';
  googleFont: string;
  headingSize: number;
  weight: number;
  size: number;
  leading: number;
  actionStyle: 'solid' | 'soft' | 'line';
  buttonLayout: 'pair' | 'stack';
  buttonHeight: number;
  buttonRadius: number;
  buttonGap: number;
  symbol: 'metal' | 'line' | 'none';
  iconSize: number;
  iconGap: number;
  crumbs: boolean;
  manageIcon: boolean;
  rowPadding: number;
  switchHeight: number;
  switchShape: 'pill' | 'round' | 'square';
  dividers: boolean;
  showDetails: boolean;
  savedHeight: number;
  savedRadius: number;
  savedIconSize: number;
  savedSize: number;
  editStyle: 'raised' | 'line' | 'plain';
  followTheme: boolean;
  ground: string;
  ink: string;
  accent: string;
  transparent: boolean;
  surface: number;
  outline: number;
  muted: number;
  depth: 'soft' | 'high' | 'flat';
  sheen: boolean;
  heading: string;
  description: string;
  manageLabel: string;
  rejectLabel: string;
  acceptLabel: string;
  saveLabel: string;
  cancelLabel: string;
  essential: string;
  essentialInfo: string;
  locked: string;
  preferences: string;
  preferencesInfo: string;
  analytics: string;
  analyticsInfo: string;
  savedNone: string;
  savedSome: string;
  savedAll: string;
  editLabel: string;
  cookieLabel: string;
  cookieHref: string;
  privacyLabel: string;
  privacyHref: string;
  duration: number;
  travel: number;
  easing: 'original' | 'smooth' | 'crisp' | 'linear';
  stagger: number;
  openTime: number;
  cancelTime: number;
  saveTime: number;
  reopenTime: number;
  switchTime: number;
  tilt: number;
  spread: number;
  checkDelay: number;
};

export const defaults=Object.fromEntries(manifest.settings.map(field=>[field.key,field.default])) as Settings;

function link(text:string) {
  // Policy links may stay on the host or open an explicit web URL.
  if (!text || /[\s\\]/u.test(text) || Array.from(text).some(c=>c.charCodeAt(0)<32) || text.startsWith('//')) return '';
  if (/^(?:\/|#|\.\.?\/)/.test(text)) return text;
  try {
    const url=new URL(text);
    return /^https?:$/.test(url.protocol) && !url.username && !url.password ? url.href : '';
  } catch { return ''; }
}

export function resolveSettings(input:unknown={},base=defaults):Settings {
  const patch=input && typeof input==='object' ? input as Record<string,unknown> : {};
  const next={...base};
  for(const field of manifest.settings) {
    const k=field.key;
    if(!Object.hasOwn(patch,k)) continue;
    const v=patch[k];
    if(field.kind==='number' && typeof v==='number' && Number.isFinite(v)){
      const step=field.step!;
      Object.assign(next,{[k]:Math.min(field.max!,Math.max(field.min!,Math.round(v/step)*step))});
    } else if(field.kind==='boolean' && typeof v==='boolean') Object.assign(next,{[k]:v});
    else if(typeof v==='string') {
      if(field.kind==='select' && field.options?.some(o=>o.value===v)) Object.assign(next,{[k]:v});
      if(field.kind==='color' && /^#[\da-f]{6}$/i.test(v)){
        Object.assign(next,{[k]:v});
        if(typeof patch.followTheme!=='boolean')next.followTheme=false;
      }
      if(field.kind==='text'){
        const text=Array.from(v.trim().replace(/\s+/g,' ')).slice(0,field.maxLength).join('');
        if(k==='googleFont')next.googleFont=/^[\p{L}\p{N} .-]+$/u.test(text)?text:'';
        else if(k.endsWith('Href'))Object.assign(next,{[k]:link(text)});
        else Object.assign(next,{[k]:text||field.default});
      }
    }
  }
  return next;
}
export type Choices={preferences:boolean;analytics:boolean};
export type Decision='accept'|'reject'|'save';
export type Change={choices:Choices;reason:Decision};
export function choices(input?:Partial<Choices>|null):Choices{
  return {preferences:input?.preferences===true,analytics:input?.analytics===true};
}
