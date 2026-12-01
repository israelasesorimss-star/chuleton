// Campo de texto con etiqueta, ayuda y error (todo desde tokens).
import { Text, TextInput, View, type TextInputProps } from "react-native";
import { useTheme } from "../theme";

interface Props extends Pick<TextInputProps, "keyboardType" | "inputMode" | "placeholder" | "maxLength" | "autoCapitalize" | "multiline"> {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  help?: string;
  error?: string;
  /** Números grandes (estatura, peso): estilo del prototipo "Datos corporales". */
  big?: boolean;
}

export function TextField({ label, value, onChangeText, help, error, big = false, ...input }: Props) {
  const { color, font, space, radius, touch } = useTheme();
  return (
    <View style={{ gap: space[2], flex: 1 }}>
      <Text style={{ color: color.textMuted, fontSize: font.size.sm }}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        accessibilityHint={error ?? help}
        value={value}
        onChangeText={onChangeText}
        placeholderTextColor={color.textMuted}
        style={{
          minHeight: big ? touch.minTarget + space[3] : touch.minTarget, borderRadius: radius.card,
          borderWidth: 1, borderColor: error ? color.danger : color.border, backgroundColor: color.surface,
          color: color.text, fontSize: big ? font.size.xl : font.size.md, fontWeight: big ? "600" : "400",
          paddingHorizontal: space[4], paddingVertical: input.multiline ? space[3] : 0,
        }}
        {...input}
      />
      {help && !error ? <Text style={{ color: color.textMuted, fontSize: font.size.xs }}>{help}</Text> : null}
      {error ? <Text style={{ color: color.danger, fontSize: font.size.sm }}>{error}</Text> : null}
    </View>
  );
}
