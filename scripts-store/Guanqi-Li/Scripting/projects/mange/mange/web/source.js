const doc = async url => {
  const response=await bridge('document',{url});
  const text=typeof response==='string'?response:response?.html;
  if(typeof text!=='string')throw Error('网页在脚本通信中丢失，返回类型：'+typeof response+'，字段：'+Object.keys(response||{}).join(','));
  if(!text.trim())throw Error('收到的网页内容为空');
  const d=new DOMParser().parseFromString(text.replace(/^\uFEFF/,''),'text/html');
  d.mangeURL=typeof response==='string'?url:response.url||url;
  d.mangeSize=text.length;
  return d;
};
const pick = (e, selector) => selector === ':scope' ? e : e.querySelector(selector);
const attr = (e,s,a) => pick(e,s)?.getAttribute(a) || '';
function validate(s) {
  if(!s || typeof s.id!=='string' || !s.id || typeof s.name!=='string') throw Error('源缺少 id 或名称');
  safeURL(s.baseUrl); if(s.kind && s.kind!=='html') throw Error('仅支持 HTML 源');
  for(const [group, fields] of Object.entries({search:['url','items','title','link','cover'],detail:['chapters','title','link'],reader:['images']}))
    for(const f of fields) if(typeof s[group]?.[f]!=='string' || !s[group][f]) throw Error('源字段不完整：'+group+'.'+f);
  for(const q of [s.search.items,s.search.title,s.search.link,s.search.cover,s.detail.chapters,s.detail.title,s.detail.link,s.reader.images]) document.createDocumentFragment().querySelector(q);
  return s;
}
async function importSource() {
  const input = prompt('输入 GitHub JSON 文件链接或 Raw HTTPS 链接'); if(!input) return;
  const u = new URL(input); if(u.hostname==='github.com') { const p=u.pathname.split('/'); if(p[3]!=='blob') throw Error('请输入具体 JSON 文件链接'); u.hostname='raw.githubusercontent.com'; p.splice(3,1); u.pathname=p.join('/'); }
  const s=validate(JSON.parse(await bridge('fetch',{url:safeURL(u.href)})));
  state.sources=state.sources.filter(x=>x.id!==s.id).concat(s); state.active=s.id; await save(); home();
}
