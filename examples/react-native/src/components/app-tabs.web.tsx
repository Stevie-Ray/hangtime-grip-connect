import { Tabs, TabList, TabTrigger, TabSlot, TabTriggerSlotProps, TabListProps } from "expo-router/ui"
import type { ComponentProps } from "react"
import { Pressable, StyleSheet, useWindowDimensions } from "react-native"

import { MaxContentWidth, Spacing } from "@/constants/theme"

import { ThemedText } from "./themed-text"
import { ThemedView } from "./themed-view"

export default function AppTabs() {
  return (
    <Tabs>
      <TabList asChild>
        <CustomTabList>
          <TabTrigger name="home" href="/" asChild>
            <TabButton>Home</TabButton>
          </TabTrigger>
          <TabTrigger name="history" href="/history" asChild>
            <TabButton>Training history</TabButton>
          </TabTrigger>
          <TabTrigger name="settings" href="/settings" asChild>
            <TabButton>Settings</TabButton>
          </TabTrigger>
        </CustomTabList>
      </TabList>
      <TabSlot style={{ flex: 1, minHeight: 0 }} />
    </Tabs>
  )
}

type TabButtonProps = Omit<TabTriggerSlotProps, "ref"> & Pick<ComponentProps<typeof Pressable>, "ref">

export function TabButton({ children, isFocused, ...props }: TabButtonProps) {
  return (
    <Pressable {...props} style={({ pressed }) => pressed && styles.pressed}>
      <ThemedView type={isFocused ? "backgroundSelected" : "backgroundElement"} style={styles.tabButtonView}>
        <ThemedText type="small" themeColor={isFocused ? "text" : "textSecondary"}>
          {children}
        </ThemedText>
      </ThemedView>
    </Pressable>
  )
}

export function CustomTabList(props: TabListProps) {
  const { width } = useWindowDimensions()

  return (
    <ThemedView {...props} style={styles.tabListContainer}>
      <ThemedView type="backgroundElement" style={styles.innerContainer}>
        {width >= 520 && (
          <ThemedText type="smallBold" style={styles.brandText}>
            Grip Connect
          </ThemedText>
        )}
        {props.children}
      </ThemedView>
    </ThemedView>
  )
}

const styles = StyleSheet.create({
  tabListContainer: {
    width: "100%",
    padding: Spacing.two,
    justifyContent: "center",
    alignItems: "center",
    flexDirection: "row",
  },
  innerContainer: {
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    justifyContent: "center",
    borderRadius: Spacing.five,
    flexDirection: "row",
    alignItems: "center",
    flexGrow: 1,
    gap: Spacing.two,
    maxWidth: MaxContentWidth,
  },
  brandText: {
    marginRight: "auto",
  },
  pressed: {
    opacity: 0.7,
  },
  tabButtonView: {
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.two,
    borderRadius: Spacing.three,
  },
})
