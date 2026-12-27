// widget.tsx – "Acquisti" 3.0: mini Dashboard con cinque pagine, tasti in basso.
// Home: numeri, cose da fare, container, cosa finisce prima. Ordini: tutto in ordine di urgenza, come il tasto Tutto della Dashboard, e scheda dell'articolo.
// Container: schede Oggi / In viaggio / Spostati e scheda del container . Arrivi: in ritardo / 14 giorni / più avanti.
// Analisi: consumi contro budget, budget ritoccato, scadenze dei contratti.
// Niente Link nel widget: con un solo Link il widgetURL verrebbe ignorato ovunque.
import { VStack, HStack, Text, Image, Spacer, Button, RoundedRectangle, Circle, Widget, gradient, modifiers } from 'scripting'
import { CambiaPagina, CambiaScheda, ApriContainer, CambiaGiorni, ApriArticolo, Scorri, CambiaArrivi, CambiaGruppo, CambiaAnalisi } from './app_intents'
import {
  carica, leggiPagina, leggiScheda, leggiAperto, leggiGiorni, leggiArticolo, leggiDa, leggiSchedaArrivi, leggiGruppo, leggiAnalisi, PAGINE, MESI, pd, urlDati, APRI_PANNELLO, gg, giornoMese, ggmm, quandoAgg, orePassate, qtaTesto, eContainer,
  type Dati, type DatiContainer, type DatiScorte, type Arrivo, type Pagina, type Scheda, type Dash, type Articolo, type Consegna,
} from './comune'

// Colori della Dashboard, sempre chiari anche con l'iPhone in modalità scura (scelta di Filippo)
const sfuma = (colors: string[], startPoint = 'topLeading', endPoint = 'bottomTrailing') => gradient('linear', { colors, startPoint, endPoint } as any)
const C: any = {
  sfondo: sfuma(['#BBD7F8', '#F0F6FF', '#DCE7FC'], 'topTrailing', 'bottomLeading'),
  eroe: sfuma(['#26358C', '#3152B8', '#4F83D2']), // riquadro blu: il testo sopra e' sempre bianco
  riquadro: '#FFFFFF', binario: '#C9D9F4', sel: '#26358C', selTesto: '#FFFFFF',
  testo: '#141C49', tenue: '#4F5D86', linea: '#DBE5F6',
  azzurro: '#2747B5', barra: '#4B86EA', barra2: '#B9CDF0',
  ko: '#D8382E', koSu: '#FFFFFF', rossoTesto: '#B3281F',
  wa: '#FFD06A', waSu: '#3F2B00', ambra: '#855300', scad: '#F0A51F',
  ok: '#DFE9FB', okSu: '#26358C', verde: '#086A4A',
}

// Fondo arrotondato: con modifiers() l'ordine è sicuro (prima il margine, poi la misura, poi il fondo)
function fondo(colore: any, raggio: number, margine: any, misura?: any) {
  const m = modifiers().padding(margine)
  if (misura) m.frame(misura)
  return m.background(<RoundedRectangle cornerRadius={raggio} fill={colore} />)
}

// Formato a pagina intera (iOS 27, "extra large"): stesso disegno del grande, ma con più righe
const XL = () => /ExtraLarge/i.test(String(Widget.family || ''))

function Numero({ n, etichetta, colore }: { n: string, etichetta: string, colore: any }) {
  return <VStack alignment="leading" spacing={1}>
    <Text font={26} fontWeight="bold" foregroundStyle={colore} monospacedDigit lineLimit={1}>{n}</Text>
    <Text font={11} fontWeight="medium" foregroundStyle={C.tenue} lineLimit={1} minScaleFactor={0.8}>{etichetta}</Text>
  </VStack>
}

function Titoletto({ testo, destra, destraRossa = false }: { testo: string, destra?: string, destraRossa?: boolean }) {
  return <HStack spacing={4}>
    <Text font={11} fontWeight="semibold" foregroundStyle={C.tenue} lineLimit={1}>{testo}</Text>
    <Spacer />
    {destra ? <Text font={11} fontWeight={destraRossa ? 'semibold' : 'medium'} foregroundStyle={destraRossa ? C.rossoTesto : C.tenue} lineLimit={1}>{destra}</Text> : null}
  </HStack>
}
function Linea() { return <RoundedRectangle cornerRadius={0} fill={C.linea} frame={{ maxWidth: 'infinity', minHeight: 0.5, maxHeight: 0.5 }} /> }

// ---------- pagina Container ----------
// Barra a schede piccola (usata anche nelle Scorte): ogni voce è un tasto
function Barra({ voci }: { voci: { testo: string, n?: string, colore?: any, sel: boolean, intent: any }[] }) {
  return <HStack spacing={3} modifiers={fondo(C.binario, 13, 3, { maxWidth: 'infinity' })}>
    {voci.map(v => <Button buttonStyle="plain" intent={v.intent}>
      <HStack spacing={4} modifiers={fondo(v.sel ? C.sel : C.binario, 10, { leading: 4, trailing: 4 }, { maxWidth: 'infinity', minHeight: 28, maxHeight: 28 })}>
        <Text font={12.5} fontWeight="semibold" foregroundStyle={v.sel ? C.selTesto : C.tenue} lineLimit={1} minScaleFactor={0.75}>{v.testo}</Text>
        {v.n != null ? <Text font={12.5} fontWeight="bold" foregroundStyle={v.sel ? C.selTesto : v.colore || C.testo} monospacedDigit lineLimit={1}>{v.n}</Text> : null}
      </HStack>
    </Button>)}
  </HStack>
}
// titolo della pagina, con la data dei dati a destra (rossa se sono vecchi)
function Testata({ testo, destra, rossa = false }: { testo: string, destra?: string, rossa?: boolean }) {
  return <HStack spacing={8}>
    <Text font={20} fontWeight="bold" foregroundStyle={C.testo} lineLimit={1} minScaleFactor={0.8}>{testo}</Text>
    <Spacer minLength={0} />
    {destra ? <Text font={12} fontWeight={rossa ? 'semibold' : 'regular'} foregroundStyle={rossa ? C.rossoTesto : C.tenue} lineLimit={1}>{destra}</Text> : null}
  </HStack>
}
// riquadro blu in evidenza: frase, titolo e campi con la loro etichetta
type CampoE = [string, string | undefined | null, boolean?] // etichetta, valore, in evidenza
function Eroe({ sopra, titolo, campi = [], sotto, righe = 1, urgente = false }: { sopra: string, titolo: string, campi?: CampoE[], sotto?: string, righe?: number, urgente?: boolean }) {
  const col = urgente ? C.koSu : '#FFFFFF', pieni = campi.filter(c => c[1])
  return <VStack alignment="leading" spacing={2} modifiers={fondo(urgente ? C.ko : C.eroe, 18, { top: 11, bottom: 12, leading: 14, trailing: 14 }, { maxWidth: 'infinity', alignment: 'leading' })}>
    <Text font={12.5} fontWeight="semibold" foregroundStyle={col} lineLimit={1} minScaleFactor={0.8}>{sopra}</Text>
    <Text font={18} fontWeight="bold" foregroundStyle={col} lineLimit={righe} minScaleFactor={0.75}>{titolo}</Text>
    {sotto ? <Text font={12.5} foregroundStyle={col} lineLimit={1} minScaleFactor={0.8}>{sotto}</Text> : null}
    {pieni.length ? <HStack spacing={18} padding={{ top: 5 }}>
      {pieni.map(([e, v]) => <VStack alignment="leading" spacing={0}>
        <Text font={11} foregroundStyle={col} opacity={0.88} lineLimit={1}>{e}</Text>
        <Text font={14} fontWeight="bold" foregroundStyle={col} lineLimit={1} minScaleFactor={0.75}>{v}</Text>
      </VStack>)}
      <Spacer minLength={0} />
    </HStack> : null}
  </VStack>
}
// casella a sinistra di ogni riquadro: numero e sotto una parola breve
type Tono = 'ko' | 'wa' | 'ok'
function Bollo({ su, giu, tono }: { su: string, giu?: string, tono: Tono }) {
  const col = tono === 'ko' ? C.koSu : tono === 'wa' ? C.waSu : C.okSu
  return <VStack spacing={0} modifiers={fondo(tono === 'ko' ? C.ko : tono === 'wa' ? C.wa : C.ok, 10, 0, { width: 44, height: 36 })}>
    <Text font={giu ? 17 : 14} fontWeight="bold" foregroundStyle={col} monospacedDigit lineLimit={1} minScaleFactor={0.7}>{su}</Text>
    {giu ? <Text font={10} fontWeight="medium" foregroundStyle={col} lineLimit={1}>{giu}</Text> : null}
  </VStack>
}
// un riquadro per ogni cosa: casella, nome e dati con la loro etichetta
function Scheda1({ bollo, nome, campi, destra, coloreDestra }: { bollo: any, nome: string, campi: CampoE[], destra?: string, coloreDestra?: any }) {
  return <HStack spacing={10} modifiers={fondo(C.riquadro, 15, { leading: 6, trailing: 11 }, { maxWidth: 'infinity', minHeight: 42, maxHeight: 54, alignment: 'leading' })}>
    {bollo}
    <VStack alignment="leading" spacing={1} frame={{ maxWidth: 'infinity', alignment: 'leading' }}>
      <Text font={13.5} fontWeight="semibold" foregroundStyle={C.testo} lineLimit={1}>{nome}</Text>
      <HStack spacing={12}>
        {campi.filter(c => c[1]).map(([e, v, forte]) => <HStack spacing={3} layoutPriority={forte ? 1 : 0}>
          {e ? <Text font={11.5} foregroundStyle={C.tenue} lineLimit={1}>{e}</Text> : null}
          <Text font={11.5} fontWeight="semibold" foregroundStyle={e || forte ? C.testo : C.tenue} lineLimit={1}>{v}</Text>
        </HStack>)}
        <Spacer minLength={0} />
        {destra ? <Text font={11.5} fontWeight="semibold" foregroundStyle={coloreDestra || C.testo} lineLimit={1} layoutPriority={1}>{destra}</Text> : null}
      </HStack>
    </VStack>
  </HStack>
}

const ordina = (l: Arrivo[]) => [...l].sort((a, b) => a.eta.localeCompare(b.eta) || a.container.localeCompare(b.container))
function giorniSpost(a: Arrivo) { return a.etaPrima ? gg(a.eta) - gg(a.etaPrima) : 0 }
function tagEta(spostata: boolean, giorni: number) {
  if (!spostata) return ''
  return giorni > 0 ? `ETA +${giorni}` : giorni < 0 ? `ETA ${giorni}` : 'ETA spostata'
}
function Tag({ t }: { t: string }) {
  return <Text font={10.5} fontWeight="semibold" foregroundStyle={C.waSu} lineLimit={1}
    modifiers={fondo(C.wa, 6, { top: 2, bottom: 2, leading: 6, trailing: 6 })}>{t}</Text>
}
function quanto(eta: string) { const n = gg(eta); return n > 0 ? `${n} gg` : n === 0 ? 'oggi' : `da ${-n} gg` }

type Gruppo = { eta: string, fornitore: string, prodotto: string, porto: string, n: number, spostata: boolean, giorniSpostata: number, primo: string }
function raggruppa(arrivi: Arrivo[]): Gruppo[] {
  const m = new Map<string, Gruppo>()
  for (const a of ordina(arrivi)) {
    const k = `${a.eta}|${a.fornitore || ''}|${a.porto || ''}`
    const g = m.get(k)
    const spost = giorniSpost(a)
    if (g) { g.n++; if (a.prodotto !== g.prodotto) g.prodotto = ''; if (a.etaSpostata) { g.spostata = true; g.giorniSpostata = Math.max(g.giorniSpostata, spost) } }
    else m.set(k, { eta: a.eta, fornitore: a.fornitore || '', prodotto: a.prodotto || '', porto: a.porto || '', n: 1, spostata: !!a.etaSpostata, giorniSpostata: spost, primo: a.container })
  }
  return [...m.values()]
}
// Se il file è nel formato vecchio (senza stato e titolo), il messaggio si ricava dagli arrivi
function messaggio(c: DatiContainer) {
  if (c.stato && c.titolo) return { stato: c.stato, titolo: c.titolo, azione: c.azione || '' }
  const oggi = (c.arrivi || []).filter(a => gg(a.eta) <= 0)
  if (oggi.length) {
    const porti = [...new Set(oggi.map(a => a.porto).filter(Boolean))]
    const dove = porti.length === 1 ? ` a ${porti[0]}` : ''
    const passati = oggi.some(a => gg(a.eta) < 0)
    return { stato: 'todo', titolo: `${oggi.length} container ${passati ? 'da ritirare' : 'arrivano oggi'}${dove}`, azione: 'Organizza la consegna' }
  }
  const prossimo = ordina(c.arrivi || [])[0]
  return { stato: 'ok', titolo: 'Tutto a posto', azione: prossimo ? `Prossimo arrivo ${giornoMese(prossimo.eta)}${prossimo.porto ? ', ' + prossimo.porto : ''}` : '' }
}
function Riquadro({ c, conChip = false }: { c: DatiContainer, conChip?: boolean }) {
  const msg = messaggio(c), oggi = (c.arrivi || []).filter(a => gg(a.eta) <= 0)
  return <Eroe sopra={msg.stato === 'urgente' ? 'Urgente' : msg.stato === 'todo' ? 'Da fare oggi' : 'Container'} titolo={msg.titolo} urgente={msg.stato === 'urgente'}
    sotto={msg.azione} campi={conChip && oggi.length ? [['Primo sbarco', giornoMese(ordina(oggi)[0].eta)], ['Fornitori', [...new Set(oggi.map(a => a.fornitore).filter(Boolean))].join(', ')]] : []} />
}
// nomi corti per stare su una riga: "Polpo oceanico (baby octopus)" → "baby octopus", "Gambero PUD scottato…" → "gambero"
function prodottoBreve(p: string) {
  const tra = p.match(/\(([^)]+)\)?/) // anche se la parentesi è tagliata: "Polpo … (baby"
  if (tra && tra[1].trim().length > 2) return tra[1].trim()
  const w = p.trim().split(/\s+/)[0] || ''
  return w.length > 1 ? w.charAt(0).toLowerCase() + w.slice(1) : w
}
function nomeCorto(fornitore: string, prodotto: string, n = 1, max = 24) {
  if (!prodotto || n > 1) return fornitore
  const prod = prodottoBreve(prodotto)
  let forn = fornitore
  if ((forn + prod).length > max) { const w = forn.split(/\s+/); forn = w[0].length <= 3 && w[1] ? `${w[0]} ${w[1]}` : w[0] }
  return forn ? `${forn}, ${prod}` : prod
}
// una riga della lista: tutta la riga è un tasto che apre il container
function Riga({ id, data, nome, n, tag, porto, quando, sotto }: { id: string, data: string, nome: string, n: number, tag: string, porto: string, quando: string, ultima?: boolean, sotto?: string }) {
  const [g, m] = data.split(' ')
  return <Button buttonStyle="plain" intent={ApriContainer({ id })}>
    <HStack spacing={10} modifiers={fondo(C.riquadro, 15, { leading: 6, trailing: 11 }, { maxWidth: 'infinity', minHeight: 40, maxHeight: 54, alignment: 'leading' })}>
      <Bollo su={g} giu={m} tono={tag ? 'wa' : 'ok'} />
      <VStack alignment="leading" spacing={1} frame={{ maxWidth: 'infinity', alignment: 'leading' }}>
        <HStack spacing={6}>
          <Text font={13.5} fontWeight="semibold" foregroundStyle={C.testo} lineLimit={1}>{nome}</Text>
          {n > 1 ? <Text font={13} foregroundStyle={C.tenue}>{`×${n}`}</Text> : null}
          <Spacer minLength={0} />
          {tag ? <Tag t={tag} /> : null}
        </HStack>
        <HStack spacing={12}>
          <Text font={11.5} foregroundStyle={C.tenue} lineLimit={1}>{sotto || porto}</Text>
          <Spacer minLength={0} />
          <Text font={11.5} fontWeight="semibold" foregroundStyle={C.testo} monospacedDigit lineLimit={1} layoutPriority={1}>{quando}</Text>
        </HStack>
      </VStack>
    </HStack>
  </Button>
}

// i container di ogni scheda, uno per uno, in ordine di data (servono anche per ↑ ↓)
function liste(c: DatiContainer) {
  const tutti = ordina(c.arrivi || [])
  return {
    oggi: tutti.filter(a => gg(a.eta) <= 0),
    viaggio: tutti.filter(a => gg(a.eta) > 0),
    spostati: tutti.filter(a => a.etaSpostata),
  } as Record<Scheda, Arrivo[]>
}

function Lista({ c, scheda, l }: { c: DatiContainer, scheda: Scheda, l: Arrivo[] }) {
  const xl = XL()
  const MAX = xl ? 6 : 4
  const vecchio = orePassate(c.aggiornato) > 72 // il tracker si aggiorna dal lunedì al venerdì
  const agg = c.aggiornato ? `agg. ${quandoAgg(c.aggiornato)}` : ''
  let righe: any[] = [], titolo = '', vuoto = '', resto = 0
  if (scheda === 'viaggio') {
    const g = raggruppa(l)
    righe = g.slice(0, MAX).map((x, i, a) => <Riga id={x.primo} data={giornoMese(x.eta)} nome={nomeCorto(x.fornitore, x.prodotto, x.n)} n={x.n}
      tag={tagEta(x.spostata, x.giorniSpostata)} porto={x.porto} quando={quanto(x.eta)} ultima={i === a.length - 1}
      sotto={xl ? sottoGruppo(l, x) : undefined} />)
    resto = g.length - righe.length
    titolo = 'In viaggio, tocca un riquadro'; vuoto = 'Nessun container in viaggio'
  } else {
    const max = scheda === 'oggi' ? (xl ? 5 : 2) : MAX
    righe = l.slice(0, max).map((a, i, x) => <Riga id={a.container} data={giornoMese(a.eta)}
      nome={scheda === 'oggi' ? [a.container, (a.fornitore || '').split(/\s+/)[0]].filter(Boolean).join(', ') : nomeCorto(a.fornitore || '', a.prodotto || '', 1, 20)} n={1}
      tag={scheda === 'spostati' ? tagEta(true, giorniSpost(a)) : ''} porto={a.porto || ''}
      quando={quanto(a.eta)} ultima={i === x.length - 1}
      sotto={xl ? sottoArrivo(a, scheda) : undefined} />)
    resto = l.length - righe.length
    titolo = scheda === 'oggi' ? 'In porto, tocca un riquadro' : 'ETA spostata, tocca un riquadro'
    vuoto = scheda === 'oggi' ? 'Nessun container arriva oggi' : 'Nessuna ETA spostata'
  }
  return <VStack alignment="leading" spacing={0} frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'topLeading' }}>
    {scheda === 'oggi' || xl ? <VStack spacing={0} padding={{ bottom: 8 }}><Riquadro c={c} conChip={xl && scheda === 'oggi'} /></VStack> : null}
    <Titoletto testo={titolo} destra={agg} destraRossa={vecchio} />
    {righe.length ? <VStack spacing={6} padding={{ top: 6 }}>{righe}</VStack> : <Text font={13} foregroundStyle={C.tenue} padding={{ top: 6 }}>{vuoto}</Text>}
    {resto > 0 ? <Text font={11} foregroundStyle={C.tenue} padding={{ top: 3 }}>{`Altri ${resto}, tutti nel pannello`}</Text> : null}
    <Spacer />
    {xl ? <Riepilogo c={c} /> : null}
  </VStack>
}
// seconde righe del formato pagina intera
function sottoGruppo(l: Arrivo[], g: Gruppo) {
  const cont = l.filter(a => a.eta === g.eta && (a.fornitore || '') === g.fornitore && (a.porto || '') === g.porto)
  if (cont.length === 1) return [cont[0].container, cont[0].proforma ? `proforma ${cont[0].proforma}` : ''].filter(Boolean).join(', ')
  return cont.map(a => a.container).join(', ')
}
function sottoArrivo(a: Arrivo, scheda: Scheda) {
  if (scheda === 'oggi') return [a.prodotto, a.proforma ? `proforma ${a.proforma}` : ''].filter(Boolean).join(', ')
  return [a.etaPrima ? `prima era ${giornoMese(a.etaPrima)}` : '', a.container].filter(Boolean).join(', ')
}
// in fondo alla pagina intera: quanti container per porto e quando arriva il prossimo
function Riepilogo({ c }: { c: DatiContainer }) {
  const futuri = (c.arrivi || []).filter(a => gg(a.eta) > 0)
  const porti = new Map<string, number>()
  for (const a of futuri) porti.set(a.porto || '?', (porti.get(a.porto || '?') || 0) + 1)
  const prossimo = ordina(futuri)[0]
  if (!futuri.length) return null
  return <HStack spacing={12} modifiers={fondo(C.riquadro, 11, { top: 7, bottom: 7, leading: 11, trailing: 11 }, { maxWidth: 'infinity' })}>
    {[...porti.entries()].sort((a, b) => b[1] - a[1]).map(([p, n]) => <HStack spacing={4}>
      <Text font={15} fontWeight="heavy" foregroundStyle={C.testo} monospacedDigit>{String(n)}</Text>
      <Text font={11.5} foregroundStyle={C.tenue}>{p}</Text>
    </HStack>)}
    <Spacer />
    {prossimo ? <Text font={11.5} foregroundStyle={C.tenue} lineLimit={1}>{`prossimo tra ${gg(prossimo.eta)} gg`}</Text> : null}
  </HStack>
}

function TastoPiccolo({ testo, intent, largo = false }: { testo: string, intent: any, largo?: boolean }) {
  return <Button buttonStyle="plain" intent={intent}>
    <Text font={13} fontWeight="bold" foregroundStyle={C.azzurro} lineLimit={1}
      modifiers={fondo(C.riquadro, 14, { leading: largo ? 12 : 0, trailing: largo ? 12 : 0 }, largo ? { minHeight: 28, maxHeight: 28 } : { width: 36, height: 28 })}>{testo}</Text>
  </Button>
}
function Valore({ etichetta, valore, colore, barrato = false }: { etichetta: string, valore: string, colore?: any, barrato?: boolean }) {
  return <VStack alignment="leading" spacing={1}>
    <Text font={10.5} foregroundStyle={C.tenue}>{etichetta}</Text>
    <Text font={16} fontWeight="bold" foregroundStyle={colore || C.testo} lineLimit={1} minScaleFactor={0.8}
      {...(barrato ? { strikethrough: 'systemGray' } : {}) as any}>{valore}</Text>
  </VStack>
}
// scheda di un container: si apre toccando una riga; ↑ ↓ scorrono la lista della scheda scelta
function Dettaglio({ a, l, scheda }: { a: Arrivo, l: Arrivo[], scheda: Scheda }) {
  const i = l.findIndex(x => x.container === a.container)
  const prima = i > 0 ? l[i - 1].container : '', dopo = i >= 0 && i < l.length - 1 ? l[i + 1].container : ''
  const nomeScheda = scheda === 'oggi' ? 'in porto' : scheda === 'spostati' ? 'spostati' : 'in viaggio'
  const sp = giorniSpost(a)
  const tag = tagEta(!!a.etaSpostata, sp)
  return <VStack alignment="leading" spacing={9} frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'topLeading' }}>
    <HStack spacing={6}>
      <TastoPiccolo testo="‹ Lista" intent={ApriContainer({ id: '' })} largo />
      <Spacer />
      <Text font={12} fontWeight="semibold" foregroundStyle={C.tenue}>{i >= 0 ? `${i + 1} di ${l.length} ${nomeScheda}` : ''}</Text>
      <Spacer />
      {prima ? <TastoPiccolo testo="↑" intent={ApriContainer({ id: prima })} /> : <Text font={13} foregroundStyle={C.tenue} frame={{ width: 36 }}> </Text>}
      {dopo ? <TastoPiccolo testo="↓" intent={ApriContainer({ id: dopo })} /> : <Text font={13} foregroundStyle={C.tenue} frame={{ width: 36 }}> </Text>}
    </HStack>
    <VStack alignment="leading" spacing={4}
      modifiers={fondo(C.riquadro, 14, { top: 11, bottom: 12, leading: 13, trailing: 12 }, { maxWidth: 'infinity', alignment: 'leading' })}>
      <HStack spacing={6}>
        <Text font={18} fontWeight="bold" foregroundStyle={C.testo} monospaced lineLimit={1} minScaleFactor={0.8}>{a.container}</Text>
        <Spacer />
        {tag ? <Tag t={sp > 0 ? `ETA +${sp} giorni` : tag} /> : null}
      </HStack>
      <Text font={14.5} fontWeight="bold" foregroundStyle={C.testo} lineLimit={2}>{[a.fornitore, a.prodotto].filter(Boolean).join(', ') || '–'}</Text>
      <HStack spacing={18} alignment="top" padding={{ top: 5 }}>
        <Valore etichetta="arriva" valore={giornoMese(a.eta)} />
        {a.etaPrima ? <Valore etichetta="prima era" valore={giornoMese(a.etaPrima)} colore={C.tenue} barrato /> : null}
        {a.porto ? <Valore etichetta="porto" valore={a.porto} /> : null}
        <Valore etichetta={gg(a.eta) > 0 ? 'mancano' : 'stato'} valore={gg(a.eta) > 0 ? `${gg(a.eta)} gg` : gg(a.eta) === 0 ? 'oggi' : 'in porto'}
          colore={gg(a.eta) <= 0 ? C.azzurro : undefined} />
      </HStack>
      {a.proforma ? <Text font={12} foregroundStyle={C.tenue} lineLimit={1} padding={{ top: 4 }}>{`Proforma ${a.proforma}`}</Text> : null}
    </VStack>
    {XL() && i >= 0 && i < l.length - 1
      ? <VStack alignment="leading" spacing={6} padding={{ top: 4 }}>
          <Titoletto testo="Dopo questo" />
          {l.slice(i + 1, i + 5).map((x, k, arr) => <Riga id={x.container} data={giornoMese(x.eta)} nome={nomeCorto(x.fornitore || '', x.prodotto || '', 1, 20)} n={1}
            tag={x.etaSpostata ? tagEta(true, giorniSpost(x)) : ''} porto={x.porto || ''} quando={quanto(x.eta)} ultima={k === arr.length - 1} />)}
        </VStack>
      : null}
    <Spacer />
  </VStack>
}

function PaginaContainer({ c }: { c: DatiContainer | null }) {
  if (!c) return <Vuoto testo="Dati dei container non disponibili" />
  const L = liste(c)
  const scheda = leggiScheda()
  const aperto = leggiAperto()
  // il container aperto si cerca prima nella scheda scelta, poi in tutti (se nel frattempo i dati sono cambiati)
  let lista = L[scheda], a = aperto ? lista.find(x => x.container === aperto) : undefined
  if (aperto && !a) { lista = ordina(c.arrivi || []); a = lista.find(x => x.container === aperto) }
  const barra = <Barra voci={[
    { testo: 'Oggi', n: String(L.oggi.length), colore: L.oggi.length ? C.azzurro : C.tenue, sel: scheda === 'oggi', intent: CambiaScheda({ scheda: 'oggi' }) },
    { testo: 'In viaggio', n: String(L.viaggio.length), sel: scheda === 'viaggio', intent: CambiaScheda({ scheda: 'viaggio' }) },
    { testo: 'Spostati', n: String(L.spostati.length), colore: L.spostati.length ? C.ambra : C.tenue, sel: scheda === 'spostati', intent: CambiaScheda({ scheda: 'spostati' }) },
  ]} />
  return <VStack alignment="leading" spacing={8} frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'topLeading' }}>
    {a || !XL() ? null : <Testata testo="Container" />}
    {a ? <Dettaglio a={a} l={lista} scheda={L[scheda].includes(a) ? scheda : 'viaggio'} /> : barra}
    {a ? null : <Lista c={c} scheda={scheda} l={L[scheda]} />}
  </VStack>
}

// ---------- pagina Scorte: calendario a 7 / 14 / 30 giorni ----------
// Nella lista solo le cose da fare (rosso = ora, ambra = a breve).
// Quello che è sotto scorta ma già in arrivo va in una riga sola in fondo: non c'è niente da fare.
type Evento = { data: string, nome: string, tipo: 'rosso' | 'ambra', nota: string, dettaglio: string }
function eventi(s: DatiScorte): Evento[] {
  const e: Evento[] = []
  for (const v of s.voci || []) {
    const data = v.entro || v.finisce
    if (!data || isNaN(gg(data))) continue
    const tipo = v.stato === 'rosso' || v.ora || gg(data) <= 0 ? 'rosso' : 'ambra'
    const q = v.qta != null && v.qta > 0 ? `${Math.round(v.qta).toLocaleString('it-IT')} ${(v.udm || '').toLowerCase()}`.trim() : ''
    const fin = v.finisce && !isNaN(gg(v.finisce)) ? `finisce ${ggmm(v.finisce)}` : ''
    if (v.azione) { e.push({ data, nome: v.nome, tipo, nota: v.azione, dettaglio: [v.azione, fin].filter(Boolean).join(' · ') }); continue }
    const cosa = tipo === 'rosso' ? 'ordina oggi' : `ordina entro ${ggmm(data)}`
    e.push({ data, nome: v.nome, tipo, nota: [q, v.fornitore].filter(Boolean).join(' · ') || cosa,
      dettaglio: [cosa, q, v.fornitore, fin].filter(Boolean).join(' · ') })
  }
  // prima le cose da fare ora, poi in ordine di data
  return e.sort((x, y) => (x.tipo === y.tipo ? 0 : x.tipo === 'rosso' ? -1 : 1) || x.data.localeCompare(y.data))
}
// le scadenze già passate si leggono come "oggi", non come una data vecchia
function etichettaData(e: Evento) { return gg(e.data) <= 0 ? 'oggi' : ggmm(e.data) }
function RigaEvento({ e, ultima }: { e: Evento, ultima: boolean }) {
  const col = e.tipo === 'rosso' ? C.ko : C.wa
  const colData = e.tipo === 'rosso' ? C.rossoTesto : C.testo
  if (XL()) return <VStack spacing={0}>
    <HStack spacing={10} frame={{ maxWidth: 'infinity', minHeight: 44, maxHeight: 44 }}>
      <Text font={13} fontWeight="bold" foregroundStyle={colData} monospacedDigit frame={{ width: 40, alignment: 'leading' }} lineLimit={1} minScaleFactor={0.8}>{etichettaData(e)}</Text>
      <Circle fill={col} frame={{ width: 7, height: 7 }} />
      <VStack alignment="leading" spacing={2}>
        <Text font={14} fontWeight="semibold" foregroundStyle={C.testo} lineLimit={1} minScaleFactor={0.85}>{e.nome}</Text>
        <Text font={11.5} foregroundStyle={C.tenue} lineLimit={1} minScaleFactor={0.75}>{e.dettaglio}</Text>
      </VStack>
      <Spacer />
    </HStack>
    {ultima ? null : <Linea />}
  </VStack>
  return <VStack spacing={0}>
    <HStack spacing={8} frame={{ maxWidth: 'infinity', minHeight: 27, maxHeight: 27 }}>
      <Text font={12.5} fontWeight="bold" foregroundStyle={colData} monospacedDigit frame={{ width: 38, alignment: 'leading' }} lineLimit={1} minScaleFactor={0.8}>{etichettaData(e)}</Text>
      <Circle fill={col} frame={{ width: 7, height: 7 }} />
      <Text font={13} fontWeight="semibold" foregroundStyle={C.testo} lineLimit={1} minScaleFactor={0.85}>{e.nome}</Text>
      <Spacer />
      <Text font={11} foregroundStyle={C.tenue} lineLimit={1} minScaleFactor={0.75}>{e.nota}</Text>
    </HStack>
    {ultima ? null : <Linea />}
  </VStack>
}
// riga in fondo: cosa è sotto scorta ma già in arrivo (nessuna azione)
function GiaInArrivo({ s, fino }: { s: DatiScorte, fino: string }) {
  const l = (s.giaInArrivo || []).filter(a => a && a.nome && a.quando && !isNaN(gg(a.quando)) && a.quando <= fino)
  if (!l.length) return null
  return <HStack spacing={6} alignment="top" modifiers={fondo(C.riquadro, 10, { top: 6, bottom: 6, leading: 10, trailing: 10 }, { maxWidth: 'infinity', alignment: 'leading' })}>
    <Circle fill={C.barra} frame={{ width: 6, height: 6 }} padding={{ top: 4 }} />
    <Text font={11} foregroundStyle={C.tenue} lineLimit={XL() ? 2 : 1} minScaleFactor={0.8}>
      {'Già in arrivo: ' + l.map(a => `${a.nome} ${ggmm(a.quando as string)}`).join(' · ')}
    </Text>
    <Spacer />
  </HStack>
}
function Legenda({ s }: { s: DatiScorte }) {
  const giorniDati = s.controllo ? -gg(s.controllo) : 99
  const vecchi = giorniDati > 5 // i controlli sono il lunedì e il mercoledì
  const punto = (col: any, t: string) => <HStack spacing={3}><Circle fill={col} frame={{ width: 6, height: 6 }} /><Text font={10.5} foregroundStyle={C.tenue}>{t}</Text></HStack>
  return <HStack spacing={10}>
    {punto(C.ko, 'da fare ora')}{punto(C.wa, 'a breve')}
    <Spacer />
    {s.controllo ? <Text font={10.5} fontWeight={vecchi ? 'semibold' : 'regular'} foregroundStyle={vecchi ? C.rossoTesto : C.tenue}>{`controllo del ${ggmm(s.controllo)}`}</Text> : null}
  </HStack>
}
function PaginaScorte({ s }: { s: DatiScorte | null }) {
  if (!s) return <Vuoto testo="Dati delle scorte non disponibili" />
  const giorni = leggiGiorni()
  const tutti = eventi(s)
  const fin = new Date(); fin.setHours(0, 0, 0, 0); fin.setDate(fin.getDate() + giorni)
  const limite = `${fin.getFullYear()}-${String(fin.getMonth() + 1).padStart(2, '0')}-${String(fin.getDate()).padStart(2, '0')}`
  const dentro = tutti.filter(e => e.data <= limite) // anche quelli già scaduti
  // righe che stanno nel widget senza tagliare niente: grande 6 da 27 punti, pagina intera 6 da 44
  const MAX = 6
  const righe = dentro.slice(0, MAX)
  const dopo = tutti.length - dentro.length
  const barra = <Barra voci={[7, 14, 30].map(n => ({ testo: `${n} giorni`, sel: giorni === n, intent: CambiaGiorni({ giorni: String(n) }) }))} />
  const altri = [dentro.length > righe.length ? `+${dentro.length - righe.length} in questo periodo` : '', dopo > 0 ? `${dopo} più avanti` : ''].filter(Boolean).join(' · ')
  return <VStack alignment="leading" spacing={0} frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'topLeading' }}>
    {barra}
    <VStack spacing={0} padding={{ top: 9, bottom: 2 }}>
      <Titoletto testo={`DA FARE FINO AL ${ggmm(limite)}`} destra={altri || (dentro.length === 1 ? '1 cosa' : `${dentro.length} cose`)} />
    </VStack>
    {righe.length
      ? righe.map((e, i) => <RigaEvento e={e} ultima={i === righe.length - 1} />)
      : <HStack spacing={6} frame={{ minHeight: 34, maxHeight: 34 }}>
          <Circle fill={C.verde} frame={{ width: 8, height: 8 }} />
          <Text font={13.5} fontWeight="semibold" foregroundStyle={C.testo}>{`Niente da fare nei prossimi ${giorni} giorni`}</Text>
        </HStack>}
    <Spacer />
    <GiaInArrivo s={s} fino={limite} />
    <VStack spacing={0} padding={{ top: 6 }}><Legenda s={s} /></VStack>
  </VStack>
}

function Vuoto({ testo }: { testo: string }) {
  return <VStack alignment="leading" spacing={4} frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'topLeading' }} padding={{ top: 12 }}>
    <Text font={14} fontWeight="semibold" foregroundStyle={C.testo}>{testo}</Text>
    <Text font={12} foregroundStyle={C.tenue}>Tocca il widget per aprire il pannello</Text>
  </VStack>
}

// ---------- articoli del Radar (Home e Ordini) ----------
const mille = (n?: number | null) => n == null ? '' : String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
const nArr = (d: Dati) => (d.scorte?.dash?.arrivi || [])
// stesso ordine del tasto Tutto: ultimo giorno per ordinare; chi e' gia' in ritardo sta in cima e li' comanda chi finisce prima
const restano = (a: Articolo) => Math.max(0, gg(a.e))
const fine = (a: Articolo) => (a.r || a.b || undefined) as string | undefined
const articoli = (d: Dati) => [...(d.scorte?.dash?.articoli || [])].sort((x, y) => restano(x) - restano(y) || (fine(x) || '9').localeCompare(fine(y) || '9'))
const verbo = (a: Articolo) => a.k === 's' ? 'Sollecita' : a.k === 'a' ? 'Anticipa' : 'Ordina'
const cosaFare = (a: Articolo) => verbo(a) + (gg(a.e) <= 0 ? ' subito' : ` entro il ${giornoMese(a.e)}`)
const inCasa = (a: Articolo) => a.g != null ? `${mille(a.g)} ${a.u || ''}`.trim() : ''
const quandoFinisce = (a: Articolo) => { const f = fine(a); return f ? giornoMese(f) : '' }
function CartaArticolo({ a }: { a: Articolo }) {
  const n = restano(a)
  return <Button buttonStyle="plain" intent={ApriArticolo({ codice: a.c })}>
    <Scheda1 bollo={<Bollo su={n ? String(n) : 'Ora'} giu={n ? (n === 1 ? 'giorno' : 'giorni') : undefined} tono={n <= 3 ? 'ko' : n <= 14 ? 'wa' : 'ok'} />}
      nome={a.n} campi={[['Finisce', quandoFinisce(a)], ['In casa', inCasa(a)]]} destra={a.k === 's' || a.k === 'a' ? verbo(a) : undefined} />
  </Button>
}
// Grafico dei mesi: a sinistra i consumi veri, a destra il budget dei mesi dopo, ognuno con il suo titolo.
// Se i numeri sono grandi si leggono in migliaia (lo dice il titolo) e sopra le colonne restano corti.
function Mesi({ storico, budget, dal, alto, u }: { storico: number[], budget: number[], dal?: string, alto: number, u: string }) {
  const g = pd(dal || new Date().toISOString()), m0 = g.getMonth() - storico.length + 1
  const max = Math.max(1, ...storico, ...budget), mila = max >= 2000
  const num = (n: number) => { const x = mila ? n / 1000 : n; return mila && x > 0 && x < 10 ? x.toFixed(1).replace('.', ',') : mille(Math.round(x)) }
  const aMeta = g.getDate() < new Date(g.getFullYear(), g.getMonth() + 1, 0).getDate()   // l'ultimo mese non è finito
  const gruppo = (titolo: string, v: number[], da: number, colore: any) => <VStack alignment="leading" spacing={5} frame={{ width: v.length * 27 }}>
    <Text font={11.5} fontWeight="semibold" foregroundStyle={C.testo} lineLimit={1} minScaleFactor={0.8}>{titolo}</Text>
    <HStack spacing={0} alignment="bottom" frame={{ maxWidth: 'infinity', minHeight: alto + 32, maxHeight: alto + 32 }}>
      {v.map((x, i) => <VStack spacing={3} frame={{ maxWidth: 'infinity' }}>
        <Text font={11} fontWeight="semibold" foregroundStyle={C.testo} lineLimit={1} minScaleFactor={0.6} monospacedDigit>{num(x)}</Text>
        <RoundedRectangle cornerRadius={4} fill={colore} frame={{ width: 18, height: Math.max(3, Math.round(x / max * alto)) }} />
        <Text font={11} foregroundStyle={C.tenue} lineLimit={1}>{MESI[(m0 + da + i + 24) % 12]}</Text>
      </VStack>)}
    </HStack>
  </VStack>
  return <VStack alignment="leading" spacing={7} modifiers={fondo(C.riquadro, 14, { top: 10, bottom: 10, leading: 13, trailing: 13 }, { maxWidth: 'infinity', alignment: 'leading' })}>
    <HStack spacing={8}>
      <Text font={12.5} fontWeight="semibold" foregroundStyle={C.testo} lineLimit={1}>{`${mila ? 'Migliaia di ' : ''}${u} al mese`}</Text><Spacer minLength={0} />
      {aMeta ? <Text font={11} foregroundStyle={C.tenue} lineLimit={1}>{`${MESI[g.getMonth()]} fino al ${g.getDate()}`}</Text> : null}
    </HStack>
    <HStack spacing={0} alignment="bottom">
      {gruppo('Consumato', storico, 0, C.barra)}
      {budget.length ? <Spacer minLength={8} /> : null}
      {budget.length ? gruppo('Previsto a budget', budget, storico.length, C.barra2) : null}
    </HStack>
  </VStack>
}
// consumo contro budget: la tacca scura è il budget (sempre nello stesso punto), in ambra la parte in più
function ControBudget({ c, b }: { c: number, b: number }) {
  const W = 284, passo = W / 1.4 / b, blu = Math.max(3, Math.round(Math.min(c, b) * passo)), tacca = Math.round(b * passo)
  const manca = Math.max(0, tacca - blu), piu = c > b ? Math.max(2, Math.round(Math.min(c - b, b * 0.38) * passo)) : 0
  return <HStack spacing={0} modifiers={fondo(C.linea, 3, 0, { maxWidth: 'infinity', minHeight: 8, maxHeight: 8, alignment: 'leading' })}>
    <RoundedRectangle cornerRadius={3} fill={C.barra} frame={{ width: blu, height: 8 }} />
    {manca ? <Spacer minLength={0} frame={{ width: manca, height: 8 }} /> : null}
    <RoundedRectangle cornerRadius={0} fill={C.testo} frame={{ width: 2.5, height: 8 }} />
    {piu ? <RoundedRectangle cornerRadius={3} fill={C.scad} frame={{ width: piu, height: 8 }} /> : null}
    <Spacer minLength={0} />
  </HStack>
}
// in fondo alle liste lunghe: ‹ 1–8 di 20 ›
function Pagine({ da, per, tot }: { da: number, per: number, tot: number }) {
  if (tot <= per) return null
  return <HStack spacing={6}>
    {da > 0 ? <TastoPiccolo testo="‹" intent={Scorri({ da: String(Math.max(0, da - per)) })} /> : <Text font={13} foregroundStyle={C.tenue} frame={{ width: 36 }}> </Text>}
    <Spacer />
    <Text font={12} foregroundStyle={C.tenue} monospacedDigit>{`${da + 1}–${Math.min(tot, da + per)} di ${tot}`}</Text>
    <Spacer />
    {da + per < tot ? <TastoPiccolo testo="›" intent={Scorri({ da: String(da + per) })} /> : <Text font={13} foregroundStyle={C.tenue} frame={{ width: 36 }}> </Text>}
  </HStack>
}

// ---------- Home ----------
const GIORNI = ['Domenica', 'Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato']
const MESI_L = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre']
function Casella({ pagina, n, etichetta, colore }: { pagina: Pagina, n: string, etichetta: string, colore: any }) {
  return <Button buttonStyle="plain" intent={CambiaPagina({ pagina })}>
    <VStack alignment="leading" spacing={0} modifiers={fondo(C.riquadro, 15, { top: 7, bottom: 8, leading: 11, trailing: 9 }, { maxWidth: 'infinity', alignment: 'leading' })}>
      <Numero n={n} etichetta={etichetta} colore={colore} />
    </VStack>
  </Button>
}
const inPorto = (c?: DatiContainer | null) => (c?.arrivi || []).filter(a => gg(a.eta) <= 0)
function numeri(d: Dati) {
  const art = d.scorte?.dash?.articoli
  const ord = art ? art.filter(a => gg(a.e) <= 3).length : d.scorte?.daOrdinare
  const arr = nArr(d).filter(a => gg(a.d) >= 0 && gg(a.d) <= 14).length
  return { ord, cont: inPorto(d.container).length, arr }
}
function Caselle({ d }: { d: Dati }) {
  const { ord, cont, arr } = numeri(d)
  return <HStack spacing={7}>
    <Casella pagina="o" n={ord == null ? '–' : String(ord)} etichetta="da ordinare" colore={ord ? C.rossoTesto : C.testo} />
    <Casella pagina="c" n={d.container ? String(cont) : '–'} etichetta="in porto" colore={cont ? C.azzurro : C.testo} />
    <Casella pagina="a" n={d.scorte?.dash ? String(arr) : '–'} etichetta="in arrivo" colore={C.testo} />
  </HStack>
}
function StrisciaContainer({ c }: { c: DatiContainer | null }) {
  if (!c) return null
  const m = messaggio(c), ko = m.stato === 'urgente'
  return <Button buttonStyle="plain" intent={CambiaPagina({ pagina: 'c' })}>
    <HStack spacing={10} modifiers={fondo(ko ? C.ko : C.riquadro, 15, { top: 8, bottom: 8, leading: 13, trailing: 12 }, { maxWidth: 'infinity' })}>
      <Image systemName="shippingbox" font={16} foregroundStyle={ko ? C.koSu : C.azzurro} />
      <VStack alignment="leading" spacing={1} frame={{ maxWidth: 'infinity', alignment: 'leading' }}>
        <Text font={13} fontWeight="semibold" foregroundStyle={ko ? C.koSu : C.testo} lineLimit={1} minScaleFactor={0.8}>{m.titolo}</Text>
        {m.azione ? <Text font={11.5} foregroundStyle={ko ? C.koSu : C.tenue} lineLimit={1} minScaleFactor={0.8}>{m.azione}</Text> : null}
      </VStack>
    </HStack>
  </Button>
}
function datiDel(d: Dati) {
  const g = d.scorte?.dash?.dati || d.scorte?.controllo
  return g ? { t: `dati del ${ggmm(g)}`, vecchi: -gg(g) > 5 } : { t: '', vecchi: false }
}
// prossimi cinque giorni di lavoro: quante consegne, container e scadenze
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
function Settimana({ d }: { d: Dati }) {
  const giorni: string[] = [], x = new Date()
  while (giorni.length < 5) { if (x.getDay() % 6 !== 0) giorni.push(iso(x)); x.setDate(x.getDate() + 1) }
  const dash = d.scorte?.dash
  return <Button buttonStyle="plain" intent={CambiaPagina({ pagina: 'a' })}>
    <HStack spacing={5}>
      {giorni.map((g, i) => {
        const cons = nArr(d).filter(a => a.d === g).length + (d.container?.arrivi || []).filter(a => a.eta === g).length, scad = (dash?.scad || []).filter(a => a.d === g).length
        const oggi = gg(g) === 0
        return <VStack spacing={2} modifiers={fondo(oggi ? C.sel : C.riquadro, 13, { top: 6, bottom: 7 }, { maxWidth: 'infinity' })}>
          <Text font={10.5} foregroundStyle={oggi ? C.selTesto : C.tenue}>{GIORNI[pd(g).getDay()].slice(0, 3).toLowerCase()}</Text>
          <Text font={16} fontWeight="bold" foregroundStyle={oggi ? C.selTesto : C.testo} monospacedDigit>{String(pd(g).getDate())}</Text>
          <HStack spacing={3} frame={{ height: 7 }}>
            {Array.from({ length: Math.min(3, cons) }).map(() => <Circle fill={C.barra} frame={{ width: 6, height: 6 }} />)}
            {Array.from({ length: Math.min(2, scad) }).map(() => <Circle fill={C.scad} frame={{ width: 6, height: 6 }} />)}
          </HStack>
        </VStack>
      })}
    </HStack>
  </Button>
}
function saluto() { const h = new Date().getHours(); return h < 13 ? 'Buongiorno' : h < 18 ? 'Buon pomeriggio' : 'Buonasera' }
// dove porta una cosa da fare
function doveVa(t: string) { return /arrivo/i.test(t) ? CambiaPagina({ pagina: 'a' }) : /^(ordina|anticipa)/i.test(t) ? CambiaPagina({ pagina: 'o' }) : CambiaAnalisi({ scheda: 'scadenze' }) }
function Home({ d }: { d: Dati }) {
  const xl = XL(), dash = d.scorte?.dash, o = new Date(), dd = datiDel(d)
  const fare = (dash?.fare || []).slice(0, 2), art = articoli(d).slice(0, 2)
  return <VStack alignment="leading" spacing={xl ? 8 : 7} frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'topLeading' }}>
    <Testata testo={`${saluto()} Filippo`} rossa={dd.vecchi} destra={dd.vecchi ? dd.t : `${GIORNI[o.getDay()].toLowerCase()} ${o.getDate()} ${MESI_L[o.getMonth()]}`} />
    <Caselle d={d} />
    {xl ? <Settimana d={d} /> : null}
    {xl && fare.length ? <VStack alignment="leading" spacing={6} modifiers={fondo(C.eroe, 18, { top: 10, bottom: 11, leading: 14, trailing: 12 }, { maxWidth: 'infinity', alignment: 'leading' })}>
      <Text font={13} fontWeight="bold" foregroundStyle="#FFFFFF">Da fare prima di tutto</Text>
      {fare.map(x => <Button buttonStyle="plain" intent={doveVa(x.t)}>
        <VStack alignment="leading" spacing={0} frame={{ maxWidth: 'infinity', alignment: 'leading' }}>
          <Text font={13} fontWeight="semibold" foregroundStyle="#FFFFFF" lineLimit={1} minScaleFactor={0.85}>{x.t}</Text>
          {x.s ? <Text font={11.5} foregroundStyle="#FFFFFF" opacity={0.88} lineLimit={1}>{x.s.replace(/ · /g, ', ')}</Text> : null}
        </VStack>
      </Button>)}
    </VStack> : null}
    {xl ? <StrisciaContainer c={d.container} /> : null}
    <Text font={12.5} fontWeight="semibold" foregroundStyle={C.azzurro}>Cosa finisce prima</Text>
    {art.length ? <VStack spacing={6}>{art.map(a => <CartaArticolo a={a} />)}</VStack>
      : <Text font={13} foregroundStyle={C.tenue}>{dash ? 'Niente a rischio nei prossimi 45 giorni' : 'Radar in arrivo con il prossimo aggiornamento dei dati'}</Text>}
    <Spacer minLength={0} />
  </VStack>
}

// ---------- Ordini ----------
function Barretta({ etichetta, data, colore }: { etichetta: string, data?: string | null, colore: any }) {
  const n = data ? Math.max(0, Math.min(84, gg(data))) : 0
  return <VStack alignment="leading" spacing={5}>
    <HStack spacing={6}>
      <Text font={12.5} foregroundStyle={C.tenue}>{etichetta}</Text>
      <Spacer />
      <Text font={13.5} fontWeight="bold" foregroundStyle={data ? C.testo : C.tenue} monospacedDigit>{data ? `${giornoMese(data)}, ${gg(data) > 0 ? `tra ${gg(data)} gg` : 'finito'}` : 'non affidabile'}</Text>
    </HStack>
    <HStack spacing={0} modifiers={fondo(C.linea, 3, 0, { maxWidth: 'infinity', minHeight: 6, maxHeight: 6, alignment: 'leading' })}>
      <RoundedRectangle cornerRadius={3} fill={colore} frame={{ width: Math.max(4, Math.round(n / 84 * 284)), height: 6 }} />
      <Spacer />
    </HStack>
  </VStack>
}
function SchedaArticolo({ a, l, arrivi, dal }: { a: Articolo, l: Articolo[], arrivi: Consegna[], dal?: string }) {
  const i = l.findIndex(x => x.c === a.c), prima = i > 0 ? l[i - 1].c : '', dopo = i >= 0 && i < l.length - 1 ? l[i + 1].c : ''
  const suoi = arrivi.filter(x => x.n === a.n).slice(0, 2)
  return <VStack alignment="leading" spacing={XL() ? 9 : 8} frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'topLeading' }}>
    <HStack spacing={6}>
      <TastoPiccolo testo="‹ Lista" intent={ApriArticolo({ codice: '' })} largo />
      <Spacer />
      <Text font={12} fontWeight="semibold" foregroundStyle={C.tenue}>{i >= 0 ? `${i + 1} di ${l.length}` : ''}</Text>
      <Spacer />
      {prima ? <TastoPiccolo testo="↑" intent={ApriArticolo({ codice: prima })} /> : <Text font={13} foregroundStyle={C.tenue} frame={{ width: 36 }}> </Text>}
      {dopo ? <TastoPiccolo testo="↓" intent={ApriArticolo({ codice: dopo })} /> : <Text font={13} foregroundStyle={C.tenue} frame={{ width: 36 }}> </Text>}
    </HStack>
    <Eroe sopra={cosaFare(a)} titolo={a.n} righe={XL() ? 2 : 1} campi={[['In casa', inCasa(a)], ['Fornitore', a.f], ['Arriva', a.k === 'a' && a.x ? giornoMese(a.x) : '']]} />
    <VStack alignment="leading" spacing={XL() ? 10 : 7} modifiers={fondo(C.riquadro, 14, { top: 11, bottom: 13, leading: 13, trailing: 13 }, { maxWidth: 'infinity', alignment: 'leading' })}>
      <Barretta etichetta="Al ritmo di adesso" data={a.r} colore={C.barra} />
      <Barretta etichetta="A budget" data={a.b} colore={C.barra} />
    </VStack>
    {XL() && a.h && a.h.some(x => x > 0) ? <Mesi storico={a.h} budget={a.p || []} dal={dal} alto={54} u={a.u || ''} /> : null}
    {XL() ? <VStack alignment="leading" spacing={3} modifiers={fondo(C.riquadro, 14, { top: 9, bottom: 9, leading: 13, trailing: 13 }, { maxWidth: 'infinity', alignment: 'leading' })}>
      <Text font={12.5} fontWeight="semibold" foregroundStyle={C.azzurro}>Già ordinato</Text>
      {suoi.length ? suoi.map(x => <Text font={13} foregroundStyle={gg(x.d) < 0 ? C.rossoTesto : C.testo} lineLimit={1}>{`${mille(x.q)} ${x.u || ''}, ${gg(x.d) < 0 ? 'attesi dal' : 'arrivano il'} ${giornoMese(x.d)}`}</Text>)
        : <Text font={13} foregroundStyle={C.tenue}>Nessuna consegna in arrivo</Text>}
    </VStack> : null}
    <Spacer />
  </VStack>
}
function PaginaOrdini({ d }: { d: Dati }) {
  const dash = d.scorte?.dash
  if (!dash) return <PaginaScorte s={d.scorte} /> // dati nel formato vecchio
  const gr = leggiGruppo(), tutti = articoli(d), l = tutti.filter(a => gr === 'tutti' || a.t === gr)
  const cod = leggiArticolo(), a = cod ? tutti.find(x => x.c === cod) : undefined
  if (a) return <SchedaArticolo a={a} l={l.includes(a) ? l : tutti} arrivi={nArr(d)} dal={dash.dati} />
  const xl = XL(), per = xl ? 6 : 3, da = leggiDa() < l.length ? leggiDa() : 0, righe = l.slice(da, da + per), dd = datiDel(d)
  const primo = xl && da === 0 ? righe[0] : undefined // il piu' urgente sta nel riquadro grande
  const quanti = (t: string) => String(t === 'tutti' ? tutti.length : tutti.filter(x => x.t === t).length)
  return <VStack alignment="leading" spacing={xl ? 9 : 7} frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'topLeading' }}>
    <Testata testo="Da ordinare" destra={dd.t} rossa={dd.vecchi} />
    <Barra voci={([['tutti', 'Tutti'], ['m', 'Materie prime'], ['i', 'Imballi']] as [string, string][]).map(([k, t]) => ({ testo: `${t} ${quanti(k)}`, sel: gr === k, intent: CambiaGruppo({ gruppo: k }) }))} />
    {primo ? <Button buttonStyle="plain" intent={ApriArticolo({ codice: primo.c })}>
      <Eroe sopra={cosaFare(primo)} titolo={primo.n} campi={[['Finisce', quandoFinisce(primo)], ['In casa', inCasa(primo)], ['Fornitore', primo.f]]} />
    </Button> : null}
    {righe.length ? <VStack spacing={6}>{righe.slice(primo ? 1 : 0).map(x => <CartaArticolo a={x} />)}</VStack>
      : <Text font={13.5} foregroundStyle={C.testo}>Niente da ordinare nei prossimi 45 giorni</Text>}
    <Spacer minLength={0} />
    <Pagine da={da} per={per} tot={l.length} />
  </VStack>
}

// ---------- Arrivi (merce non in container) ----------
function RigaArrivo({ a }: { a: Consegna }) {
  const tardi = gg(a.d) < 0, ko = tardi || ['da sollecitare', 'senza conferma', 'in ritardo'].includes(a.s || ''), ok = !tardi && a.s === 'confermato'
  const [g, m] = giornoMese(a.d).split(' ')
  return <Scheda1 bollo={<Bollo su={g} giu={m} tono={ko ? 'ko' : 'ok'} />} nome={a.n} campi={[['', a.f], ['', a.q ? `${mille(a.q)} ${a.u || ''}`.trim() : '', true]]}
    destra={tardi ? `da ${-gg(a.d)} gg` : a.s || 'previsto'} coloreDestra={ko ? C.rossoTesto : ok ? C.verde : C.ambra} />
}
function PaginaArrivi({ d }: { d: Dati }) {
  if (!d.scorte?.dash) return <Vuoto testo="Arrivi disponibili dal prossimo aggiornamento dei dati" />
  const t = nArr(d), sc = leggiSchedaArrivi(), dd = datiDel(d)
  const L = { ritardo: t.filter(a => gg(a.d) < 0), sette: t.filter(a => gg(a.d) >= 0 && gg(a.d) <= 14), dopo: t.filter(a => gg(a.d) > 14) }
  const l = L[sc], per = XL() ? 6 : 3, da = leggiDa() < l.length ? leggiDa() : 0, righe = l.slice(da, da + per)
  return <VStack alignment="leading" spacing={9} frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'topLeading' }}>
    <Testata testo="Arrivi" destra={dd.t} rossa={dd.vecchi} />
    <Barra voci={[
      { testo: 'In ritardo', n: String(L.ritardo.length), colore: L.ritardo.length ? C.rossoTesto : C.tenue, sel: sc === 'ritardo', intent: CambiaArrivi({ scheda: 'ritardo' }) },
      { testo: '14 giorni', n: String(L.sette.length), sel: sc === 'sette', intent: CambiaArrivi({ scheda: 'sette' }) },
      { testo: 'Più avanti', n: String(L.dopo.length), sel: sc === 'dopo', intent: CambiaArrivi({ scheda: 'dopo' }) },
    ]} />
    <VStack spacing={6}>
      {righe.length ? righe.map(x => <RigaArrivo a={x} />)
        : <Text font={13.5} foregroundStyle={C.testo}>{sc === 'ritardo' ? 'Nessuna consegna in ritardo' : 'Nessuna consegna prevista'}</Text>}
    </VStack>
    <Spacer />
    <Pagine da={da} per={per} tot={l.length} />
  </VStack>
}

// ---------- Analisi ----------
function PaginaAnalisi({ d }: { d: Dati }) {
  const dash = d.scorte?.dash, A = dash?.ana, sc = leggiAnalisi(), dd = datiDel(d), xl = XL()
  if (!dash || !A) return <Vuoto testo="Analisi disponibili dal prossimo aggiornamento dei dati" />
  const voci = ([['consumi', 'Consumi'], ['budget', 'Budget'], ['scadenze', 'Scadenze']] as [string, string][]).map(([k, t]) => ({ testo: t, sel: sc === k, intent: CambiaAnalisi({ scheda: k }) }))
  let corpo: any = null
  if (sc === 'consumi' && A.kg) {
    const k = A.kg, pc = k.b > 0 ? Math.round((k.c / k.b - 1) * 100) : 0
    corpo = <VStack alignment="leading" spacing={9} frame={{ maxWidth: 'infinity', alignment: 'leading' }}>
      <Eroe sopra="Materie prime sul budget, ultimi 3 mesi" titolo={`${pc > 0 ? '+' : pc < 0 ? '−' : ''}${Math.abs(pc)}%`} campi={[['Consumato', `${mille(k.c)} kg`], ['A budget', `${mille(k.b)} kg`]]} />
      {xl ? <Mesi storico={k.h} budget={k.p} dal={dash.dati} alto={46} u="kg" /> : null}
      <VStack alignment="leading" spacing={xl ? 8 : 6} modifiers={fondo(C.riquadro, 15, { top: 10, bottom: 11, leading: 13, trailing: 13 }, { maxWidth: 'infinity', alignment: 'leading' })}>
        <HStack spacing={5}>
          <Text font={12.5} fontWeight="semibold" foregroundStyle={C.testo} lineLimit={1}>I più usati, ultimi 3 mesi</Text><Spacer minLength={0} />
          <RoundedRectangle cornerRadius={0} fill={C.testo} frame={{ width: 2.5, height: 9 }} /><Text font={11} foregroundStyle={C.tenue}>budget</Text>
        </HStack>
        {(A.top || []).slice(0, xl ? 3 : 2).map(x => {
          const p = x.b > 0 ? Math.round((x.c / x.b - 1) * 100) : null
          return <VStack alignment="leading" spacing={3} frame={{ maxWidth: 'infinity', alignment: 'leading' }}>
            <HStack spacing={6}>
              <Text font={12.5} fontWeight="semibold" foregroundStyle={C.testo} lineLimit={1}>{x.n}</Text><Spacer minLength={0} />
              <Text font={11.5} foregroundStyle={C.tenue} lineLimit={1} layoutPriority={1} monospacedDigit>{`${mille(x.c)} kg`}</Text>
              <Text font={12.5} fontWeight="bold" foregroundStyle={p == null ? C.tenue : p > 10 ? C.ambra : p < -10 ? C.azzurro : C.testo} monospacedDigit>{p == null ? '' : `${p > 0 ? '+' : p < 0 ? '−' : ''}${Math.abs(p)}%`}</Text>
            </HStack>
            {x.b > 0 ? <ControBudget c={x.c} b={x.b} /> : null}
          </VStack>
        })}
      </VStack>
    </VStack>
  } else if (sc === 'budget') {
    const l = (A.camb || []).slice(0, xl ? 8 : 5)
    corpo = <VStack alignment="leading" spacing={7} frame={{ maxWidth: 'infinity', alignment: 'leading' }}>
      <Titoletto testo="Budget ritoccato in una settimana" />
      {l.length ? l.map(x => <HStack spacing={10} modifiers={fondo(C.riquadro, 12, { leading: 12, trailing: 12 }, { maxWidth: 'infinity', minHeight: xl ? 44 : 36, maxHeight: xl ? 44 : 36 })}>
        <Image systemName={x.p > 0 ? 'arrow.up.right' : 'arrow.down.right'} font={13} fontWeight="bold" foregroundStyle={x.p > 0 ? C.ambra : C.azzurro} />
        <VStack alignment="leading" spacing={1} frame={{ maxWidth: 'infinity', alignment: 'leading' }}>
          <Text font={13} fontWeight="semibold" foregroundStyle={C.testo} lineLimit={1}>{x.n}</Text>
          {xl ? <Text font={11.5} foregroundStyle={C.tenue} lineLimit={1}>{`da ${mille(x.da)} a ${mille(x.a)} ${x.u || ''}`}</Text> : null}
        </VStack>
        <Text font={14} fontWeight="bold" foregroundStyle={x.p > 0 ? C.ambra : C.azzurro} monospacedDigit>{!x.da ? 'nuovo' : x.p > 300 ? 'molto di più' : `${x.p > 0 ? '+' : '−'}${Math.abs(x.p)}%`}</Text>
      </HStack>) : <Text font={13.5} foregroundStyle={C.testo}>Nessun cambiamento importante</Text>}
    </VStack>
  } else {
    const l = (dash.scad || []).slice(0, xl ? 7 : 4)
    corpo = <VStack alignment="leading" spacing={6} frame={{ maxWidth: 'infinity', alignment: 'leading' }}>
      {l.length ? l.map(x => { const n = gg(x.d), [g, m] = giornoMese(x.d).split(' ')
        return <Scheda1 bollo={<Bollo su={g} giu={m} tono={n < 0 ? 'ko' : n <= 7 ? 'wa' : 'ok'} />} nome={x.t} campi={[['', x.s]]}
          destra={n < 0 ? 'scaduta' : n === 0 ? 'oggi' : `tra ${n} gg`} coloreDestra={n < 0 ? C.rossoTesto : n <= 7 ? C.ambra : C.tenue} /> })
        : <Text font={13.5} foregroundStyle={C.testo} padding={{ top: 8 }}>Nessuna scadenza vicina</Text>}
    </VStack>
  }
  return <VStack alignment="leading" spacing={10} frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'topLeading' }}>
    {xl ? <Testata testo="Analisi" destra={dd.t} rossa={dd.vecchi} /> : null}
    <Barra voci={voci} />
    {corpo}
    <Spacer minLength={0} />
  </VStack>
}

// ---------- tasti in basso ----------
function Menu({ d, pagina }: { d: Dati, pagina: Pagina }) {
  const { ord, cont } = numeri(d)
  return <HStack spacing={3} modifiers={fondo(C.riquadro, 18, 3, { maxWidth: 'infinity' })}>
    {PAGINE.map(([k, nome, icona]) => {
      const sel = pagina === k, n = k === 'o' ? ord : k === 'c' ? cont : 0
      return <Button buttonStyle="plain" intent={CambiaPagina({ pagina: k })}>
        <VStack spacing={2} modifiers={fondo(sel ? C.sel : C.riquadro, 15, 0, { maxWidth: 'infinity', minHeight: 44, maxHeight: 44 })}>
          <HStack spacing={3} frame={{ height: 18 }}>
            <Image systemName={icona} font={14} foregroundStyle={sel ? C.selTesto : C.tenue} />
            {n ? <Text font={10} fontWeight="bold" foregroundStyle={C.koSu} monospacedDigit modifiers={fondo(C.ko, 7.5, { leading: 4, trailing: 4 }, { minHeight: 15, maxHeight: 15 })}>{String(n)}</Text> : null}
          </HStack>
          <Text font={11} fontWeight={sel ? 'bold' : 'medium'} foregroundStyle={sel ? C.selTesto : C.tenue} lineLimit={1} minScaleFactor={0.8}>{nome}</Text>
        </VStack>
      </Button>
    })}
  </HStack>
}

// ---------- formati piccolo e medio (versione ridotta) ----------
function Piccolo({ d }: { d: Dati }) {
  const { ord, cont } = numeri(d), a = articoli(d)[0], f = a && fine(a)
  return <VStack alignment="leading" spacing={7} frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'topLeading' }}>
    <HStack spacing={18}>
      <Numero n={ord == null ? '–' : String(ord)} etichetta="da ordinare" colore={ord ? C.rossoTesto : C.testo} />
      <Numero n={String(cont)} etichetta="in porto" colore={cont ? C.azzurro : C.testo} />
    </HStack>
    <Spacer />
    {a ? <VStack alignment="leading" spacing={1}>
      <Text font={13} fontWeight="semibold" foregroundStyle={C.testo} lineLimit={2}>{a.n}</Text>
      <Text font={11.5} foregroundStyle={C.tenue} lineLimit={1}>{f ? `Finisce il ${giornoMese(f)}` : ''}</Text>
    </VStack> : null}
  </VStack>
}
function Medio({ d }: { d: Dati }) {
  const a = articoli(d)[0]
  return <VStack alignment="leading" spacing={8} frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'topLeading' }}>
    <Caselle d={d} />
    {a ? <CartaArticolo a={a} /> : <StrisciaContainer c={d.container} />}
    <Spacer />
  </VStack>
}

// ---------- disegno ----------
async function disegna() {
  const d = await carica()
  const pagina = leggiPagina()
  const fam = Widget.family
  let corpo: any
  if (!d) corpo = <Vuoto testo={urlDati() ? 'Dati non disponibili: controlla la connessione' : "Manca l'indirizzo dei dati"} />
  else if (fam === 'systemSmall') corpo = <Piccolo d={d} />
  else if (fam === 'systemMedium') corpo = <Medio d={d} />
  else corpo = <VStack alignment="leading" spacing={10} frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'topLeading' }}>
    {pagina === 'o' ? <PaginaOrdini d={d} /> : pagina === 'c' ? <PaginaContainer c={d.container} /> : pagina === 'a' ? <PaginaArrivi d={d} /> : pagina === 'n' ? <PaginaAnalisi d={d} /> : <Home d={d} />}
    <Menu d={d} pagina={pagina} />
  </VStack>

  Widget.present(
    <VStack widgetBackground={C.sfondo} widgetURL={APRI_PANNELLO} frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'top' }}>
      <VStack padding={14} frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'top' }}>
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
      <VStack widgetBackground={C.sfondo} padding={14} spacing={4} frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'topLeading' }}>
        <Text font={12} fontWeight="bold" foregroundStyle={C.rossoTesto}>Acquisti: errore</Text>
        <Text font={10} foregroundStyle={C.tenue}>{String(e)}</Text>
      </VStack>,
      { policy: 'after', date: new Date(Date.now() + 5 * 60 * 1000) } as any
    )
  }
}

main()
