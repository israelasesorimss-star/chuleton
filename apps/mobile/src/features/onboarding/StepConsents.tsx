// ============================================================
// Paso · Consentimientos — va ANTES de pedir cualquier dato de salud.
// LFPDPPP: los datos de salud son sensibles y requieren consentimiento
// expreso (CLAUDE.md §5.1, D-09). Sin privacidad, términos y datos de
// salud no se puede continuar; marketing es opcional.
// Los textos los redacta un abogado: aquí solo hay marcadores.
// ============================================================
import { Text, View } from "react-native";
import { useTheme } from "../../theme";
import { OptionButton } from "../../components/OptionButton";
import { useDraft, usePatchDraft, type OnboardingDraft } from "./draft";
import type { FieldErrors } from "./validation";
import { GroupError, StepHeader } from "./StepHeader";

type ConsentKey = keyof OnboardingDraft["consents"];

const ITEMS: { key: ConsentKey; title: string; required: boolean }[] = [
  { key: "privacidad", title: "Acepto el Aviso de privacidad", required: true },
  { key: "terminos", title: "Acepto los Términos y condiciones", required: true },
  { key: "datos_salud", title: "Autorizo el uso de mis datos de salud para calcular y ajustar mi plan", required: true },
  { key: "marketing", title: "Quiero recibir promociones y novedades", required: false },
];

export function StepConsents({ errors }: { errors: FieldErrors }) {
  const { color, font, space } = useTheme();
  const d = useDraft();
  const patch = usePatchDraft();
  const toggle = (key: ConsentKey) => patch({ consents: { ...d.consents, [key]: !d.consents[key] } });

  return (
    <View style={{ gap: space[3] }}>
      <StepHeader title="Tu privacidad" subtitle="Antes de preguntarte por tu salud, necesitamos tu permiso." />
      <Text style={{ color: color.textMuted, fontSize: font.size.sm }}>[TEXTO LEGAL PENDIENTE: resumen del aviso de privacidad y enlaces a los textos completos]</Text>
      {ITEMS.map((it) => (
        <OptionButton
          key={it.key}
          kind="checkbox"
          title={it.title}
          detail={it.required ? "Obligatorio · [TEXTO LEGAL PENDIENTE]" : "Opcional"}
          selected={d.consents[it.key]}
          onPress={() => toggle(it.key)}
        />
      ))}
      <GroupError message={errors.consents} />
    </View>
  );
}
