import { VStack, HStack, ZStack, Text, Image, Spacer, Circle, Rectangle } from 'scripting'
import { Snapshot, accountAge, chooseConnections, clock, connectionAge, displayName, handle, joined, service } from './core'
import { t } from './i18n'
export const COLORS = {text:'#F3F1F7',sub:'#918E9F',faint:'#7C7988',accent:'#C0B2FF',ice:'#9BD9E6',amber:'#E4C39B'}
const bgGradient = {
  gradient:[{color:'#17161F',location:0},{color:'#0D0E13',location:1}],
  startPoint:{x:0,y:0},endPoint:{x:1,y:1}
}
const ringGradient = {
  gradient:[{color:'#D9CCFF',location:0},{color:'#A99BFF',location:0.55},{color:'#9BD9E6',location:1}],
  startPoint:{x:0,y:0},endPoint:{x:1,y:1}
}
// A thin two-layer ring, deliberately without glow, keeps the card quiet and premium.
export function Avatar({name,image,size}:{name:string; image:UIImage|null; size:number}) {
  return <ZStack frame={{width:size,height:size}}>
    <Circle fill={ringGradient}/>
    <Circle fill="#14141B" frame={{width:size-2,height:size-2}}/>
    {image
      ? <Image image={image} resizable scaleToFill frame={{width:size-4,height:size-4}} clipShape="circle"/>
      : <Text font={size*0.34} fontWeight="medium" foregroundStyle={COLORS.accent}>{name.slice(0,2).toUpperCase()}</Text>}
  </ZStack>
}
function Header({demo}:{demo:boolean}) {
  return <HStack spacing={5}>
    <Text font={9} fontWeight="semibold" kerning={1.1} foregroundStyle={COLORS.text}>{t('appTitle')}</Text>
    <Text font={7} kerning={1.2} foregroundStyle={COLORS.faint}>DISCORD</Text>
    <Spacer/>
    {demo ? <Text font={7} fontWeight="medium" kerning={1} foregroundStyle={COLORS.amber}>{t('demoBadge')}</Text>
      : <Image systemName="shield.lefthalf.filled" font={8} foregroundStyle={COLORS.faint}/>}
  </HStack>
}
function Rule() { return <Rectangle fill="rgba(255,255,255,0.07)" frame={{height:0.5}}/> }
export function BrandIcon({type,icons,size,symbol,tint}:{type:string;icons?:Record<string,UIImage>|null;size:number;symbol:string;tint:string}) {
  const image = icons?.[type === 'twitter' ? 'x' : type]
  if (image) return <Image image={image} resizable scaleToFit frame={{width:size,height:size}}/>
  return <Image systemName={symbol} font={size*0.72} foregroundStyle={tint} frame={{width:size,height:size}}/>
}
function ConnectionRow({connection,icons,compact=false}:{connection:Snapshot['connections'][number];icons?:Record<string,UIImage>|null;compact?:boolean}) {
  const [title,symbol,tint] = service(connection.type)
  const age = connectionAge(connection)
  if (compact) return <VStack alignment="leading" spacing={1} padding={{vertical:3}}>
    <HStack spacing={6}>
      <BrandIcon type={connection.type} icons={icons} size={12} symbol={symbol} tint={tint}/>
      <Text font={13.5} foregroundStyle={COLORS.text} lineLimit={1} minScaleFactor={0.72}>{connection.name}</Text>
      <Spacer minLength={2}/>
      {connection.visibility !== 1 ? <Image systemName="lock.fill" font={8} foregroundStyle={COLORS.faint}/> : null}
    </HStack>
    <HStack spacing={5} padding={{leading:18}}>
      <Text font={8.5} foregroundStyle={age?COLORS.accent:COLORS.faint} lineLimit={1}>{t('registered')} {age || t('notPublic')}</Text>
      <Text font={8} foregroundStyle={COLORS.faint} lineLimit={1}>· {connection.verified ? t('verified') : t('unverified')}</Text>
    </HStack>
  </VStack>
  return <HStack spacing={6} padding={{vertical:4}}>
    <BrandIcon type={connection.type} icons={icons} size={13} symbol={symbol} tint={tint}/>
    <Text font={9} foregroundStyle={COLORS.sub} lineLimit={1}>{title}</Text>
    <Text font={11.5} foregroundStyle={COLORS.text} lineLimit={1} minScaleFactor={0.7}>{connection.name}</Text>
    <Spacer minLength={2}/>
    <Text font={7.4} foregroundStyle={age?COLORS.accent:COLORS.faint} lineLimit={1}>{t('registered')} {age || t('notPublic')}</Text>
    {connection.visibility !== 1 ? <Image systemName="lock.fill" font={7} foregroundStyle={COLORS.faint}/> : null}
    {connection.verified ? <Image systemName="checkmark" font={8} foregroundStyle={COLORS.ice}/> : null}
  </HStack>
}
function Footer({snapshot,notice,demo}:{snapshot:Snapshot|null;notice:string;demo:boolean}) {
  const time = snapshot ? clock(snapshot.updatedAt) : ''
  return <HStack spacing={3}>
    <Spacer minLength={0}/>
    <Text font={8} foregroundStyle={COLORS.faint} lineLimit={1}>{demo ? t('demoFooter') : notice || `${t('updatedAt')} ${time}`}</Text>
  </HStack>
}
export function PrismCard({snapshot,notice='',image=null,family='systemMedium',demo=false,selected=null,icons=null}:{
  snapshot:Snapshot|null;notice?:string;image?:UIImage|null;family?:string;demo?:boolean;selected?:string[]|null;icons?:Record<string,UIImage>|null
}) {
  const small=family==='systemSmall', large=family==='systemLarge'
  const user=snapshot?.user, allConnections=snapshot?.connections || [], connections=chooseConnections(allConnections, selected)
  const name=user?displayName(user):t('statusSignedOut')
  const limit=small?0:large?7:3
  const age=user?accountAge(user.id):'—'
  return <VStack alignment="leading" spacing={0} padding={small?12:large?15:13}
    frame={{maxWidth:'infinity',maxHeight:'infinity'}} widgetBackground={bgGradient}>
    <Header demo={demo}/>
    {!user ? <VStack alignment="leading" spacing={7}>
      <Spacer minLength={0}/>
      <Image systemName="person.crop.circle" font={30} foregroundStyle={COLORS.accent}/>
      <Text font={small?17:21} fontWeight="semibold" foregroundStyle={COLORS.text}>{t('yourIdentity')}</Text>
      <Text font={10} foregroundStyle={COLORS.sub}>{t('loginPrompt')}</Text>
    </VStack> : small ? <VStack alignment="leading" spacing={0}>
      <Spacer minLength={2}/>
      <Avatar name={name} image={image} size={36}/>
      <Text font={16} fontWeight="semibold" foregroundStyle={COLORS.text} lineLimit={1} minScaleFactor={0.7} padding={{top:6}}>{name}</Text>
      <Text font={8.5} foregroundStyle={COLORS.sub} lineLimit={1} padding={{top:2}}>{handle(user)}</Text>
      <Spacer minLength={0}/>
      <Text font={8} foregroundStyle={COLORS.faint} lineLimit={1}>{t('registered')} {age} · {t('appsCount',{n:connections.length})}</Text>
    </VStack> : large ? <VStack alignment="leading" spacing={0}>
      <HStack alignment="center" spacing={12} padding={{top:12}}>
        <Avatar name={name} image={image} size={46}/>
        <VStack alignment="leading" spacing={3} frame={{maxWidth:'infinity'}}>
          <Text font={22} fontWeight="semibold" foregroundStyle={COLORS.text} lineLimit={1} minScaleFactor={0.7}>{name}</Text>
          <Text font={9.5} foregroundStyle={COLORS.sub} lineLimit={1}>{handle(user)}</Text>
        </VStack>
        <VStack alignment="trailing" spacing={3}>
          <Text font={7.5} foregroundStyle={COLORS.faint}>{t('registered')}</Text>
          <Text font={9.5} foregroundStyle={COLORS.accent} lineLimit={1}>{age}</Text>
        </VStack>
      </HStack>
      <Text font={8.5} foregroundStyle={COLORS.faint} padding={{top:8}}>{t('joinedIn',{date:joined(user.id)})}</Text>
      <HStack padding={{top:10,bottom:2}}>
        <Text font={8.5} kerning={0.6} foregroundStyle={COLORS.sub}>{t('connections')}</Text>
        <Spacer/>
        <Text font={9} foregroundStyle={COLORS.accent}>{connections.length}</Text>
      </HStack>
      {connections.slice(0,limit).map((c,i,list)=><VStack key={`${c.type}:${c.id}`} alignment="leading" spacing={0}>
        <ConnectionRow connection={c} icons={icons}/>
        {i<list.length-1 ? <Rule/> : null}
      </VStack>)}
      {connections.length===0 ? <Text font={10} foregroundStyle={COLORS.sub} padding={{top:4}}>{allConnections.length ? t('noPublicHint') : t('noConnections')}</Text> : null}
      {connections.length>limit ? <Text font={8} foregroundStyle={COLORS.accent} padding={{top:3}}>{t('remaining',{n:connections.length-limit})}</Text> : null}
      <Spacer minLength={0}/>
      <Footer snapshot={snapshot} notice={notice} demo={demo}/>
    </VStack> : <VStack alignment="leading" spacing={0}>
      <HStack alignment="center" spacing={12} padding={{top:8}}>
        <VStack alignment="center" spacing={3} frame={{width:98}}>
          <Avatar name={name} image={image} size={36}/>
          <Text font={17} fontWeight="semibold" foregroundStyle={COLORS.text} lineLimit={1} minScaleFactor={0.68} multilineTextAlignment="center" padding={{top:3}}>{name}</Text>
          <Text font={8.5} foregroundStyle={COLORS.sub} lineLimit={1} multilineTextAlignment="center">{handle(user)}</Text>
          <Text font={8} foregroundStyle={COLORS.accent} lineLimit={1} multilineTextAlignment="center">{t('registered')} {age}</Text>
        </VStack>
        <VStack alignment="leading" spacing={0} frame={{maxWidth:'infinity'}}>
          <HStack padding={{bottom:1}}>
            <Text font={9.5} kerning={0.4} foregroundStyle={COLORS.sub}>{t('connections')}</Text>
            <Spacer/>
            <Text font={9.5} foregroundStyle={COLORS.accent}>{connections.length}</Text>
          </HStack>
          {connections.slice(0,limit).map((c,i,list)=><VStack key={`${c.type}:${c.id}`} alignment="leading" spacing={0}>
            <ConnectionRow connection={c} icons={icons} compact/>
            {i<list.length-1 ? <Rule/> : null}
          </VStack>)}
          {connections.length===0 ? <Text font={9} foregroundStyle={COLORS.sub} padding={{top:3}}>{allConnections.length ? t('noPublicHint') : t('noConnections')}</Text> : null}
          {connections.length>limit ? <Text font={8.5} foregroundStyle={COLORS.accent} padding={{top:2}}>{t('remaining',{n:connections.length-limit})}</Text> : null}
        </VStack>
      </HStack>
      <Spacer minLength={0}/>
      <Footer snapshot={snapshot} notice={notice} demo={demo}/>
    </VStack>}
  </VStack>
}
