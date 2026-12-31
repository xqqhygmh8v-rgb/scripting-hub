// UI (legacy path): login form rendering only. Restore/sign-in flow
// lives in app/use-profile-controller; credentials stay in login service.

import { Button, Divider, GeometryReader, HStack, Image, Rectangle, ScrollView, Text, TextField, VStack } from "scripting"

export type ProfileViewProps = {
  account: string
  password: string
  loggedIn: boolean
  pending: boolean
  error: string
  canSignIn: boolean
  setAccount: (value: string) => void
  setPassword: (value: string) => void
  submit: () => void
  dismissKeyboard: () => void
  onInteraction: () => void
}

export function ProfileView({
  account, password, loggedIn, pending, error, canSignIn,
  setAccount, setPassword, submit, dismissKeyboard, onInteraction,
}: ProfileViewProps) {
  const fields = [
    { title: "账号", icon: "person", value: account, onChanged: setAccount },
    { title: "密码", icon: "key", value: password, onChanged: setPassword },
  ]

  return (
    <GeometryReader>
      {({ size }: any) => (
        <ScrollView
          scrollDismissesKeyboard="immediately"
          scrollBounceBehavior="always"
          onScrollPhaseChange={(_: any, phase: any) => {
            if (phase !== "interacting") return
            onInteraction()
            dismissKeyboard()
          }}
        >
          <VStack
            padding={{ horizontal: 24, top: 32, bottom: 80 }}
            frame={{ maxWidth: "infinity", minHeight: size.height, alignment: "top" }}
            background={<Rectangle fill="clear" contentShape="rect" onTapGesture={dismissKeyboard} accessibilityHidden />}
          >
            <VStack spacing={22} frame={{ maxWidth: 400 }}>
              <VStack spacing={12}>
                <Image systemName="book.fill"
                  font={27}
                  foregroundStyle="white"
                  frame={{ width: 60, height: 60 }}
                  background={{ style: "systemBlue", shape: { type: "rect", cornerRadius: 18 } }}
                  accessibilityHidden
                />
                <Text font="title2" fontWeight="semibold">登录爱漫画</Text>
              </VStack>
              <VStack spacing={0}
                background={{ style: "secondarySystemBackground", shape: { type: "rect", cornerRadius: 18 } }}
              >
                {fields.map(({ title, icon, value, onChanged }, index) => (
                  <VStack key={title} spacing={0}>
                    {index > 0 ? <Divider padding={{ leading: 48, trailing: 16 }} /> : null}
                    <HStack spacing={12} padding={{ horizontal: 16 }} frame={{ minHeight: 54 }}>
                      <Image systemName={icon} foregroundStyle="secondaryLabel"
                        frame={{ width: 20 }} accessibilityHidden />
                      <TextField title={title} value={value} onChanged={onChanged}
                        keyboardType="default"
                        textInputAutocapitalization="never"
                        autocorrectionDisabled
                        textFieldStyle="plain"
                        disabled={pending}
                        onFocus={onInteraction}
                        onSubmit={dismissKeyboard}
                        submitLabel="done"
                      />
                    </HStack>
                  </VStack>
                ))}
              </VStack>
              <VStack spacing={8}>
                <Button disabled={!canSignIn} buttonStyle="plain" action={submit}>
                  <Text fontWeight="semibold"
                    frame={{ maxWidth: "infinity", minHeight: 48 }}
                    foregroundStyle={canSignIn ? "white" : "secondaryLabel"}
                    background={{ style: canSignIn ? "systemBlue" : "tertiarySystemFill", shape: { type: "rect", cornerRadius: 14 } }}
                  >
                    {pending ? "登录中…" : loggedIn ? "重新登录" : "登录"}
                  </Text>
                </Button>
                {error ? <Text font="footnote" foregroundStyle="systemRed">{error}</Text> :
                  loggedIn ? <Text font="footnote" foregroundStyle="secondaryLabel">已保存登录信息</Text> : null}
              </VStack>
            </VStack>
          </VStack>
        </ScrollView>
      )}
    </GeometryReader>
  )
}
