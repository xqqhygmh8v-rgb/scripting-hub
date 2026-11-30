import { Widget, Link, Script } from 'scripting'
import { INTERVAL, Model, safeMessage } from './core'
import { client, config, DEMO, cachedAvatar, updateAvatar } from './native'
import { PrismCard } from './views'

async function render() {
  const demo = Widget.parameter.trim().toLowerCase() === 'demo'
  let model: Model = {snapshot:null,notice:'点击组件登录 Discord',signedIn:false}
  const cfg = config()
  if (demo) model = {snapshot:DEMO,notice:'',signedIn:false}
  else {
    try {
      model = await client(cfg).load(false,false)
      await updateAvatar(model.snapshot)
    } catch(e) { model.notice = safeMessage(e) }
  }
  const image = demo ? null : cachedAvatar(model.snapshot)
  Widget.present(
    <Link url={Script.createRunSingleURLScheme(Script.name)}>
      <PrismCard snapshot={model.snapshot} notice={model.notice} image={image} family={Widget.family} demo={demo} selected={demo?null:cfg.selected}/>
    </Link>,
    {policy:'after',date:new Date(Date.now()+INTERVAL)}
  )
}
void render()
