// Widget "Da fare" 2.0 – lista aggiornata dai riepiloghi del mattino e della sera
// La cosa più urgente sta nel riquadro blu con il tasto Fatto; ogni altra voce ha il suo riquadro.
// Tocca una voce per aprire il dettaglio dentro il widget, ritoccala per chiuderlo. Il cerchio la segna come fatta.
// I riquadri in alto sono filtri: ritoccali per tornare a tutte. Colori sempre chiari, anche con l'iPhone in modalità scura.
import { VStack, HStack, Text, Image, Spacer, Button, Widget, RoundedRectangle, gradient, modifiers } from 'scripting'
import { SegnaFatto, CambiaVista, CambiaPagina, ApriVoce } from './app_intents'
import { carica, fatti, pulisci, daInviare, inviaFatti, ordina, tipo, gruppoDi, GRUPPI, urlDati, vista, pagina, aperta, aperto, APRI_LISTA, Dati, Voce } from './comune'

const sfuma = (colors: string[], startPoint: string, endPoint: string) => gradient('linear', { colors, startPoint, endPoint } as any)
const C: any = {
  sfondo: sfuma(['#BBD7F8', '#F0F6FF', '#DCE7FC'], 'topTrailing', 'bottomLeading'),
  eroe: sfuma(['#26358C', '#3152B8', '#4F83D2'], 'topLeading', 'bottomTrailing'),
  riquadro: '#FFFFFF', blu: '#26358C', bianco: '#FFFFFF',
  testo: '#141C49', secondario: '#4F5D86', terziario: '#4F5D86', spento: '#9FB0D0',
  vuota: '#C9D9F4', rosso: '#B3281F', verde: '#086A4A', spunta: '#1F9E70',
}
// colore del cerchio, per gruppo
const CERCHIO: any = { urgenti: '#D8382E', ordinare: '#F0A51F', fare: '#4B86EA', seguire: '#8A99BC' }

// Fondo arrotondato: con modifiers() l'ordine è sicuro (prima il margine, poi la misura, poi il fondo)
function fondo(colore: any, raggio: number, margine: any, misura?: any) {
  const m = modifiers().padding(margine)
  if (misura) m.frame(misura)
  return m.background(<RoundedRectangle cornerRadius={raggio} fill={colore} />)
}

type Riga = { v: Voce, fatta: boolean }

// prepara tutto: conti, gruppi, elenco filtrato e pagina
function prepara(d: Dati, perPagina: number, filtro: string) {
  pulisci(d)
  const f = fatti()
  const tutte = ordina(d.voci || [])
  const aperte = tutte.filter(v => !f[v.id]), chiuse = tutte.filter(v => f[v.id])
  const dentro = (v: Voce) => filtro === 'tutte' || gruppoDi(v) === filtro
  const elenco: Riga[] = filtro === 'fatte'
    ? chiuse.map(v => ({ v, fatta: true }))
    : [...aperte.filter(dentro).map(v => ({ v, fatta: false })), ...chiuse.filter(dentro).map(v => ({ v, fatta: true }))]
  const pagine = Math.max(1, Math.ceil(elenco.length / perPagina))
  const p = Math.min(pagina(), pagine - 1)
  const vis = elenco.slice(p * perPagina, (p + 1) * perPagina)
  const id = aperta()
  return {
    tutte, aperte, chiuse, filtro, pagine, p, vis, totale: elenco.length, primo: p * perPagina + 1,
    ap: vis.some(r => r.v.id === id) ? id : '',   // voce aperta, solo se è in questa pagina
  }
}
type S = ReturnType<typeof prepara>

// ---------- pezzi ----------
// barra a tacche: una tacca per voce, verde quando è fatta
function Barra({ fatte, totale }: { fatte: number, totale: number }) {
  const n = Math.max(1, totale)
  return <HStack spacing={n > 20 ? 1.5 : 2.5}>
    {Array.from({ length: n }, (_, i) =>
      <RoundedRectangle cornerRadius={2} fill={i < fatte ? C.spunta : C.vuota} frame={{ maxWidth: 'infinity', height: 6 }} />)}
  </HStack>
}

function Freccia({ verso, s, piccola = false }: { verso: number, s: S, piccola?: boolean }) {
  const attiva = verso < 0 ? s.p > 0 : s.p < s.pagine - 1
  const icona = <Image systemName={verso < 0 ? 'chevron.left' : 'chevron.right'} font={12} fontWeight="bold"
    foregroundStyle={attiva ? C.blu : C.spento} modifiers={fondo(C.riquadro, 13, 0, piccola ? { width: 32, height: 24 } : { width: 46, height: 26 })} />
  return attiva ? <Button buttonStyle="plain" intent={CambiaPagina({ pagina: s.p + verso })}>{icona}</Button> : icona
}

function Testa({ s, d, frecce = false }: { s: S, d: Dati, frecce?: boolean }) {
  return <HStack spacing={8}>
    <Text font={frecce ? 17 : 20} fontWeight="bold" foregroundStyle={C.testo} lineLimit={1} minScaleFactor={0.8}>{d.fonte === 'sera' ? 'Da fare domani' : 'Da fare oggi'}</Text>
    <Spacer minLength={0} />
    <Text font={12} foregroundStyle={C.secondario} lineLimit={1}>{`${s.chiuse.length} di ${s.tutte.length} fatte`}</Text>
    {frecce && s.pagine > 1 ? <HStack spacing={4}><Freccia verso={-1} s={s} piccola /><Freccia verso={1} s={s} piccola /></HStack> : null}
  </HStack>
}

// filtri: numero grande e nome sotto
function Filtro({ k, nome, n, colore, scelto }: { k: string, nome: string, n: number, colore: any, scelto: boolean }) {
  return <Button buttonStyle="plain" intent={CambiaVista({ vista: k })}>
    <VStack spacing={0} modifiers={fondo(scelto ? C.blu : C.riquadro, 13, { horizontal: 2 }, { maxWidth: 'infinity', minHeight: 45, maxHeight: 45 })}>
      <Text font={18} fontWeight="bold" foregroundStyle={scelto ? C.bianco : colore} monospacedDigit lineLimit={1}>{String(n)}</Text>
      <Text font={10.5} fontWeight="semibold" foregroundStyle={scelto ? C.bianco : C.secondario} lineLimit={1} minScaleFactor={0.7}>{nome}</Text>
    </VStack>
  </Button>
}
function Filtri({ s }: { s: S }) {
  return <HStack spacing={5}>
    {GRUPPI.map(g => {
      const n = s.aperte.filter(v => gruppoDi(v) === g.k).length
      return <Filtro k={g.k} nome={g.nome} n={n} colore={g.k === 'urgenti' && n ? C.rosso : C.testo} scelto={s.filtro === g.k} />
    })}
    <Filtro k="fatte" nome="Fatte" n={s.chiuse.length} colore={C.verde} scelto={s.filtro === 'fatte'} />
  </HStack>
}

// dati della voce aperta, ognuno con la sua etichetta
function Campi({ v, colore, tenue, colonna = false }: { v: Voce, colore: any, tenue: any, colonna?: boolean }) {
  const da = aperto(v.da)
  const campi = [['Tipo', tipo(v).nome], ['In lista', da === 'nuovo' ? 'da oggi' : da]].filter(c => c[1])
  return <HStack spacing={16} padding={{ top: 3 }}>
    {campi.map(([e, t]) => {
      const a = <Text font={11.5} foregroundStyle={tenue} lineLimit={1}>{e}</Text>
      const b = <Text font={11.5} fontWeight="semibold" foregroundStyle={colore} lineLimit={1}>{t}</Text>
      return colonna ? <VStack alignment="leading" spacing={0}>{a}{b}</VStack> : <HStack spacing={4}>{a}{b}</HStack>
    })}
    <Spacer minLength={0} />
  </HStack>
}

// riquadro blu: la prima da fare (aperta: testo a tutta larghezza e tasto Fatto sotto)
function Eroe({ v, apri, stretto }: { v: Voce, apri: boolean, stretto: boolean }) {
  const testo = <Button buttonStyle="plain" intent={ApriVoce({ id: v.id })}>
    <VStack alignment="leading" spacing={3} contentShape="rect" frame={{ maxWidth: 'infinity', alignment: 'leading' }}>
      {stretto ? null : <Text font={12.5} fontWeight="semibold" foregroundStyle={C.bianco} lineLimit={1}>La prima da fare</Text>}
      <Text font={apri ? 16 : stretto ? 14 : 18} fontWeight="bold" foregroundStyle={C.bianco} lineLimit={apri ? 3 : 1} minScaleFactor={0.8}>{v.testo}</Text>
      {v.dettaglio && !stretto ? <Text font={12.5} foregroundStyle={C.bianco} lineLimit={apri ? 6 : 1}>{v.dettaglio}</Text> : null}
    </VStack>
  </Button>
  const fatto = <Button buttonStyle="plain" intent={SegnaFatto({ id: v.id })}>
    <Text font={13} fontWeight="bold" foregroundStyle={C.blu} lineLimit={1} modifiers={fondo(C.bianco, 16, { horizontal: 15 }, { height: stretto ? 26 : 32 })}>Fatto</Text>
  </Button>
  const riquadro = fondo(C.eroe, 18, { top: stretto ? 7 : 11, bottom: stretto ? 7 : 12, leading: 14, trailing: 14 }, { maxWidth: 'infinity', alignment: 'leading' })
  return apri
    ? <VStack alignment="leading" spacing={4} modifiers={riquadro}>
        {testo}
        <HStack spacing={12}><Campi v={v} colore={C.bianco} tenue={C.bianco} colonna />{fatto}</HStack>
      </VStack>
    : <HStack alignment={stretto ? 'center' : 'bottom'} spacing={12} modifiers={riquadro}>{testo}{fatto}</HStack>
}

// una voce: il cerchio la segna come fatta, il resto del riquadro apre il dettaglio.
// righe = quante righe di titolo e di dettaglio mostrare quando è aperta. Quando una voce è aperta le altre si stringono al solo titolo, così restano tutte visibili.
function RigaVoce({ r, apri, stretta, alta, righe, campi = true }: { r: Riga, apri: boolean, stretta: boolean, alta: number, righe: [number, number], campi?: boolean }) {
  const { v, fatta } = r
  const h = stretta ? 29 : alta
  const misura = apri ? { maxWidth: 'infinity', minHeight: alta, alignment: 'leading' } : { maxWidth: 'infinity', minHeight: h, maxHeight: h, alignment: 'leading' }
  return <HStack spacing={4} alignment={apri ? 'top' : 'center'} modifiers={fondo(C.riquadro, 15, { leading: 4, trailing: 12, vertical: apri ? 7 : 0 }, misura)}>
    <Button buttonStyle="plain" intent={SegnaFatto({ id: v.id })}>
      <Image systemName={fatta ? 'checkmark.circle.fill' : 'circle'} font={stretta ? 18 : 22} contentShape="rect"
        foregroundStyle={fatta ? C.spunta : CERCHIO[gruppoDi(v)]} frame={{ width: 38, height: Math.min(h, 38) }} />
    </Button>
    <Button buttonStyle="plain" intent={ApriVoce({ id: v.id })}>
      <VStack alignment="leading" spacing={apri ? 3 : 1} contentShape="rect" padding={{ top: apri ? 3 : 0 }} frame={{ maxWidth: 'infinity', alignment: 'leading' }}>
        {fatta
          ? <Text font={13.5} fontWeight="medium" foregroundStyle={C.secondario} strikethrough="systemGray" lineLimit={apri ? righe[0] : 1}>{v.testo}</Text>
          : <Text font={13.5} fontWeight="semibold" foregroundStyle={C.testo} lineLimit={apri ? righe[0] : 1}>{v.testo}</Text>}
        {stretta ? null : <Text font={apri ? 12.5 : 11.5} foregroundStyle={C.secondario} lineLimit={apri ? righe[1] : 1}>{v.dettaglio || (apri ? 'Nessun altro dettaglio' : tipo(v).nome)}</Text>}
        {apri && campi ? <Campi v={v} colore={C.testo} tenue={C.secondario} /> : null}
      </VStack>
    </Button>
  </HStack>
}

function Vuoto({ s }: { s: S }) {
  const testo = s.filtro === 'fatte' ? 'Nessuna voce spuntata' : s.tutte.length ? 'Tutto fatto qui' : 'Niente da fare'
  return <HStack spacing={8} modifiers={fondo(C.riquadro, 15, { horizontal: 14 }, { maxWidth: 'infinity', minHeight: 46, maxHeight: 46, alignment: 'leading' })}>
    <Image systemName={s.filtro === 'fatte' ? 'circle.dashed' : 'checkmark.circle.fill'} font={18} foregroundStyle={s.filtro === 'fatte' ? C.spento : C.spunta} />
    <Text font={13.5} fontWeight="semibold" foregroundStyle={C.testo}>{testo}</Text>
    <Spacer minLength={0} />
  </HStack>
}

// ---------- misure ----------
const PIENO: any = { maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'topLeading' }

function Piccolo({ d }: { d: Dati }) {
  const s = prepara(d, 1, 'tutte')
  const prima = s.aperte[0]
  return <VStack alignment="leading" spacing={6} frame={PIENO}>
    <HStack alignment="lastTextBaseline" spacing={4}>
      <Text font={28} fontWeight="bold" foregroundStyle={C.testo} monospacedDigit>{String(s.aperte.length)}</Text>
      <Text font={13} fontWeight="semibold" foregroundStyle={C.secondario} lineLimit={1}>da fare</Text>
    </HStack>
    <Barra fatte={s.chiuse.length} totale={s.tutte.length} />
    <Spacer minLength={0} />
    {prima
      ? <Text font={13} fontWeight="semibold" foregroundStyle={C.testo} lineLimit={3}>{prima.testo}</Text>
      : <Text font={13} fontWeight="semibold" foregroundStyle={C.verde}>{s.tutte.length ? 'Tutto fatto' : 'Niente da fare'}</Text>}
  </VStack>
}

// medio: due voci per pagina, senza filtri; la voce aperta prende tutto lo spazio
function Medio({ d }: { d: Dati }) {
  const s = prepara(d, 2, 'tutte')
  const righe = s.ap ? s.vis.filter(r => r.v.id === s.ap) : s.vis
  return <VStack alignment="leading" spacing={7} frame={PIENO}>
    <Testa s={s} d={d} frecce />
    {righe.length ? righe.map(r => <RigaVoce r={r} apri={r.v.id === s.ap} stretta={false} alta={46} righe={[2, 3]} campi={false} />) : <Vuoto s={s} />}
    <Spacer minLength={0} />
  </VStack>
}

// grande (3 voci) e pagina intera (6 voci, la prima nel riquadro blu)
function Lista({ d, intera }: { d: Dati, intera: boolean }) {
  const s = prepara(d, intera ? 6 : 3, vista())
  const prima = intera && s.p === 0 && s.vis[0] && !s.vis[0].fatta ? s.vis[0].v : null
  const righe = prima ? s.vis.slice(1) : s.vis
  return <VStack alignment="leading" spacing={9} frame={PIENO}>
    <Testa s={s} d={d} />
    {intera ? <Barra fatte={s.chiuse.length} totale={s.tutte.length} /> : null}
    <Filtri s={s} />
    {prima ? <Eroe v={prima} apri={s.ap === prima.id} stretto={!!s.ap && s.ap !== prima.id} /> : null}
    {righe.length
      ? <VStack spacing={6}>{righe.map(r => <RigaVoce r={r} apri={r.v.id === s.ap} stretta={!!s.ap && r.v.id !== s.ap} alta={intera ? 51 : 46} righe={intera ? [3, 6] : [2, 4]} />)}</VStack>
      : prima ? null : <Vuoto s={s} />}
    <Spacer minLength={0} />
    {s.pagine > 1
      ? <HStack>
          <Freccia verso={-1} s={s} />
          <Spacer />
          <Text font={12} fontWeight="medium" foregroundStyle={C.secondario} monospacedDigit>{`${s.primo}–${s.primo + s.vis.length - 1} di ${s.totale}`}</Text>
          <Spacer />
          <Freccia verso={1} s={s} />
        </HStack>
      : null}
  </VStack>
}

function Messaggio({ titolo, testo }: { titolo: string, testo: string }) {
  return <VStack alignment="leading" spacing={4} frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'topLeading' }}>
    <HStack spacing={5}>
      <Image systemName="checklist" font={13} foregroundStyle={C.blu} />
      <Text font={13} fontWeight="semibold" foregroundStyle={C.blu}>Da fare</Text>
    </HStack>
    <Spacer />
    <Text font={15} fontWeight="semibold" foregroundStyle={C.testo}>{titolo}</Text>
    <Text font={12} foregroundStyle={C.terziario}>{testo}</Text>
  </VStack>
}

async function disegna() {
  const d = await carica()
  if (daInviare()) await inviaFatti()   // riprova l'invio delle fatte rimasto indietro
  let corpo
  if (!d) corpo = urlDati()
    ? <Messaggio titolo="Dati non disponibili" testo="Controlla la connessione" />
    : <Messaggio titolo="Manca l'indirizzo" testo="Tocca il widget e salva l'indirizzo dei dati" />
  else {
    const fam = Widget.family
    corpo = fam === 'systemSmall' ? <Piccolo d={d} />
      : fam === 'systemMedium' ? <Medio d={d} />
      : <Lista d={d} intera={/ExtraLarge/i.test(String(fam || ''))} />
  }
  Widget.present(
    <VStack widgetBackground={C.sfondo} widgetURL={APRI_LISTA} frame={{ maxWidth: 'infinity', maxHeight: 'infinity' }}>
      <VStack padding={14} frame={{ maxWidth: 'infinity', maxHeight: 'infinity' }}>
        {corpo}
      </VStack>
    </VStack>,
    { policy: 'after', date: new Date(Date.now() + 30 * 60 * 1000) } as any
  )
}

// se qualcosa va storto, l'errore si vede sul widget invece di un riquadro vuoto
async function main() {
  try { await disegna() } catch (e) {
    Widget.present(
      <VStack widgetBackground={C.sfondo} padding={12} spacing={4} frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'topLeading' }}>
        <Text font={12} fontWeight="bold" foregroundStyle={C.rosso}>Da fare: errore</Text>
        <Text font={10} foregroundStyle={C.secondario}>{String(e)}</Text>
      </VStack>,
      { policy: 'after', date: new Date(Date.now() + 5 * 60 * 1000) } as any
    )
  }
}

main()
