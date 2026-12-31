async function openBook(b,resume) {
  const id=++token,s=source(b.source); $('#heading').textContent='正在读取目录…';
  const d=await doc(b.url); if(id!==token)return;
  const chapters=Array.from(d.querySelectorAll(s.detail.chapters)).map(e=>({title:pick(e,s.detail.title)?.textContent.trim()||'章节',url:safeURL(attr(e,s.detail.link,s.detail.linkAttr||'href'),b.url)}));
  if(s.detail.reverse)chapters.reverse(); if(!chapters.length)throw Error('目录为空，网站结构可能已变更');
  book={...b,chapters}; const progress=state.progress[key(b)]; current=Math.min(progress?.chapter||0,chapters.length-1);
  if(resume)return read(current,progress?.page||0,progress?.ratio||0);
  $('#content').replaceChildren();$('#heading').textContent=b.title;
  $('#content').append(button('← 书架',home),button('加入书架',async()=>{if(!state.books.some(x=>key(x)===key(b))){state.books.push(b);await save()}alert('已加入书架')}),button('继续阅读',()=>read(current,progress?.page||0,progress?.ratio||0)));
  const list=chapterButtons(el('div',null,'chapters'), '▶ ', read);
  $('#content').append(list);
  revealChapter(list, document.scrollingElement, $('#home header'));
}
function chapterButtons(list, prefix, select) {
  list.replaceChildren(...book.chapters.map((chapter, index) => {
    const selected = index === current;
    const row = button((selected ? prefix : '') + chapter.title, () => select(index));
    if (selected) {
      row.className = 'selected';
      row.setAttribute('aria-current', 'true');
    }
    return row;
  }));
  return list;
}
function revealChapter(list, scroller, header) {
  requestAnimationFrame(() => {
    const row = list.querySelector('[aria-current]');
    if (!row?.getClientRects().length) return;
    const bounds = row.getBoundingClientRect();
    const top = header ? header.getBoundingClientRect().bottom : scroller.getBoundingClientRect().top;
    const bottom = header ? scroller.clientHeight : top + scroller.clientHeight;
    if (bounds.top >= top && bounds.bottom <= bottom) return;
    scroller.scrollTop += (bounds.top + bounds.bottom - top - bottom) / 2;
  });
}
async function chapterImages(index) {
  const s=source(book.source),url=book.chapters[index].url,d=await doc(url);
  const urls=Array.from(d.querySelectorAll(s.reader.images)).map(e=>e.getAttribute(s.reader.imageAttr||'src')).filter(Boolean).map(u=>safeURL(u,d.mangeURL));
  if(!urls.length)throw Error('没有解析到图片，请检查源或网站访问限制');
  return {urls, referer: d.mangeURL};
}
