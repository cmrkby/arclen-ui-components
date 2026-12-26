import {defaults,type Settings} from './settings';
export function setTheme(root:HTMLElement,s:Settings,light:MediaQueryList){
  const doc=root.ownerDocument;
  const env=doc.documentElement.dataset,mode=env.previewTheme||env.dsTheme||env.theme;
  const paper=mode==='light'||(mode!=='dark'&&light.matches);
  const channel=(i:number)=>parseInt(s.ground.slice(i,i+2),16);
  const brightness=channel(1)*.2126+channel(3)*.7152+channel(5)*.0722;
  root.toggleAttribute('data-light',s.followTheme?paper:brightness>=142);
  if(s.followTheme){
    root.style.setProperty('--io-ground',paper?'#fff':defaults.ground);
    root.style.setProperty('--io-ink',paper?'#111':defaults.ink);
    root.style.setProperty('--io-accent',paper?'#667283':defaults.accent);
  }
}
