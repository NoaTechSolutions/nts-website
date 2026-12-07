// Configuración del formulario de contacto, leída de variables de entorno.
// Vive fuera del handler para poder probarla sin Next (ver contact.test.mjs).
//
// Este repo es PÚBLICO: ninguna dirección real se escribe en el código. El
// destino (CONTACT_INBOX) y la cuenta que envía (SMTP_USER) se cargan en el
// panel de Netlify. No hay destino por defecto a propósito: un default que
// apunta a un buzón muerto manda los mensajes al vacío sin que nadie se entere
// (así se perdió el formulario cuando se apagó el correo de SiteGround).
import { timingSafeEqual } from "node:crypto";

export const REQUIRED_ENV = [
  "SMTP_HOST",
  "SMTP_USER",
  "SMTP_PASS",
  "CONTACT_INBOX",
  "UPSTASH_REDIS_REST_URL",
  "UPSTASH_REDIS_REST_TOKEN",
];

export type ContactEnv = Record<string, string | undefined>;

export type ContactConfig = {
  smtp: { host: string; port: number; secure: boolean; user: string; pass: string };
  redis: { url: string; token: string };
  inbox: string;
  from: string;
};

// `missing` lleva solo NOMBRES de variables (faltantes o inválidas), nunca
// valores: se escribe tal cual en los logs.
export type ConfigResult =
  | { ok: true; config: ContactConfig }
  | { ok: false; missing: string[] };

function value(env: ContactEnv, name: string): string {
  return env[name]?.trim() ?? "";
}

export function readContactConfig(env: ContactEnv): ConfigResult {
  const missing = REQUIRED_ENV.filter((name) => value(env, name) === "");

  // Puerto 465 = SSL implícito (secure), 587 = STARTTLS.
  // Ausente → 465. Presente pero vacía → error: antes eso terminaba en el
  // puerto por defecto de nodemailer (587) sin aviso.
  const port = env.SMTP_PORT === undefined ? 465 : Number(value(env, "SMTP_PORT") || NaN);
  if (!Number.isInteger(port) || port <= 0 || port > 65535) missing.push("SMTP_PORT");

  if (missing.length > 0) return { ok: false, missing };

  const user = value(env, "SMTP_USER");
  return {
    ok: true,
    config: {
      smtp: {
        host: value(env, "SMTP_HOST"),
        port,
        secure: port === 465,
        user,
        // La contraseña no se recorta: podría tener espacios a propósito.
        pass: env.SMTP_PASS as string,
      },
      redis: {
        url: value(env, "UPSTASH_REDIS_REST_URL"),
        token: value(env, "UPSTASH_REDIS_REST_TOKEN"),
      },
      inbox: value(env, "CONTACT_INBOX"),
      // Gmail exige que el remitente sea la cuenta autenticada (o un alias
      // verificado de ella): por eso el default es SMTP_USER.
      from: value(env, "MAIL_FROM") || `NoaTechSolutions <${user}>`,
    },
  };
}

// Chequeo de salud: solo responde a quien trae el token exacto. Sin token
// configurado el endpoint no existe para nadie (404).
export function isHealthAuthorized(
  expected: string | undefined,
  provided: string | null | undefined,
): boolean {
  // Un token vacío o solo de espacios no cuenta como configurado. Si está
  // configurado, se compara EXACTO (sin recortar): debe coincidir byte a byte.
  if (expected == null || expected.trim() === "" || provided == null) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(provided);
  return a.length === b.length && timingSafeEqual(a, b);
}
