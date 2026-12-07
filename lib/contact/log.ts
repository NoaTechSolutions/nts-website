// Logs del formulario de contacto. Sin esto el formulario falla en silencio:
// el visitante ve un error genérico y nadie se entera. En Netlify salen por los
// Function logs.
//
// Nunca se loguea el mensaje crudo de un error: un rechazo SMTP puede citar el
// asunto (con el nombre del visitante) o su dirección, Upstash cita el VALOR de
// la variable recibida y JSON.parse cita texto del visitante. Ningún
// enmascarado cubre todo eso. El diagnóstico útil está en los campos
// estructurados: `code` (EAUTH, ETIMEDOUT…), `responseCode` (535 = login
// rechazado, 550 = mensaje rechazado), `command` y la causa de `fetch failed`.
const SAFE_MESSAGE = "detalle omitido (puede traer datos del visitante o de configuración)";

export type ContactStage = "parse" | "ratelimit" | "aviso" | "confirmacion" | "smtp" | "redis";

export function failureDetails(stage: ContactStage, err: unknown) {
  const error = err instanceof Error ? err : new Error(String(err));
  const fields = err as { code?: unknown; responseCode?: unknown; command?: unknown } | null;
  return {
    stage,
    name: error.name,
    code: fields?.code,
    responseCode: fields?.responseCode,
    command: fields?.command,
    cause: (error.cause as { code?: unknown } | undefined)?.code, // la causa real de `fetch failed`
    message: SAFE_MESSAGE,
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
