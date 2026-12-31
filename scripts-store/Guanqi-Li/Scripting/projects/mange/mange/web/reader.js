async function read(index,p=0,ratio=0) {
  if(index<0||index>=book.chapters.length)return;
  cancelReaderTap();
  clearTimeout(scrollTimer);
  const id=++token;loading=true;current=index;page=p;pages=[];restore={p,ratio};
  $('#home').hidden=true;$('#reader').hidden=false;$('#reader').dataset.mode=state.mode;
  $('#pages').replaceChildren();$('#viewport').scrollTop=0;
  $('#tail').replaceChildren(el('p','正在加载章节…'));
  setReaderScreen('reader');
  try {
    const chapter=await chapterImages(index);if(id!==token)return;
    append(chapter,index);
    if(state.mode==='paged')showPage(p,true);
    else pages.slice(0,p+1).forEach(e=>e.img.loading='eager');
    restorePosition();
    $('#tail').textContent='';
  } catch(e) {
    if(id===token)$('#tail').replaceChildren(el('p','章节加载失败：'+String(e.message||e)),button('重试',()=>read(index,p,ratio)));
  }
  finally{if(id===token)loading=false}
}
function append({urls,referer},chapter) {
  const id=token;
  urls.forEach((url,i)=>{
    const wrap=el('div',null,'page');wrap.dataset.chapter=chapter;wrap.dataset.page=i;
    const img=el('img');img.alt='第 '+(i+1)+' 页';img.loading='lazy';img.referrerPolicy='no-referrer';img.draggable=false;
    const status=el('div',null,'image-status');
    const label='第 '+(i+1)+' 页';
    const entry={chapter,page:i,wrap,img,settled:false};
    let fallback=false;
    const retry=async()=>{
      fallback=true;
      status.replaceChildren(el('p',label+'正在加载…'));
      try {
        const data=await bridge('image',{url,referer});
        if(id===token){img.loading='eager';img.src=data}
      } catch(e) {
        if(id===token)failed(String(e.message||e));
      }
    };
    const failed=message=>{
      entry.settled=true;
      status.replaceChildren(el('p',label+'加载失败：'+message),button('重试图片',retry));
      restorePosition();
    };
    img.onload=()=>{
      if(id!==token)return;
      entry.settled=true;
      delete wrap.dataset.pending;
      if(restore)restorePosition();
      else if(state.mode==='paged'&&pages[page]===entry)remember();
    };
    img.onerror=()=>{
      if(id!==token)return;
      if(fallback)failed('收到的图片无法显示');
      else void retry();
    };
    wrap.dataset.pending='';
    status.append(el('p',label+'正在加载…'));
    wrap.append(img,status);zoom(wrap,img);$('#pages').append(wrap);pages.push(entry);
    img.src=url;
  });
}
function restorePosition(){
  if(!restore)return;
  const index=Math.min(restore.p,pages.length-1), e=pages[index];
  if(!e)return;
  const ready=state.mode==='paged'?e.settled:pages.slice(0,index+1).every(p=>p.settled);
  if(!ready)return;
  const {ratio}=restore;restore=null;page=index;
  $('#viewport').scrollTop=e.wrap.offsetTop+ratio*e.wrap.clientHeight;
  if(e.img.naturalWidth)remember();
}
function showPage(p, restoring=false) {
  if(!restoring)restore=null;
  page=Math.max(0,Math.min(p,pages.length-1));
  pages.forEach((e,i)=>e.wrap.hidden=i!==page);
  pages[page].img.loading='eager';
  $('#viewport').scrollTop=0;
  if(!restoring)remember();
}
function remember() {
  if(!book||restore||!pages.length)return;
  const e=pages[page];if(!e?.img.naturalWidth)return;current=e.chapter;
  state.progress[key(book)]={chapter:e.chapter,page:e.page,ratio:Math.max(0,($('#viewport').scrollTop-e.wrap.offsetTop)/Math.max(1,e.wrap.clientHeight))};save();bars();
}
function bars(){
  $('#top').hidden=$('#bottom').hidden=readerScreen!=='reader-controls';
  $('#title').textContent=book?.chapters[current]?.title||'';
  $('#prev').disabled=current<=0;
  $('#next').disabled=!book||current>=book.chapters.length-1;
}
function setReaderScreen(screen){
  const wasHome=readerScreen==='home';
  readerScreen=screen;
  const isHome=screen==='home';
  if(wasHome!==isHome){
    void bridge('screen',{value:isHome?'home':'reader'}).catch(error=>console.error('MANGE screen:',error));
  }
  bars();
}
async function advance(delta) {
  if(loading)return;
  if(state.mode==='paged') {if(page+delta>=0&&page+delta<pages.length){showPage(page+delta);return}return read(current+delta,delta<0?0:0)}
  return read(current+delta);
}
$('#viewport').onscroll=()=>{
  clearTimeout(scrollTimer);scrollTimer=setTimeout(()=>{
    if($('#reader').hidden||restore||!pages.length)return;
    if(state.mode==='scroll'){
      const y=$('#viewport').scrollTop+50;
      const i=pages.findIndex(e=>e.wrap.offsetTop+e.wrap.clientHeight>y);
      if(i>=0)page=i;
    }
    remember();
  },200);
  if(state.mode==='scroll'&&!loading&&!restore&&pages.length&&$('#viewport').scrollTop+$('#viewport').clientHeight>$('#viewport').scrollHeight-1200)run(loadNext);
};
async function loadNext(){const ch=pages.at(-1).chapter+1;if(ch>=book.chapters.length)return;const id=token;loading=true;$('#tail').textContent='预加载下一章…';try{const chapter=await chapterImages(ch);if(id===token){append(chapter,ch);$('#tail').textContent=''}}catch(e){if(id===token)$('#tail').replaceChildren(button('下一章加载失败，点击重试',loadNext))}finally{if(id===token)loading=false}}
function directory(){
  const dlg=$('#directory'),list=$('#chapterlist');
  chapterButtons(list,'▶ 正在阅读 · ',i=>{dlg.close();return read(i)});
  dlg.showModal();
  revealChapter(list,list);
}
