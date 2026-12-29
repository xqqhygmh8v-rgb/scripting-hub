// 只管理页面所有权/共享状态，不依赖宿主或DOM；原生组件由index.tsx适配。
export type PageState=Record<string,any>
export type PageRecord={id:string;page:string;title:string;parent:string|null;controller:unknown;child:string|null;present:(value:boolean)=>void;disposed:boolean}
export type NavigationAdapter={
 create:(id:string,page:string,state:PageState|null)=>unknown
 dispose:(controller:unknown)=>void
 sync:(controller:unknown,state:PageState)=>Promise<unknown>
 pause:(controller:unknown)=>Promise<unknown>
 request:(action:string,value:unknown)=>Promise<unknown>
}
const PAGES=new Set(['home','detail','selector','menu','choices','decimalSettings','decimalChoices'])
const PAGE_TITLES:Record<string,string>={home:'汇率换算',detail:'汇率详情',menu:'换算设置',decimalSettings:'小数点设置',decimalChoices:'法定货币'}
export class NavigationSession {
 readonly pages=new Map<string,PageRecord>()
 activeId='root';state:PageState|null=null;private sequence=0;private closed=false;private navigating=new Set<string>()
 constructor(private adapter:NavigationAdapter){this.add('root','home',null,null)}
 private add(id:string,page:string,parent:string|null,state:PageState|null){
  const title=page==='selector'?(state?.selection?.kind==='base'?'选择基准币种':state?.selection?.kind==='quote'?'选择目标币种':'切换货币'):page==='choices'?(state?.choiceTitle||'选项'):PAGE_TITLES[page]
  const record:PageRecord={id,page,title,parent,controller:null,child:null,present:()=>{},disposed:false}
  this.pages.set(id,record)
  try{record.controller=this.adapter.create(id,page,state)}catch(e){this.pages.delete(id);throw e}
  return record
 }
 bind(id:string,present:(value:boolean)=>void){const r=this.pages.get(id);if(r)r.present=present}
 isActive(id:string){return !this.closed&&id===this.activeId&&this.pages.has(id)}
 // 每个设置页有独立的网页；写操作必须在整个会话内排队，而非仅锁定当前页。
 private settingsTail=Promise.resolve()
 private savedSettings?:Record<string,any>
 private accept(id:string,state:PageState){
  if(!this.isActive(id))return
  this.state={...state}
  // 旧页面仍可能在同步前发出一次 state 消息，不接收旧设置或标错来源的快照。
  if(this.savedSettings)this.applySettings(this.savedSettings)
 }
 private applySettings(next:Record<string,any>){
  const state=this.state
  if(!state)return
  if(state.settings?.source!==next.source){
   state.snapshot=null;state.offline=false;state.warning='';state.needsRefresh=true;state.fetchedAt=null
  }
  state.settings=next
 }
 private queueSettings(id:string,value:any){
  const editVersion=this.state?.editVersion
  const commit=async()=>{
   const current=this.savedSettings??this.state?.settings
   // 新版页面只提交变动字段；完整对象仍兼容原有桥接调用。
   const payload=value?.field===undefined?value:{...current,[value.field]:value.value}
   const next=await this.adapter.request('saveSettings',payload) as Record<string,any>
   this.savedSettings=next
   this.applySettings(next)
   // 落盘后、网页收到回包前也可能系统返回。无论提交页是否还在，金额都与设置一起生效。
   const state=this.state
   if(!this.closed&&state?.config&&current?.defaultAmount!==next.defaultAmount&&state.editVersion===editVersion){
    const config={...state.config,codes:[...state.config.codes],amount:next.defaultAmount}
    state.config=config;state.expr=String(next.defaultAmount);state.fresh=true;state.edited=false
    try{await this.adapter.request('save',config)}catch{/* 默认值已独立保存，重启也会按该值恢复。 */}
   }
   if(!this.isActive(id)&&!this.closed){
    const page=this.pages.get(this.activeId)
    if(page&&this.state)await this.adapter.sync(page.controller,this.state)
   }
   return next
  }
  const pending=this.settingsTail.then(commit)
  this.settingsTail=pending.then(()=>{},()=>{})
  return pending
 }
 async handle(id:string,action:string,value:any):Promise<unknown>{
  if(this.closed||!this.pages.has(id))throw new Error('页面已关闭')
  if(action==='state'){this.accept(id,value);return true}
  if(action==='navigate'){
   if(!this.isActive(id))throw new Error('页面不再活跃')
   this.accept(id,value.state)
   if(value.back){await this.pop(id);return true}
   if(!PAGES.has(value.page)||value.page==='home')throw new Error('无效页面')
   const parent=this.pages.get(id)!;if(parent.child)throw new Error('页面正在切换')
   if(this.navigating.has(id))return true
   this.navigating.add(id)
   try{
    await this.adapter.pause(parent.controller)
    // pause跨异步边界；等待期间系统可能已pop或整窗关闭。
    if(!this.isActive(id)||this.pages.get(id)!==parent||parent.child)return true
    const child=this.add('page'+(++this.sequence),value.page,id,this.state)
    parent.child=child.id;this.activeId=child.id;parent.present(true)
    return true
   }finally{this.navigating.delete(id)}
  }
  if(action==='saveSettings')return this.queueSettings(id,value)
  const rowSave=action==='save'&&this.pages.get(id)?.page==='selector'&&this.state?.selection?.kind==='row'
  const result=await this.adapter.request(action,value)
  if(action==='save'&&this.state){
   // 选择页可能在回包前已被释放。只在实际替换基准时结算；其他换币保留未完成算式。
   const changedBase=rowSave&&this.state.config.base!==(result as PageState).base
   this.state.config=result
   if(changedBase){
    this.state.expr=new Intl.NumberFormat('en-US',{useGrouping:false,maximumSignificantDigits:15}).format(this.state.config.amount)
    this.state.fresh=true;this.state.editVersion=(this.state.editVersion??0)+1
   }
   if(!this.isActive(id)&&!this.closed){
    const current=this.pages.get(this.activeId)
    if(current)await this.adapter.sync(current.controller,this.state)
   }
  }
  return result
 }
 async pop(id:string){
  if(!this.isActive(id))return
  const child=this.pages.get(id);if(!child?.parent)return
  const parent=this.pages.get(child.parent);if(!parent)return
  this.activeId=parent.id;parent.child=null;parent.present(false)
  // 先失效所有权再释放；迟到网络/网页回调不得覆盖父页。
  child.disposed=true;this.pages.delete(id);this.adapter.dispose(child.controller)
  if(this.state)await this.adapter.sync(parent.controller,this.state)
 }
 dispose(){if(this.closed)return;this.closed=true;for(const r of this.pages.values()){r.disposed=true;this.adapter.dispose(r.controller)}this.pages.clear()}
}
