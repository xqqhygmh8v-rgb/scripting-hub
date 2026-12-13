// 源库去重：导入几百个订阅时，同一份源会被反复导入（同一部剧常挂着好几个
// 一模一样的条目、或者用户把同一个订阅点了几次「抓取」）。重复条目会让源库列表
// 变长、全源搜索把同一个源搜 N 遍（时间成倍增加），结果里也会出现重复卡片。
//
// 判定规则（从强到弱）：
//   1. 内容指纹相同 → 一定是同一份源，跳过（或覆盖，内容相同没有区别）。
//   2. 名称归一后相同、内容不同 → 同一个源的新版本，覆盖原文件而不是新增一条。
//   3. 名称不同、内容也不同 → 新源。
// 名称归一：去扩展名、去空白、去「(xxx)」「【xxx】」这类后缀、小写，这样
// 「示例影院」「示例影院.json」「示例影院 (1)」都会归一到同一个键。
export type ExistingSource={file:string,name:string}
export type IncomingSource={name:string,body:string}
export type DedupeAction='add'|'replace'|'skip'
export type DedupePlan={action:DedupeAction;name:string;body:string;file?:string}
export type DedupeStats={added:number,updated:number,skipped:number}

export function normName(raw:string):string{
 let s=String(raw??'').trim()
 // 去掉导入时可能带上的副本后缀：「xxx (1)」「xxx(2)」「xxx 副本」
 s=s.replace(/\s*[（(]\s*\d+\s*[)）]\s*$/,'')
 s=s.replace(/\s*副本\s*$/,'')
 // 去掉扩展名（.json/.py/.js/.txt）与所有空白
 s=s.replace(/\.(json|py|js|txt|list|m3u)$/i,'')
 s=s.replace(/\s+/g,'')
 return s.toLowerCase()
}

// 源文件的文件名（不含目录）。同一份源包被复制进不同目录时，路径不同、
// 文件名相同 —— 真机上是几百个源、十几批，每批「首败」都在 #10 且同名，
// 就是这个形态。去重得能看见文件名本身，所以单独抽出来。
export function baseNameOf(file:string):string{
 const s=String(file??'').replace(/\\/g,'/')
 const i=s.lastIndexOf('/')
 return (i>=0?s.slice(i+1):s).trim().toLowerCase()
}

// djb2：对压缩掉空白的内容算指纹。不同缩进/换行的同一份 JSON 会得到同一个值，
// 这正是「内容相同」的判据；换行与空格不改变语义。
export function fingerprint(body:string):string{
 const s=String(body??'').replace(/\s+/g,'')
 let h=5381
 for(let i=0;i<s.length;i++){
  h=((h*33)^s.charCodeAt(i))>>>0
 }
 return h.toString(36)+'-'+String(s.length)
}

// 给定已有列表与本批要写入的源，算出每个源该 add / replace / skip。
// fpOf 负责读已有文件的内容指纹（调用方传异步读盘；同名项才会被问到）。
export async function planBatch(
 existing:ExistingSource[],
 incoming:IncomingSource[],
 fpOf?:(file:string)=>Promise<string>|string
):Promise<DedupePlan[]>{
 const byName=new Map<string,ExistingSource>()
 for(const e of existing){
  const k=normName(e.name)
  if(!k)continue
  // 同名多条（历史遗留的重复）取第一条：后续的由「去重」按钮清理。
  if(!byName.has(k))byName.set(k,e)
 }
 const seenFp=new Set<string>()
 const seenName=new Set<string>()
 const plans:DedupePlan[]=[]
 for(const s of incoming){
  const body=String(s.body??'')
  if(!body)continue
  const name=String(s.name??'').trim()
  const key=normName(name)
  const fp=fingerprint(body)
  // 同一次导入里出现两遍（比如两个订阅都列举了同一个源）：只写一次。
  if(seenFp.has(fp)||(key&&seenName.has(key))){
   plans.push({action:'skip',name,body})
   continue
  }
  seenFp.add(fp)
  if(key)seenName.add(key)
  const hit=key?byName.get(key):undefined
  if(!hit){
   plans.push({action:'add',name,body})
   continue
  }
  let oldFp=''
  if(fpOf){
   try{oldFp=fingerprint(await fpOf(hit.file))}catch(e){oldFp=''}
  }
  // 读不到旧文件（文件被删/损坏）时当作「要更新」，覆盖到同名条目上，
  // 这样不会因为一次读失败又新增一条重复。
  if(oldFp&&oldFp===fp)plans.push({action:'skip',name,body,file:hit.file})
  else plans.push({action:'replace',name,body,file:hit.file})
 }
 return plans
}

export function tally(plans:DedupePlan[]):DedupeStats{
 const st:DedupeStats={added:0,updated:0,skipped:0}
 for(const p of plans){
  if(p.action==='add')st.added++
  else if(p.action==='replace')st.updated++
  else st.skipped++
 }
 return st
}

// 已有源列表按「名称归一 + 内容指纹」去重：保留第一条，指纹相同的后续条目删掉。
// 同名但内容不同的保留（可能是同名不同站的两个源，宁可多留也不误删）。
// 返回要保留的条目与要移除的条目，调用方负责落 Storage（删文件属破坏性操作，不做）。
export async function dedupeExisting(
 existing:ExistingSource[],
 fpOf?:(file:string)=>Promise<string>|string
):Promise<{keep:ExistingSource[],drop:ExistingSource[]}>{
 return (async()=>{
  const keep:ExistingSource[]=[]
  const drop:ExistingSource[]=[]
  const byNameFp=new Map<string,string>()  // name|fp → 首次出现的文件
  const byFp=new Map<string,string>()      // fp → 首次出现的文件（不同名的同内容源）
  const seenFile=new Set<string>()
  for(const e of existing){
   if(seenFile.has(e.file)){drop.push(e);continue}
   seenFile.add(e.file)
   let fp=''
   if(fpOf){
    try{fp=fingerprint(await fpOf(e.file))}catch(err){fp=''}
   }
   const key=normName(e.name)
   if(fp){
    const hit=byFp.get(fp)
    if(hit){drop.push(e);continue}
    byFp.set(fp,e.file)
   }
   if(key&&fp){
    const prev=byNameFp.get(key)
    if(prev&&prev===fp){drop.push(e);continue}
    if(!prev)byNameFp.set(key,fp)
   }
   keep.push(e)
  }
  return {keep,drop}
 })()
}

export function emptyStats():DedupeStats{return {added:0,updated:0,skipped:0}}
