/* 本地界面；所有网络与持久化操作通过官方 Promise 消息桥完成。 */
'use strict';
const $ = id => document.getElementById(id);
const BOOT=window.__exchangeBoot||{},NATIVE=BOOT.native===true;
let widgetBusy=false, widgetPrefs=null;
let ready=false,active=true,navigating=false;
let settings = Core.normalizeSettings(null), fetchedAt = null, refreshToken = 0, settingsSaving = false;
let config = Core.normalizeConfig(null), snapshot = null, expr = '100', fresh = true, edited = false;
let offline = false, warning = '', busy = false, page = 'home', toastTimer, saveQueue = Promise.resolve();
let selection = null, detailBase = 'CNY', detailQuote = 'USD', detailAmount = 100, period = 1, historyToken = 0;
// 原生处理函数不依赖 postMessage 返回值：原生完成后主动调用 window.__exchangeReply 回传结果。
const pending = new Map(); let seq = 0;
window.__exchangeReply = (reply) => { const item = pending.get(reply && reply.id); if (!item) return; pending.delete(reply.id); clearTimeout(item.timer); reply.ok ? item.resolve(reply.value) : item.reject(new Error(reply.error || '原生操作失败')); };
function bridge(action, value) {
  const handler = window.webkit?.messageHandlers?.exchange;
  if (!handler) return Promise.reject(new Error('请在 iPhone Scripting 中运行本脚本，浏览器没有原生数据桥'));
  const id = ++seq;
  return new Promise((resolve, reject) => {
    const timer = action === 'widgetPreview' ? undefined : setTimeout(() => { pending.delete(id); reject(new Error('原生操作超时，请重试')); }, 60000);
    pending.set(id, { resolve, reject, timer });
    try { Promise.resolve(handler.postMessage({ id, action, value })).catch(e => window.__exchangeReply({ id, ok: false, error: '消息发送失败：' + (e && e.message || e) })); }
    catch (e) { window.__exchangeReply({ id, ok: false, error: '消息发送失败：' + (e && e.message || e) }); }
  });
}
function toast(message) { $('toast').textContent = message; $('toast').classList.remove('hidden'); clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').classList.add('hidden'), 5500); }
const PAGE_IDS=['home','detail','selector','menu','choices','decimalSettings','decimalChoices'];
let choiceField='source', choiceTitle='换算汇率源', needsRefresh=false;
function mount(){
 for(const id of PAGE_IDS)$(id).classList.toggle('hidden',id!==page);
 render();
 if(page==='detail'&&snapshot&&!needsRefresh)renderDetail();
 if(page==='selector'){$('selectTitle').textContent=selection?.kind==='base'?'选择基准币种':selection?.kind==='quote'?'选择目标币种':'切换货币';renderSelector();scrollToSelected();}
 if(page==='menu'){renderSettings();loadWidgetSettings();}
 if(page==='choices')renderChoices(choiceField,choiceTitle);
 if(page==='decimalSettings')renderDecimalSettings();
 if(page==='decimalChoices')renderDecimalChoices();
 if(needsRefresh&&(page==='menu'||page==='home')){needsRefresh=false;refresh();}
}
// 所有正式子页由原生navigationDestination push/pop；兼容回退仍可独立运行。
function sharedState(){return {config,settings,snapshot,expr,fresh,edited,offline,warning,fetchedAt,selection,detailBase,detailQuote,detailAmount,period,choiceField,choiceTitle,needsRefresh:needsRefresh||busy};}
function applyState(s){if(!s)return;config=Core.normalizeConfig(s.config);settings=Core.normalizeSettings(s.settings);snapshot=s.snapshot?Core.validateSnapshot(s.snapshot):null;expr=s.expr??numberText(config.amount);fresh=s.fresh??true;edited=!!s.edited;offline=!!s.offline;warning=s.warning||'';fetchedAt=s.fetchedAt||null;selection=s.selection||null;detailBase=s.detailBase||'CNY';detailQuote=s.detailQuote||'USD';detailAmount=s.detailAmount??settings.defaultAmount;period=Core.PERIODS.some(p=>p.days===s.period)?s.period:1;choiceField=s.choiceField||'source';choiceTitle=s.choiceTitle||'换算汇率源';needsRefresh=!!s.needsRefresh;}
function publish(){if(NATIVE&&ready&&active){try{Promise.resolve(window.webkit.messageHandlers.exchange.postMessage({id:0,action:'state',value:sharedState()})).catch(()=>{});}catch{}}}
window.__exchangePause=()=>{active=false;refreshToken++;historyToken++;if(busy){busy=false;needsRefresh=true;}};
window.__exchangeResume=s=>{refreshToken++;historyToken++;busy=false;active=true;navigating=false;applyState(s);mount();if(page==='detail'&&(!snapshot||needsRefresh)){needsRefresh=false;refresh().then(()=>{if(snapshot&&active&&page==='detail')renderDetail();});}};
const pageStack=[],entryDir={};
function show(target,dir='right'){
 if(NATIVE){
  if(navigating)return;navigating=true;historyToken++;
  saveQueue.catch(()=>{}).then(()=>bridge('navigate',{page:target,back:dir==='back',state:sharedState()})).catch(e=>{navigating=false;toast(e.message);});
  return;
 }
 historyToken++;
 const leaving=page;
 if(dir==='back'){target=pageStack.pop()||target||'home';dir=entryDir[leaving]==='right'?'left':'right';}else{pageStack.push(page);entryDir[target]=dir;}
 page=target;mount();
 for(const id of PAGE_IDS)$(id).classList.remove('enterLeft','enterRight');
 if(target==='home'||(['home','detail','selector'].includes(leaving)&&['home','detail','selector'].includes(target))){void $(target).offsetWidth;$(target).classList.add(dir==='left'?'enterLeft':'enterRight');}
}
function backPage(){if(NATIVE)return;if(pageStack.length)show(pageStack[pageStack.length-1],'back');}
if(!NATIVE){
 let sx=0,sy=0,tracking=false;
 document.addEventListener('touchstart',e=>{const t=e.touches[0];tracking=page!=='home'&&e.touches.length===1&&t.clientX<=28;sx=t.clientX;sy=t.clientY;},{passive:true});
 document.addEventListener('touchend',e=>{if(!tracking)return;tracking=false;const t=e.changedTouches[0],dx=t.clientX-sx,dy=Math.abs(t.clientY-sy);if(dx>70&&dx>dy*1.5)backPage();},{passive:true});
 document.addEventListener('touchcancel',()=>{tracking=false;},{passive:true});
}
const PLAIN_FORMAT = new Intl.NumberFormat('en-US', { useGrouping: false, maximumSignificantDigits: 15 });
const INT_FORMAT = new Intl.NumberFormat('en-US');
const DECIMAL_FORMATS = new Map();
const PINYIN_COLLATOR = new Intl.Collator('zh-Hans-u-co-pinyin');
function decimalFormat(d) {
  let fmt = DECIMAL_FORMATS.get(d);
  if (!fmt) { fmt = new Intl.NumberFormat('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }); DECIMAL_FORMATS.set(d, fmt); }
  return fmt;
}
function numberText(n) { return PLAIN_FORMAT.format(n); }
function formatted(n) { return decimalFormat(settings.decimals).format(n); }
function persist() {
  const value = { codes: [...config.codes], base: config.base, amount: config.amount };
  saveQueue = saveQueue.catch(() => {}).then(() => bridge('save', value)).catch(e => toast(e.message));
}
function element(tag, text, className) { const el = document.createElement(tag); if (text !== undefined) el.textContent = text; if (className) el.className = className; return el; }
function currency(code) { return Core.CURRENCY_MAP.get(code); }
function renderRows() {
  const rowsBox = $('rows');
  rowsBox.classList.toggle('edited',edited);
  const frag = document.createDocumentFragment();
  config.codes.forEach((code, index) => {
    const c = currency(code), row = element('div', undefined, 'row' + (code === config.base ? ' active' : ''));
    const swap = element('button', '切换货币 ⇆', 'swipe left'), info = element('button', 'ⓘ 汇率详情', 'swipe right');
    swap.setAttribute('aria-label', '切换' + c.name); info.setAttribute('aria-label', c.name + '汇率详情');
    swap.onclick = () => openSelector({ kind: 'row', index, back: 'home' }); info.onclick = () => openDetail(code);
    const content = element('button', undefined, 'rowContent');
    content.append(element('span', Core.flag(c.country), 'flag'), element('span', code, 'code'));
    const amounts = element('div', undefined, 'amounts');
    let amount = code === config.base ? config.amount : null;
    try { if (snapshot) amount = Core.convert(config.amount, config.base, code, snapshot); } catch { /* 没有行情的行显示破折号，不合成汇率。 */ }
    amounts.append(element('div', code === config.base ? expr : amount === null ? '—' : formatted(amount), 'amount'), element('div', `${c.name}${settings.symbols ? ' ' + c.symbol : ''}`, 'name'));
    content.append(amounts); content.setAttribute('aria-label', `${c.name} ${amount === null ? '暂无数据' : numberText(amount)}，点击作为输入基准；左右滑动打开操作`);
    let startX = 0, startY = 0, startOffset = 0, offset = 0, moving = false, dragged = false;
    // 内容跟手位移；左右操作面板宽度等于已露出的宽度，因此可一直滑到底。animate=true 时使用回弹曲线。
    const setOffset = (o, animate) => {
      const t = animate ? '' : 'none';
      content.style.transition = t; swap.style.transition = t; info.style.transition = t;
      content.style.transform = o ? `translateX(${o}px)` : ''; swap.style.width = o > 0 ? o + 'px' : ''; info.style.width = o < 0 ? -o + 'px' : '';
    };
    content.onpointerdown = event => { startX = event.clientX; startY = event.clientY; startOffset = offset; moving = false; dragged = false; };
    content.onpointermove = event => {
      const dx = event.clientX - startX, dy = event.clientY - startY;
      if (!moving && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) { moving = true; dragged = true; content.setPointerCapture(event.pointerId); }
      if (!moving) return;
      event.preventDefault(); const w = row.clientWidth; offset = Math.max(-w, Math.min(w, startOffset + dx));
      setOffset(offset, false);
    };
    content.onpointerup = () => {
      if (moving) {
        const w = row.clientWidth;
        if (Math.abs(offset) >= w * 0.5) {
          // 超过一半：自动进入对应页面（页面回弹进入），行随后弹回原位。
          const action = offset > 0 ? () => openSelector({ kind: 'row', index, back: 'home' }, 'left') : () => openDetail(code);
          offset = 0; moving = false; action(); setOffset(0, true); return;
        }
        offset = 0; setOffset(0, true); // 未过半：不停留半开状态，直接弹回
      }
      moving = false;
    };
    content.onpointercancel = () => { moving = false; offset = 0; setOffset(0, true); };
    content.onclick = () => {
      if (dragged) { dragged = false; return; }
      if (offset) { offset = 0; setOffset(0, true); return; }
      if (!snapshot) return toast('请先刷新取得汇率');
      if(!snapshot.rates[code])return toast('本源没有'+code+'汇率，请切换此行币种或换源');
      try { config = { ...config, base: code, amount: settings.defaultAmount }; expr = numberText(settings.defaultAmount); fresh = true; edited = false; persist(); render(); } catch (e) { toast(e.message); }
    };
    row.append(swap, info, content); frag.append(row);
  });
  rowsBox.replaceChildren(frag);
}
function render() {
  renderRows(); publish(); $('expression').textContent = `${expr} ${config.base}`;
  const src = Core.SOURCE_MAP.get(settings.source);
  $('source').classList.toggle('hidden', !settings.showSource);
  $('source').textContent = `${src.name} | ${snapshot ? snapshot.date : '暂无数据'}${offline ? ' | 离线缓存' : ''}${warning ? ' | ' + warning : ''}`;
}
async function refresh() {
  if(!active)return;
  const token = ++refreshToken, key = settings.source; busy = true;
  warning = ''; if (!snapshot) offline = false; render();
  try { const r = await bridge('latest', key); if(token !== refreshToken)return; snapshot = Core.validateSnapshot(r.value); offline = !!r.offline; warning = r.warning || ''; fetchedAt = r.fetchedAt || null; const missing=config.codes.filter(c=>!snapshot.rates[c]);if(missing.length){const note='本源不覆盖已选 '+missing.join('/')+'，保留配置不自动折算，请切换缺失行或换源';warning=[warning,note].filter(Boolean).join('；');} if (warning) toast(warning); }
  catch (e) { if(token !== refreshToken)return; snapshot = null; offline = false; warning = e.message; toast(e.message); }
  finally { if(token === refreshToken){busy = false; render(); renderSettings(); if(page==='menu'&&widgetPrefs&&!widgetBusy)renderWidgetSettings();} }
}

function restoreDefaultAmount(){config.amount=settings.defaultAmount;expr=numberText(config.amount);fresh=true;edited=false;persist();render();}
function input(key) {
  if(key==='⌫'&&!edited)return; // 灰显默认值不可退格；数字键仍替换并进入编辑态。
  // keyInput 的零占位不能用于判断删空：先查看退格后的原始表达式是否还含数字。
  if(key==='AC'||(key==='⌫'&&!/[0-9]/.test(expr.slice(0,-1)))){restoreDefaultAmount();return;}
  if(/^[0-9.]$/.test(key))edited=true;
  if (key === '=') { try { config.amount = Core.calculate(expr); expr = numberText(config.amount); fresh = true; persist(); render(); } catch (e) { toast(e.message); } return; }
  if (fresh && /^[0-9.]$/.test(key)) expr = '0';
  fresh = false; expr = Core.keyInput(expr, key);
  try { config.amount = Core.calculate(expr); persist(); } catch { /* 未完成的算式保留最后一个有效金额，等号时才提示。 */ }
  render();
}
['7','8','9','+','4','5','6','-','1','2','3','×','.','0','⌫','÷'].forEach(key => { const b = element('button', key); b.setAttribute('aria-label', key === '⌫' ? '退格' : key); b.onclick = () => input(key); $('keyboard').append(b); });
$('clear').onclick = () => { input('AC'); fresh = true; }; $('equals').onclick = () => input('=');
function available() { return snapshot ? Object.keys(snapshot.rates) : []; }
function openSelector(value, dir = 'right') { if (!snapshot) return toast('请先取得可用币种汇率'); selection = value; $('selectTitle').textContent = value.kind === 'row' ? '切换货币' : value.kind === 'base' ? '选择基准币种' : '选择目标币种'; $('search').value = ''; show('selector', dir); if(!NATIVE){renderSelector();scrollToSelected();} }
function selectedCode() { return selection.kind === 'row' ? config.codes[selection.index] : selection.kind === 'base' ? detailBase : detailQuote; }
// 中文名称首字拼音首字母（固定表，避免依赖系统拼音排序）。
const INITIAL = { USD:'M',CNY:'R',CAD:'J',EUR:'O',GBP:'Y',AUD:'A',BRL:'B',CHF:'R',CZK:'J',DKK:'D',HKD:'G',HUF:'X',IDR:'Y',ILS:'Y',INR:'Y',ISK:'B',JPY:'R',KRW:'H',MXN:'M',MYR:'M',NOK:'N',NZD:'X',PHP:'F',PLN:'B',RON:'L',SEK:'R',SGD:'X',THB:'T',TRY:'T',ZAR:'N',BTC:'B',ETH:'Y',USDT:'T',USDC:'U',BNB:'B',SOL:'S',XRP:'R',DOGE:'G',XAU:'H',XAG:'B',XPT:'B',XPD:'B',AED:'A',AFN:'A',ALL:'A',AMD:'Y',AOA:'A',ARS:'A',AWG:'A',AZN:'A',BAM:'B',BBD:'B',BDT:'M',BHD:'B',BIF:'B',BMD:'B',BND:'W',BOB:'B',BSD:'B',BTN:'B',BWP:'B',BZD:'B',CDF:'G',CLP:'Z',COP:'G',CRC:'G',CUP:'G',CVE:'F',DJF:'J',DOP:'D',DZD:'A',EGP:'A',ERN:'E',ETB:'A',FJD:'F',FKP:'F',GEL:'G',GHS:'J',GIP:'Z',GMD:'G',GNF:'J',GTQ:'W',GYD:'G',HNL:'H',HTG:'H',IQD:'Y',IRR:'Y',JMD:'Y',JOD:'Y',KES:'K',KGS:'J',KHR:'J',KMF:'K',KPW:'C',KWD:'K',KYD:'K',KZT:'H',LAK:'L',LBP:'L',LKR:'S',LRD:'L',LSL:'L',LYD:'L',MAD:'M',MDL:'M',MGA:'M',MKD:'B',MMK:'M',MNT:'M',MOP:'A',MRU:'M',MUR:'M',MVR:'M',MWK:'M',MZN:'M',NAD:'N',NGN:'N',NIO:'N',NPR:'N',OMR:'A',PAB:'B',PEN:'B',PGK:'B',PKR:'B',PYG:'B',QAR:'K',RSD:'S',RUB:'E',RWF:'L',SAR:'S',SBD:'S',SCR:'S',SDG:'S',SHP:'S',SLE:'S',SOS:'S',SRD:'S',SSP:'N',STN:'S',SVC:'S',SYP:'X',SZL:'S',TJS:'T',TMT:'T',TND:'T',TOP:'T',TTD:'T',TWD:'X',TZS:'T',UAH:'W',UGX:'W',UYU:'W',UZS:'W',VES:'W',VND:'Y',VUV:'W',WST:'S',XAF:'Z',XCD:'D',XOF:'X',XPF:'T',YER:'Y',ZMW:'Z' };
function renderLetterIndex(letters, targets) {
  const box = $('letterIndex'), frag = document.createDocumentFragment();
  box.classList.toggle('hidden', !letters.length);
  for (const l of letters) frag.append(element('span', l.label, 'letter'));
  box.replaceChildren(frag);
  box._letters = letters;
  box._targets = targets;
}
function jumpLetter(clientY) {
  const box = $('letterIndex'), letters = box._letters || []; if (!letters.length) return;
  const top = box.firstElementChild.getBoundingClientRect().top;
  const height = box.lastElementChild.getBoundingClientRect().bottom - top;
  if (height <= 0) return;
  const i = Math.max(0, Math.min(letters.length - 1, Math.floor((clientY - top) / height * letters.length)));
  const target = box._targets?.get(letters[i].key);
  if (target) $('currencyList').scrollTop = target.offsetTop;
  $('letterBubble').textContent = letters[i].label; $('letterBubble').classList.remove('hidden');
}
{
  const box = $('letterIndex'); let down = false;
  box.onpointerdown = e => { down = true; try { box.setPointerCapture(e.pointerId); } catch {} e.preventDefault(); jumpLetter(e.clientY); };
  box.onpointermove = e => { if (down) { e.preventDefault(); jumpLetter(e.clientY); } };
  const end = () => { down = false; $('letterBubble').classList.add('hidden'); };
  box.onpointerup = end; box.onpointercancel = end;
}
// 打开切换货币时滚到当前币种，使其对勾可见；搜索输入时不滚动。
function scrollToSelected(){requestAnimationFrame(()=>{const list=$('currencyList'),el=list.querySelector('.currency[aria-pressed="true"]');if(!el)return;list.scrollTop=Math.max(0,el.offsetTop-(list.clientHeight-el.offsetHeight)/2);});}
function renderSelector() {
  const query = $('search').value, found = Core.search(query, available()), commonSet = new Set(Core.DEFAULT_CODES);
  const searching = !!query.trim(), letterOf = c => INITIAL[c.code] || '#';
  const groups = searching ? [['搜索结果', found, 'search']] : [['常用', found.filter(c => commonSet.has(c.code)), 'common']];
  const letters = [];
  if (!searching) {
    letters.push({ key: 'common', label: '#' });
    const buckets=new Map();
    for(const c of found){const L=letterOf(c);if(!buckets.has(L))buckets.set(L,[]);buckets.get(L).push(c);}
    for (const L of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
      const items = buckets.get(L);
      if (items?.length) { items.sort((a, b) => PINYIN_COLLATOR.compare(a.name, b.name)); groups.push([L, items, L]); letters.push({ key: L, label: L }); }
    }
  }
  const currentSelected = selectedCode(), configSet = new Set(config.codes);
  const frag = document.createDocumentFragment(), targets = new Map();
  for (const [title, items, key] of groups) {
    // 吸顶标题的 offsetTop 会随滚动变化，用普通流中的空锚点定位。
    if (!searching) {
      const anchor = element('div', undefined, 'groupAnchor');
      anchor.setAttribute('aria-hidden', 'true'); targets.set(key, anchor); frag.append(anchor);
    }
    const heading = element('div', title, 'groupTitle'); heading.dataset.key = key; frag.append(heading);
    for (const c of items) {
      const b = element('button', undefined, 'currency'), labels = element('span', undefined, 'labels');
      labels.append(element('span', c.name), element('small', c.code + ' · ' + c.region + (Core.NON_FIAT[c.code] ? '（非央行行情）' : '')));
      const selected=c.code===currentSelected,mark=element('span',undefined,'check');
      b.setAttribute('aria-pressed',String(selected));mark.setAttribute('aria-hidden','true');
      if(selected){const ns='http://www.w3.org/2000/svg',icon=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');icon.setAttribute('viewBox','0 0 24 24');for(const [k,v] of Object.entries({d:'M4 12l5 5L20 6',fill:'none',stroke:'currentColor','stroke-width':2,'stroke-linecap':'round','stroke-linejoin':'round'}))path.setAttribute(k,v);icon.append(path);mark.append(icon);}
      b.append(element('span', Core.flag(c.country), 'flag'), labels, mark);
      b.disabled = selection.kind === 'row' ? configSet.has(c.code) && c.code !== currentSelected : selection.kind === 'base' ? c.code === detailQuote : c.code === detailBase;
      b.onclick = () => {
        try {
          if (selection.kind === 'row') { if(config.base===config.codes[selection.index]&&!snapshot.rates[config.base])throw new Error('旧基准币无本源汇率，不能折算金额；请先点击有汇率的行设为基准，再替换缺失行'); config = Core.replaceCurrency(config, selection.index, c.code, snapshot); expr = numberText(config.amount); fresh = true; persist(); render(); }
          else if (selection.kind === 'base') { detailAmount = settings.defaultAmount; detailBase = c.code; }
          else detailQuote = c.code;
          show(selection.back, 'back');
        } catch (e) { toast(e.message); }
      };
      frag.append(b);
    }
  }
  if (!found.length) frag.append(element('p', '没有匹配的可用法币', 'muted'));
  $('currencyList').replaceChildren(frag);
  renderLetterIndex(letters, targets);
}
$('search').oninput = renderSelector;
function openDetail(code) {
  if (!snapshot) return toast('请先取得汇率');
  if(!snapshot.rates[code])return toast('本源没有'+code+'汇率，无法打开换算详情');
  try { detailBase = code; detailAmount = settings.defaultAmount; detailQuote = code === 'USD' ? 'CNY' : 'USD'; show('detail', 'right'); } catch (e) { toast(e.message); }
}
function renderDetail() {
  publish();
  const base = currency(detailBase), quote = currency(detailQuote); $('pair').replaceChildren();
  const b = element('button', `${Core.flag(base.country)} ${numberText(detailAmount)} ${detailBase}`), q = element('button', `${Core.flag(quote.country)} ${detailQuote} ▾`);
  b.onclick = () => openSelector({kind:'base',back:'detail'}); q.onclick = () => openSelector({kind:'quote',back:'detail'});
  $('pair').append(b, element('span',' → ','pairArrow'), q);
  if(!snapshot.rates[detailBase]||!snapshot.rates[detailQuote]){ $('bigAmount').textContent='—';$('historyStatus').textContent='当前源没有所选币种汇率，请更换币种或源';$('chart').replaceChildren();$('stats').replaceChildren();$('chartDates').replaceChildren();return; }
  $('bigAmount').textContent = formatted(Core.convert(detailAmount, detailBase, detailQuote, snapshot));
  const periodsFrag = document.createDocumentFragment();
  Core.PERIODS.forEach(p => { const button = element('button',p.label,p.days === period ? 'active' : ''); button.onclick = () => { period = p.days; renderDetail(); }; periodsFrag.append(button); });
  $('periods').replaceChildren(periodsFrag);
  loadHistory();
}
function timeLabel(date) { if (date.length <= 10) return date; const d = new Date(date), p = n => String(n).padStart(2, '0'); return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`; }
async function loadHistory() {
  const token = ++historyToken, base = detailBase, quote = detailQuote, selected = Core.PERIODS.find(p => p.days === period) || Core.PERIODS[0];
  $('chart').replaceChildren(); $('stats').replaceChildren(); $('chartDates').replaceChildren(); $('historyStatus').textContent = selected.intraday ? '正在读取日内行情…' : '正在读取真实日历史…';
  try {
    let records, result;
    if (selected.intraday) {
      result = await bridge('intraday', { base, quote, hours: period === 1 ? 24 : 168 }); if (token !== historyToken) return;
      records = Core.validateIntraday(result.value, base, quote);
    } else {
      result = await bridge('history', { base, quote, days: period, end: snapshot.date }); if (token !== historyToken) return;
      const range = Core.historyRange(snapshot.date, period); records = Core.parseHistory(result.value, base, quote, range.from, range.to);
    }
    const stats = Core.statistics(records), scale = detailAmount, fixed = v => formatted(v * scale);
    $('historyStatus').textContent = [result.offline ? '离线缓存' : '', result.warning || ''].filter(Boolean).join(' · ');
    chart(records, stats); $('chartDates').append(element('span', timeLabel(records[0].date)), element('span', timeLabel(records[records.length - 1].date)));
    [['最高', stats.high], ['最低', stats.low], ['平均', stats.average], ['涨跌', stats.change]].forEach(([label, value]) => { const box = element('div'); box.append(element('label', label), element('strong', label === '涨跌' ? `${value >= 0 ? '+' : ''}${value.toFixed(4)}%` : fixed(value))); $('stats').append(box); });
  } catch (e) { if (token === historyToken) $('historyStatus').textContent = e.message; }
}
function chart(records,stats) {
  const ns='http://www.w3.org/2000/svg';
  function svg(tag,attrs) {const el=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);return el;}
  const first=Date.parse(records[0].date),last=Date.parse(records[records.length-1].date),padding=(stats.high-stats.low)*.15 || stats.high*.001;
  const low=stats.low-padding,high=stats.high+padding;
  const points=records.map(r=>[12+(Date.parse(r.date)-first)/(last-first||1)*336,190-(r.rate-low)/(high-low)*165]);
  const root=$('chart');
  // 极淡参考网格线与面积垂直渐变
  const defs=svg('defs',{}),grad=svg('linearGradient',{id:'chartGrad',x1:'0',y1:'0',x2:'0',y2:'1'});
  grad.append(svg('stop',{offset:'0%','stop-color':'#ef2c73','stop-opacity':'.24'}),svg('stop',{offset:'100%','stop-color':'#ef2c73','stop-opacity':'0'}));
  defs.append(grad); root.append(defs);
  for(const y of [25,107.5,190])root.append(svg('line',{x1:'12',y1:String(y),x2:'348',y2:String(y),stroke:'var(--chart-grid)','stroke-width':'1','stroke-dasharray':'2 4'}));
  // X轴按真实日期间距；不插入周末记录。拐点采用限幅凸包内二次贝塞尔平滑过渡（圆润且无过冲）；一个点只绘制圆点。
  if(points.length>1){
    const d=Core.smoothPath(points),end=points[points.length-1];
    root.append(
      svg('path',{d:`${d} L${end[0].toFixed(2)},198 L${points[0][0].toFixed(2)},198 Z`,fill:'url(#chartGrad)'}),
      svg('path',{d,fill:'none',stroke:'#ef2c73','stroke-width':'2.2','stroke-linecap':'round','stroke-linejoin':'round'}),
      svg('circle',{cx:end[0].toFixed(2),cy:end[1].toFixed(2),r:'6',fill:'#ef2c73','fill-opacity':'.22'}),
      svg('circle',{cx:end[0].toFixed(2),cy:end[1].toFixed(2),r:'3',fill:'#ef2c73'})
    );
  }
  else root.append(svg('circle',{cx:points[0][0],cy:points[0][1],r:'3.5',fill:'#ef2c73'}));
  const title=svg('title',{});title.textContent=`${records[0].base}兑${records[0].quote}，${records[0].date}至${records[records.length-1].date}，最低${stats.low}，最高${stats.high}`;root.prepend(title);
}
async function start(){
 if(NATIVE)document.body.classList.add('nativeNavigation');
 page=BOOT.page||'home';
 if(BOOT.state){applyState(BOOT.state);ready=true;mount();if(page==='detail'&&(!snapshot||needsRefresh)){needsRefresh=false;await refresh();if(snapshot)renderDetail();}return;}
 mount();
 try{config=Core.normalizeConfig(await bridge('config'));settings=Core.normalizeSettings(await bridge('settings'));config.amount=settings.defaultAmount;expr=numberText(config.amount);ready=true;mount();}catch(e){ready=true;toast(e.message);}
 await refresh();
}
start();
let lastRefresh=Date.now();
document.addEventListener('visibilitychange',()=>{if(page==='menu'&&active&&document.visibilityState==='visible')loadWidgetSettings();if(active&&document.visibilityState==='visible'&&page==='home'&&Date.now()-lastRefresh>20000){lastRefresh=Date.now();refresh();}});

function updatedText() {
 if(!fetchedAt)return '上次更新 暂无成功记录';
 const d=new Date(fetchedAt),now=new Date(),yesterday=new Date(now);yesterday.setDate(now.getDate()-1);
 const day=d.toDateString()===now.toDateString()?'今天':d.toDateString()===yesterday.toDateString()?'昨天':`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
 return `上次更新 ${day}${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
}
function renderSettings(){
 $('lastUpdated').textContent=updatedText();$('version').textContent='汇率 版本 '+Core.VERSION;
 const frag=document.createDocumentFragment();
 for(const [field,label] of [['symbols','货币符号'],['showSource','显示换算汇率源']]){
  const b=element('button',undefined,'settingRow');b.id=field;b.setAttribute('role','switch');b.setAttribute('aria-checked',String(settings[field]));
  const toggle=element('span',undefined,'toggle '+(settings[field]?'on':''));toggle.setAttribute('aria-hidden','true');toggle.append(element('span',undefined,'toggleDot'));
  b.append(element('span',label),toggle);
  b.onclick=()=>updateSettings(field,!settings[field]);frag.append(b);
 }
 for(const [field,label,value] of [['source','换算汇率源',Core.SOURCE_MAP.get(settings.source).name],['defaultAmount','货币默认值',INT_FORMAT.format(settings.defaultAmount)],['decimals','小数点位数',decimalLabel(settings.decimals)]]){
  const b=element('button',undefined,'settingRow');b.id='setting-'+field;b.append(element('span',label),element('span',value+' ›','muted'));b.onclick=()=>field==='decimals'?openDecimalSettings():openChoices(field,label);frag.append(b);
 }
 $('settingRows').replaceChildren(frag);
}
async function updateSettings(field,value){
 if(settingsSaving)return;settingsSaving=true;
 const buttons=[...document.querySelectorAll('#settingRows button, #choiceRows button, #decimalChoiceRows button')];buttons.forEach(b=>b.disabled=true);
 const origin=page,next={...settings,[field]:value};
 try{await bridge('saveSettings',next);settings=Core.normalizeSettings(next);if(field==='defaultAmount')restoreDefaultAmount();renderSettings();render();if(field==='source'){snapshot=null;offline=false;warning='';fetchedAt=null;needsRefresh=true;if(page===origin&&origin==='choices')show('menu','back');else{needsRefresh=false;await refresh();if(page==='detail'&&snapshot)renderDetail();}}else if(page===origin&&page==='decimalChoices'){show('decimalSettings','back');}else if(page===origin&&page==='choices')show('menu','back');}
 catch(e){toast(e.message);}
 finally{settingsSaving=false;buttons.forEach(b=>b.disabled=false);}
}
function renderChoices(field,title){
 $('sourceCredits').hidden=field!=='source';
 $('choiceTitle').textContent=title;const box=$('choiceRows'),frag=document.createDocumentFragment();
 const items=field==='source'?Core.SOURCES.map(s=>[s.key,s.name,s.description]):[1,10,100,1000,10000].map(v=>[v,INT_FORMAT.format(v),'']);
 for(const [value,label,desc] of items){const b=element('button',undefined,'currency');b.setAttribute('role','radio');b.setAttribute('aria-checked',String(settings[field]===value));const labels=element('span',undefined,'labels');labels.append(element('span',label));if(desc)labels.append(element('small',desc));b.append(labels,element('span',settings[field]===value?'✓':'','check'));b.onclick=()=>updateSettings(field,value);frag.append(b);}
 box.replaceChildren(frag);
 box.setAttribute('role','radiogroup');box.setAttribute('aria-label',title);
}
function openChoices(field,title){choiceField=field;choiceTitle=title;show('choices');}
function decimalLabel(value){return value===0?'无':value+' 位';}
function renderDecimalSettings(){
 $('fiatDecimalsValue').textContent=decimalLabel(settings.decimals);
}
function openDecimalSettings(){renderDecimalSettings();show('decimalSettings');}
function renderDecimalChoices(){
 const frag=document.createDocumentFragment();
 for(const value of [0,2,4,6,8]){
  const b=element('button',undefined,'decimalOption');b.dataset.value=String(value);b.setAttribute('role','radio');b.setAttribute('aria-checked',String(settings.decimals===value));
  b.append(element('span',decimalLabel(value),'decimalLabel'),element('span',decimalFormat(value).format(1234),'decimalExample'),element('span',settings.decimals===value?'✓':'','check'));
  b.onclick=()=>updateSettings('decimals',value);frag.append(b);
 }
 $('decimalChoiceRows').replaceChildren(frag);
}
function openDecimalChoices(){show('decimalChoices');}
$('fiatDecimals').onclick=openDecimalChoices;
function openSettings(){if(NATIVE&&(!ready||!active))return;renderSettings();show('menu');}
window.__exchangeOpenSettings=openSettings;
$('settings').onclick=openSettings;
$('resetCurrencies').onclick=()=>{if(!confirm('恢复默认币种列表？将恢复 USD、CNY、CAD、EUR、GBP、AUD，并以人民币为基准。'))return;config={codes:[...Core.DEFAULT_CODES],base:'CNY',amount:settings.defaultAmount};expr=numberText(config.amount);fresh=true;edited=false;persist();render();toast('已恢复默认币种列表');};

// 只在设置页读取，主页启动和换算不依赖小组件。
async function loadWidgetSettings(){
 if(widgetBusy)return;
 widgetBusy=true;
 try{widgetPrefs=Core.widgetConfig(await bridge('widgetConfig'));}
 catch(e){$('widgetRows').textContent='无法读取小组件设置：'+e.message;widgetPrefs=null;}
 finally{widgetBusy=false;if(widgetPrefs)renderWidgetSettings();}
}
async function widgetAction(action,next){
 if(widgetBusy)return;
 widgetBusy=true;
 const box=$('widgetRows');box.querySelectorAll('button,select').forEach(el=>el.disabled=true);
 if(action==='widgetRefresh')$('widgetRefresh').querySelector('strong').textContent='正在刷新桌面小组件…';
 try{
  const result=await bridge(action,next);
  if(action==='widgetSave'){widgetPrefs=Core.widgetConfig(result.saved);if(result.warning)toast(result.warning);}
  if(action==='widgetPreview')widgetPrefs=Core.widgetConfig(await bridge('widgetConfig'));
  if(action==='widgetRefresh')toast(result);
 }catch(e){toast(e.message);}
 finally{widgetBusy=false;renderWidgetSettings();}
}
function renderWidgetSettings(){
 const w=widgetPrefs,frag=document.createDocumentFragment();
 function row(id,title,hint,icon,tone,options){
  const item=element(options?'label':'button',undefined,'widgetRow');item.id=id;
  const badge=element('span',undefined,'widgetIcon '+tone);badge.setAttribute('aria-hidden','true');
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
  svg.setAttribute('viewBox','0 0 24 24');path.setAttribute('d',icon);svg.append(path);badge.append(svg);
  const copy=element('span',undefined,'widgetCopy');copy.append(element('strong',title),element('small',hint));item.append(badge,copy);
  if(options){
   const select=element('select');select.setAttribute('aria-label',title);
   for(const [value,name] of options){const opt=element('option',name);opt.value=String(value);select.append(opt);}
   select.value=String(w[id]);
   select.onchange=()=>{
    const value=typeof w[id]==='number'?Number(select.value):select.value;
    const next={...w,[id]:value};
    if(next.base===next.quote)next[id==='base'?'quote':'base']=w[id];
    widgetAction('widgetSave',next);
   };
   item.append(select);
  }else{item.onclick=()=>widgetAction(id);if(id==='widgetPreview')item.append(element('span','›','muted'));}
  frag.append(item);
 }
 const codes=new Set([w.base,w.quote,...available()]);
 const currencies=Core.CURRENCIES.filter(c=>!snapshot||codes.has(c.code)).map(c=>[c.code,c.code+' · '+c.name]);
 row('widgetPreview','预览桌面小组件','查看小号、中号与大号效果','M3 5H17V16H3Z M7 19H21V8','blue');
 row('widgetRefresh','立即刷新桌面小组件','同步当前汇率和走势','M20 10A8 8 0 1 0 19 16 M20 4V10H14','green');
 row('base','基准货币',`按默认值 ${INT_FORMAT.format(settings.defaultAmount)} 换算`,'M3 12H21M15 6L21 12L15 18','blue',currencies);
 row('quote','目标货币','选择另一侧币种可互换','M21 12H3M9 6L3 12L9 18','green',currencies);
 row('days','走势周期','中号和大号显示','M3 18L9 10L13 14L21 5','blue',Core.PERIODS.map(p=>[p.days,p.label]));
 row('minutes','刷新间隔','实际时间由系统调度','M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12M12 7V12L16 14','orange',Core.WIDGET_INTERVALS.map(m=>[m,m/60+' 小时']));
 $('widgetRows').replaceChildren(frag);
}
