# Deploy runbook — NoaTechSolutions website

Hosting: **Netlify** (Next.js 16 runtime, SSR + funciones Node para `/api/contact`).
CD: cada `git push` dispara un deploy automático.

- `main`  → **producción**
- `develop` → **staging** (branch deploy)
- Pull Requests → deploy preview temporal

El DNS está en **Cloudflare**; el correo entrante, en Cloudflare Email Routing (los MX NO se tocan nunca).
SiteGround ya no se usa: su servidor de correo (`mail.noatechsolutions.com`) no existe más.

---

## Flujo de deploy (repetible)

```
feature → develop (staging) → verificar → main (producción) → verificar
```

### 1. Pre-check local (obligatorio antes de pushear)

```bash
npx tsc --noEmit      # 0 errores
npm run lint          # 0 errores (warnings <img> intencionales OK)
```

> No corremos `next build` local (preferencia del proyecto). El build real lo hace Netlify.

### 2. Commit + push a staging

```bash
git add -A
git commit -m "tipo(scope): descripcion"   # conventional commits, sin co-authored-by
git push origin develop
```

Netlify buildea el branch deploy de `develop`. "Deployed in Xs" = OK; "Failed" = revisar log.

### 3. Verificar staging

Abrir la URL del branch deploy (`develop--<site>.netlify.app`) y probar:
- Home y `/servicios/diseno-web` cargan.
- Formulario de contacto: enviar prueba → debe llegar al buzón de `CONTACT_INBOX`.

### 4. Promover a producción

```bash
git checkout main
git pull origin main --ff-only
git merge develop --no-edit
git push origin main          # dispara deploy de prod
git checkout develop
```

### 5. Verificar producción

En Netlify, deploy de `main` en estado **Published**. Probar la URL de prod + el form.

---

## Variables de entorno (Netlify → Site configuration → Environment variables)

Cargadas en el panel de Netlify, NO en el repo. Scope: same value for all deploy contexts.

| Variable | Secret | Obligatoria | Nota |
|---|---|---|---|
| `SMTP_HOST` | no | sí | `smtp.gmail.com` |
| `SMTP_PORT` | no | no | Sin cargar → `465` (SSL). `587` = STARTTLS. Cargada pero vacía = error de configuración (503) |
| `SMTP_USER` | no | sí | La cuenta de Gmail de la casa (`<cuenta>@gmail.com`) |
| `SMTP_PASS` | **sí** | sí | **App Password** de esa cuenta (Google → Seguridad → Contraseñas de aplicaciones; requiere verificación en 2 pasos). No es la contraseña normal |
| `CONTACT_INBOX` | no | sí | Buzón que recibe los mensajes del formulario (hoy, el mismo Gmail). **No hay default**: sin ella el form responde 503 |
| `MAIL_FROM` | no | no | Remitente. Ausente → `NoaTechSolutions <SMTP_USER>`. Con Gmail tiene que ser la misma cuenta o un alias verificado |
| `CONTACT_HEALTH_TOKEN` | **sí** | no | Token del chequeo de salud. Ausente → `/api/contact/health` responde 404. Mismo valor en el secret de GitHub (ver abajo) |
| `UPSTASH_REDIS_REST_URL` | no | sí | rate-limit del form |
| `UPSTASH_REDIS_REST_TOKEN` | **sí** | sí | rate-limit del form |
| `NEXT_PUBLIC_CRISP_ID` | no | no | chat (público, se embebe en build) |

> **Este repo es público:** las direcciones reales (destino y cuenta que envía) van SOLO en el panel,
> nunca en el código ni en estos docs.
>
> **Cambiar una variable no alcanza:** Netlify las toma en el próximo deploy. Después de cambiarlas,
> Deploys → **Trigger deploy** → *Deploy site*.

### Qué pasa si algo falla (formulario)

| Síntoma | Respuesta | Log (Netlify → Logs → Functions, buscar `[contact]`) |
|---|---|---|
| Falta una variable obligatoria, o `SMTP_PORT` está vacía o no es un puerto | 503 | `[contact] configuración incompleta` + `faltan: [nombres]` |
| Una variable tiene un valor mal formado (p. ej. URL de Upstash) | 500 | `[contact] fallo el envío` con `stage: "ratelimit"`, `name`, `code`, `cause` y un mensaje fijo (el crudo podría repetir el valor) |
| Falla el aviso al buzón (SMTP caído, login rechazado) | 500 | `stage: "aviso"`, `code` (p. ej. `EAUTH`), `responseCode` (535 = login, 550 = rechazo) y `command`. Nunca el mensaje crudo: puede citar el asunto con el nombre del visitante |
| Falla solo la confirmación al visitante | **200** (el mensaje ya llegó) | `stage: "confirmacion"` |
| Falla Upstash | 500 | `stage: "ratelimit"` |

> En `stage: "aviso"`, 500 = el SMTP rechazó el aviso o no confirmó haberlo recibido (si esa
> confirmación se pierde en la red, el mensaje pudo llegar igual). Un 500 también puede venir de
> `parse` o `ratelimit`. Los tiempos del SMTP y de Upstash son los de sus librerías: acortarlos puede
> dar "error" por un mensaje entregado. Si el SMTP se cuelga, la función corta a los 10 s de Netlify
> sin log. El chequeo diario detecta Upstash caído o borrado, y SMTP caído o con login rechazado.
> **No** detecta un servidor SMTP que acepta el login y se cuelga después.

### Chequeo de salud y monitor diario

- `GET /api/contact/health` con la cabecera `x-health-token: <CONTACT_HEALTH_TOKEN>` valida la configuración,
  escribe una clave en Upstash (`contact:health`, expira en 7 días) y prueba el login SMTP, **sin enviar correo**: `200 {ok:true}` o
  `503 {ok:false, stage:"config"|"redis"|"smtp"}`.
- **La escritura diaria mantiene viva la base de Upstash.** Upstash archiva las bases gratuitas tras
  14–30 días sin uso (la consola dice 14; la documentación, 30); así se cayó el formulario en 2026. Es una
  escritura y no un PING porque, según informes públicos, el PING no cuenta como actividad. Si el monitor se desactiva por más de 14 días, la base puede
  borrarse: hay que crear otra y actualizar `UPSTASH_REDIS_REST_URL` y `UPSTASH_REDIS_REST_TOKEN`.
  Sin token válido: 404.
- `.github/workflows/monitor-formulario.yml` lo llama todos los días (y a mano desde Actions →
  *Run workflow*). Si no da 200, el job falla y GitHub avisa por correo.
- Configurar: generar un token largo al azar, cargarlo en Netlify (`CONTACT_HEALTH_TOKEN`) y en
  GitHub → Settings → Secrets and variables → Actions (`CONTACT_HEALTH_TOKEN`).

```bash
# El token va por stdin, no en los argumentos del proceso.
printf 'x-health-token: %s\n' "$TOKEN" | curl -s -H @- https://noatechsolutions.com/api/contact/health
```

Pruebas de la lógica del formulario (config, token, logs): `npm test`. Requiere Node ≥ 22.18 (importa
`.ts` sin compilar).

`NEXT_PUBLIC_ENV` la setea `netlify.toml` por contexto. `NODE_VERSION=22` también. NO cargar `LINEAR_API_KEY` (solo dev local).

---

## Rollback

Netlify → Deploys → elegir un deploy anterior "Published" → **Publish deploy**. Revierte al instante sin tocar git. Después, arreglar en código y repetir el flujo.

Si se revierte a un deploy anterior al chequeo de salud, el monitor diario va a fallar con 404: desactivarlo
(Actions → *Monitor · formulario de contacto* → *Disable workflow*) hasta volver a publicar. Al volver a
publicar: *Enable workflow* y *Run workflow* a mano para confirmar que el monitor vuelve a dar verde.

---

## Pendientes / mejoras post-launch

- Migrar el envío a un servicio transaccional (p. ej. Resend) si hace falta remitente con el dominio propio. El transporte es SMTP genérico: es cambiar variables, no código.
- Base de **Upstash separada para staging** (hoy staging comparte contador de rate-limit con prod).
- Convertir los `<img>` del slider antes/después (`diseno-web-showcase.tsx`) a `next/image` (warnings de LCP).
