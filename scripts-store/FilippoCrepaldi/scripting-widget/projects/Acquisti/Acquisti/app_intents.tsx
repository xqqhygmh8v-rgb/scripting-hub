// app_intents.tsx – azioni dei tasti del widget
// I parametri sono sempre oggetti con un valore: CambiaPagina({ pagina: 's' }), mai un valore semplice.
// Qui non si importa nient'altro che comune.ts (niente Live Activity, niente pannello).
import { AppIntentManager, AppIntentProtocol } from 'scripting'
import { salvaPagina, salvaScheda, salvaAperto, salvaGiorni, salvaArticolo, salvaDa, salvaSchedaArrivi, salvaGruppo, salvaAnalisi, scrivi, pausa, ricaricaWidget } from './comune'

// dopo ogni tasto: segna l'ora (prova che il tasto ha funzionato), aspetta che la memoria condivisa scriva, ridisegna
async function fine(cosa: string) {
  scrivi('acquisti-tocco', `${cosa} ${new Date().toLocaleTimeString('it-IT')}`)
  await pausa(500)
  ricaricaWidget()
}

// tasti in basso (Home / Ordini / Container / Arrivi) e riquadri della Home: si torna sempre alla lista della pagina
export const CambiaPagina = AppIntentManager.register({
  name: 'CambiaPagina',
  protocol: AppIntentProtocol.AppIntent,
  perform: async ({ pagina }: { pagina: string }) => {
    salvaPagina(pagina); salvaArticolo(''); salvaAperto(''); salvaDa(0)
    await fine(pagina)
  },
})

// pagina Container: schede Oggi / In viaggio / Spostati (torna alla lista)
export const CambiaScheda = AppIntentManager.register({
  name: 'CambiaScheda',
  protocol: AppIntentProtocol.AppIntent,
  perform: async ({ scheda }: { scheda: string }) => {
    salvaScheda(scheda); salvaAperto('')
    await fine(scheda)
  },
})

// pagina Container: apre la scheda di un container ('' = torna alla lista); serve anche per ↑ ↓
export const ApriContainer = AppIntentManager.register({
  name: 'ApriContainer',
  protocol: AppIntentProtocol.AppIntent,
  perform: async ({ id }: { id: string }) => {
    salvaAperto(id || '')
    await fine(id || 'lista')
  },
})

// pagina Ordini: 7 / 14 / 30 giorni
export const CambiaGiorni = AppIntentManager.register({
  name: 'CambiaGiorni',
  protocol: AppIntentProtocol.AppIntent,
  perform: async ({ giorni }: { giorni: string }) => {
    salvaGiorni(Number(giorni)); salvaDa(0)
    await fine(giorni + 'gg')
  },
})

// apre la scheda di un articolo, anche dalla Home ('' = torna alla lista degli Ordini)
export const ApriArticolo = AppIntentManager.register({
  name: 'ApriArticolo',
  protocol: AppIntentProtocol.AppIntent,
  perform: async ({ codice }: { codice: string }) => {
    salvaPagina('o'); salvaArticolo(codice || '')
    await fine(codice || 'lista')
  },
})

// liste lunghe: righe prima e dopo
export const Scorri = AppIntentManager.register({
  name: 'Scorri',
  protocol: AppIntentProtocol.AppIntent,
  perform: async ({ da }: { da: string }) => {
    salvaDa(Number(da))
    await fine('da ' + da)
  },
})

// pagina Arrivi: In ritardo / 14 giorni / Più avanti
export const CambiaArrivi = AppIntentManager.register({
  name: 'CambiaArrivi',
  protocol: AppIntentProtocol.AppIntent,
  perform: async ({ scheda }: { scheda: string }) => {
    salvaSchedaArrivi(scheda); salvaDa(0)
    await fine(scheda)
  },
})

// pagina Ordini: Tutti / Materie prime / Imballi
export const CambiaGruppo = AppIntentManager.register({
  name: 'CambiaGruppo',
  protocol: AppIntentProtocol.AppIntent,
  perform: async ({ gruppo }: { gruppo: string }) => {
    salvaGruppo(gruppo); salvaDa(0)
    await fine(gruppo)
  },
})

// pagina Analisi: Consumi / Budget / Scadenze (anche dalla Home)
export const CambiaAnalisi = AppIntentManager.register({
  name: 'CambiaAnalisi',
  protocol: AppIntentProtocol.AppIntent,
  perform: async ({ scheda }: { scheda: string }) => {
    salvaPagina('n'); salvaAnalisi(scheda)
    await fine(scheda)
  },
})
