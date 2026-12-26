// The same 60° azimuth and 30° elevation across all four miniatures.
// Front drawings use x and distance down the face. Deck drawings use x and y.
type Tone = 'black'|'shadow'|'case'|'deck'|'edge'|'steel'|'paper'|'white'|'signal';
const color=(tone:Tone)=>'var(--io-'+tone+')';
const n=(v:number)=>Math.round(v*100)/100;
function plane(x:number,y:number,z:number,content:string,deck=false){
  return '<g transform="matrix(.866 .25 '+(deck?'-.5 .433':'0 .866')+' '+n(.866*x-.5*y)+' '+n(.25*x+.433*y-.866*z)+')">'+content+'</g>';
}
function path(d:string,fill:Tone|'none',stroke?:Tone,width=1){
  return '<path d="'+d+'" fill="'+(fill==='none'?'none':color(fill))+'"'+
    (stroke?' stroke="'+color(stroke)+'" stroke-width="'+width+'"':'')+'/>';
}
const line=(d:string,tone:Tone,width=1)=>path(d,'none',tone,width);
function round(x:number,y:number,r:number,fill:Tone,edge?:Tone,w=1){
  return '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+color(fill)+'"'+
    (edge?' stroke="'+color(edge)+'" stroke-width="'+w+'"':'')+'/>';
}
const repeat=(count:number,draw:(i:number)=>string)=>Array.from({length:count},(_,i)=>draw(i)).join('');
function slide(content:string,dx:number,dy:number,delay=0){
  return '<g class="io-slide" style="--dx:'+dx+'px;--dy:'+dy+'px;--lag:'+delay+'ms">'+content+'</g>';
}

// At the size of a workflow label, group the fine marks into larger shapes.
// Both drawings share the same mechanism and motion, including mid-resize.
function detail(large:string,small=''){
  return '<g class="io-engraved">'+large+'</g>'+(small?'<g class="io-simplified">'+small+'</g>':'');
}

// Three visible faces with a single bright bevel across the leading edge.
function block(x:number,y:number,z:number,w:number,d:number,h:number,
  top:Tone='deck',front:Tone='case',side:Tone='shadow',edge:Tone='edge'){
  const a=n(.866*w),b=n(.25*w),c=n(-.5*d),e=n(.433*d),f=n(.866*h);
  const far=a+' '+b, near=n(a+c)+' '+n(b+e),left=c+' '+e;
  return '<g transform="translate('+n(.866*x-.5*y)+' '+n(.25*x+.433*y-.866*(z+h))+')">'+
    path('M'+left+'L'+near+'v'+f+'l-'+a+' -'+b+'Z',front,edge)+
    path('M'+far+'L'+near+'v'+f+'l'+(-c)+' -'+e+'Z',side,edge)+
    path('M0 0L'+far+' '+near+' '+left+'Z',top,edge)+
    line('M'+left+'L'+near,'steel',.85)+'</g>';
}

// Knobs stand above the deck. The arcs meet the two silhouette tangents.
function dial(x:number,y:number,z:number,r:number,h:number,top:Tone='paper'){
  const a=n(.866*x-.5*y),b=n(.25*x+.433*y-.866*(z+h));
  return '<g transform="translate('+a+' '+b+')">'+
    path('M-'+r+' 0v'+n(.866*h)+'a'+r+' '+r/2+' 0 0 0 '+(2*r)+' 0V0Z','shadow','edge')+
    detail(line('M-'+n(.55*r)+' 0v'+n(.866*h+.4*r)+'M0 0v'+n(.866*h+.5*r),'edge',1))+
    '<ellipse rx="'+r+'" ry="'+r/2+'" fill="'+color(top)+'" stroke="'+color('steel')+'"/></g>';
}

function writer(){
  const keys=[9,8,9].map((count,j)=>repeat(count,i=>{
    const x=6.5+(9-count)*3.6+7.2*i,y=22+7*j;
    return 'M'+n(x)+' '+y+'h5.3v4.4h-5.3Z';
  })).join('')+'M16 44H60V49H16Z';
  const keyRows=repeat(2,row=>repeat(7-row,i=>
    'M'+(7+row*4.5+i*9)+' '+(22+row*10)+'h6.5v6.5h-6.5Z'));
  const sheet=path('M11 1H65V43H11Z','paper','white')+
    detail(
      path('M17 7H40V10H17ZM17 15H58V17H17ZM17 20H53V22H17ZM17 25H60V27H17ZM17 30H44V32H17Z','shadow')+
      path('M46 29h3v4h-3Z','signal'),
      path('M18 8H43V11H18ZM18 17H58V20H18ZM18 26H49V29H18Z','case'));
  return block(3,3,0,70,49,3,'black','black','black','case')+
    block(0,0,3,76,55,9)+
    detail(plane(0,55,12,line('M0 6H76','shadow')+round(4,3,1,'steel')+round(72,3,1,'steel')))+
    plane(0,0,12,
      path('M3 19H73V52H3Z','black','shadow')+
      detail(
        '<g transform="translate(0 1.6)">'+path(keys,'deck')+'</g>'+
        path(keys,'steel','paper',.55)+path('M7 44H13V49H7ZM63 44H69V49H63Z','signal'),
        path(keyRows+'M19 43H57V49H19Z','steel')),true)+
    block(0,0,12,76,8,9,'case')+
    block(-3,3,21,82,5,5,'black','black','shadow')+
    plane(0,8,53,slide(sheet,0,-9,50))+
    block(0,8,12,76,8,9,'case')+
    block(1,9,21,74,5,5,'deck','black')+
    block(-4,4,21,6,11,6,'steel','deck')+block(74,4,21,6,11,6,'steel','deck')+
    block(0,16,12,76,3,7,'edge','case')+
    detail(plane(0,19,19,line(repeat(23,i=>'M'+(i*3+5)+' 0v'+(i%5===1?3:1.6)),'steel',.65)))+
    slide(block(33,14,19,10,5,6,'paper','signal','case','white'),-11.26,-3.25);
}

// The lens travels along the camera's depth axis. Its fixed sleeve extends
// under the moving focus ring so even a partial stroke keeps a closed barrel.
function camera(){
  const rings=repeat(5,i=>{
    const d=5+i*2.5;
    return 'M'+n(14.36-.577*d)+' '+n(12.44+.667*d)+'a19 19 0 0 0-28.72-24.88';
  });
  const sleeve=plane(45,26,22,
    round(0,0,22,'black','steel',1.5)+
    path('M14.36 12.44l-8.66 10a19 19 0 0 1-28.72-24.88l8.66-10a19 19 0 1 1 28.72 24.88Z','shadow','edge')+
    detail(line(rings,'edge',.9)));
  const focus=plane(45,41,22,
    path('M13.6 11.78l5.77-6.67a18 18 0 0 0-27.2-23.56l-5.77 6.67Z','shadow','edge')+
    round(0,0,20,'case','paper',1.2)+
    detail(
      round(0,0,16.4,'black','edge',1.3)+round(0,0,12,'shadow','deck')+
      round(0,0,8.5,'black','signal',2.2)+round(-3,-3,2,'paper')+
      path('M-11-2a11 11 0 0 1 10-9L-4-8Q-7-7-11-2Z','steel')+
      line('M1 11a11 11 0 0 0 10-10','steel',1.25),
      round(0,0,12.5,'black','signal',2.5)+round(-4,-4,3,'white')));
  return block(0,0,0,82,26,4,'deck','deck')+
    block(0,0,4,82,26,32,'black','shadow','black')+
    block(0,0,36,82,26,9,'steel','edge','case','paper')+
    block(27,3,45,29,19,9,'steel','edge','deck','paper')+
    plane(27,22,54,path('M5 1.5H24V8H5Z','black','paper')+path('M8 3H15V5H8Z','edge'))+
    dial(13,13,45,7,3,'case')+slide(dial(13,13,48,4.8,3,'signal'),0,2.4)+
    dial(69,11,45,8,6,'deck')+detail(dial(69,11,51,4,1))+
    plane(0,26,45,round(10,15,3,'signal','paper')+
      path('M67 10H79V40H67Z','case','deck')+
      detail(line('M70 10V40M73 10V40M76 10V40','black',1.2)+
        path('M6 22H17V27H6Z','steel')+path('M8 23H15V26H8Z','black')))+
    sleeve+slide(focus,-4.5,3.9,44);
}

function slate(){
  const stripes=repeat(5,i=>'M'+(i*16+1)+' 0h8l6 10h-8Z');
  const jaw=path('M0-10H80V0H0Z','shadow','steel',1.3)+
    '<g transform="scale(1 -1)">'+path(stripes,'paper')+'</g>';
  return block(0,0,0,80,10,42,'deck','shadow','case','steel')+
    plane(0,10,42,
      detail(
        path('M0 3H80V12H0Z','case')+
        line('M0 12H80M0 27H80M0 36H80M28 12V27M55 12V27M51 27V36','steel',1.25)+
        path('M6 6H31V9H6ZM35 6H44V9H35ZM6 30H18V33H6ZM56 30H70V33H56Z','steel')+
        line('M7 17l3-1-1 8M14 18q5-5 5 0l-5 6h5M36 24l5-9 3 9m-6-3h5M63 16h5l-4 4q8-1 2 4h-4M72 18l3-2-1 8','paper',1.8),
        path('M8 10H42V14H8Z','paper')+
        line('M0 21H80M0 33H80M28 21V33M56 21V33','edge',1.6)))+
    block(0,0,42,80,10,10,'black','shadow','case','steel')+
    plane(0,10,52,path(stripes,'paper')+
      '<g class="io-jaw">'+
      path('M0-10 5.77-16.67H85.77L80-10Z','deck','steel')+
      path('M80-10l5.77-6.67v10L80 0Z','case','steel')+jaw+'</g>'+
      path('M0-9H10L16 8H0Z','case','steel')+
      round(6,0,4,'signal','paper')+detail(round(6,0,1.3,'black')+round(12,5,1,'white')+round(3,5,1,'white')));
}

function mixer(){
  const channels=repeat(5,i=>{
    const x=9+i*12;
    const from=[11,3,17,8,14][i],to=[2,14,6,0,5][i];
    const ruler=repeat(7,j=>'M-1 '+(26+j*4)+'h-'+(j%3?2:3.5));
    return plane(x,0,12,
      path('M-1 25H1V51H-1Z','black','shadow')+
      detail(line(ruler,'steel',1.1))+
      slide('<g transform="translate(0 '+(26+from)+')">'+
        path('M-4 0H4V8H-4Z','shadow','black')+
        path('M-4-2H4V5H-4Z',i===3?'signal':'paper','steel')+
        detail(line('M-4 1H4','shadow',1.5))+'</g>',0,to-from,i*28),true);
  });
  const gain=repeat(5,i=>{
    const x=9+i*12;
    return detail(plane(x,0,19,path('M-3 3H3V5H-3Z',i===3?'signal':'steel'),true))+dial(x,12,19,4,6);
  });
  const levels=repeat(2,i=>plane(65+4*i,0,12,
    path(repeat(i?6:8,j=>'M-1 '+(50-j*3)+'h2v2h-2Z'),'paper')+
    '<g class="io-meter">'+path(repeat(i?3:1,j=>'M-1 '+(26+j*3)+'h2v2h-2Z'),'signal')+'</g>',true));
  return block(2,2,0,71,54,3,'black','black','black','case')+
    block(0,0,3,75,58,9,'case')+
    detail(plane(0,58,12,line('M0 6H75','shadow')+
      path('M5 2H18V4H5Z','steel')+repeat(3,i=>round(57+6*i,3,1.6,'black','edge',.7))))+
    block(0,0,12,75,19,7,'deck')+gain+
    dial(66,10,19,6,8,'steel')+plane(66,10,27,path('M-1-5H1V0H-1Z','black'),true)+
    plane(0,0,12,line('M61 19V58','edge')+
      path('M63 22H71V55H63Z','black'),true)+
    detail(levels,plane(0,0,12,path('M66 34H68V51H66Z','steel')+
      '<g class="io-meter">'+path('M66 26H68V32H66Z','signal')+'</g>',true))+channels;
}

const instruments=[writer,camera,slate,mixer];
const origins=['31 43','18 49','11 60','32 39'];
const artwork=new Map<number,string>();
export function illustration(index:number){
  const existing=artwork.get(index);
  if(existing)return existing;
  const svg='<svg class="io-study" width="70" height="63" viewBox="0 0 100 90" aria-hidden="true" stroke-linejoin="round" stroke-linecap="round">'+
    '<g transform="translate('+origins[index]+')">'+instruments[index]()+'</g></svg>';
  artwork.set(index,svg);
  return svg;
}
