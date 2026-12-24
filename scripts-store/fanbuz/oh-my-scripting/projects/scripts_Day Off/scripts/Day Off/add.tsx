import { Button, DatePicker, List, Navigation, NavigationStack, Picker, Section, Text, TextField, useState } from "scripting"
import { setDays, toDate, toKey } from "./days"
import { loadCustomDays, saveCustomDays } from "./store"
import { t } from "./text"

// Sets several days in a row at once, such as a company holiday.
export function AddRangePage({ today }: { today: string }) {
  const dismiss = Navigation.useDismiss()
  const [name, setName] = useState("")
  const [off, setOff] = useState(true)
  const [start, setStart] = useState(today)
  const [end, setEnd] = useState(today)

  function changeStart(date: string) {
    setStart(date)
    if (end < date) setEnd(date)
  }

  function save() {
    saveCustomDays(setDays(loadCustomDays(), start, end, { off, name: name.trim() }))
    dismiss()
  }

  return (
    <NavigationStack>
      <List
        navigationTitle={t.addRange}
        navigationBarTitleDisplayMode="inline"
        toolbar={{
          cancellationAction: <Button title={t.cancel} action={() => dismiss()} />,
          confirmationAction: <Button title={t.save} action={save} />,
        }}
      >
        <Section>
          <Picker title={t.customDays} pickerStyle="segmented" labelsHidden value={off ? "off" : "work"} onChanged={(value: string) => setOff(value === "off")}>
            <Text tag="off">{t.off}</Text>
            <Text tag="work">{t.work}</Text>
          </Picker>
          <DatePicker title={t.start} value={toDate(start).getTime()} displayedComponents={["date"]} onChanged={(time) => changeStart(toKey(new Date(time)))} />
          <DatePicker title={t.end} value={toDate(end).getTime()} startDate={toDate(start).getTime()} displayedComponents={["date"]} onChanged={(time) => setEnd(toKey(new Date(time)))} />
          <TextField title={t.name} prompt={off ? t.offPrompt : t.workPrompt} value={name} onChanged={setName} />
        </Section>
      </List>
    </NavigationStack>
  )
}
