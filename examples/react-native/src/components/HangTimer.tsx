import { Button } from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { Text } from "@/components/Themed"

export default function HangTimer({ onClose }: { onClose: () => void }) {
  return (
    <SafeAreaView>
      <Text>Hang Timer</Text>
      <Button title="Close" onPress={onClose} />
    </SafeAreaView>
  )
}
