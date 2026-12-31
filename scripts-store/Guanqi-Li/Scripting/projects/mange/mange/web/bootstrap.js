$('#queryform').onsubmit=e=>{e.preventDefault();run(search)};$('#import').onclick=()=>run(importSource);$('#shelf').onclick=home;
$('#sources').onchange=()=>{state.active=$('#sources').value;save()};$('#removeSource').onclick=()=>run(async()=>{if(state.sources.length<2)throw Error('最后一个源不可删除');if(confirm('删除当前源？')){state.sources=state.sources.filter(s=>s.id!==state.active);state.active=state.sources[0].id;await save();home()}});
$('#back').onclick=()=>{remember();home()};$('#prev').onclick=()=>run(()=>read(current-1));$('#next').onclick=()=>run(()=>read(current+1));$('#catalog').onclick=directory;
$('#mode').onclick=()=>run(()=>{
  remember();
  const p=pages[page], ratio=restore?.ratio??state.progress[key(book)]?.ratio??0;
  state.mode=state.mode==='scroll'?'paged':'scroll';
  void save();
  return read(p?.chapter??current,p?.page??page,ratio);
});
$('#closeDirectory').onclick=()=>$('#directory').close();
(async()=>{
  try {
    state=await bridge('load')||{sources:[DEFAULT_SOURCE],active:DEFAULT_SOURCE.id,books:[],progress:{},mode:'scroll'};
    if(!Array.isArray(state.sources)||!state.sources.length)state.sources=[DEFAULT_SOURCE];
    state.sources=state.sources.map(s=>{
      if(s.id===DEFAULT_SOURCE.id&&s.baseUrl===DEFAULT_SOURCE.baseUrl&&s.search?.link==='a[href^=/comic.php]')return DEFAULT_SOURCE;
      return s;
    });
    if(!state.sources.some(s=>s.id===state.active))state.active=state.sources[0].id;
    home();
    await window.webkit.messageHandlers.mangeStatus.postMessage({});
    void save();
  } catch(e) {
    const error=String(e.message||e);
    $('#notice').textContent='启动失败：'+error;
    await window.webkit.messageHandlers.mangeStatus.postMessage({error});
  }
})();
