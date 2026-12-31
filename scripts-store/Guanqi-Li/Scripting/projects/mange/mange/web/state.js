const key = b => b.source + '|' + b.url;
let state, book, current = 0, page = 0, token = 0, pages = [], loading = false, restore = null, scrollTimer;
let readerScreen = 'home';
let saves = Promise.resolve();
const save = () => { const value = JSON.parse(JSON.stringify(state)); saves = saves.catch(()=>{}).then(()=>bridge('save',{value})); saves.catch(e=>{$('#notice').textContent=String(e)}); return saves; };
const safeURL = (url, base) => { const u = new URL(url, base); if(u.protocol !== 'https:') throw Error('源中的链接必须使用 HTTPS'); return u.href; };
const source = id => { const s = state.sources.find(s=>s.id===id); if(!s) throw Error('请重新导入此漫画的源'); return s; };
