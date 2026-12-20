'use client'

import { AppShell } from './components/AppShell'
import { DrillDownScreen } from './screens/DrillDownScreen'
import { EntryScreen } from './screens/EntryScreen'
import { FloorPlanScreen } from './screens/FloorPlanScreen'
import { RegistrationScreen } from './screens/RegistrationScreen'
import { ShaadiProvider, useShaadi } from './state/ShaadiContext'

function CurrentScreen() {
  const { state } = useShaadi()
  switch (state.screen) {
    case 'registration':
      return <RegistrationScreen />
    case 'floor':
      return <FloorPlanScreen />
    case 'drilldown':
      return <DrillDownScreen />
    default:
      return <EntryScreen />
  }
}

export default function App() {
  return (
    <ShaadiProvider>
      <AppShell>
        <CurrentScreen />
      </AppShell>
    </ShaadiProvider>
  )
}
