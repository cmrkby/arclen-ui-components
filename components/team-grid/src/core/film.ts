import {clipWindow,videoLimit} from './settings';

const clips:Record<string,string>={
  rae:new URL('../../assets/rae.mp4',import.meta.url).href,
  luca:new URL('../../assets/luca.mp4',import.meta.url).href,
  mei:new URL('../../assets/mei.mp4',import.meta.url).href,
};

// The film lives inside the same mask and crop as the outtake. Leave the
// portrait underneath until the decoder has delivered a frame.
export function portraitFilm(card:HTMLElement){
  const layer=card.querySelector<HTMLElement>('.tg-second'),key=card.dataset.clip;
  if(!layer||!key)return;
  const take=layer;
  const doc=card.ownerDocument,win=doc.defaultView!;
  const bundled=Object.hasOwn(clips,key);
  const src=bundled?clips[key]:key;
  const startAt=Number(card.dataset.in)||0,endAt=Number(card.dataset.out)||0;
  let video:HTMLVideoElement|undefined,startTimer=0,loadTimer=0,exitTimer=0,failed=false;
  let frame=0,objectUrl='',loading:AbortController|undefined;
  const seekable=(el:HTMLVideoElement,time:number)=>{
    const ranges=el.seekable;
    return !ranges.length||ranges.end(ranges.length-1)>=time;
  };
  const end=()=>video?clipWindow(video.duration,startAt,endAt).to:0;
  function cancelFrame(){
    if(frame)win.cancelAnimationFrame(frame);
    frame=0;
  }
  function constrain(){
    if(!video||video.paused)return;
    if(video.currentTime>=end()){
      video.pause();
      if(seekable(video,end()))video.currentTime=end();
      take.dataset.film='trimmed';
      return;
    }
    frame=win.requestAnimationFrame(constrain);
  }
  function clear(){
    cancelFrame();
    win.clearTimeout(startTimer);
    win.clearTimeout(loadTimer);
    win.clearTimeout(exitTimer);
    startTimer=loadTimer=exitTimer=0;
    if(!video)return;
    const old=video;
    video=undefined;
    old.onplaying=old.onerror=old.onended=old.onloadedmetadata=null;
    old.pause();
    old.remove();
    old.removeAttribute('src');
    old.load();
    loading?.abort();loading=undefined;
    if(objectUrl)win.URL.revokeObjectURL(objectUrl);
    objectUrl='';
    take.removeAttribute('data-film');
  }
  function play(rate:number,entering:boolean,lag:number){
    if(failed||!take.isConnected||(!entering&&!video))return;
    const el=video??doc.createElement('video');
    if(bundled&&!el.canPlayType('video/mp4'))return;
    el.defaultPlaybackRate=el.playbackRate=rate;
    if(video&&(!exitTimer||take.dataset.film==='trimmed')){
      win.clearTimeout(exitTimer);exitTimer=0;
      return;
    }
    win.clearTimeout(exitTimer);exitTimer=0;
    function fallback(){
      if(video!==el)return;
      failed=true;
      clear();
    }
    if(!video){
      video=el;
      el.muted=true;
      el.preload='auto';
      el.playsInline=true;
      // Firefox can put even a controls-free movie into the Tab order.
      el.tabIndex=-1;
      el.inert=true;
      el.setAttribute('aria-hidden','true');
      el.disablePictureInPicture=true;
      el.onplaying=()=>{
        win.clearTimeout(loadTimer);
        take.dataset.film='playing';
        cancelFrame();
        if(endAt&&endAt<el.duration)constrain();
      };
      el.onerror=fallback;
      // Settle onto the original, full-resolution still. A profile opening
      // while this take is active must never cue the clip a second time.
      el.onended=()=>{
        cancelFrame();
        take.dataset.film=endAt&&endAt<el.duration?'trimmed':'held';
      };
      take.dataset.film='waiting';
      take.append(el);
      el.src=src;
    }
    function start(){
      startTimer=0;
      if(take.dataset.film==='waiting')loadTimer=win.setTimeout(fallback,startAt?3500:1200);
      const run=()=>{
        el.onloadedmetadata=null;
        if(video!==el||exitTimer||el.ended)return;
        if(startAt&&take.dataset.film==='waiting'){
          const from=clipWindow(el.duration,startAt,endAt).from;
          // Static servers without byte ranges can report [0, 0] and
          // silently rewind every seek. Buffer a short clip only in that case.
          if(!seekable(el,from)&&!objectUrl){
            if(loading)return;
            loading=new win.AbortController();
            win.fetch(el.currentSrc||el.src,{signal:loading.signal}).then(response=>{
              const size=Number(response.headers.get('Content-Length'));
              if(!response.ok||(!bundled&&(!size||size>videoLimit)))throw new Error('Clip is not seekable');
              return response.blob();
            }).then(blob=>{
              if(video!==el)return;
              loading=undefined;
              objectUrl=win.URL.createObjectURL(blob);
              el.onloadedmetadata=run;
              el.src=objectUrl;
            }).catch(fallback);
            return;
          }
          el.currentTime=from;
        }
        el.play().catch(()=>{if(!exitTimer&&el.paused)fallback();});
      };
      if(startAt&&el.readyState<1)el.onloadedmetadata=run;
      else run();
    }
    if(lag)startTimer=win.setTimeout(start,lag);
    else start();
  }
  function release(ms:number){
    if(!video||exitTimer)return;
    // Keep the current frame visible while the mask returns. A quick
    // reversal continues from this exact pose instead of jumping to frame 1.
    win.clearTimeout(startTimer);
    win.clearTimeout(loadTimer);
    cancelFrame();
    video.pause();
    exitTimer=win.setTimeout(clear,ms+32);
  }
  return {play,release,clear,end};
}
