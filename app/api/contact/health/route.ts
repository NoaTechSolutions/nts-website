import { NextRequest, NextResponse } from "next/server";

import { isHealthAuthorized, readContactConfig } from "@/lib/contact/config";
import { withDeadline } from "@/lib/contact/deadline";
import { logContactFailure, logIncompleteConfig } from "@/lib/contact/log";
import { createTransport } from "@/lib/contact/transport";

// Chequeo de salud del formulario, para el monitor diario
// (.github/workflows/monitor-formulario.yml). Verifica la configuración y que el
// SMTP acepte el login, SIN enviar correo. Protegido por la cabecera
// `x-health-token` (= CONTACT_HEALTH_TOKEN); sin token válido responde 404.
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(req: NextRequest) {
  if (!isHealthAuthorized(process.env.CONTACT_HEALTH_TOKEN, req.headers.get("x-health-token"))) {
    return new NextResponse(null, { status: 404, headers: NO_STORE });
  }

  const result = readContactConfig(process.env);
  if (!result.ok) {
    logIncompleteConfig(result.missing);
    return NextResponse.json({ ok: false, stage: "config" }, { status: 503, headers: NO_STORE });
  }

  try {
    // Plazo por debajo de los 10 s de la función. Acá cortar la espera está
    // bien: es un chequeo, no un envío.
    await withDeadline(createTransport(result.config).verify(), 8000, "smtp");
    return NextResponse.json({ ok: true }, { status: 200, headers: NO_STORE });
  } catch (err) {
    logContactFailure("smtp", err);
    return NextResponse.json({ ok: false, stage: "smtp" }, { status: 503, headers: NO_STORE });
  }
}
