// Conversión de lo que el usuario teclea a número (compartido por onboarding y Hoy).

/** Acepta coma decimal ("95,5"). Vacío, negativos o basura → null. */
export function parseDecimal(text: string): number | null {
  const clean = text.trim().replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(clean)) return null;
  return Number(clean);
}
