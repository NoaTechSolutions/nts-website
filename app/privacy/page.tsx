import { permanentRedirect } from "next/navigation";

// /privacy (en) → /privacidad: una sola página con el texto en ES y EN.
// Redirect permanente (308) para no dejar contenido duplicado ni enlaces rotos.
export default function PrivacyPage() {
  permanentRedirect("/privacidad");
}
