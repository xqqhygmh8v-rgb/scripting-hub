import { Widget, Link, Script } from 'scripting'
import { INTERVAL, Model, safeMessage } from './core'
import { resolveLang, setLang, t } from './i18n'
import { client, config, DEMO, cachedAvatar, updateAvatar, loadIcons } from './native'
import { PrismCard } from './views'

async function render() {
  const demo = Widget.parameter.trim().toLowerCase() === 'demo'
  const cfg = config()
  setLang(resolveLang(cfg.lang))
  let model: Model = {snapshot:null,notice:t('widgetLoginNotice'),signedIn:false}
  if (demo) model = {snapshot:DEMO,notice:'',signedIn:false}
  else {
    try {
      model = await client(cfg).load(false,false)
      await updateAvatar(model.snapshot)
    } catch(e) { model.notice = safeMessage(e) }
  }
  const image = demo ? null : cachedAvatar(model.snapshot)
  const icons = loadIcons()
  Widget.present(
    <Link url={Script.createRunSingleURLScheme(Script.name)}>
      <PrismCard snapshot={model.snapshot} notice={model.notice} image={image} family={Widget.family} demo={demo} selected={demo?null:cfg.selected} icons={icons}/>
    </Link>,
    {policy:'after',date:new Date(Date.now()+INTERVAL)}
  )
}
void render()
