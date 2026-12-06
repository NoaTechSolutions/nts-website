"use client";

import {
  Navbar,
  NavBody,
  NavItems,
  MobileNav,
  MobileNavContactButton,
  NavbarLogo,
  NavbarButton,
  MobileNavHeader,
  MobileNavToggle,
  MobileNavMenu,
  getActiveNavIndex,
} from "./ui/resizable-navbar";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLanguage } from "./language-provider";
import { translations } from "@/lib/i18n";

// Páginas que renderizan <ContactSection /> (sección con id="contacto-form").
const CONTACT_FORM_ID = "contacto-form";
const PAGES_WITH_CONTACT_FORM = ["/", "/servicios/diseno-web"];

export function ResizableNavbarDemo() {
  const { locale } = useLanguage();
  const t = translations[locale];
  const pathname = usePathname();

  // Nav solo con páginas construidas. Ocultas hasta que se construyan: Nosotros
  // (/nosotros), Soluciones/Portafolio (/portfolio), y los servicios Branding y
  // Tarjetas de Presentación (/servicios). "Servicios" apunta directo a la única
  // construida (Diseño Web) para no caer en el placeholder /servicios.
  // `children` opcional: al re-agregar servicios, el dropdown vuelve solo.
  type NavItem = {
    name: string;
    link: string;
    children?: { name: string; link: string }[];
  };
  const navItems: NavItem[] = [
    {
      name: t.nav.home,
      link: "/",
    },
    {
      name: t.nav.services,
      link: "/servicios/diseno-web",
    },
  ];

  const activeIndex = getActiveNavIndex(navItems, pathname);

  // CTA de contacto del menú: lleva al formulario de la página si lo tiene, o
  // al de la home si no. Mismo destino que los demás CTA (`#contacto-form`).
  const contactHref = PAGES_WITH_CONTACT_FORM.includes(pathname)
    ? `#${CONTACT_FORM_ID}`
    : `/#${CONTACT_FORM_ID}`;

  // Al llegar con `#contacto-form` desde otra página, la sección todavía no
  // existe: en la home se renderiza en el cliente después de cargar, así que el
  // navegador no encuentra el destino y la página queda arriba. Se espera a que
  // aparezca (hasta 8 s) y se desplaza hasta ella. Si mientras tanto el
  // visitante fue a otro lado (cambió el `#`), deja de esperar: nunca se le
  // fuerza el scroll. El primer intento va en el cuadro siguiente para no
  // pelear con el reinicio de scroll de Lenis al cambiar de página.
  useEffect(() => {
    const hash = `#${CONTACT_FORM_ID}`;
    if (window.location.hash !== hash) return;
    let observer: MutationObserver | undefined;
    let timer: number | undefined;
    const stop = () => {
      observer?.disconnect();
      window.clearTimeout(timer);
    };
    // true = terminó (se desplazó, o ya no corresponde hacerlo)
    const tryScroll = () => {
      if (window.location.hash !== hash) return true;
      const el = document.getElementById(CONTACT_FORM_ID);
      if (el) el.scrollIntoView();
      return Boolean(el);
    };
    const frame = window.requestAnimationFrame(() => {
      if (tryScroll()) return;
      observer = new MutationObserver(() => {
        if (tryScroll()) stop();
      });
      observer.observe(document.body, { childList: true, subtree: true });
      timer = window.setTimeout(stop, 8000);
    });
    return () => {
      window.cancelAnimationFrame(frame);
      stop();
    };
  }, [pathname]);

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [openMobileSection, setOpenMobileSection] = useState<string | null>(null);
  const mobileNavRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isMobileMenuOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (!mobileNavRef.current) return;
      if (!mobileNavRef.current.contains(event.target as Node)) {
        setIsMobileMenuOpen(false);
        setOpenMobileSection(null);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
    };
  }, [isMobileMenuOpen]);

  return (
    <div className="relative w-full">
      <Navbar>
        <NavBody>
          <NavbarLogo />
          <NavItems items={navItems} activeIndex={activeIndex} />
          <div className="flex items-center gap-3 lg:justify-self-end">
            <NavbarButton variant="primary" href={contactHref}>
              {t.nav.cta}
            </NavbarButton>
          </div>
        </NavBody>

        <MobileNav>
          <div ref={mobileNavRef}>
            <MobileNavHeader>
              <NavbarLogo />
              <div className="flex items-center gap-2 md:absolute md:left-1/2 md:-translate-x-1/2">
                <div className="hidden md:block">
                  <MobileNavToggle
                    isOpen={isMobileMenuOpen}
                    onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                  />
                </div>
              </div>
              <div className="flex items-center gap-2 md:ml-auto">
                <MobileNavContactButton label={t.nav.contact} href={contactHref} />
                <MobileNavToggle
                  isOpen={isMobileMenuOpen}
                  onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                  className="md:hidden"
                />
              </div>
            </MobileNavHeader>

            <MobileNavMenu
              isOpen={isMobileMenuOpen}
              onClose={() => setIsMobileMenuOpen(false)}
            >
              {navItems.map((item, idx) =>
                item.children ? (
                  <div
                    key={`mobile-link-${idx}`}
                    className="rounded-2xl border border-transparent bg-transparent p-0 shadow-none"
                  >
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        setOpenMobileSection((current) =>
                          current === item.name ? null : item.name,
                        );
                      }}
                      className={`flex w-full items-center justify-between rounded-xl px-1 py-2 text-left text-base font-medium transition-colors ${
                        idx === activeIndex ? "text-[#ff9900]" : "text-white"
                      }`}
                    >
                      <span className="relative flex items-center justify-between pr-6">
                        <span>{item.name}</span>
                      </span>
                      <span className="text-base text-[#ff9900]">+</span>
                    </button>
                    <div
                      className={`grid overflow-hidden transition-all duration-300 ${
                        openMobileSection === item.name
                          ? "mt-3 max-h-48 gap-2 opacity-100"
                          : "max-h-0 gap-0 opacity-0"
                      }`}
                    >
                      {item.children.map((child) => (
                          <Link
                            key={child.name}
                            href={child.link}
                            onClick={() => {
                              setIsMobileMenuOpen(false);
                              setOpenMobileSection(null);
                            }}
                          className="rounded-xl border border-transparent px-3 py-2 text-sm text-[#8fd0ff] transition-colors hover:border-[rgba(5,165,255,0.12)] hover:text-[#ff9900]"
                          >
                            <span className="relative flex items-center justify-between pr-6">
                              <span>{child.name}</span>
                            </span>
                          </Link>
                      ))}
                    </div>
                  </div>
                ) : (
                  <Link
                    key={`mobile-link-${idx}`}
                    href={item.link}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className={`rounded-xl px-1 py-2 text-base font-medium transition-colors ${
                      idx === activeIndex ? "text-[#ff9900]" : "text-white"
                    }`}
                  >
                    <span className="relative flex items-center justify-between pr-6">
                      <span className="block">{item.name}</span>
                    </span>
                  </Link>
                ),
              )}
              <div className="flex w-full flex-col gap-4">
                <NavbarButton
                  href={contactHref}
                  onClick={() => setIsMobileMenuOpen(false)}
                  variant="primary"
                  className="w-full !border-[#ffb84d] !bg-[#ff9900] !text-white hover:!bg-[#f2a11a]"
                >
                  {t.nav.cta}
                </NavbarButton>
              </div>
            </MobileNavMenu>
          </div>
        </MobileNav>
      </Navbar>
    </div>
  );
}
