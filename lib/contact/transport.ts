import nodemailer from "nodemailer";

import type { ContactConfig } from "./config";

// Transporte SMTP genérico: no está atado a ningún proveedor. Hoy es Gmail con
// App Password; cambiar de proveedor es cambiar variables en el panel, no
// código. Se instancia por request (serverless, sin estado compartido).
//
// Sin timeouts propios, a propósito: acortarlos puede dar "error" por un
// mensaje que el servidor ya aceptó (p. ej. si tarda en confirmar el DATA), y
// el visitante reenviaría un duplicado. Si el SMTP se cuelga, lo detecta el
// chequeo de salud diario.

export function createTransport(config: ContactConfig) {
  const { host, port, secure, user, pass } = config.smtp;
  return nodemailer.createTransport({ host, port, secure, auth: { user, pass } });
}
