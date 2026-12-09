/* ===== Habit Flow · resolver un examen =====
   Dos modos:
   - normal: una pregunta por pantalla, sin prisa, con preguntas abiertas evaluadas por IA.
   - contrarreloj: solo las preguntas de opción múltiple, con tiempo y puntos por rapidez. */
const SEGUNDOS_POR_PREGUNTA = 20;
const PUNTOS_MAXIMOS = 1000;

/* La mitad de los puntos es por acertar y la otra mitad por la rapidez. */
function puntosPorRespuesta(restanteMs, totalMs) {
  const parte = Math.max(0, Math.min(1, restanteMs / totalMs));
  return Math.round(PUNTOS_MAXIMOS * (0.5 + 0.5 * parte));
}

function iniciarResolver() {
  if (!obtenerSesion()) return;
  const parametros = new URLSearchParams(window.location.search);
  const id = parametros.get("id");
  const contrarreloj = parametros.get("modo") === "contrarreloj";
  const examen = id ? obtenerExamen(id) : null;
  const $ = (x) => document.getElementById(x);

  if (!examen || !examen.preguntas.length) { $("no-encontrado").hidden = false; return; }

  // En contrarreloj solo entran las de opción múltiple: las abiertas las califica la IA y eso tarda.
  const preguntasJuego = contrarreloj ? examen.preguntas.filter((p) => p.tipo === "multiple") : examen.preguntas;
  const saltadas = examen.preguntas.length - preguntasJuego.length;
  if (!preguntasJuego.length) {
    $("no-encontrado").hidden = false;
    $("no-encontrado").querySelector("p").textContent =
      "El modo contrarreloj necesita preguntas de opción múltiple y este examen no tiene ninguna.";
    return;
  }

  const vista = $("pregunta-vista");
  const resultado = $("resultado");
  const enlaceExamen = `examen.html?id=${encodeURIComponent(examen.id)}`;
  $("volver-examen").href = enlaceExamen;
  $("salir").addEventListener("click", (e) => {
    if (intento && intento.indice < intento.preguntas.length && !confirm("Si sales ahora, este intento no se guardará. ¿Salir?")) e.preventDefault();
  });
  document.title = `${contrarreloj ? "Contrarreloj" : "Resolver"}: ${examen.nombre} · Habit Flow`;

  if (contrarreloj && saltadas > 0) {
    $("aviso-saltadas").textContent =
      `Este examen tiene ${saltadas} ${saltadas === 1 ? "pregunta abierta que no entra" : "preguntas abiertas que no entran"} en el contrarreloj. ` +
      `Se juega con ${preguntasJuego.length === 1 ? "la única pregunta" : `las ${preguntasJuego.length} preguntas`} de opción múltiple.`;
    $("aviso-saltadas").hidden = false;
  }

  let intento = null;
  let cronometro = null;
  let finTiempo = 0;

  /* ---------- Cronómetro (solo en contrarreloj) ---------- */
  function pararCronometro() { clearInterval(cronometro); cronometro = null; }

  function arrancarCronometro() {
    pararCronometro();
    const total = SEGUNDOS_POR_PREGUNTA * 1000;
    finTiempo = Date.now() + total;
    const pintar = () => {
      const restante = Math.max(0, finTiempo - Date.now());
      $("crono-num").textContent = String(Math.ceil(restante / 1000));
      $("crono-relleno").style.width = `${(restante / total) * 100}%`;
      $("crono").classList.toggle("crono--poco", restante <= 5000);
      if (restante <= 0) { pararCronometro(); seAcaboElTiempo(); }
    };
    cronometro = setInterval(pintar, 100);
    pintar();
  }

  function seAcaboElTiempo() {
    if (intento.respondida) return;
    const p = intento.preguntas[intento.indice];
    document.querySelectorAll("#bloque-multiple .opcion").forEach((b) => {
      b.disabled = true;
      if (Number(b.dataset.original) === p.correcta) b.classList.add("opcion--correcta");
    });
    registrar(p, "incorrecta", "(se acabó el tiempo)", p.opciones[p.correcta], p.explicacion, 0);
    mostrarRetro("incorrecta", p.opciones[p.correcta], p.explicacion, "¡Se acabó el tiempo!");
  }

  /* ---------- Juego ---------- */
  function empezar() {
    pararCronometro();
    intento = {
      preguntas: mezclarLista(preguntasJuego).map((p) => {
        if (p.tipo !== "multiple") return p;
        return { ...p, orden: mezclarLista([0, 1, 2, 3]) }; // orden de las opciones en pantalla
      }),
      indice: 0, detalle: [], respondida: false, ocupado: false, puntos: 0,
    };
    $("crono").hidden = !contrarreloj;
    $("crono-puntos").textContent = "0";
    resultado.hidden = true;
    vista.hidden = false;
    mostrar();
  }

  function mostrar() {
    const p = intento.preguntas[intento.indice];
    const total = intento.preguntas.length;
    intento.respondida = false;
    $("progreso-texto").textContent = `Pregunta ${intento.indice + 1} de ${total}`;
    $("barra-progreso").style.width = `${(intento.indice / total) * 100}%`;
    $("enunciado").textContent = p.enunciado;
    $("retro").hidden = true;
    $("autoevaluar").hidden = true;
    $("siguiente").hidden = true;
    $("estado-eval").classList.remove("estado--visible");

    const multiple = p.tipo === "multiple";
    $("bloque-multiple").hidden = !multiple;
    $("bloque-abierta").hidden = multiple;
    if (multiple) {
      const cont = $("bloque-multiple");
      cont.replaceChildren();
      p.orden.forEach((original) => {
        const b = document.createElement("button");
        b.type = "button"; b.className = "opcion"; b.textContent = p.opciones[original];
        b.dataset.original = String(original);
        b.addEventListener("click", () => responderMultiple(p, original));
        cont.append(b);
      });
      cont.querySelector("button").focus({ preventScroll: true });
    } else {
      $("resp-abierta").value = "";
      $("resp-abierta").disabled = false;
      $("enviar-abierta").disabled = false;
      $("resp-abierta").focus({ preventScroll: true });
    }
    if (contrarreloj) arrancarCronometro();
  }

  function registrar(p, veredicto, respuestaUsuario, respuestaCorrecta, explicacion, puntos = 0) {
    pararCronometro();
    intento.respondida = true;
    intento.puntos += puntos;
    if (contrarreloj) $("crono-puntos").textContent = intento.puntos.toLocaleString("es-MX");
    intento.detalle.push({
      enunciado: p.enunciado, tipo: p.tipo, veredicto,
      respuesta_usuario: respuestaUsuario, respuesta_correcta: respuestaCorrecta, explicacion: explicacion || "",
    });
    const ult = intento.indice === intento.preguntas.length - 1;
    $("siguiente").textContent = ult ? "Ver resultado" : "Siguiente";
  }

  function mostrarRetro(veredicto, correcta, explicacion, titulo) {
    const retro = $("retro");
    retro.className = `retro retro--${veredicto}`;
    $("retro-titulo").textContent = titulo
      || (veredicto === "correcta" ? "¡Correcta!" : veredicto === "parcial" ? "Parcialmente correcta (0.5 puntos)" : "Incorrecta");
    $("retro-correcta").textContent = `Respuesta correcta: ${correcta}`;
    $("retro-explicacion").textContent = explicacion ? `Explicación: ${explicacion}` : "";
    $("retro-explicacion").hidden = !explicacion;
    retro.hidden = false;
    $("siguiente").hidden = false;
    $("siguiente").focus({ preventScroll: true });
    retro.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  function responderMultiple(p, elegida) {
    if (intento.respondida) return;
    const restante = contrarreloj ? Math.max(0, finTiempo - Date.now()) : 0;
    const ok = elegida === p.correcta;
    document.querySelectorAll("#bloque-multiple .opcion").forEach((b) => {
      b.disabled = true;
      const o = Number(b.dataset.original);
      if (o === p.correcta) b.classList.add("opcion--correcta");
      else if (o === elegida) b.classList.add("opcion--incorrecta");
    });
    const veredicto = ok ? "correcta" : "incorrecta";
    const puntos = contrarreloj && ok ? puntosPorRespuesta(restante, SEGUNDOS_POR_PREGUNTA * 1000) : 0;
    registrar(p, veredicto, p.opciones[elegida], p.opciones[p.correcta], p.explicacion, puntos);
    mostrarRetro(veredicto, p.opciones[p.correcta], p.explicacion,
      contrarreloj && ok ? `¡Correcta! +${puntos.toLocaleString("es-MX")} puntos` : undefined);
  }

  async function enviarAbierta() {
    if (intento.respondida || intento.ocupado) return;
    const p = intento.preguntas[intento.indice];
    const texto = $("resp-abierta").value.trim();
    if (!texto) { $("resp-abierta").focus(); return; } // no se puede avanzar sin responder
    intento.ocupado = true;
    $("enviar-abierta").disabled = true;
    $("resp-abierta").disabled = true;
    $("estado-eval").classList.add("estado--visible");
    try {
      const resp = await fetch(SERVIDOR_IA + "/api/evaluar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pregunta: p.enunciado, respuesta_modelo: p.respuesta_modelo, respuesta_usuario: texto }),
      });
      const datos = await resp.json().catch(() => ({}));
      if (!resp.ok || !["correcta", "parcial", "incorrecta"].includes(datos.veredicto)) throw new Error("fallo");
      registrar(p, datos.veredicto, texto, p.respuesta_modelo, datos.explicacion);
      mostrarRetro(datos.veredicto, p.respuesta_modelo, datos.explicacion);
    } catch {
      // Plan B: mostrar la respuesta modelo y dejar que el usuario se califique
      intento.fallback = { p, texto };
      const retro = $("retro");
      retro.className = "retro";
      $("retro-titulo").textContent = "No pudimos evaluar tu respuesta con la IA";
      $("retro-correcta").textContent = `Respuesta modelo: ${p.respuesta_modelo}`;
      $("retro-explicacion").textContent = "Compárala con la tuya y dinos cómo te fue.";
      $("retro-explicacion").hidden = false;
      $("autoevaluar").hidden = false;
      retro.hidden = false;
    } finally {
      intento.ocupado = false;
      $("estado-eval").classList.remove("estado--visible");
    }
  }

  document.querySelectorAll("[data-auto]").forEach((b) => b.addEventListener("click", () => {
    if (intento.respondida || !intento.fallback) return;
    const { p, texto } = intento.fallback;
    intento.fallback = null;
    registrar(p, b.dataset.auto, texto, p.respuesta_modelo, "");
    $("autoevaluar").hidden = true;
    mostrarRetro(b.dataset.auto, p.respuesta_modelo, "");
  }));

  $("enviar-abierta").addEventListener("click", enviarAbierta);
  $("resp-abierta").addEventListener("keydown", (e) => {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); enviarAbierta(); }
  });

  $("siguiente").addEventListener("click", () => {
    if (!intento.respondida) return; // no se avanza sin responder
    intento.indice += 1;
    if (intento.indice >= intento.preguntas.length) terminar(); else mostrar();
  });

  function terminar() {
    pararCronometro();
    const res = calcularResultado(intento.detalle.map((d) => d.veredicto));
    const extra = contrarreloj ? { modo: "contrarreloj", puntos: intento.puntos } : {};
    guardarIntento(examen.id, { ...res, ...extra, detalle: intento.detalle });
    vista.hidden = true;
    resultado.hidden = false;
    $("crono").hidden = true;
    $("res-titulo").textContent = res.nota >= 6 ? "¡Buen trabajo!" : "Sigue practicando";
    $("res-nota").textContent = `${res.nota} / 10`;
    if (contrarreloj) {
      $("res-puntos").textContent = `${intento.puntos.toLocaleString("es-MX")} puntos`;
      $("res-puntos").hidden = false;
    } else {
      $("res-puntos").hidden = true;
    }
    const cifras = $("res-cifras");
    cifras.replaceChildren();
    [`Aciertos: ${res.correctas}`, `Parciales: ${res.parciales}`, `Errores: ${res.incorrectas}`, `Total: ${res.total}`].forEach((t) => {
      const s = document.createElement("span"); s.textContent = t; cifras.append(s);
    });
    pintarRevision($("res-revision"), intento.detalle);
    intento.indice = intento.preguntas.length; // marca el intento como terminado
    window.scrollTo(0, 0);
  }

  $("reintentar").addEventListener("click", empezar);
  empezar();
}

if (typeof module !== "undefined" && module.exports) module.exports = { puntosPorRespuesta, SEGUNDOS_POR_PREGUNTA, PUNTOS_MAXIMOS };