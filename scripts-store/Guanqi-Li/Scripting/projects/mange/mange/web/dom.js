const $ = s => document.querySelector(s);
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
const button = (text, fn) => { const e = el('button', text); e.onclick = () => run(fn); return e; };
const run = async fn => { try { await fn(); } catch(e) { $('#notice').textContent=String(e.message || e); } };
