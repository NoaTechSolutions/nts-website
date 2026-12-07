import { NextRequest, NextResponse } from "next/server";
import { Redis } from "@upstash/redis";

import { isHealthAuthorized, readContactConfig } from "@/lib/contact/config";
import { withDeadline } from "@/lib/contact/deadline";
import { logContactFailure, logIncompleteConfig } from "@/lib/contact/log";
import { createTransport } from "@/lib/contact/transport";

// Chequeo de salud del formulario, para el monitor diario
// (.github/workflows/monitor-formulario.yml). Verifica la configuración, que
// Upstash acepte una escritura y que el SMTP acepte el login, SIN enviar correo. Protegido por la cabecera
// `x-health-token` (= CONTACT_HEALTH_TOKEN); sin token válido responde 404.
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };
// La clave del chequeo expira sola: no se acumula nada en la base.
const HEALTH_KEY_TTL_S = 60 * 60 * 24 * 7;
const HEALTH_BUDGET_MS = 9000;

export async function GET(req: NextRequest) {
  if (!isHealthAuthorized(process.env.CONTACT_HEALTH_TOKEN, req.headers.get("x-health-token"))) {
    return new NextResponse(null, { status: 404, headers: NO_STORE });
  }

  const result = readContactConfig(process.env);
  if (!result.ok) {
    logIncompleteConfig(result.missing);
    return NextResponse.json({ ok: false, stage: "config" }, { status: 503, headers: NO_STORE });
  }

  // Upstash: una ESCRITURA diaria (SET con expiración). Si Upstash no responde,
  // cada envío da 500 aunque el SMTP esté bien. Además mantiene viva la base
  // gratuita, que Upstash archiva tras días sin uso (así se cayó el formulario
  // en 2026). Es una escritura y no un PING porque, según informes públicos, el
  // PING no cuenta como actividad; Upstash no documenta qué cuenta.
  // Presupuesto compartido de 9 s (bajo los 10 s de la función): Upstash hasta
  // 3 s y el SMTP usa el resto. Acá cortar la espera está bien: es un chequeo.
  const startedAt = Date.now();
  try {
    const { url, token } = result.config.redis;
    await withDeadline(
      new Redis({ url, token }).set("contact:health", new Date().toISOString(), { ex: HEALTH_KEY_TTL_S }),
      3000,
      "redis",
    );
  } catch (err) {
    logContactFailure("redis", err);
    return NextResponse.json({ ok: false, stage: "redis" }, { status: 503, headers: NO_STORE });
  }

  try {
    const remaining = HEALTH_BUDGET_MS - (Date.now() - startedAt);
    await withDeadline(createTransport(result.config).verify(), remaining, "smtp");
    return NextResponse.json({ ok: true }, { status: 200, headers: NO_STORE });
  } catch (err) {
    logContactFailure("smtp", err);
    return NextResponse.json({ ok: false, stage: "smtp" }, { status: 503, headers: NO_STORE });
  }
}
