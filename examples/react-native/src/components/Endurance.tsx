import { Button } from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { Text } from "@/components/Themed"

export default function Endurance({ onClose }: { onClose: () => void }) {
  return (
    <SafeAreaView>
      <Text>Endurance</Text>
      <Button title="Close" onPress={onClose} />
    </SafeAreaView>
  )
}
