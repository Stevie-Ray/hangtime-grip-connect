import { DarkTheme, DefaultTheme, ThemeProvider } from "expo-router"
import { useColorScheme } from "react-native"

import { SettingsProvider } from "@/components/SettingContext"
import AppTabs from "@/components/app-tabs"

export default function TabLayout() {
  const colorScheme = useColorScheme()
  return (
    <ThemeProvider value={colorScheme === "dark" ? DarkTheme : DefaultTheme}>
      <SettingsProvider>
        <AppTabs />
      </SettingsProvider>
    </ThemeProvider>
  )
}
