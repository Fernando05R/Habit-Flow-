/* ===== Habit Flow · completa la palabra =====
   Parte del juego que hizo Jesús Eduardo Ramírez Domínguez. Lo que cambió al
   integrarlo a Habit Flow:

   - los términos los genera la IA a partir del tema, como en los demás métodos
   - la respuesta se ESCRIBE, no se elige de una lista: con cuatro opciones la
     palabra larga se adivinaba sola y el método no se distinguía de un
     cuestionario
   - un término fallado regresa a la fila y se pregunta en otra de las tres
     formas, para que no se memorice el dibujo de la palabra
   - la ayuda crece con cada fallo: primero una letra, después las opciones
   - el botón de salir ya no usa el id "btn-salir", que es el de cerrar sesión */

const CANTIDADES_COMPLETAR = [5, 10, 15, 20];

/* Las tres maneras de preguntar un mismo término. Las tres salen de los datos
   que ya manda la IA: la palabra, la frase con hueco y la definición. */
const FORMAS = {
  palabra:  { etiqueta: "Completar la palabra",  pregunta: "¿Qué letras faltan?" },
  frase:    { etiqueta: "Completar la frase",    pregunta: "¿Qué palabra completa la oración?" },
  concepto: { etiqueta: "Completar el concepto", pregunta: "¿Qué término corresponde a esta definición?" },
};

/* Escribir cuesta mucho más que elegir de una lista, así que hasta el nivel
   difícil da dos oportunidades. */
const NIVELES_COMPLETAR = {
  facil:   { intentos: 3, tapado: 0.30, pistaVisible: true,  rescate: true },
  media:   { intentos: 3, tapado: 0.50, pistaVisible: true,  rescate: true },
  dificil: { intentos: 2, tapado: 0.70, pistaVisible: false, rescate: false },
};

/* Cuántos turnos espera un término fallado antes de volver a salir. */
const ESPERA_MINIMA = 2;
const ESPERA_MAXIMA = 4;

/* Tope de vueltas por término: sin esto, quien nunca acierta se queda atorado
   y la partida no termina. */
const VUELTAS_MAXIMAS = 4;

const PUNTOS_PRIMER_INTENTO = 10;
const PUNTOS_DESPUES = 5;

/* Al comparar lo que escribe el usuario se ignoran mayúsculas, acentos y
   espacios: fallar por una tilde no enseña nada. */
function comparable(texto) {
  return String(texto ?? "")
    .toUpperCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-ZÑ0-9]/g, "");
}

function iniciarCompletar() {
  const $ = (id) => document.getElementById(id);

  const configuracion = $("configuracion");
  const juego = $("juego");
  const resultado = $("resultado");

  let nivel = NIVELES_COMPLETAR.media;
  let formasActivas = Object.keys(FORMAS);
  let fila = [];
  let total = 0;
  let dominados = 0;
  let puntos = 0;
  let fallos = 0;

  let actual = null;
  let tapadas = [];      // posiciones tapadas de la palabra (modo "palabra")
  let ayudas = 0;        // cuántas letras se han revelado como ayuda
  let intentosUsados = 0;
  let respondida = false;

  /* ---------- Utilidades ---------- */
  function mezclar(lista) {
    const copia = [...lista];
    for (let i = copia.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copia[i], copia[j]] = [copia[j], copia[i]];
    }
    return copia;
  }

  const alAzar = (lista) => lista[Math.floor(Math.random() * lista.length)];

  /* Elige qué posiciones se tapan: nunca la primera ni la última, para que la
     palabra siga siendo reconocible. La proporción la pone la dificultad. */
  function elegirTapadas(palabra) {
    const medias = [];
    for (let i = 1; i < palabra.length - 1; i++) medias.push(i);
    if (!medias.length) return [0];
    const cuantas = Math.min(medias.length, Math.max(1, Math.round(medias.length * nivel.tapado)));
    return mezclar(medias).slice(0, cuantas).sort((a, b) => a - b);
  }

  /* ---------- La fila de repaso ---------- */
  function reencolar(termino) {
    const salto = ESPERA_MINIMA + Math.floor(Math.random() * (ESPERA_MAXIMA - ESPERA_MINIMA + 1));
    fila.splice(Math.min(fila.length, salto), 0, termino);
  }

  /* ---------- Arrancar ---------- */
  function arrancar(terminos, titulo, dificultad, formas) {
    nivel = NIVELES_COMPLETAR[dificultad] ?? NIVELES_COMPLETAR.media;
    formasActivas = formas;
    fila = mezclar(terminos.map((t) => ({ ...t, forma: alAzar(formasActivas), vueltas: 0 })));
    total = fila.length;
    dominados = 0;
    puntos = 0;
    fallos = 0;

    $("titulo-juego").textContent = titulo;
    configuracion.hidden = true;
    resultado.hidden = true;
    juego.hidden = false;
    window.scrollTo(0, 0);
    siguienteTermino();
  }

  function siguienteTermino() {
    if (!fila.length) return terminar();
    actual = fila.shift();
    intentosUsados = 0;
    ayudas = 0;
    respondida = false;
    tapadas = actual.forma === "palabra" ? elegirTapadas(actual.palabra) : [];
    pintarTermino();
  }

  /* ---------- Pintar el turno ---------- */
  function pintarTermino() {
    const forma = actual.forma;

    $("dominados").textContent = String(dominados);
    $("total-terminos").textContent = String(total);
    $("puntos").textContent = String(puntos);
    $("barra-progreso").style.width = `${(dominados / total) * 100}%`;

    $("etiqueta-tipo").textContent = FORMAS[forma].etiqueta;
    $("instruccion").textContent = FORMAS[forma].pregunta;

    // en "palabra" el enunciado son las casillas; en las otras dos, el texto
    $("enunciado").textContent = forma === "frase" ? actual.frase : forma === "concepto" ? actual.pista : "";
    $("enunciado").hidden = forma === "palabra";

    const hayPista = forma !== "concepto"; // en concepto la definición ES la pregunta
    $("pista").textContent = hayPista && nivel.pistaVisible ? actual.pista : "";
    $("btn-pista").hidden = !hayPista || nivel.pistaVisible;

    $("aviso-vuelta").textContent = actual.vueltas
      ? "Este término ya te salió antes. Ahora va preguntado de otra forma."
      : "";

    $("opciones").replaceChildren();
    $("opciones").hidden = true;
    $("retroalimentacion").textContent = "";
    $("retroalimentacion").className = "comp-respuesta";
    $("btn-siguiente").hidden = true;
    $("zona-respuesta").hidden = false;
    $("btn-comprobar").disabled = false;

    pintarIntentos();
    pintarEntrada();
  }

  function pintarIntentos() {
    const quedan = nivel.intentos - intentosUsados;
    $("intentos").textContent = `${quedan} ${quedan === 1 ? "intento" : "intentos"}`;
  }

  /* Dibuja la zona donde se escribe: casillas letra por letra en el modo
     "palabra", y una sola caja en frase y concepto. */
  function pintarEntrada() {
    const caja = $("entrada");
    caja.replaceChildren();

    if (actual.forma === "palabra") {
      caja.className = "comp-casillas";
      const letras = [...actual.palabra];
      const pendientes = tapadas.slice(ayudas); // las reveladas ya no se escriben

      letras.forEach((letra, i) => {
        if (!tapadas.includes(i) || !pendientes.includes(i)) {
          const fija = document.createElement("span");
          fija.className = "comp-letra";
          fija.textContent = letra;
          // una letra que se reveló como ayuda se marca, para distinguirla
          if (tapadas.includes(i)) fija.classList.add("comp-letra--ayuda");
          caja.appendChild(fija);
          return;
        }
        const hueco = document.createElement("input");
        hueco.className = "comp-casilla";
        hueco.type = "text";
        hueco.maxLength = 1;
        hueco.autocomplete = "off";
        hueco.setAttribute("aria-label", `Letra ${i + 1} de ${letras.length}`);
        hueco.dataset.pos = String(i);
        caja.appendChild(hueco);
      });
      engancharCasillas();
      caja.querySelector(".comp-casilla")?.focus();
      return;
    }

    // frase y concepto: una sola caja de texto
    caja.className = "comp-escribir";
    const entrada = document.createElement("input");
    entrada.className = "comp-texto";
    entrada.type = "text";
    entrada.maxLength = 40;
    entrada.autocomplete = "off";
    entrada.placeholder = "Escribe la palabra";
    entrada.setAttribute("aria-label", "Tu respuesta");
    entrada.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); comprobar(); } });
    caja.appendChild(entrada);

    // la máscara crece con cada ayuda: R _ _ _ _ _  →  R O _ _ _ _
    const mascara = document.createElement("p");
    mascara.className = "comp-mascara";
    mascara.id = "mascara";
    caja.appendChild(mascara);
    pintarMascara();

    entrada.focus();
  }

  function pintarMascara() {
    const m = $("mascara");
    if (!m) return;
    m.textContent = ayudas
      ? [...actual.palabra].map((l, i) => (i < ayudas ? l : "_")).join(" ")
      : "";
  }

  /* Al escribir una letra salta sola a la siguiente casilla; con borrar, atrás. */
  function engancharCasillas() {
    const casillas = [...document.querySelectorAll(".comp-casilla")];
    casillas.forEach((c, i) => {
      c.addEventListener("input", () => {
        c.value = c.value.toUpperCase().replace(/[^A-ZÑ]/g, "");
        if (c.value) casillas[i + 1]?.focus();
      });
      c.addEventListener("keydown", (e) => {
        if (e.key === "Backspace" && !c.value) { casillas[i - 1]?.focus(); return; }
        if (e.key === "ArrowLeft") casillas[i - 1]?.focus();
        if (e.key === "ArrowRight") casillas[i + 1]?.focus();
        if (e.key === "Enter") { e.preventDefault(); comprobar(); }
      });
    });
  }

  /* Junta lo escrito: las letras fijas más lo que el usuario puso. */
  function loEscrito() {
    if (actual.forma !== "palabra") {
      return document.querySelector(".comp-texto")?.value ?? "";
    }
    const letras = [...actual.palabra];
    document.querySelectorAll(".comp-casilla").forEach((c) => {
      letras[Number(c.dataset.pos)] = c.value || "·"; // vacío no puede acertar
    });
    return letras.join("");
  }

  /* ---------- Comprobar ---------- */
  function comprobar() {
    if (respondida) return;
    const escrito = loEscrito();
    if (!comparable(escrito)) {
      $("retroalimentacion").textContent = "Escribe tu respuesta antes de comprobar.";
      $("retroalimentacion").className = "comp-respuesta comp-respuesta--mal";
      return;
    }

    intentosUsados++;

    if (comparable(escrito) === comparable(actual.palabra)) {
      respondida = true;
      puntos += intentosUsados === 1 ? PUNTOS_PRIMER_INTENTO : PUNTOS_DESPUES;
      dominados++;
      $("retroalimentacion").textContent =
        `Correcto: ${actual.palabra}. +${intentosUsados === 1 ? PUNTOS_PRIMER_INTENTO : PUNTOS_DESPUES} puntos`;
      $("retroalimentacion").className = "comp-respuesta comp-respuesta--bien";
      cerrarTurno();
      return;
    }

    // falló pero le quedan intentos: se le da la ayuda que toca
    if (intentosUsados < nivel.intentos) {
      pintarIntentos();
      darAyuda();
      return;
    }

    // se acabaron los intentos
    respondida = true;
    fallos++;
    actual.vueltas++;

    if (actual.vueltas < VUELTAS_MAXIMAS) {
      const otras = formasActivas.filter((f) => f !== actual.forma);
      actual.forma = otras.length ? alAzar(otras) : actual.forma;
      reencolar(actual);
      $("retroalimentacion").textContent = `Era ${actual.palabra}. Te va a volver a salir más adelante.`;
    } else {
      dominados++; // se suelta para que la partida pueda terminar
      $("retroalimentacion").textContent = `Era ${actual.palabra}. Anótalo para repasarlo después.`;
    }
    $("retroalimentacion").className = "comp-respuesta comp-respuesta--mal";
    cerrarTurno();
  }

  /* La ayuda crece: primero una letra más, al siguiente fallo las opciones. */
  function darAyuda() {
    const quedanLetras = actual.forma === "palabra" ? ayudas < tapadas.length : ayudas < actual.palabra.length - 1;

    if (intentosUsados === 1 && quedanLetras) {
      ayudas++;
      $("retroalimentacion").textContent = "No es. Te revelo una letra más.";
      $("retroalimentacion").className = "comp-respuesta comp-respuesta--mal";
      if (actual.forma === "palabra") pintarEntrada(); else pintarMascara();
      return;
    }

    if (nivel.rescate && $("opciones").hidden) {
      limpiarEscrito();
      mostrarOpciones();
      $("retroalimentacion").textContent = "Tampoco. Aquí tienes cuatro posibilidades.";
      $("retroalimentacion").className = "comp-respuesta comp-respuesta--mal";
      return;
    }

    limpiarEscrito();
    $("retroalimentacion").textContent = "No es. Inténtalo otra vez.";
    $("retroalimentacion").className = "comp-respuesta comp-respuesta--mal";
  }

  /* Tras fallar se borra lo que se escribió: dejar las letras malas a la vista
     estorba para volver a intentarlo. */
  function limpiarEscrito() {
    const campos = [...document.querySelectorAll(".comp-casilla, .comp-texto")];
    campos.forEach((c) => { c.value = ""; });
    campos[0]?.focus();
  }

  /* Las opciones son un rescate, no la forma normal de responder: al tocar una
     se copia a la casilla y se comprueba, para que la respuesta siga siendo
     algo que el usuario escribe. */
  function mostrarOpciones() {
    const caja = $("opciones");
    caja.replaceChildren();
    caja.hidden = false;
    mezclar(actual.opciones).forEach((opcion, i) => {
      const boton = document.createElement("button");
      boton.type = "button";
      boton.className = "comp-opcion";
      boton.textContent = `${String.fromCharCode(65 + i)}) ${opcion}`;
      boton.dataset.valor = opcion;
      boton.addEventListener("click", () => {
        if (actual.forma === "palabra") {
          const letras = [...opcion.toUpperCase()];
          document.querySelectorAll(".comp-casilla").forEach((c) => {
            c.value = letras[Number(c.dataset.pos)] ?? "";
          });
        } else {
          const entrada = document.querySelector(".comp-texto");
          if (entrada) entrada.value = opcion;
        }
        comprobar();
      });
      caja.appendChild(boton);
    });
  }

  function cerrarTurno() {
    document.querySelectorAll(".comp-casilla, .comp-texto, .comp-opcion").forEach((e) => { e.disabled = true; });
    $("btn-comprobar").disabled = true;
    $("btn-pista").hidden = true;
    $("puntos").textContent = String(puntos);
    $("dominados").textContent = String(dominados);
    $("barra-progreso").style.width = `${(dominados / total) * 100}%`;
    $("btn-siguiente").textContent = fila.length ? "Siguiente" : "Ver resultados";
    $("btn-siguiente").hidden = false;
    $("btn-siguiente").focus();
  }

  /* ---------- Final ---------- */
  function terminar() {
    juego.hidden = true;
    resultado.hidden = false;
    window.scrollTo(0, 0);

    const maximo = total * PUNTOS_PRIMER_INTENTO;
    const porcentaje = Math.round((puntos / maximo) * 100);

    $("resultado-puntos").textContent = String(puntos);
    $("resultado-terminos").textContent = String(total);
    $("resultado-repasos").textContent = String(fallos);
    $("resumen-resultado").textContent =
      fallos === 0
        ? `Escribiste los ${total} términos sin equivocarte.`
        : porcentaje >= 70
          ? `Dominaste los ${total} términos. ${fallos} ${fallos === 1 ? "te costó" : "te costaron"} una vuelta extra.`
          : `Dominaste los ${total} términos, pero hubo ${fallos} repasos. Vale la pena volver a jugarlo.`;
  }

  function volverAlInicio() {
    juego.hidden = true;
    resultado.hidden = true;
    configuracion.hidden = false;
    window.scrollTo(0, 0);
  }

  /* ---------- Generar con IA ---------- */
  $("comp-form").onsubmit = async (e) => {
    e.preventDefault();

    if (!puedeUsarIA("completar")) {
      return mostrarMuroRegistro(
        "En la prueba puedes generar ejercicios con IA una vez. Crea tu cuenta para usarlo sin límite."
      );
    }

    $("generar").disabled = true;
    $("estado").textContent = "Generando los términos...";

    try {
      let material = $("material").value;
      const archivo = $("archivo").files[0];

      if (archivo) {
        if (archivo.size > 12 * 1024 * 1024) throw new Error("El archivo supera los 12 MB.");
        const respuesta = await fetch(SERVIDOR_IA + "/api/extraer?nombre=" + encodeURIComponent(archivo.name), {
          method: "POST",
          headers: { "Content-Type": "application/octet-stream" },
          body: archivo,
        });
        const datos = await respuesta.json().catch(() => ({}));
        if (!respuesta.ok) throw new Error(datos.error || "No se pudo leer el documento.");
        material += "\n" + datos.texto;
      }

      const dificultad = $("dificultad").value;
      const elegido = $("tipo").value;
      const formas = elegido === "todos" ? Object.keys(FORMAS) : [elegido];

      const respuesta = await fetch(SERVIDOR_IA + "/api/completar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tema: $("tema").value,
          cantidad: Number($("cantidad").value),
          dificultad,
          material: material.slice(0, 15000),
        }),
      });

      const datos = await respuesta.json().catch(() => ({}));
      registrarUsoIA("completar"); // la llamada ya se hizo, se cuenta aunque falle después

      if (!respuesta.ok) throw new Error(datos.error || "No se pudieron generar los ejercicios.");
      if (!Array.isArray(datos.terminos) || !datos.terminos.length) {
        throw new Error("No se recibieron términos válidos.");
      }

      $("estado").textContent =
        datos.terminos.length < datos.pedidos
          ? `Salieron ${datos.terminos.length} de los ${datos.pedidos} que pediste: tu material no daba para más sin inventar.`
          : "";

      arrancar(datos.terminos, datos.tema || $("tema").value, dificultad, formas);
    } catch (error) {
      $("estado").textContent = error instanceof TypeError && /fetch/i.test(error.message)
        ? "No se pudo conectar con el servidor de la IA. Revisa que esté encendido: en la carpeta server, corre npm start."
        : error.message;
    } finally {
      $("generar").disabled = false;
    }
  };

  /* ---------- Botones del juego ---------- */
  $("btn-comprobar").onclick = comprobar;
  $("btn-siguiente").onclick = siguienteTermino;
  $("btn-pista").onclick = () => {
    $("pista").textContent = actual.pista;
    $("btn-pista").hidden = true;
  };
  $("salir-partida").onclick = volverAlInicio;
  $("btn-otro").onclick = volverAlInicio;
}