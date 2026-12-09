/* ===== Habit Flow · pantalla principal de Flashcards (lista de mazos, crear mazo, crear con IA) ===== */
const MAX_MATERIAL_CLIENTE = 15000;

function iniciarFlashcards() {
  if (!obtenerSesion()) return; // protegerPagina() ya lo está redirigiendo al login

  const listaMazos = document.getElementById("mazos");
  const dlgMazo = document.getElementById("dlg-mazo");
  const formMazo = document.getElementById("form-mazo");
  const dlgIa = document.getElementById("dlg-ia");

  /* ---------- Lista de mazos ---------- */
  function pintarMazos() {
    const mazos = mazosOrdenados();
    listaMazos.replaceChildren();
    if (!mazos.length) {
      pintarVacio(listaMazos, {
        dibujo: "mazos",
        titulo: "Aquí van a vivir tus mazos",
        texto: "Un mazo guarda tus tarjetas de un tema. Escribe el tema y deja que la IA arme las primeras, o créalas tú.",
        accion: { texto: "Crear mi primer mazo con IA", alTocar: () => document.getElementById("btn-ia").click() },
      });
      return;
    }
    mazos.forEach((m) => {
      const enlace = document.createElement("a");
      enlace.className = "mazo";
      enlace.href = `mazo.html?id=${encodeURIComponent(m.id)}`;
      const nombre = document.createElement("strong");
      nombre.textContent = m.nombre;
      enlace.append(nombre);
      if (m.descripcion) {
        const desc = document.createElement("span");
        desc.className = "mazo__descripcion";
        desc.textContent = m.descripcion;
        enlace.append(desc);
      }
      const cantidad = document.createElement("span");
      cantidad.textContent = m.tarjetas.length === 1 ? "1 tarjeta" : `${m.tarjetas.length} tarjetas`;
      const fecha = document.createElement("span");
      fecha.className = "mazo__fecha";
      fecha.textContent = `Modificado: ${formatearFecha(m.modificado)}`;
      enlace.append(cantidad, fecha);
      listaMazos.append(enlace);
    });
  }

  [dlgMazo, dlgIa].forEach((dlg) => {
    dlg.querySelectorAll("[data-cerrar]").forEach((b) => b.addEventListener("click", () => dlg.close()));
  });

  /* ---------- Crear mazo (manual) ----------
     Un solo camino: nombre y descripción, y de ahí al mazo para añadir las tarjetas. */
  function mensajeMazo(texto) {
    const caja = document.getElementById("mensaje-mazo");
    caja.textContent = texto;
    caja.className = texto ? "mensaje mensaje--visible mensaje--error" : "mensaje";
  }
  document.getElementById("btn-mazo").addEventListener("click", () => {
    formMazo.reset();
    mensajeMazo("");
    dlgMazo.showModal();
    document.getElementById("nombre-mazo").focus();
  });

  formMazo.addEventListener("submit", (e) => {
    e.preventDefault();
    try {
      const mazo = crearMazo({
        nombre: document.getElementById("nombre-mazo").value,
        descripcion: document.getElementById("descripcion-mazo").value,
      });
      window.location.href = `mazo.html?id=${encodeURIComponent(mazo.id)}`;
    } catch (err) {
      if (manejarErrorDeCupo(err)) { dlgMazo.close(); return; }
      mensajeMazo(err.message);
    }
  });

  /* ---------- Crear con IA ---------- */
  const formIa = document.getElementById("form-ia");
  const previa = document.getElementById("ia-previa");
  const listaPrevia = document.getElementById("ia-lista");
  const estadoIa = document.getElementById("ia-estado");
  const botonGenerar = document.getElementById("ia-generar");
  const campoMaterial = document.getElementById("ia-material");
  const campoArchivo = document.getElementById("ia-archivo");
  const estadoArchivo = document.getElementById("ia-archivo-estado");
  const cuenta = document.getElementById("ia-cuenta");
  let textoArchivo = "";   // texto que devolvió el servidor al leer el archivo
  let nombreArchivo = "";

  function mensajeIa(texto) {
    const caja = document.getElementById("mensaje-ia");
    caja.textContent = texto;
    caja.className = texto ? "mensaje mensaje--visible mensaje--error" : "mensaje";
  }

  /* El material que se manda es lo pegado + lo del archivo, recortado al máximo */
  function materialCompleto() {
    return [campoMaterial.value.trim(), textoArchivo].filter(Boolean).join("\n\n").slice(0, MAX_MATERIAL_CLIENTE);
  }
  function actualizarCuenta() {
    const total = [campoMaterial.value.trim(), textoArchivo].filter(Boolean).join("\n\n").length;
    if (!total) {
      cuenta.textContent = "Sin material: la IA usará lo que sepa del tema.";
      return;
    }
    const tope = total > MAX_MATERIAL_CLIENTE;
    cuenta.textContent = tope
      ? `${total.toLocaleString("es-MX")} caracteres. Solo se usarán los primeros ${MAX_MATERIAL_CLIENTE.toLocaleString("es-MX")}.`
      : `${total.toLocaleString("es-MX")} de ${MAX_MATERIAL_CLIENTE.toLocaleString("es-MX")} caracteres de material.`;
  }
  campoMaterial.addEventListener("input", actualizarCuenta);

  function limpiarArchivo() {
    textoArchivo = "";
    nombreArchivo = "";
    campoArchivo.value = "";
    estadoArchivo.hidden = true;
    estadoArchivo.replaceChildren();
    actualizarCuenta();
  }

  function mostrarArchivo(datos) {
    estadoArchivo.replaceChildren();
    const texto = document.createElement("span");
    const recorte = datos.recortado ? ` (se usarán los primeros ${MAX_MATERIAL_CLIENTE.toLocaleString("es-MX")})` : "";
    texto.textContent = `${datos.nombre} · ${datos.caracteres.toLocaleString("es-MX")} caracteres${recorte}`;
    const quitar = document.createElement("button");
    quitar.type = "button";
    quitar.className = "guardar";
    quitar.textContent = "Quitar";
    quitar.addEventListener("click", limpiarArchivo);
    estadoArchivo.append(texto, quitar);
    estadoArchivo.hidden = false;
  }

  campoArchivo.addEventListener("change", async () => {
    const archivo = campoArchivo.files && campoArchivo.files[0];
    if (!archivo) return limpiarArchivo();
    mensajeIa("");
    estadoArchivo.hidden = false;
    estadoArchivo.replaceChildren(document.createTextNode(`Leyendo ${archivo.name}…`));
    botonGenerar.disabled = true;
    try {
      const resp = await fetch(`${SERVIDOR_IA}/api/extraer?nombre=${encodeURIComponent(archivo.name)}`, {
        method: "POST",
        headers: { "Content-Type": "application/octet-stream" },
        body: archivo,
      });
      const datos = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(datos.error || "No se pudo leer el archivo.");
      textoArchivo = datos.texto;
      nombreArchivo = datos.nombre;
      mostrarArchivo(datos);
      actualizarCuenta();
    } catch (err) {
      limpiarArchivo();
      mensajeIa(err instanceof TypeError
        ? "No se pudo conectar con el servidor de la IA. Revisa que esté encendido: en la carpeta server, corre npm start."
        : err.message);
    } finally {
      botonGenerar.disabled = false;
    }
  });

  document.getElementById("btn-ia").addEventListener("click", () => {
    if (!puedeUsarIA("flashcards")) {
      return mostrarMuroRegistro("En la prueba puedes generar un mazo con IA. Crea tu cuenta para usarla sin límite.");
    }
    formIa.reset();
    limpiarArchivo();
    formIa.hidden = false;
    previa.hidden = true;
    mensajeIa("");
    dlgIa.showModal();
    document.getElementById("ia-tema").focus();
  });

  // Si el nombre está vacío, sugiere el tema como nombre del mazo
  /* El tema se sugiere como nombre del mazo, pero NUNCA se escribe dentro del
     campo: antes se rellenaba al salir del tema, y como para entonces el
     usuario ya había hecho clic en "nombre", su cursor caía a media palabra y
     lo que escribía se insertaba dentro del texto aparecido
     ("Capa de transporte dModelo OSIel modelo OSI"). Ahora va de marcador de
     posición: se ve gris, no estorba, y si lo dejas vacío se usa el tema. */
  document.getElementById("ia-tema").addEventListener("input", (e) => {
    const sugerido = e.target.value.trim().slice(0, 60);
    document.getElementById("ia-nombre").placeholder = sugerido || "El mismo que el tema";
  });

  formIa.addEventListener("submit", async (e) => {
    e.preventDefault();
    mensajeIa("");
    const tema = document.getElementById("ia-tema").value.trim();
    const cantidad = Number(document.getElementById("ia-cantidad").value);
    const dificultad = document.getElementById("ia-dificultad").value;
    const material = materialCompleto();

    if (!tema) return mensajeIa("Escribe un tema para generar las tarjetas.");
    // sin nombre, el mazo se llama como el tema
    const nombre = document.getElementById("ia-nombre").value.trim() || tema.slice(0, 60);

    botonGenerar.disabled = true;
    estadoIa.classList.add("estado--visible");
    try {
      const resp = await fetch(SERVIDOR_IA + "/api/flashcards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tema, cantidad, dificultad, material }),
      });
      const datos = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(datos.error || "No se pudieron generar las tarjetas.");
      registrarUsoIA("flashcards"); // la llamada ya se hizo, se cuenta aunque no confirme
      mostrarVistaPrevia(nombre, datos.flashcards, tema, datos.pedidas);
    } catch (err) {
      mensajeIa(err instanceof TypeError
        ? "No se pudo conectar con el servidor de la IA. Revisa que esté encendido: en la carpeta server, corre npm start."
        : err.message);
    } finally {
      botonGenerar.disabled = false;
      estadoIa.classList.remove("estado--visible");
    }
  });

  /* Vista previa editable: no se guarda nada hasta confirmar */
  let nombreBorrador = "";
  let descripcionBorrador = "";
  let faltaron = 0; // cuántas se habían pedido, cuando salieron menos

  function mostrarVistaPrevia(nombre, tarjetas, tema, pedidas) {
    nombreBorrador = nombre;
    descripcionBorrador = tema;
    // si el material no daba para todas, la IA devuelve menos en vez de inventar
    faltaron = pedidas && tarjetas.length < pedidas ? pedidas : 0;
    listaPrevia.replaceChildren();
    // se recorta al tope para que nada falle al confirmar; queda editable por si hay que ajustarlo
    tarjetas.forEach((t) => agregarFilaPrevia(
      String(t.pregunta).slice(0, LIMITE_ANVERSO), String(t.respuesta).slice(0, LIMITE_REVERSO)));
    actualizarResumen();
    formIa.hidden = true;
    previa.hidden = false;
  }

  function actualizarResumen() {
    const n = listaPrevia.children.length;
    const fuente = nombreArchivo || campoMaterial.value.trim() ? " Están hechas con tu material." : "";
    const corto = faltaron
      ? ` Salieron ${n} de las ${faltaron} que pediste: tu material no daba para más sin inventar. Si quieres el mazo completo, agrega más apuntes y vuelve a generar.`
      : "";
    document.getElementById("ia-resumen").textContent =
      `Mazo “${nombreBorrador}”: ${n} ${n === 1 ? "tarjeta" : "tarjetas"}.${fuente}${corto} Revisa y edita lo que necesites; el mazo se crea al confirmar.`;
  }

  function agregarFilaPrevia(anverso, reverso) {
    const fila = document.createElement("article");
    fila.className = "previa__tarjeta";

    const campos = document.createElement("div");
    campos.className = "previa__campos";
    const crearCampo = (etiqueta, valor, filas, max) => {
      const label = document.createElement("label");
      label.textContent = etiqueta;
      const area = document.createElement("textarea");
      area.rows = filas;
      area.maxLength = max;
      area.value = valor;
      label.append(area);
      return label;
    };
    campos.append(crearCampo("Anverso", anverso, 2, LIMITE_ANVERSO), crearCampo("Reverso", reverso, 3, LIMITE_REVERSO));

    const quitar = document.createElement("button");
    quitar.type = "button";
    quitar.className = "guardar";
    quitar.textContent = "Quitar";
    quitar.addEventListener("click", () => { fila.remove(); actualizarResumen(); });

    fila.append(campos, quitar);
    listaPrevia.append(fila);
  }

  document.getElementById("ia-volver").addEventListener("click", () => {
    previa.hidden = true;
    formIa.hidden = false;
    mensajeIa("");
  });

  document.getElementById("ia-confirmar").addEventListener("click", () => {
    mensajeIa("");
    const tarjetas = [...listaPrevia.children].map((fila) => {
      const [anverso, reverso] = fila.querySelectorAll("textarea");
      return { anverso: anverso.value, reverso: reverso.value };
    });
    if (tarjetas.some((t) => !t.anverso.trim() || !t.reverso.trim())) {
      return mensajeIa("Hay tarjetas con el anverso o el reverso vacío. Complétalas o quítalas.");
    }
    try {
      const mazo = crearMazoConTarjetas(nombreBorrador, tarjetas, descripcionBorrador);
      window.location.href = `mazo.html?id=${encodeURIComponent(mazo.id)}`;
    } catch (err) {
      if (manejarErrorDeCupo(err)) { dlgIa.close(); return; }
      mensajeIa(err.message);
    }
  });

  actualizarCuenta();
  pintarMazos();
}