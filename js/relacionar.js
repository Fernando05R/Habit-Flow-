/* ===== Habit Flow · Relacionar columnas =====
   Se juega con las tarjetas de un mazo: preguntas de un lado, respuestas del otro, revueltas.
   Como un mazo puede tener hasta 25 tarjetas, se juega por rondas de 6 parejas. */
const PAREJAS_POR_RONDA = 6;

/* Parte la lista en grupos de 6. Si el último grupo queda con una sola pareja,
   se junta con el anterior para que no haya una ronda de una sola tarjeta. */
function armarRondas(tarjetas, porRonda = PAREJAS_POR_RONDA) {
  const rondas = [];
  for (let i = 0; i < tarjetas.length; i += porRonda) rondas.push(tarjetas.slice(i, i + porRonda));
  if (rondas.length > 1 && rondas[rondas.length - 1].length === 1) {
    rondas[rondas.length - 2].push(rondas.pop()[0]);
  }
  return rondas;
}

function iniciarRelacionar() {
  if (!obtenerSesion()) return;

  const id = new URLSearchParams(window.location.search).get("id");
  const mazo = id ? obtenerMazo(id) : null;
  const $ = (x) => document.getElementById(x);

  if (!mazo || mazo.tarjetas.length < 2) {
    $("sin-mazo").hidden = false;
    if (mazo) $("sin-mazo-texto").textContent = "Para relacionar columnas necesitas al menos 2 tarjetas en el mazo.";
    return;
  }

  const enlaceMazo = `mazo.html?id=${encodeURIComponent(mazo.id)}`;
  $("volver").href = enlaceMazo;
  $("volver-mazo").href = enlaceMazo;
  $("mazo-nombre").textContent = mazo.nombre;
  document.title = `Relacionar: ${mazo.nombre} · Habit Flow`;
  $("juego").hidden = false;

  let rondas = [];
  let ronda = 0;
  let parejas = 0;      // parejas acertadas en todo el juego
  let errores = 0;
  let seleccion = { izq: null, der: null };
  let bloqueado = false;
  let inicio = 0;
  let reloj = null;

  /* ---------- Reloj ---------- */
  function pintarTiempo() {
    const seg = Math.floor((Date.now() - inicio) / 1000);
    const m = String(Math.floor(seg / 60)).padStart(2, "0");
    const s = String(seg % 60).padStart(2, "0");
    $("m-tiempo").textContent = `${m}:${s}`;
  }
  function arrancarReloj() {
    inicio = Date.now();
    clearInterval(reloj);
    reloj = setInterval(pintarTiempo, 1000);
    pintarTiempo();
  }
  const pararReloj = () => { clearInterval(reloj); reloj = null; };
  const segundosJugados = () => Math.floor((Date.now() - inicio) / 1000);

  /* ---------- Empezar ---------- */
  function empezar() {
    rondas = armarRondas(barajar(mazo.tarjetas));
    ronda = 0;
    parejas = 0;
    errores = 0;
    $("resumen").hidden = true;
    $("juego").hidden = false;
    arrancarReloj();
    pintarRonda();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function marcador() {
    $("m-parejas").textContent = String(parejas);
    $("m-errores").textContent = String(errores);
    $("progreso").textContent = rondas.length > 1
      ? `Ronda ${ronda + 1} de ${rondas.length}`
      : `${parejas} de ${mazo.tarjetas.length} parejas`;
    $("barra-progreso").style.width = `${(parejas / mazo.tarjetas.length) * 100}%`;
  }

  /* Crea un botón de una columna. Se usa texto plano para que una tarjeta
     con formato no desacomode la columna; el texto completo queda en el title. */
  function crearFicha(tarjeta, lado) {
    const texto = textoPlano(lado === "izq" ? tarjeta.anverso : tarjeta.reverso);
    const b = document.createElement("button");
    b.type = "button";
    b.className = "pareja";
    b.dataset.id = tarjeta.id;
    b.dataset.lado = lado;
    b.textContent = texto;
    b.title = texto;
    b.setAttribute("aria-pressed", "false");
    b.addEventListener("click", () => elegir(b));
    return b;
  }

  function pintarRonda() {
    seleccion = { izq: null, der: null };
    bloqueado = false;
    const tarjetas = rondas[ronda];
    $("ronda-ok").hidden = true;
    $("columnas").hidden = false;
    $("pista").textContent = "Elige una pregunta de la izquierda y luego su respuesta de la derecha.";
    const izq = $("col-izq");
    const der = $("col-der");
    izq.replaceChildren();
    der.replaceChildren();
    // cada columna se baraja por separado, si no quedarían enfrente de su pareja
    barajar(tarjetas).forEach((t) => izq.append(crearFicha(t, "izq")));
    barajar(tarjetas).forEach((t) => der.append(crearFicha(t, "der")));
    marcador();
  }

  /* ---------- Jugar ---------- */
  function elegir(boton) {
    if (bloqueado || boton.disabled) return;
    const lado = boton.dataset.lado;
    const anterior = seleccion[lado];
    if (anterior === boton) { // volver a tocarla la deselecciona
      soltar(boton);
      seleccion[lado] = null;
      return;
    }
    if (anterior) soltar(anterior);
    boton.classList.add("pareja--elegida");
    boton.setAttribute("aria-pressed", "true");
    seleccion[lado] = boton;
    if (seleccion.izq && seleccion.der) revisar();
  }

  function soltar(boton) {
    boton.classList.remove("pareja--elegida");
    boton.setAttribute("aria-pressed", "false");
  }

  function revisar() {
    const { izq, der } = seleccion;
    if (izq.dataset.id === der.dataset.id) {
      [izq, der].forEach((b) => {
        soltar(b);
        b.classList.add("pareja--correcta");
        b.disabled = true;
      });
      seleccion = { izq: null, der: null };
      parejas += 1;
      marcador();
      $("pista").textContent = "¡Correcto! Sigue con la siguiente.";
      if ($("col-izq").querySelectorAll(".pareja:not([disabled])").length === 0) terminarRonda();
      return;
    }
    errores += 1;
    marcador();
    bloqueado = true;
    $("pista").textContent = "Esas no van juntas. Inténtalo otra vez.";
    [izq, der].forEach((b) => b.classList.add("pareja--mal"));
    setTimeout(() => {
      [izq, der].forEach((b) => { b.classList.remove("pareja--mal"); soltar(b); });
      seleccion = { izq: null, der: null };
      bloqueado = false;
    }, 700);
  }

  function terminarRonda() {
    if (ronda >= rondas.length - 1) return setTimeout(terminar, 600);
    bloqueado = true;
    setTimeout(() => {
      $("columnas").hidden = true;
      $("ronda-ok").hidden = false;
      $("ronda-texto").textContent = `¡Ronda ${ronda + 1} completa! Faltan ${rondas.length - ronda - 1} ${rondas.length - ronda - 1 === 1 ? "ronda" : "rondas"}.`;
      $("siguiente-ronda").focus({ preventScroll: true });
    }, 450);
  }

  function terminar() {
    pararReloj();
    const seg = segundosJugados();
    $("juego").hidden = true;
    $("resumen").hidden = false;
    $("resumen-titulo").textContent = errores === 0 ? "¡Perfecto, sin errores!" : "¡Terminaste!";
    $("resumen-texto").textContent = `Relacionaste ${parejas} de ${mazo.tarjetas.length} parejas.`;
    const cifras = $("resumen-cifras");
    cifras.replaceChildren();
    const dato = (valor, etiqueta, clase) => {
      const caja = document.createElement("div");
      caja.className = `cifra ${clase || ""}`;
      const n = document.createElement("strong");
      n.textContent = valor;
      const e = document.createElement("span");
      e.textContent = etiqueta;
      caja.append(n, e);
      return caja;
    };
    const m = String(Math.floor(seg / 60)).padStart(2, "0");
    const s = String(seg % 60).padStart(2, "0");
    cifras.append(
      dato(String(parejas), "parejas", "cifra--si"),
      dato(String(errores), errores === 1 ? "error" : "errores", "cifra--no"),
      dato(`${m}:${s}`, "tiempo", "cifra--neutra")
    );
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  $("siguiente-ronda").addEventListener("click", () => { ronda += 1; pintarRonda(); });
  $("terminar").addEventListener("click", terminar);
  $("otra-vez").addEventListener("click", empezar);

  empezar();
}

if (typeof module !== "undefined" && module.exports) module.exports = { armarRondas };
