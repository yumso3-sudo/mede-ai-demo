(()=>{
'use strict';
if(document.getElementById('medeArchive'))return;
const $=id=>document.getElementById(id);
const popup=document.createElement('dialog');
popup.id='medeArchive';popup.setAttribute('aria-labelledby','archiveHeading');
popup.innerHTML=`<div class="arcTitle"><h2 id="archiveHeading">기존 감지내역</h2><small id="arcTotal"></small><button aria-label="감지내역 닫기" id="arcClose">×</button></div>
<div class="arcTopRow"><select id="arcFilter" aria-label="감지 위치"></select><select id="arcMode" aria-label="기록 종류"></select>
<div class="arcNav"><button id="arcPrev" aria-label="더 최근 기록">‹</button><select id="arcSelect" aria-label="촬영 시각"></select><button id="arcNext" aria-label="더 이전 기록">›</button></div></div>
<div id="arcPair">
<section><h3>라이브뷰 원본<small id="arcClock"></small></h3><div class="arcPhoto"><canvas id="arcRaw" hidden aria-label="기존 라이브뷰 원본"></canvas><span id="arcRawNote"></span></div></section>
<section><h3>감지 화면<small id="arcKind"></small></h3><div class="arcPhoto"><canvas id="arcDetect" hidden aria-label="같은 사진에 표시한 상품 감지 결과"></canvas><span id="arcMarkNote"></span></div></section>
</div><div class="arcDetails"><strong id="arcSum"></strong><span id="arcThen"></span><div id="arcGroups"></div><button id="arcAll" hidden>전체 위치의 사진 보기</button></div>`;
document.body.append(popup);
const loc=$('arcFilter'),mode=$('arcMode'),sel=$('arcSelect');
let batch=0,request=null,all=[],view=[],i=0,active='',total=0;
const fmt=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false});
const title=code=>code==='unknown'||!code?'위치 미지정':code;
const colors=['#ffb526','#29d4aa','#7cc4ff','#ee8dff','#ff8585','#eef783'];
const txt=(id,t)=>$(id).textContent=t;
const clear=(message,other=message)=>{
 request?.abort();request=null;
 for(const k of ['arcRaw','arcDetect']){const c=$(k);c.hidden=true;c.width=c.height=1}
 for(const k of ['arcRawNote','arcMarkNote'])$(k).hidden=false;
 txt('arcRawNote',message);txt('arcMarkNote',other);
};
const number=(amount,labels)=>amount==null?'—':amount+(labels.length&&labels.every(label=>label.endsWith('팩'))?'팩':labels.some(label=>label.endsWith('팩'))?'점':'개');
function summary(row,m){
 const counts=m?.byClass||row.reviewClasses||{}, names=Object.keys(counts);
 const reviewed=row.reviewCount!=null;
 const actual=reviewed||names.length?counts:row.byClass||{};
 const qty=m?.count??row.reviewCount??row.count;
 txt('arcSum',qty==null?'수량 미기록':(reviewed?'재분석 ':'당시 감지 ')+number(qty,Object.keys(actual)));
 txt('arcThen',reviewed&&row.count!=null?'당시 감지 '+number(row.count,Object.keys(row.byClass||{})):'');
 const pills=$('arcGroups');pills.replaceChildren();
 Object.entries(actual).forEach(([label,n],idx)=>{
  const pill=document.createElement('span');pill.style.setProperty('--dot',colors[idx%colors.length]);
  pill.textContent=label.replace(/ 팩$/,'')+' '+number(n,[label]);pills.append(pill)
 });
}
function draw(canvas,im,meta){
 const scale=Math.min(1,1500/Math.max(im.width,im.height));
 canvas.width=Math.round(im.width*scale);canvas.height=Math.round(im.height*scale);
 const ctx=canvas.getContext('2d');ctx.drawImage(im,0,0,canvas.width,canvas.height);
 if(meta){
  const sx=canvas.width/(meta.width||im.width),sy=canvas.height/(meta.height||im.height);
  const names=Object.keys(meta.byClass||{});
  for(const item of meta.items){
   if(!Array.isArray(item.box)||item.box.length!==4)continue;
   const [l,t,r,b]=item.box;
   ctx.beginPath();ctx.arc((l+r)*sx/2,(t+b)*sy/2,Math.max(3,Math.min(canvas.width*.009,(r-l)*sx*.17,(b-t)*sy*.17)),0,Math.PI*2);
   ctx.fillStyle=colors[Math.max(0,names.indexOf(item.kind))%colors.length];ctx.fill();ctx.lineWidth=Math.max(1.2,canvas.width*.002);ctx.strokeStyle='white';ctx.stroke();
  }
 }
 canvas.hidden=false
}
function unavailable(r){return r.state==='body'||r.state==='missing'}
async function pick(index){
 i=index;sel.selectedIndex=i;
 $('arcPrev').disabled=i<=0;$('arcNext').disabled=i>=view.length-1;
 const r=view[i];clear('불러오는 중…');
 $('arcAll').hidden=!!view.some(k=>!unavailable(k))||!loc.value;
 if(!r){clear('저장된 사진이 없습니다.','저장된 감지내역이 없습니다.');for(const k of ['arcSum','arcThen','arcClock','arcKind','arcGroups'])txt(k,'');return}
 txt('arcClock',title(r.location)+' · '+fmt.format(new Date(r.timestamp)).slice(-8));
 const type=r.reviewCount!=null?'재분석':r.source==='counter'?'시험 수량':'촬영 당시';
 txt('arcKind',type);summary(r);
 if(r.state==='missing'){clear('시험 중 사진 미저장','수량 기록만 남아 있습니다.');return}
 if(r.state==='body'){clear('신체 감지 · 사진 비공개','신체 감지 · 수량만 표시');return}
 const controller=new AbortController();request=controller;
 try{
   const res=await fetch('/camera/history-pair?id='+r.id,{cache:'no-store',signal:controller.signal});
   if(controller.signal.aborted)return;
   if(!res.ok){clear(res.status===409?'신체 감지 · 사진 비공개':res.status===404?'원본을 찾을 수 없습니다.':'사진 검사 대기 중');return}
   const buf=await res.arrayBuffer();const n=new DataView(buf).getUint32(0);
   const meta=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,n)));
   const im=await createImageBitmap(new Blob([buf.slice(4+n)],{type:'image/jpeg'}));
   try{
    if(controller.signal.aborted||!popup.open)return;
    draw($('arcRaw'),im);$('arcRawNote').hidden=true;
    if(Array.isArray(meta.items)){
      draw($('arcDetect'),im,meta);$('arcMarkNote').hidden=true;summary(r,meta);
      txt('arcKind',type+' · '+(meta.items.length?number(meta.items.length,Object.keys(meta.byClass||{})):'미검출'));
    }else{txt('arcMarkNote','감지 위치 기록 없음')}
   }finally{im.close()}
 }catch(err){if(!controller.signal.aborted)clear('사진을 불러오지 못했습니다.')}
}
function showRows(){
 const t=mode.value;
 view=all.filter(row=>t==='all'||(t==='photo'?!unavailable(row):unavailable(row)));
 sel.replaceChildren(...view.map((row,k)=>new Option(fmt.format(row.timestamp)+'  ·  '+(row.state==='missing'?'수량만':row.state==='body'?'사진 보호':title(row.location)),String(k))));
 sel.disabled=!view.length;
 if(!view.length)sel.add(new Option('기록 없음',''));
 txt('arcTotal',all.length+'건');pick(0)
}
async function load(code){
 const ticket=++batch;clear('기록 확인 중…');
 for(const k of ['arcSum','arcThen','arcClock','arcKind','arcGroups','arcTotal'])txt(k,'');
 txt('archiveHeading',(code&&code!=='unknown'?code+' · ':'')+'기존 감지내역');
 $('arcAll').hidden=true;
 for(const el of [mode,sel,$('arcPrev'),$('arcNext')])el.disabled=true;
 try{
   const temp=[],seen=new Set();
   let before=0,s;
   do{
     const q=new URLSearchParams({location:code,before:String(before),limit:'250'});
     const r=await fetch('/camera/history?'+q,{cache:'no-store'});
     if(!r.ok)throw Error('unavailable');
     s=await r.json();if(ticket!==batch)return;
     if(!before){
       total=Object.values(s.totals).reduce((a,b)=>a+b,0);active=s.active;
       loc.replaceChildren(new Option('전체 위치 ('+total+')',''));
       for(const id of [...s.positions,'unknown']){
         const n=s.totals[id]||0;
         if(n||id===active||id===code)loc.add(new Option(title(id)+(id===active?' · 현재':'')+' ('+n+')',id))
       }
       loc.value=code
     }
     for(const row of s.items)if(!seen.has(row.id)){temp.push(row);seen.add(row.id)}
     const next=s.items.at(-1)?.id;
     if(!s.more||!next||next===before)break;
     before=next
   }while(temp.length<Math.max(250,total+100));
   all=temp;
   const pics=all.filter(k=>!unavailable(k)).length;
   mode.replaceChildren(new Option('사진 쌍 ('+pics+')','photo'),new Option('수량만 ('+(all.length-pics)+')','count'),new Option('모든 기록 ('+all.length+')','all'));
   mode.value=pics?'photo':'all';mode.disabled=!all.length;
   showRows()
 }catch(e){if(batch===ticket)clear('기록을 불러올 수 없습니다.')}
}
function open(code){if(!popup.open)popup.showModal();load(code)}
$('arcClose').onclick=()=>popup.close();
$('arcPrev').onclick=()=>{if(i>0)pick(i-1)};
$('arcNext').onclick=()=>{if(i+1<view.length)pick(i+1)};
$('arcAll').onclick=()=>load('');
loc.onchange=()=>load(loc.value);
mode.onchange=showRows;
sel.onchange=()=>pick(sel.selectedIndex);
popup.addEventListener('close',()=>{batch++;clear('');all=[];view=[]});
popup.onclick=e=>{if(e.target===popup){const b=popup.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)popup.close()}};
document.addEventListener('mede:history',e=>open(e.detail||''));
document.addEventListener('click',e=>{const btn=e.target.closest('[data-archive]');if(btn)open(btn.dataset.archive||'')});
function caption(){
 if($('countTitle'))txt('countTitle','감지 화면');
 if($('viewArchive'))txt('viewArchive','기존 감지내역')
}
if(document.readyState==='complete')caption();else window.addEventListener('load',caption,{once:true});
})();
