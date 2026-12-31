// Entry point only: present the app with the native color scheme,
// show a fallback screen if presenting itself fails, then exit.
// Feature code lives in app/ (调度), ui/, services/, domain/, platform/;
// the WebView page is bundled into web-ui.ts from web/ + shell.html.

import { EnvironmentValuesReader, Navigation, Script } from 'scripting'
import { App } from './app/App'
import { StartupErrorView } from './ui/StartupErrorView'

async function main() {
  try {
    await Navigation.present({
      element: <EnvironmentValuesReader keys={['colorScheme']}>
        {(env: { colorScheme: string }) => <App scheme={env.colorScheme} />}
      </EnvironmentValuesReader>,
      modalPresentationStyle: 'fullScreen',
    })
  } catch (error) {
    console.error('MANGE startup:', String(error))
    await Navigation.present({
      element: <StartupErrorView
        message={String(error)}
        onExit={() => Script.exit()} />,
    })
  } finally { Script.exit() }
}
main()
