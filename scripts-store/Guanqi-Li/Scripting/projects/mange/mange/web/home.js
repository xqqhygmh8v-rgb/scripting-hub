function longPress(e, action) {
  let timer, fired=false; e.addEventListener('click',ev=>{if(fired){ev.stopImmediatePropagation();ev.preventDefault();fired=false}},true); e.addEventListener('pointerdown',()=>timer=setTimeout(()=>{timer=null;fired=true;run(action)},650));
  for(const t of ['pointerup','pointercancel','pointermove']) e.addEventListener(t,()=>clearTimeout(timer));
  e.addEventListener('contextmenu',ev=>{ev.preventDefault();run(action)});
}
function home() {
  cancelReaderTap();
  clearTimeout(scrollTimer);
  token++; book=null; pages=[]; restore=null; loading=false;
  if ($('#directory').open) $('#directory').close();
  $('#reader').hidden=true; $('#pages').replaceChildren(); $('#home').hidden=false;
  setReaderScreen('home');
  $('#notice').textContent='';
  $('#content').replaceChildren(); $('#heading').textContent='书架';
  const select=$('#sources'); select.replaceChildren();
  for(const s of state.sources) { const o=el('option',s.name); o.value=s.id; o.selected=s.id===state.active; select.append(o); }
  for(const b of state.books) card(b,true);
  if(!state.books.length) $('#content').append(el('p','书架还是空的，搜索漫画后加入书架。','empty'));
  window.scrollTo(0,0);
}
function card(b,shelf) {
  const c=el('article',null,'card'), img=el('img'); img.src=b.cover; img.alt=b.title; img.loading='lazy';
  c.append(img,el('p',b.title)); const p=state.progress[key(b)]; if(p)c.append(el('small','读到第 '+(p.chapter+1)+' 章'));
  c.onclick=()=>run(()=>openBook(b,shelf));
  if(shelf)longPress(c,async()=>{if(confirm('从书架移除《'+b.title+'》及阅读记录？')){state.books=state.books.filter(x=>key(x)!==key(b)); delete state.progress[key(b)];await save();home()}});
  $('#content').append(c);
}
async function search() {
  const id=++token,s=source(state.active), q=$('#query').value.trim();
  $('#notice').textContent=''; $('#heading').textContent='搜索中…'; $('#content').replaceChildren();
  const url=safeURL(q?s.search.url.replaceAll('{query}',encodeURIComponent(q)):s.search.browseUrl||s.search.url.replaceAll('{query}',''),s.baseUrl);
  let d;
  try { d=await doc(url); } catch(e) { if(id===token){$('#heading').textContent='搜索失败';$('#notice').textContent=s.name+'：'+String(e.message||e);}return; }
  if(id!==token)return;
  const seen=new Set();
  const add=(title,link,cover)=>{
    if(!title||!link)return;
    const resolved=safeURL(link,d.mangeURL||url);
    if(seen.has(resolved))return;seen.add(resolved);
    card({source:s.id,title,url:resolved,cover:cover?safeURL(cover,d.mangeURL||url):''},false);
  };
  const matched=d.querySelectorAll(s.search.items);
  for(const e of matched) {
    add(pick(e,s.search.title)?.textContent.trim(),attr(e,s.search.link,s.search.linkAttr||'href'),attr(e,s.search.cover,s.search.coverAttr||'src'));
  }
  // Guazi exposes the same search results as structured data and semantic links.
  if(!seen.size&&s.id==='guazi'&&s.baseUrl===DEFAULT_SOURCE.baseUrl){
    const visit=node=>{
      if(!node||typeof node!=='object')return;
      if(Array.isArray(node)){node.forEach(visit);return}
      if(node['@type']==='ListItem'){
        const item=node.item||node;
        const title=item.name||node.name,link=item.url||node.url;
        if(title&&link&&new URL(link,url).pathname==='/comic.php'){
          const a=Array.from(d.querySelectorAll('a[href]')).find(a=>{try{return safeURL(a.getAttribute('href'),url)===safeURL(link,url)}catch{return false}});
          add(title,link,a?.querySelector('img')?.getAttribute('src')||'');
        }
      }
      if(node.mainEntity)visit(node.mainEntity);if(node.itemListElement)visit(node.itemListElement);if(node['@graph'])visit(node['@graph']);
    };
    for(const e of d.querySelectorAll('script[type="application/ld+json"]')){try{visit(JSON.parse(e.textContent))}catch{}}
    if(!seen.size)for(const a of d.querySelectorAll('h3 a[href],a[title][href]')){
      const link=a.getAttribute('href');if(new URL(link,url).pathname!=='/comic.php')continue;
      const parent=a.closest('article')||a.parentElement;
      add(a.textContent.trim()||a.title,link,parent.querySelector('img')?.getAttribute('src')||'');
    }
  }
  const count=seen.size;
  $('#heading').textContent=count?'搜索结果':'搜索未成功';
  if(!count){
    $('#notice').textContent='收到网页，但未提取到漫画。页面标题：'+(d.title||'（无标题）');
    const details=el('details'),summary=el('summary','查看搜索诊断');
    details.append(summary,el('p','源：'+s.name+'；匹配条目：'+matched.length+'；网页长度：'+d.mangeSize),el('p','请求：'+url),el('p','实际地址：'+d.mangeURL),el('p',(d.body?.textContent||'').replace(/\s+/g,' ').trim().slice(0,220)));
    $('#content').append(details);
  }
}
