import type {Settings} from './settings';

// Closed-form critically damped motion keeps velocity when a pointer reverses.
// Durations describe the time to reach roughly 98% of a new target.
export function axis(){
  let value=0,velocity=0;
  return {
    step(goal:number,dt:number,duration:number){
      const w=5.84/duration,delta=value-goal,k=velocity+w*delta,decay=Math.exp(-w*dt);
      value=goal+(delta+k*dt)*decay;
      velocity=(velocity-w*k*dt)*decay;
      if(Math.abs(value-goal)<.0006&&Math.abs(velocity)<.00001){value=goal;velocity=0;}
      return value;
    },
    reset(){value=velocity=0;},
  };
}

export function pan(s:Settings,x:number,y:number){
  const sign=s.hoverMode==='inspect'?-1:s.hoverMode==='follow'?1:0;
  const unit=(v:number)=>Math.min(1,Math.max(-1,v*s.sensitivity/100))*sign;
  return {x:s.panAxis==='vertical'?0:unit(x),y:s.panAxis==='horizontal'?0:unit(y)};
}

export function coverMotion(win:Window,root:HTMLElement,cards:HTMLElement[],s:Settings){
  const items=cards.map(card=>({
    card,art:card.querySelector<HTMLElement>('.bg-art')!,near:card.querySelector<HTMLElement>('.bg-near'),
    x:axis(),y:axis(),nearX:axis(),nearY:axis(),push:axis(),tx:0,ty:0,active:false,moving:false,
  }));
  let tick=0,last=0;
  function schedule(){
    if(!tick)tick=win.requestAnimationFrame(draw);
  }
  function draw(time:number){
    tick=0;
    const dt=last?Math.min(50,time-last):12;
    last=time;
    for(const item of items){
      if(!item.moving)continue;
      const {art,near,active,tx,ty}=item;
      // A faster release can carry momentum into a slower re-entry.
      const zoom=item.push.step(+active,dt,active?s.settle:s.release);
      const push=Math.max(0,Math.min(1,zoom));
      const dx=item.x.step(tx,dt,s.follow),dy=item.y.step(ty,dt,s.follow);
      const depth=near?s.depth/100:0;
      const lag=depth?s.layerLag:0;
      const nx=lag?item.nearX.step(tx,dt,s.follow+lag):dx;
      const ny=lag?item.nearY.step(ty,dt,s.follow+lag):dy;
      // Bound travel to the extra pixels introduced by the zoom. Neither
      // plane can expose a blank edge, even at maximum drift and phone crop.
      function plane(el:HTMLElement,multiplier:number,scale:number,x:number,y:number){
        const margin=s.zoom*push*scale;
        const distance=Math.min(margin*.49,s.drift*multiplier*push);
        el.style.transform=push?'translate3d('+(x*distance)+'%,'+(y*distance)+'%,0) scale('+(1+margin/100)+')':'';
      }
      plane(art,1-depth*.65,1,dx,dy);
      if(near)plane(near,1+depth*1.4,1+depth*.94,nx,ny);
      item.moving=zoom!==+active||dx!==tx||dy!==ty||nx!==tx||ny!==ty;
      if(item.moving)schedule();
    }
    if(!tick)last=0;
  }
  function target(index:number,x=0,y=0){
    const dest=pan(s,x,y);
    items.forEach((item,i)=>{
      const active=index===i;
      if(!active&&!item.active)return;
      item.card.toggleAttribute('data-hot',active);
      item.active=active;
      item.tx=active?dest.x:0;item.ty=active?dest.y:0;
      item.moving=s.hoverMode!=='off'&&s.zoom>0;
    });
    if(!root.hasAttribute('data-still')&&items.some(item=>item.moving))schedule();
  }
  function point(x:number,y:number){
    const boxes=cards.map(card=>card.getBoundingClientRect());
    const index=boxes.findIndex(r=>x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom);
    const cover=items[index]?.art.parentElement?.getBoundingClientRect();
    const inside=cover&&x>=cover.left&&x<=cover.right&&y>=cover.top&&y<=cover.bottom;
    if(cover&&cover.width&&cover.height&&(inside||s.hoverArea==='card')){
      target(index,2*(x-cover.left)/cover.width-1,2*(y-cover.top)/cover.height-1);
    }else target(-1);
    if(s.light&&s.frame){
      root.setAttribute('data-lit','');
      cards.forEach((card,i)=>{
        card.style.setProperty('--bg-px',x-boxes[i].left+'px');
        card.style.setProperty('--bg-py',y-boxes[i].top+'px');
      });
    }
  }
  function clear(immediate=false){
    root.removeAttribute('data-lit');
    target(-1);
    if(!immediate)return;
    win.cancelAnimationFrame(tick);
    tick=last=0;
    for(const item of items){
      item.x.reset();item.y.reset();item.nearX.reset();item.nearY.reset();item.push.reset();item.moving=false;
      item.art.style.transform='';
      if(item.near)item.near.style.transform='';
    }
  }
  return {point,clear,target};
}
