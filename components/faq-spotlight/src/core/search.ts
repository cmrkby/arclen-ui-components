const fold=(text:string)=>text.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();

// Keep offsets into the original text when folding removes a combining mark or
// expands a character. Never build HTML or a regular expression from a query.
function index(node:HTMLElement){
 const text=node.textContent??'',key=fold(text);
 let offsets:number[]|undefined;
 if(key.length!==text.length){
  offsets=[];
  let cursor=0;
  for(const char of text){
   const size=fold(char).length;
   for(let i=0;i<size;i++)offsets.push(cursor);
   cursor+=char.length;
  }
  offsets.push(cursor);
 }
 let marked=false;
 function paint(terms:string[]){
  if(marked){node.textContent=text;marked=false}
  if(!terms.length)return;
  const ranges:[number,number][]=[];
  for(const term of terms){
   let start=key.indexOf(term);
   while(start!==-1){
    const end=start+term.length;
    ranges.push([offsets?.[start]??start,offsets?.[end]??end]);
    start=key.indexOf(term,end);
   }
  }
  if(!ranges.length)return;
  ranges.sort((a,b)=>a[0]-b[0]);
  const fragment=node.ownerDocument.createDocumentFragment();
  let cursor=0;
  for(let i=0;i<ranges.length;i++){
   const [start,stop]=ranges[i];
   let end=stop;
   while(i+1<ranges.length&&ranges[i+1][0]<=end)end=Math.max(end,ranges[++i][1]);
   const mark=node.ownerDocument.createElement('mark');
   mark.textContent=text.slice(start,end);
   fragment.append(text.slice(cursor,start),mark);
   cursor=end;
  }
  fragment.append(text.slice(cursor));
  node.replaceChildren(fragment);marked=true;
 }
 return {key,paint};
}

export function indexGroup(group:HTMLElement){
 const title=index(group.querySelector('h3')!);
 const rows=Array.from(group.querySelectorAll('details'),row=>{
  const question=index(row.querySelector<HTMLElement>('summary span')!),answer=index(row.querySelector('p')!);
  return {row,key:question.key+' '+answer.key+' '+title.key,paint(terms:string[]){question.paint(terms);answer.paint(terms)}};
 });
 return {group,title,rows};
}
export const searchTerms=(query:string)=>[...new Set(fold(query).trim().split(/\s+/).filter(Boolean))];
