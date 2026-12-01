import {diagram} from './diagram';
import {defaults,resolveSettings,type Settings} from './settings';
export {defaults,resolveSettings,type Settings};

const entities:Record<string,string>={'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'};
function escape(text:string){return text.replace(/[&<>"']/g,c=>entities[c]);}
export function render(input:unknown=defaults){
  const s=resolveSettings(input);
  const style=['ground','ink','badge','ring','signal','signalEnd','track'].map(k=>'--pp-'+k+':'+s[k as keyof Settings]).join(';')+';--pp-width:'+s.boardWidth+'px';
  const controls=s.showControls?'<div class="pp-switch" aria-label="Diagram layout" role="group">'+(['branch','columns'] as const).map(layout=>{
    const label=layout==='branch'?s.branchLabel:s.columnLabel;
    return '<button type="button" data-layout="'+layout+'" aria-pressed="'+(layout===s.layout)+'">'+escape(label.trim()||(layout==='branch'?'Branch':'Columns'))+'</button>';
  }).join('')+'</div>':'';
  return '<div class="pp-stage" data-blend="'+s.blendSignal+'" data-fit="'+s.framing+'" data-running="'+s.play+'" style="'+style+'">'+controls+'<div class="pp-panel">'+diagram(s,s.layout)+'</div></div>';
}
export function mount(host:HTMLElement,input:unknown=defaults){
  let s=resolveSettings(input),layout=s.layout,paused=false,visible=true,disposed=false;
  const doc=host.ownerDocument;
  const win=doc.defaultView;
  const reduced=win?.matchMedia?.('(prefers-reduced-motion: reduce)');
  host.innerHTML=render(s);
  function running(){return s.play && !paused && visible && !doc.hidden && !reduced?.matches;}
  function sync(){
    const stage=host.querySelector<HTMLElement>('.pp-stage');
    if(stage)stage.dataset.running=String(running());
  }
  function select(next:Settings['layout']){
    if(next===layout)return;
    host.querySelector('.pp-panel')!.innerHTML=diagram(s,next,running()?layout:undefined);
    layout=next;
    host.querySelectorAll<HTMLButtonElement>('button[data-layout]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.layout===layout)));
  }
  function click(event:MouseEvent){
    const target=(event.target as Element)?.closest?.('button[data-layout]');
    const value=target?.getAttribute('data-layout');
    if(value==='branch'||value==='columns')select(value);
  }
  const observer=typeof IntersectionObserver==='function'?new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();}):null;
  observer?.observe(host);
  host.addEventListener('click',click);doc.addEventListener('visibilitychange',sync);reduced?.addEventListener('change',sync);sync();
  return {
    update(input:unknown){
      if(disposed)return;
      const next=resolveSettings(input);
      if(JSON.stringify(next)===JSON.stringify(s))return;
      if(next.layout!==s.layout)layout=next.layout;
      s=next;host.innerHTML=render({...s,layout});sync();
    },
    pause(){paused=true;sync();},resume(){paused=false;sync();},
    destroy(){disposed=true;observer?.disconnect();host.removeEventListener('click',click);doc.removeEventListener('visibilitychange',sync);reduced?.removeEventListener('change',sync);host.replaceChildren();}
  };
}
