// Pruebas del protocolo app ↔ reproductor 3D.
import { describe, expect, it } from "vitest";
import { buildPlayerHtml, commandScript, dataBaseUrl, isModelId, originOf, parseEvent } from "./protocol";

describe("protocolo 3D", () => {
  it("URL pública del bucket", () => {
    expect(dataBaseUrl("https://abc.supabase.co/")).toBe("https://abc.supabase.co/storage/v1/object/public/ejercicios-3d");
    expect(originOf("https://abc.supabase.co/storage/v1/x")).toBe("https://abc.supabase.co");
    expect(originOf("javascript:alert(1)")).toBeNull();
  });

  it("solo acepta ids del catálogo", () => {
    expect(isModelId("dumbbell-goblet-squat")).toBe(true);
    expect(isModelId("../../etc")).toBe(false);
    expect(isModelId("a'); alert(1); ('")).toBe(false);
    expect(isModelId(null)).toBe(false);
  });

  it("el comando inyectado es un literal JSON", () => {
    const js = commandScript({ type: "load", id: "kettlebell-swing", sex: "female", opacity: [1, 0.5] });
    expect(js).toBe('window.chuletonPlayer && window.chuletonPlayer({"type":"load","id":"kettlebell-swing","sex":"female","opacity":[1,0.5]});true;');
  });

  it("eventos válidos se leen; basura se ignora", () => {
    expect(parseEvent('{"type":"ready"}')).toEqual({ type: "ready" });
    expect(parseEvent('{"type":"loaded","frames":120}')).toEqual({ type: "loaded", frames: 120 });
    expect(parseEvent('{"type":"error","reason":"webgl"}')).toEqual({ type: "error", reason: "webgl" });
    expect(parseEvent('{"type":"error","reason":"cualquier cosa"}')).toEqual({ type: "error", reason: "unknown" });
    expect(parseEvent("no es json")).toBeNull();
    expect(parseEvent('{"type":"otro"}')).toBeNull();
  });

  it("el HTML limita la red al origen de Supabase y escapa la configuración", () => {
    const tpl = '<meta content="connect-src __ORIGIN__"><body style="background:__BG__"><script>window.C=__CONFIG__;</script>';
    const html = buildPlayerHtml(tpl, { dataUrl: "https://abc.supabase.co/storage/v1/object/public/ejercicios-3d", accent: "x</script>", background: "negro" });
    expect(html).toContain('connect-src https://abc.supabase.co"');
    expect(html).toContain("background:negro");
    expect(html).not.toContain("x</script>"); // la configuración no puede cerrar el script
    expect(() => buildPlayerHtml(tpl, { dataUrl: "ftp://x", accent: "", background: "" })).toThrow();
  });
});
