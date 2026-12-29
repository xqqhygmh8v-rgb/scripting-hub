import { Navigation, Script } from 'scripting'
import App from './app'
import { finishContentSyncBeforeExit } from './lib/sync-coordinator'

async function run() {
  try {
    await Navigation.present({ element: <App />, modalPresentationStyle: 'fullScreen' })
  } finally {
    await finishContentSyncBeforeExit()
    Script.exit()
  }
}
void run()
