// Pruebas de la lógica pura del formulario de contacto.
// Corren con el runner nativo de Node (`npm test`), sin dependencias: Node ≥ 23.6
// importa los .ts quitando los tipos.
import { test } from "node:test";
import assert from "node:assert/strict";

import { readContactConfig, isHealthAuthorized } from "./config.ts";
import { failureDetails } from "./log.ts";
import { withDeadline } from "./deadline.ts";

const ENV_COMPLETO = {
  SMTP_HOST: "smtp.example.com",
  SMTP_USER: "envios@example.com",
  SMTP_PASS: "secreto",
  CONTACT_INBOX: "buzon@example.com",
  UPSTASH_REDIS_REST_URL: "https://redis.example.com",
  UPSTASH_REDIS_REST_TOKEN: "token-redis",
};

test("config: sin variables informa los nombres de todas las obligatorias", () => {
  const r = readContactConfig({});
  assert.equal(r.ok, false);
  assert.deepEqual(r.missing, [
    "SMTP_HOST",
    "SMTP_USER",
    "SMTP_PASS",
    "CONTACT_INBOX",
    "UPSTASH_REDIS_REST_URL",
    "UPSTASH_REDIS_REST_TOKEN",
  ]);
});

test("config: sin CONTACT_INBOX falla (no hay destino por defecto)", () => {
  const { CONTACT_INBOX, ...resto } = ENV_COMPLETO;
  const r = readContactConfig(resto);
  assert.equal(r.ok, false);
  assert.deepEqual(r.missing, ["CONTACT_INBOX"]);
});

test("config: una variable vacía o con espacios cuenta como faltante", () => {
  const r = readContactConfig({ ...ENV_COMPLETO, SMTP_PASS: "   " });
  assert.equal(r.ok, false);
  assert.deepEqual(r.missing, ["SMTP_PASS"]);
});

test("config: nunca devuelve valores de las variables, solo nombres", () => {
  const r = readContactConfig({ ...ENV_COMPLETO, SMTP_HOST: "" });
  assert.equal(JSON.stringify(r).includes("secreto"), false);
});

test("config: completa → destino, remitente por defecto y puerto 465 seguro", () => {
  const r = readContactConfig(ENV_COMPLETO);
  assert.equal(r.ok, true);
  assert.equal(r.config.inbox, "buzon@example.com");
  assert.equal(r.config.from, "NoaTechSolutions <envios@example.com>");
  assert.deepEqual(r.config.smtp, {
    host: "smtp.example.com",
    port: 465,
    secure: true,
    user: "envios@example.com",
    pass: "secreto",
  });
  assert.deepEqual(r.config.redis, { url: "https://redis.example.com", token: "token-redis" });
});

test("config: MAIL_FROM reemplaza al remitente y 587 no es SSL implícito", () => {
  const r = readContactConfig({ ...ENV_COMPLETO, MAIL_FROM: "Equipo <otro@example.com>", SMTP_PORT: "587" });
  assert.equal(r.ok, true);
  assert.equal(r.config.from, "Equipo <otro@example.com>");
  assert.equal(r.config.smtp.port, 587);
  assert.equal(r.config.smtp.secure, false);
});

test("config: SMTP_PORT presente pero vacío es un error, no un cambio silencioso de puerto", () => {
  for (const vacio of ["", "  "]) {
    const r = readContactConfig({ ...ENV_COMPLETO, SMTP_PORT: vacio });
    assert.equal(r.ok, false);
    assert.deepEqual(r.missing, ["SMTP_PORT"]);
  }
});

test("config: SMTP_PORT inválido se informa como problema", () => {
  const r = readContactConfig({ ...ENV_COMPLETO, SMTP_PORT: "abc" });
  assert.equal(r.ok, false);
  assert.deepEqual(r.missing, ["SMTP_PORT"]);
});

test("salud: sin token configurado nunca autoriza", () => {
  assert.equal(isHealthAuthorized(undefined, "x"), false);
  assert.equal(isHealthAuthorized("", ""), false);
  assert.equal(isHealthAuthorized("  ", "  "), false);
});

test("salud: el token guardado no se recorta (debe coincidir byte a byte)", () => {
  assert.equal(isHealthAuthorized(" t0ken ", "t0ken"), false);
  assert.equal(isHealthAuthorized(" t0ken ", " t0ken "), true);
});

test("salud: autoriza solo el token exacto", () => {
  assert.equal(isHealthAuthorized("t0ken", "t0ken"), true);
  assert.equal(isHealthAuthorized("t0ken", "t0ke"), false);
  assert.equal(isHealthAuthorized("t0ken", "T0KEN"), false);
  assert.equal(isHealthAuthorized("t0ken", null), false);
});

test("plazo: devuelve el resultado si llega a tiempo", async () => {
  assert.equal(await withDeadline(Promise.resolve("ok"), 50, "aviso"), "ok");
});

test("plazo: corta con ETIMEDOUT si no llega a tiempo", async () => {
  const lenta = new Promise((ok) => setTimeout(() => ok("tarde"), 200));
  await assert.rejects(withDeadline(lenta, 20, "aviso"), (err) => {
    assert.equal(err.code, "ETIMEDOUT");
    assert.match(err.message, /aviso/);
    return true;
  });
});

test("plazo: con 0 ms o menos corta enseguida", async () => {
  await assert.rejects(withDeadline(new Promise(() => {}), 0, "confirmacion"), { code: "ETIMEDOUT" });
  await assert.rejects(withDeadline(Promise.resolve("ok"), 0, "confirmacion"), { code: "ETIMEDOUT" });
});

test("log: ninguna etapa loguea el mensaje crudo del error", () => {
  const casos = [
    ["aviso", Object.assign(new Error("Message failed: 550 rejected subject: Nuevo contacto: Alicia Example <alicia@example.com>"), { code: "EMESSAGE", responseCode: 550, command: "DATA" })],
    ["confirmacion", Object.assign(new Error("Invalid login: 535 5.7.8 user envios@example.com"), { code: "EAUTH", responseCode: 535, command: "AUTH PLAIN" })],
    ["smtp", new Error("Greeting never received from smtp.example.com")],
    ["ratelimit", new Error('invalid URL. Received: ""fixture-invalid". ')],
    ["parse", new SyntaxError('Unexpected token in JSON at "hola soy un visitante"')],
  ];
  for (const [stage, err] of casos) {
    const d = failureDetails(stage, err);
    const texto = JSON.stringify(d);
    for (const secreto of ["Alicia", "alicia@", "envios@", "fixture-invalid", "hola soy", "smtp.example.com"]) {
      assert.equal(texto.includes(secreto), false, `${stage}: ${secreto}`);
    }
    assert.equal(d.stage, stage);
    assert.equal(d.name, err.name);
    assert.equal(typeof d.message, "string");
    assert.ok(d.message.trim());
  }
});

test("log: en SMTP quedan el código de respuesta y el comando (el diagnóstico útil)", () => {
  const err = Object.assign(new Error("Invalid login: 535 5.7.8 ..."), { code: "EAUTH", responseCode: 535, command: "AUTH PLAIN" });
  const d = failureDetails("aviso", err);
  assert.equal(d.code, "EAUTH");
  assert.equal(d.responseCode, 535);
  assert.equal(d.command, "AUTH PLAIN");
  const fetchFallo = Object.assign(new TypeError("fetch failed"), { cause: { code: "ENOTFOUND" } });
  assert.equal(failureDetails("ratelimit", fetchFallo).cause, "ENOTFOUND");
  assert.equal(failureDetails("aviso", "texto suelto").name, "Error");
});
