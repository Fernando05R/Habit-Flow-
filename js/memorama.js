/* ===== Habit Flow · memorama =====
   Basado en la versión del equipo. Lo que cambió: las parejas ya no están
   escritas a mano, las pide la IA; las cartas son <button> para poder jugarse
   con el teclado; y el texto se pone con textContent y no con innerHTML,
   porque viene de la IA y no hay que confiarle etiquetas.

   El número de parejas de cada nivel es el mismo que el de NIVELES_MEMORAMA
   en server/server.js: si cambias uno, cambia el otro. */

const NIVELES_MEMORAMA = { facil: 4, media: 6, dificil: 8 };

/* Tiempo que quedan descubiertas dos cartas que no son pareja. */
const ESPERA_FALLO = 1100;

function iniciarMemorama() {
  const $ = (id) => document.getElementById(id);

  const tablero = $("tablero-memo");
  const configuracion = $("configuracion");
  const juego = $("juego");
  const dlgFin = $("dlg-fin");

  let pares = [];
  let volteadas = [];
  let bloqueado = false;
  let intentos = 0;
  let aciertos = 0;
  let segundos = 0;
  let reloj = null;
  let corriendo = false;

  /* ---------- Cronómetro ---------- */
  function pintarTiempo() {
    const minutos = String(Math.floor(segundos / 60)).padStart(2, "0");
    const restantes = String(segundos % 60).padStart(2, "0");
    $("tiempo").textContent = `${minutos}:${restantes}`;
  }

  // arranca en la primera carta, no al cargar: el tiempo cuenta desde que juegas
  function arrancarReloj() {
    if (corriendo) return;
    corriendo = true;
    reloj = setInterval(() => {
      segundos++;
      pintarTiempo();
    }, 1000);
  }

  function pararReloj() {
    clearInterval(reloj);
    corriendo = false;
  }

  /* ---------- Armar el tablero ---------- */
  function barajar(lista) {
    for (let i = lista.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [lista[i], lista[j]] = [lista[j], lista[i]];
    }
    return lista;
  }

  function crearCarta(datos, numero, total) {
    const carta = document.createElement("button");
    carta.type = "button";
    carta.className = "memo-carta";
    carta.dataset.id = datos.id;
    carta.dataset.tipo = datos.tipo;
    carta.dataset.etiquetaTapada = `Carta ${numero} de ${total}, sin voltear`;
    carta.setAttribute("aria-label", carta.dataset.etiquetaTapada);

    const frente = document.createElement("span");
    frente.className = "memo-cara memo-cara--frente";
    frente.textContent = "HF";

    const reverso = document.createElement("span");
    reverso.className = "memo-cara memo-cara--reverso";

    const etiqueta = document.createElement("span");
    etiqueta.className = `memo-etiqueta memo-etiqueta--${datos.tipo}`;
    etiqueta.textContent = datos.tipo === "concepto" ? "Concepto" : "Definición";

    const texto = document.createElement("span");
    texto.className = "memo-texto";
    texto.textContent = datos.texto; // viene de la IA: nunca como innerHTML

    reverso.append(etiqueta, texto);
    carta.append(frente, reverso);
    carta.addEventListener("click", () => voltear(carta, datos));
    return carta;
  }

  function empezar() {
    pararReloj();
    volteadas = [];
    bloqueado = false;
    intentos = 0;
    aciertos = 0;
    segundos = 0;

    $("intentos").textContent = "0";
    $("aciertos").textContent = "0";
    $("total-pares").textContent = String(pares.length);
    $("mensaje").textContent = "";
    pintarTiempo();
    dlgFin.close();

    const baraja = barajar(
      pares.flatMap((par, i) => [
        { id: i, tipo: "concepto", texto: par.concepto },
        { id: i, tipo: "definicion", texto: par.definicion },
      ])
    );

    tablero.replaceChildren();
    baraja.forEach((datos, i) => tablero.appendChild(crearCarta(datos, i + 1, baraja.length)));
  }

  /* ---------- Jugar ---------- */
  function voltear(carta, datos) {
    if (bloqueado || carta.classList.contains("volteada") || carta.classList.contains("acertada")) return;

    arrancarReloj();
    carta.classList.add("volteada");
    carta.setAttribute("aria-label", `${datos.tipo === "concepto" ? "Concepto" : "Definición"}: ${datos.texto}`);
    volteadas.push(carta);

    if (volteadas.length < 2) return;

    intentos++;
    $("intentos").textContent = String(intentos);
    comprobar();
  }

  function comprobar() {
    const [a, b] = volteadas;
    // pareja = mismo par, pero una carta es el concepto y la otra la definición
    const esPareja = a.dataset.id === b.dataset.id && a.dataset.tipo !== b.dataset.tipo;

    if (!esPareja) {
      bloqueado = true;
      $("mensaje").textContent = "Esas dos no van juntas.";
      setTimeout(() => {
        [a, b].forEach((c) => {
          c.classList.remove("volteada");
          c.setAttribute("aria-label", c.dataset.etiquetaTapada);
        });
        volteadas = [];
        bloqueado = false;
      }, ESPERA_FALLO);
      return;
    }

    [a, b].forEach((c) => {
      c.classList.add("acertada");
      c.disabled = true;
    });
    volteadas = [];
    aciertos++;
    $("aciertos").textContent = String(aciertos);
    $("mensaje").textContent = "¡Pareja encontrada!";

    if (aciertos === pares.length) terminar();
  }

  function terminar() {
    pararReloj();
    // el mínimo de intentos posible es una por pareja: eso sería el 100%
    const precision = Math.round((pares.length / intentos) * 100);
    $("mensaje-final").textContent =
      `Lo resolviste en ${$("tiempo").textContent} con ${intentos} intentos. Precisión: ${precision}%.`;
    setTimeout(() => dlgFin.showModal(), 500);
  }

  /* ---------- Botones del juego ---------- */
  $("reiniciar").onclick = empezar;

  $("ayuda").onclick = (e) => {
    const activa = tablero.classList.toggle("memo-tablero--ayuda");
    e.target.textContent = activa ? "Ayuda visual: encendida" : "Ayuda visual: apagada";
    e.target.setAttribute("aria-pressed", String(activa));
  };

  function volverAlTema() {
    pararReloj();
    dlgFin.close();
    juego.hidden = true;
    configuracion.hidden = false;
    $("tema").focus();
  }

  $("cambiar-tema").onclick = volverAlTema;
  $("otro-tema").onclick = volverAlTema;
  $("otra-vez").onclick = () => { dlgFin.close(); empezar(); };

  /* ---------- Generar con IA ---------- */
  $("memo-form").onsubmit = async (e) => {
    e.preventDefault();

    // En el modo de prueba la IA se puede usar una vez por herramienta
    if (!puedeUsarIA("memorama")) {
      return mostrarMuroRegistro(
        "En la prueba puedes generar un memorama con IA. Crea tu cuenta para usarlo sin límite."
      );
    }

    $("generar").disabled = true;
    $("estado").textContent = "Generando el memorama...";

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
        const resultado = await respuesta.json().catch(() => ({}));
        if (!respuesta.ok) throw new Error(resultado.error || "No se pudo leer el documento.");
        material += "\n" + resultado.texto;
      }

      const respuesta = await fetch(SERVIDOR_IA + "/api/memorama", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tema: $("tema").value,
          dificultad: $("nivel").value,
          material: material.slice(0, 15000),
        }),
      });

      const resultado = await respuesta.json().catch(() => ({}));
      registrarUsoIA("memorama"); // la llamada ya se hizo, se cuenta aunque falle después

      if (!respuesta.ok) throw new Error(resultado.error || "No se pudo generar el memorama.");
      if (!Array.isArray(resultado.pares) || !resultado.pares.length) {
        throw new Error("No se recibieron parejas válidas.");
      }

      pares = resultado.pares;
      $("titulo-juego").textContent = resultado.tema || $("tema").value;

      empezar();
      $("estado").textContent = "";
      configuracion.hidden = true;
      juego.hidden = false;
      window.scrollTo(0, 0);
    } catch (error) {
      $("estado").textContent = error instanceof TypeError && /fetch/i.test(error.message)
        ? "No se pudo conectar con el servidor de la IA. Revisa que esté encendido: en la carpeta server, corre npm start."
        : error.message;
    } finally {
      $("generar").disabled = false;
    }
  };
}