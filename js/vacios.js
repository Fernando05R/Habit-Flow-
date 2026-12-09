/* ===== Habit Flow · pantallas vacías =====
   Cuando todavía no hay nada que mostrar, en vez de una frase gris suelta
   se pinta un dibujo, una explicación y el botón que te saca de ahí. */
const DIBUJOS_VACIO = {
  mazos: `<rect x="18" y="38" width="44" height="54" rx="8" class="v-linea"/>
          <rect x="42" y="26" width="44" height="54" rx="8" class="v-relleno"/>
          <path d="M92 10 L95 20 L105 23 L95 26 L92 36 L89 26 L79 23 L89 20 Z" class="v-acento"/>`,
  tarjetas: `<rect x="16" y="32" width="88" height="56" rx="10" class="v-linea"/>
             <line x1="60" y1="46" x2="60" y2="74" class="v-acento"/>
             <line x1="46" y1="60" x2="74" y2="60" class="v-acento"/>`,
  examenes: `<rect x="22" y="18" width="76" height="84" rx="10" class="v-linea"/>
             <circle cx="40" cy="42" r="6" class="v-acento-relleno"/>
             <circle cx="40" cy="62" r="6" class="v-linea"/>
             <circle cx="40" cy="82" r="6" class="v-linea"/>
             <line x1="54" y1="42" x2="84" y2="42" class="v-tenue"/>
             <line x1="54" y1="62" x2="84" y2="62" class="v-tenue"/>
             <line x1="54" y1="82" x2="76" y2="82" class="v-tenue"/>`,
  intentos: `<path d="M20 92 L20 58 L36 58 L36 92 Z" class="v-linea"/>
             <path d="M52 92 L52 38 L68 38 L68 92 Z" class="v-linea"/>
             <path d="M84 92 L84 22 L100 22 L100 92 Z" class="v-acento-relleno"/>
             <line x1="12" y1="92" x2="108" y2="92" class="v-linea"/>`,
};

/* contenedor: dónde se pinta · dibujo: una clave de DIBUJOS_VACIO
   accion: { texto, alTocar } opcional, para el botón */
function pintarVacio(contenedor, { dibujo, titulo, texto, accion }) {
  const caja = document.createElement("div");
  caja.className = "vacio-ilustrado";

  const marco = document.createElement("div");
  marco.className = "vacio-ilustrado__dibujo";
  // SVG fijo de este archivo: nunca lleva texto escrito por el usuario
  marco.innerHTML = `<svg viewBox="0 0 120 110" aria-hidden="true">${DIBUJOS_VACIO[dibujo] || ""}</svg>`;

  const h = document.createElement("p");
  h.className = "vacio-ilustrado__titulo";
  h.textContent = titulo;

  const p = document.createElement("p");
  p.className = "vacio-ilustrado__texto";
  p.textContent = texto;

  caja.append(marco, h, p);

  if (accion) {
    const boton = document.createElement("button");
    boton.type = "button";
    boton.className = "boton boton--auto";
    boton.textContent = accion.texto;
    boton.addEventListener("click", accion.alTocar);
    caja.append(boton);
  }
  contenedor.replaceChildren(caja);
}
