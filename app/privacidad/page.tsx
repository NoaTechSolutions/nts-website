import type { Metadata } from "next";
import { ResizableNavbarDemo } from "@/app/components/resizable-navbar-demo";
import { FooterSection } from "@/app/components/sections/footer-section";

export const metadata: Metadata = {
  title: "Política de privacidad · Privacy policy",
  description:
    "Qué datos recoge noatechsolutions.com, para qué se usan y cómo ejercer tus derechos. What data noatechsolutions.com collects, what it is used for and how to exercise your rights.",
  alternates: { canonical: "/privacidad" },
};

// Página de servidor: todo el texto sale en el HTML (sin JS) para crawlers y
// revisores. Texto limitado a lo que hace el código; lo que no se sabe va como
// [PENDIENTE: …]. Hechos verificados en app/api/contact/route.ts,
// google-analytics.tsx, crisp-chat.tsx, language-provider.tsx y theme-provider.tsx.
const EMAIL = "noatechsolutions@gmail.com";

const h2 = "text-2xl font-medium text-[var(--color-navy)] mb-4";
const h3 = "text-lg font-medium text-[var(--color-navy)] mt-8 mb-2";
const p = "text-base leading-relaxed text-[var(--color-navy)] mb-3";
const a = "underline underline-offset-2 text-[var(--color-amber)]";

function Mail() {
  return (
    <a href={`mailto:${EMAIL}`} className={a}>
      {EMAIL}
    </a>
  );
}

export default function PrivacidadPage() {
  return (
    <main className="page-shell">
      <ResizableNavbarDemo />
      <div className="mx-auto max-w-3xl px-6 pb-20 pt-32">
        <h1 className="mb-3 text-4xl font-medium text-[var(--color-navy)]">
          Política de privacidad · Privacy policy
        </h1>
        <p className={p}>
          <a href="#privacy-policy" className={a}>
            Read this policy in English
          </a>
        </p>

        <section lang="es" id="politica-de-privacidad" className="mt-8">
          <h2 className={h2}>Política de privacidad</h2>
          <p className={p}>Última actualización: 28 de diciembre de 2026.</p>

          <h3 className={h3}>Quiénes somos</h3>
          <p className={p}>
            Este sitio (noatechsolutions.com) lo opera NoaTechSolutions, en
            Richmond, California. Contacto: <Mail />.
          </p>

          <h3 className={h3}>Formulario de contacto</h3>
          <p className={p}>
            Si usas el formulario recogemos tu nombre, tu correo y tu mensaje,
            para responder a tu solicitud. El mensaje se envía por correo a
            NoaTechSolutions y te enviamos un correo de confirmación. Para
            evitar abusos, tu dirección IP y tu correo se usan para limitar el
            número de envíos; ese límite lo guarda un servicio de límite de
            frecuencia (Upstash) hasta por 24 horas.
          </p>
          <p className={p}>
            Conservación de los correos del formulario:{" "}
            [PENDIENTE: plazo de conservación de los correos del formulario].
          </p>

          <h3 className={h3}>Analítica</h3>
          <p className={p}>
            Usamos Google Analytics 4, que usa cookies para medir las visitas de
            forma agregada. Se carga al abrir cualquier página del sitio. Por
            ahora el sitio no muestra un aviso para aceptar o rechazar estas
            cookies.
          </p>

          <h3 className={h3}>Chat</h3>
          <p className={p}>
            Cuando está activado, el sitio carga el chat en vivo de Crisp (un
            tercero). Los mensajes que escribas en el chat los procesa Crisp
            según su propia política de privacidad.
          </p>

          <h3 className={h3}>Preferencias en tu navegador</h3>
          <p className={p}>
            Guardamos tu idioma y tu tema (claro u oscuro) en el almacenamiento
            local del navegador (localStorage: <code>nts-locale</code> y{" "}
            <code>ntssign-theme</code>) y en cookies con los mismos nombres, para
            mostrarte la página como la dejaste.
          </p>

          <h3 className={h3}>Inicio de sesión con Google (NoaTech Access)</h3>
          <p className={p}>
            Cuando un cliente o una persona del equipo inicia sesión con Google
            para entrar a los paneles de edición de contenido de los sitios web
            que mantenemos («NoaTech Access»), solo usamos el nombre y el correo
            de la cuenta de Google para autorizar el acceso. No se venden ni se
            comparten con terceros; Google y Cloudflare los procesan solo para
            autenticar la sesión.
          </p>

          <h3 className={h3}>Tus datos y tus derechos</h3>
          <p className={p}>
            No vendemos datos personales. Puedes pedirnos ver, corregir o borrar
            tus datos escribiendo a <Mail />.
          </p>
        </section>

        <hr className="my-12 border-t border-gray-300" />

        <section lang="en" id="privacy-policy">
          <h2 className={h2}>Privacy policy</h2>
          <p className={p}>Last updated: December 28, 2026.</p>
          <p className={p}>
            <a href="#politica-de-privacidad" className={a} lang="es">
              Leer esta política en español
            </a>
          </p>

          <h3 className={h3}>Who we are</h3>
          <p className={p}>
            This site (noatechsolutions.com) is operated by NoaTechSolutions, in
            Richmond, California. Contact: <Mail />.
          </p>

          <h3 className={h3}>Contact form</h3>
          <p className={p}>
            If you use the form we collect your name, email and message, to reply
            to your request. The message is sent by email to NoaTechSolutions and
            we send you a confirmation email. To prevent abuse, your IP address
            and your email are used to limit the number of submissions; that
            limit is kept by a rate-limit service (Upstash) for up to 24 hours.
          </p>
          <p className={p}>
            Retention of form emails:{" "}
            [PENDIENTE: plazo de conservación de los correos del formulario].
          </p>

          <h3 className={h3}>Analytics</h3>
          <p className={p}>
            We use Google Analytics 4, which uses cookies to measure visits in
            aggregate. It loads when any page of the site is opened. The site
            does not currently show a notice to accept or reject these cookies.
          </p>

          <h3 className={h3}>Chat</h3>
          <p className={p}>
            When enabled, the site loads the Crisp live chat (a third party).
            Messages you write in the chat are processed by Crisp under its own
            privacy policy.
          </p>

          <h3 className={h3}>Preferences stored in your browser</h3>
          <p className={p}>
            We store your language and theme (light or dark) in the browser&apos;s
            local storage (localStorage: <code>nts-locale</code> and{" "}
            <code>ntssign-theme</code>) and in cookies with the same names, to
            show you the page the way you left it.
          </p>

          <h3 className={h3}>Google sign-in (NoaTech Access)</h3>
          <p className={p}>
            When a client or team member signs in with Google to access the
            content editing panels of the websites we maintain (&ldquo;NoaTech
            Access&rdquo;), we only use the Google account&apos;s name and email
            to authorize access. They are not sold or shared with third parties;
            Google and Cloudflare process them only to authenticate the session.
          </p>

          <h3 className={h3}>Your data and your rights</h3>
          <p className={p}>
            We do not sell personal data. You can ask to see, correct or delete
            your data by writing to <Mail />.
          </p>
        </section>
      </div>
      <FooterSection />
    </main>
  );
}
