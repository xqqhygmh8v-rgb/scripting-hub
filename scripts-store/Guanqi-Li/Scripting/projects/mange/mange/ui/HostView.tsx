// UI only: native chrome around the WebView (navigation stack,
// toolbar, startup status). It renders the state it is given and
// reports exit / minimize / retry intent via callbacks.

import {
  Button, NavigationStack, Text, VStack, WebView,
} from 'scripting'
import type { Screen } from '../domain/types'
import type { WebController } from '../platform/runtime'

export type HostViewProps = {
  scheme: string
  screen: Screen
  status: string | null
  controller: WebController
  canMinimize: boolean
  onExit: () => void
  onMinimize: () => void
  onRetry: () => void
}

export function HostView(props: HostViewProps) {
  const surface = props.scheme === 'dark' ? '#000000' : '#F2F2F7'
  const reading = props.screen === 'reader'
  const toolbar = {
    cancellationAction: <Button title="退出" systemImage="xmark" action={props.onExit} />,
    primaryAction: props.canMinimize ? <Button title="最小化"
      systemImage="arrow.down.right.and.arrow.up.left"
      action={props.onMinimize} /> : undefined
  }
  return <NavigationStack background={{ style: reading ? '#000000' : surface, shape: 'rect' }} statusBarHidden={reading}
    persistentSystemOverlays={reading ? 'hidden' : 'visible'}
    toolbarBackground={{ style: surface, bars: ['navigationBar'] }}
    toolbarBackgroundVisibility={{ visibility: 'visible', bars: ['navigationBar'] }}>
    <VStack spacing={0} background={{ style: surface, shape: 'rect' }} navigationTitle="MANGE"
      navigationBarTitleDisplayMode="inline" toolbar={toolbar}
      toolbarVisibility={{ visibility: reading ? 'hidden' : 'visible', bars: ['navigationBar'] }}
      toolbarBackground={{ style: surface, bars: ['navigationBar'] }}
      toolbarBackgroundVisibility={{ visibility: 'visible', bars: ['navigationBar'] }}
      ignoresSafeArea={reading}>
      <WebView controller={props.controller} background={reading ? '#000000' : surface}
        frame={{ maxWidth: 'infinity', maxHeight: 'infinity' }} />
      {props.status !== '' ? <VStack padding={16}>
        <Text>{props.status ?? '正在启动 MANGE…'}</Text>
        {props.status ? <Button title="重试启动" action={props.onRetry} /> : null}
      </VStack> : null}
    </VStack>
  </NavigationStack>
}
