// Logs del formulario de contacto. Sin esto el formulario falla en silencio:
// el visitante ve un error genérico y nadie se entera. En Netlify salen por los
// Function logs.
//
// Los errores de SMTP pueden traer la dirección del visitante (rebotes,
// "recipient rejected"): se loguean con correos y URLs enmascarados. Los de las
// otras etapas pueden repetir el VALOR de una variable (Upstash cita la URL
// recibida) o texto del visitante (JSON.parse): esos llevan un mensaje fijo.
const SAFE_MESSAGE = "detalle omitido (puede traer datos del visitante o de configuración)";
const URL_RE = /\b[a-z][a-z0-9+.-]*:\/\/[^\s"'<>]+/gi;
// Parte local: cualquier carácter válido de una dirección (incluye ' + ! # …).
const EMAIL_RE = /[^\s<>"(),;:@[\]\\]+@[\w-]+(?:\.[\w-]+)+/g;

export type ContactStage = "parse" | "ratelimit" | "aviso" | "confirmacion" | "smtp";

const STAGES_WITH_MESSAGE: ContactStage[] = ["aviso", "confirmacion", "smtp"];

export function maskEmails(text: string): string {
  return text.replace(URL_RE, "<url>").replace(EMAIL_RE, "<email>");
}

export function failureDetails(stage: ContactStage, err: unknown) {
  const error = err instanceof Error ? err : new Error(String(err));
  return {
    stage,
    name: error.name,
    code: (err as { code?: unknown } | null)?.code,
    cause: (error.cause as { code?: unknown } | undefined)?.code, // la causa real de `fetch failed`
    message: STAGES_WITH_MESSAGE.includes(stage) ? maskEmails(error.message) : SAFE_MESSAGE,
  };
}

// `stage` dice DÓNDE se rompió: la diferencia entre "el SMTP está caído" y
// "hay un bug".
export function logContactFailure(stage: ContactStage, err: unknown): void {
  console.error("[contact] fallo el envío", failureDetails(stage, err));
}

export function logIncompleteConfig(missing: string[]): void {
  console.error("[contact] configuración incompleta", { faltan: missing });
}
