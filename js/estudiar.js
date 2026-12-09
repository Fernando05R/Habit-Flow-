/* ===== Habit Flow · sesión de estudio =====
   - Las tarjetas salen en orden aleatorio (se barajan al empezar).
   - Puedes moverte libremente con las flechas y marcar si te la supiste o no.
   - Al final puedes repasar solo las que no supiste. */
const COLORES_FICHA = 6; // cuántos colores distintos rotan entre tarjeta y tarjeta

function iniciarEstudio() {
  if (!obtenerSesion()) return;

  const id = new URLSearchParams(window.location.search).get("id");
  const mazo = id ? obtenerMazo(id) : null;
  const vacio = document.getElementById("estudio-vacio");
  const estudio = document.getElementById("estudio");
  const resumen = document.getElementById("resumen");

  if (!mazo || !mazo.tarjetas.length) { vacio.hidden = false; return; }

  const enlaceMazo = `mazo.html?id=${encodeURIComponent(mazo.id)}`;
  document.getElementById("volver").href = enlaceMazo;
  document.getElementById("volver-mazo").href = enlaceMazo;
  document.getElementById("mazo-nombre").textContent = mazo.nombre;
  document.title = `Estudiar: ${mazo.nombre} · Habit Flow`;

  const tarjetas = new Map(mazo.tarjetas.map((t) => [t.id, t]));
  const ficha = document.getElementById("ficha");
  const frente = document.getElementById("cara-frente");
  const dorso = document.getElementById("cara-dorso");
  const pista = document.getElementById("pista");
  const btnSupe = document.getElementById("btn-supe");
  const btnNoSupe = document.getElementById("btn-nosupe");
  const btnAnterior = document.getElementById("anterior");
  const btnSiguiente = document.getElementById("siguiente");

  let ronda = [];              // ids en el orden de esta vuelta
  let indice = 0;
  let respuestas = new Map();  // id de tarjeta -> "supe" | "nosupe"
  let revelada = false;

  /* ---------- Empezar y terminar ---------- */
  function empezar(ids = mazo.tarjetas.map((t) => t.id)) {
    ronda = barajar(ids);
    indice = 0;
    respuestas = new Map();
    resumen.hidden = true;
    estudio.hidden = false;
    mostrarTarjeta();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function mostrarTarjeta() {
    const t = tarjetas.get(ronda[indice]);
    if (!t) return terminar();

    // Cambia de tarjeta sin animación, para que nunca se vea la respuesta de la siguiente
    ficha.classList.add("sin-transicion");
    ficha.classList.remove("volteada");
    frente.innerHTML = limpiarHtml(t.anverso);
    dorso.innerHTML = limpiarHtml(t.reverso);
    // El color va con la posición, así se nota que cambiaste de tarjeta
    ficha.dataset.color = String(indice % COLORES_FICHA);
    void ficha.offsetWidth;
    requestAnimationFrame(() => ficha.classList.remove("sin-transicion"));

    revelada = false;
    ficha.setAttribute("aria-label", "Tarjeta. Presiona para voltearla.");
    pista.textContent = "Toca la tarjeta o presiona Espacio para ver la respuesta.";
    actualizarBotones();
    actualizarProgreso();
    ficha.focus({ preventScroll: true });
  }

  function actualizarProgreso() {
    document.getElementById("progreso").textContent = `Tarjeta ${indice + 1} de ${ronda.length}`;
    document.getElementById("barra-progreso").style.width = `${((indice + 1) / ronda.length) * 100}%`;
  }

  /* Los botones se habilitan al voltear; si ya respondiste esta tarjeta, se ve cuál elegiste */
  function actualizarBotones() {
    const respuesta = respuestas.get(ronda[indice]);
    [btnSupe, btnNoSupe].forEach((b) => {
      b.disabled = !revelada;
      b.classList.remove("saber__boton--activo");
      b.setAttribute("aria-pressed", "false");
    });
    if (respuesta) {
      const boton = respuesta === "supe" ? btnSupe : btnNoSupe;
      boton.classList.add("saber__boton--activo");
      boton.setAttribute("aria-pressed", "true");
    }
    btnAnterior.disabled = indice === 0;
    const flecha = document.createElement("span");
    flecha.setAttribute("aria-hidden", "true");
    flecha.textContent = indice === ronda.length - 1 ? "✓" : "›";
    btnSiguiente.replaceChildren(flecha);
    btnSiguiente.setAttribute("aria-label", indice === ronda.length - 1 ? "Ver resultado" : "Siguiente tarjeta");
  }

  function voltear() {
    const volteada = ficha.classList.toggle("volteada");
    if (!revelada) {
      revelada = true;
      actualizarBotones();
    }
    pista.textContent = volteada
      ? "¿Te la supiste? Marca abajo para llevar la cuenta."
      : "Presiona de nuevo para ver la respuesta.";
  }

  function responder(valor) {
    if (!revelada) return;
    respuestas.set(ronda[indice], valor);
    actualizarBotones();
    // Avanza solo si no es la última, para que puedas revisar antes de terminar
    if (indice < ronda.length - 1) setTimeout(() => mover(1), 180);
    else pista.textContent = "Es la última tarjeta. Presiona ✓ o “Terminar” para ver tu resultado.";
  }

  function mover(paso) {
    const nuevo = indice + paso;
    if (nuevo < 0) return;
    if (nuevo >= ronda.length) return terminar();
    indice = nuevo;
    mostrarTarjeta();
  }

  function terminar() {
    estudio.hidden = true;
    resumen.hidden = false;
    const supe = [...respuestas.values()].filter((v) => v === "supe").length;
    const falladas = ronda.filter((idTarjeta) => respuestas.get(idTarjeta) === "nosupe");
    const sinResponder = ronda.length - respuestas.size;

    document.getElementById("resumen-titulo").textContent =
      falladas.length === 0 && sinResponder === 0 ? "¡Te las supiste todas!" : "Sesión terminada";
    document.getElementById("resumen-texto").textContent =
      sinResponder > 0
        ? `Respondiste ${respuestas.size} de ${ronda.length} tarjetas.`
        : `Revisaste las ${ronda.length} tarjetas de esta vuelta.`;

    const cifras = document.getElementById("resumen-cifras");
    cifras.replaceChildren();
    const dato = (valor, etiqueta, clase) => {
      const caja = document.createElement("div");
      caja.className = `cifra ${clase}`;
      const n = document.createElement("strong");
      n.textContent = String(valor);
      const e = document.createElement("span");
      e.textContent = etiqueta;
      caja.append(n, e);
      return caja;
    };
    cifras.append(dato(supe, "me las supe", "cifra--si"), dato(falladas.length, "no me las supe", "cifra--no"));
    if (sinResponder > 0) cifras.append(dato(sinResponder, "sin responder", "cifra--neutra"));

    const botonRepasar = document.getElementById("repasar");
    botonRepasar.hidden = falladas.length === 0;
    botonRepasar.onclick = () => empezar(falladas);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /* ---------- Controles ---------- */
  ficha.addEventListener("click", voltear);
  ficha.addEventListener("keydown", (e) => {
    if (e.key === " " || e.key === "Enter") { e.preventDefault(); voltear(); }
  });
  btnAnterior.addEventListener("click", () => mover(-1));
  btnSiguiente.addEventListener("click", () => mover(1));
  btnSupe.addEventListener("click", () => responder("supe"));
  btnNoSupe.addEventListener("click", () => responder("nosupe"));
  document.getElementById("terminar").addEventListener("click", terminar);
  document.getElementById("otra-vez").addEventListener("click", () => empezar());
  document.getElementById("revolver").addEventListener("click", () => empezar(ronda));

  document.addEventListener("keydown", (e) => {
    // e.target puede no ser un elemento (por ejemplo, el documento), así que se revisa antes
    const destino = e.target;
    if (estudio.hidden) return;
    if (destino && typeof destino.closest === "function" && destino.closest("button, input, textarea, a")) return;
    if (e.key === "ArrowRight") { e.preventDefault(); mover(1); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); mover(-1); }
    else if (e.key === "1") responder("nosupe");
    else if (e.key === "2") responder("supe");
  });

  empezar();
}
