import { SafeAreaView } from "react-native-safe-area-context"
import { BottomTabInset } from "@/constants/theme"
import React, { useState } from "react"
import { useFocusEffect } from "expo-router"
import { getWorkoutHistory } from "@/components/AsyncStorage"
import { FlatList, StyleSheet, Text, View } from "react-native"
import type { SavedWorkout } from "@/types"
import CustomPicker from "@/components/SortPicker"
import { Colors } from "@/constants/Colors"

const OPTIONS = [
  { label: "Ascending by time", value: "ascending" },
  { label: "Descending by time", value: "descending" },
  { label: "Ascending by mode", value: "ascendingM" },
  { label: "By Max right hand", value: "maxRight" },
  { label: "By Max left hand", value: "maxLeft" },
  { label: "By Max both hands", value: "maxBoth" },
] as const

type SortOrder = (typeof OPTIONS)[number]["value"]

export default function History() {
  const [workoutHistory, setWorkoutHistory] = useState<SavedWorkout[]>([])
  const [sortOrder, setSortOrder] = useState<SortOrder>("descending")

  useFocusEffect(
    React.useCallback(() => {
      let active = true
      getWorkoutHistory().then((history) => {
        if (active) setWorkoutHistory(history)
      })
      return () => {
        active = false
      }
    }, []),
  )

  const sortedHistory = [...workoutHistory].sort((a, b) => {
    switch (sortOrder) {
      case "ascendingM":
        return a.mode.localeCompare(b.mode)
      case "maxRight":
        return b.right - a.right
      case "maxLeft":
        return b.left - a.left
      case "maxBoth":
        return b.both - a.both
      case "ascending":
        return Date.parse(a.time) - Date.parse(b.time)
      case "descending":
        return Date.parse(b.time) - Date.parse(a.time)
    }
  })

  const renderItem = ({ item }: { item: SavedWorkout }) => (
    <View style={styles.card}>
      <Text style={styles.text}>{new Date(item.time).toLocaleString()}</Text>
      <Text style={styles.textSecondary}>{item.mode}</Text>
      {item.both ? <Text style={styles.textSecondary}>Both hands: {item.both}</Text> : null}
      {item.left ? <Text style={styles.textSecondary}>Left hand: {item.left}</Text> : null}
      {item.right ? <Text style={styles.textSecondary}>Right hand: {item.right}</Text> : null}
    </View>
  )

  return (
    <SafeAreaView style={styles.container}>
      <CustomPicker title="Sort by:" selectedValue={sortOrder} options={OPTIONS} onValueChange={setSortOrder} />
      <FlatList
        data={sortedHistory}
        renderItem={renderItem}
        keyExtractor={(item) => item.time}
        ListEmptyComponent={() => <Text style={styles.text}>No history</Text>}
      />
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.dark.background,
    padding: 10,
    paddingBottom: BottomTabInset,
  },
  card: {
    backgroundColor: Colors.dark.card,
    borderRadius: 12,
    padding: 16,
    marginBottom: 10,
    alignItems: "center",
  },
  text: {
    fontSize: 18,
    color: Colors.dark.text,
    fontWeight: "bold",
  },
  textSecondary: {
    fontSize: 14,
    color: Colors.dark.text,
  },
})
