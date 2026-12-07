import { NextRequest, NextResponse } from "next/server";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { z } from "zod";

import { readContactConfig } from "@/lib/contact/config";
import { logContactFailure, logIncompleteConfig, type ContactStage } from "@/lib/contact/log";
import { createTransport } from "@/lib/contact/transport";

const contactSchema = z.object({
  nombre: z.string().min(2, "El nombre debe tener al menos 2 caracteres"),
  email: z.string().email("Email inválido"),
  mensaje: z.string().min(10, "El mensaje debe tener al menos 10 caracteres"),
  _honeypot: z.string().max(0, "Spam detectado"),
  website: z.string().max(0, "Spam detectado").optional().default(""),
});

export type ContactPayload = z.infer<typeof contactSchema>;

export type ContactResponse =
  | { ok: true; message: string }
  | { ok: false; error: string; fields?: Record<string, string> };

const INTERNAL_ERROR = "Error interno del servidor. Intenta más tarde.";


function getRatelimitByIp(redis: Redis) {
  return new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(3, "24h"),
    prefix: "contact:ip",
  });
}

function getRatelimitByEmail(redis: Redis) {
  return new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(2, "24h"),
    prefix: "contact:email",
  });
}

function getClientIp(req: NextRequest): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    req.headers.get("x-real-ip") ??
    "anonymous"
  );
}

export async function POST(req: NextRequest) {
  let stage: ContactStage = "parse";
  try {
    const body = await req.json();

    const parsed = contactSchema.safeParse(body);
    if (!parsed.success) {
      const fields: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0]);
        fields[key] ??= issue.message;
      }
      return NextResponse.json<ContactResponse>(
        { ok: false, error: "Error de validación", fields },
        { status: 400 },
      );
    }

    // La configuración se valida antes de gastar cupo o intentar enviar. Si
    // falta algo, el log dice QUÉ falta (solo nombres) en vez de un 500 mudo.
    const result = readContactConfig(process.env);
    if (!result.ok) {
      logIncompleteConfig(result.missing);
      return NextResponse.json<ContactResponse>(
        { ok: false, error: INTERNAL_ERROR },
        { status: 503 },
      );
    }
    const { config } = result;

    const { nombre, email, mensaje } = parsed.data;
    const ip = getClientIp(req);

    stage = "ratelimit";
    const redis = new Redis({ url: config.redis.url, token: config.redis.token });
    const ipLimit = await getRatelimitByIp(redis).limit(ip);
    if (!ipLimit.success) {
      return NextResponse.json<ContactResponse>(
        { ok: false, error: "Demasiados mensajes. Intenta de nuevo en 24 horas." },
        { status: 429, headers: { "X-RateLimit-Remaining": String(ipLimit.remaining) } },
      );
    }

    const emailLimit = await getRatelimitByEmail(redis).limit(email.toLowerCase());
    if (!emailLimit.success) {
      return NextResponse.json<ContactResponse>(
        { ok: false, error: "Ya recibimos tu mensaje recientemente. Esperá unas horas." },
        { status: 429, headers: { "X-RateLimit-Remaining": String(emailLimit.remaining) } },
      );
    }

    const transport = createTransport(config);
    const { from } = config;

    // El aviso interno es lo que importa: si falla, el mensaje se perdió y el
    // visitante tiene que saberlo (500).
    stage = "aviso";
    await transport.sendMail({
      from,
      to: config.inbox,
      subject: `Nuevo contacto: ${nombre}`,
      replyTo: email,
      text: [
        `Nombre: ${nombre}`,
        `Email: ${email}`,
        "",
        "Mensaje:",
        mensaje,
      ].join("\n"),
    });

    // La confirmación al visitante es cortesía: si falla, el mensaje YA llegó
    // al buzón, así que se loguea y se responde OK (no se le pide que reenvíe).
    stage = "confirmacion";
    try {
      await transport.sendMail({
        from,
        to: email,
        subject: "Recibimos tu mensaje — NoaTechSolutions",
        text: [
          `Hola ${nombre},`,
          "",
          "Recibimos tu mensaje y te responderemos lo antes posible.",
          "",
          "— El equipo de NoaTechSolutions",
        ].join("\n"),
      });
    } catch (err) {
      logContactFailure("confirmacion", err);
    }

    return NextResponse.json<ContactResponse>(
      { ok: true, message: "Mensaje enviado. Revisa tu email para la confirmación." },
      { status: 200 },
    );
  } catch (err) {
    logContactFailure(stage, err);
    return NextResponse.json<ContactResponse>(
      { ok: false, error: INTERNAL_ERROR },
      { status: 500 },
    );
  }
}
