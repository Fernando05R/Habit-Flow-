/* ===== Habit Flow · mazos y tarjetas =====
   Datos (guardados en el navegador por ahora), formato seguro de texto y lógica de estudio.
   Cuando exista el backend con base de datos, solo hay que reemplazar las funciones de la
   sección "Datos" por llamadas a la API; las páginas no cambian. */

const LIMITE_TARJETAS = 25;
// Tope de texto por cara. Sin esto cabía una tarjeta de miles de caracteres,
// que descuadra el estudio y llena el almacenamiento del navegador.
const LIMITE_ANVERSO = 500;
const LIMITE_REVERSO = 1000;

/* ---------- Utilidades ---------- */
const ahoraISO = () => new Date().toISOString();

function formatearFecha(iso) {
  return new Date(iso).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" });
}

function escaparHtml(texto) {
  return String(texto).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function textoAHtml(texto) {
  return escaparHtml(texto).replace(/\r?\n/g, "<br>");
}

/* ---------- Formato seguro ----------
   Todo el contenido (escrito por el usuario o por la IA) pasa por limpiarHtml antes de guardarse
   y antes de mostrarse: solo se permiten las etiquetas y estilos del editor. */
const ETIQUETAS_PERMITIDAS = new Set(["B", "STRONG", "I", "EM", "U", "BR", "P", "DIV", "UL", "OL", "LI", "SUB", "SUP", "SPAN", "FONT"]);
const ETIQUETAS_PROHIBIDAS = new Set(["SCRIPT", "STYLE", "IFRAME", "OBJECT", "EMBED", "TEMPLATE", "NOSCRIPT"]);

function estiloSeguro(texto) {
  const reglas = [];
  String(texto).split(";").forEach((par) => {
    const partes = par.split(":");
    if (partes.length < 2) return;
    const propiedad = partes[0].trim().toLowerCase();
    const valor = partes.slice(1).join(":").trim().toLowerCase();
    if (propiedad === "color" && /^(#[0-9a-f]{3,8}|rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\))$/.test(valor)) {
      reglas.push(`color: ${valor}`);
    } else if (propiedad === "text-align" && /^(left|right|center|justify)$/.test(valor)) {
      reglas.push(`text-align: ${valor}`);
    }
  });
  return reglas.join("; ");
}

function limpiarHtml(html) {
  const documento = new DOMParser().parseFromString(String(html || ""), "text/html");
  const salida = document.createElement("div");

  function copiar(origen, destino) {
    origen.childNodes.forEach((nodo) => {
      if (nodo.nodeType === 3) { destino.append(document.createTextNode(nodo.textContent)); return; }
      if (nodo.nodeType !== 1) return;
      const etiqueta = nodo.tagName;
      if (ETIQUETAS_PROHIBIDAS.has(etiqueta)) return;
      if (!ETIQUETAS_PERMITIDAS.has(etiqueta)) { copiar(nodo, destino); return; } // quita la etiqueta, conserva el texto
      const nuevo = document.createElement(etiqueta === "FONT" ? "span" : etiqueta);
      let estilo = "";
      if (etiqueta === "FONT" && nodo.getAttribute("color")) estilo = estiloSeguro("color:" + nodo.getAttribute("color"));
      if (nodo.getAttribute("style")) estilo = [estilo, estiloSeguro(nodo.getAttribute("style"))].filter(Boolean).join("; ");
      if (estilo) nuevo.setAttribute("style", estilo);
      copiar(nodo, nuevo);
      destino.append(nuevo);
    });
  }
  copiar(documento.body, salida);
  return salida.innerHTML.trim();
}

function textoPlano(html) {
  const cuerpo = new DOMParser().parseFromString(String(html || ""), "text/html").body;
  return (cuerpo.textContent || "").replace(/\u00a0/g, " ").trim();
}

function normalizarEtiquetas(entrada) {
  const lista = Array.isArray(entrada) ? entrada : String(entrada || "").split(/[\s,;]+/);
  const unicas = [];
  lista.map((e) => String(e).trim().toLowerCase().slice(0, 30)).filter(Boolean).forEach((e) => {
    if (!unicas.includes(e)) unicas.push(e);
  });
  return unicas.slice(0, 10);
}

/* ---------- Datos (por usuario) ---------- */
function claveMazos() {
  const sesion = obtenerSesion();
  if (!sesion) throw new Error("No hay una sesión iniciada.");
  return `hf_mazos_${sesion.id}`; // cada usuario solo ve sus propios mazos
}
// Los mazos viven en MySQL. Se cargan una vez al abrir la pagina y quedan
// en memoria; cada cambio se manda al servidor en segundo plano.
// Si no hay cuenta (modo prueba), se sigue usando el navegador como antes.
let MAZOS_EN_MEMORIA = [];
let MODO_SERVIDOR = true;

async function cargarMazos() {
  try {
    const r = await fetch("api/mazos.php", { credentials: "same-origin" });
    if (r.ok) {
      MAZOS_EN_MEMORIA = await r.json();
      MODO_SERVIDOR = true;
      return;
    }
  } catch { /* sin servidor: se usa el navegador */ }

  MODO_SERVIDOR = false;
  try {
    const datos = JSON.parse(localStorage.getItem(claveMazos()));
    MAZOS_EN_MEMORIA = Array.isArray(datos) ? datos : [];
  } catch {
    MAZOS_EN_MEMORIA = [];
  }
}

function leerMazos() {
  return MAZOS_EN_MEMORIA;
}

function guardarMazos(lista) {
  MAZOS_EN_MEMORIA = lista;

  if (!MODO_SERVIDOR) {
    guardarEnAlmacen(claveMazos(), JSON.stringify(lista));
    return;
  }

  fetch("api/mazos.php", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(lista),
  }).catch(() => {
    alert("No se pudo guardar en el servidor. Revisa la conexion y recarga la pagina.");
  });
}

function mazosOrdenados() {
  return leerMazos().sort((a, b) => b.modificado.localeCompare(a.modificado));
}
function obtenerMazo(id) {
  return leerMazos().find((m) => m.id === id) || null;
}

function validarNombreMazo(nombre) {
  const limpio = String(nombre || "").trim().replace(/\s+/g, " ");
  if (!limpio) throw new Error("Escribe un nombre para el mazo.");
  if (limpio.length > 60) throw new Error("El nombre es muy largo (máximo 60 caracteres).");
  return limpio;
}

function crearMazo({ nombre, descripcion = "" }) {
  const lista = leerMazos();
  if (esInvitado() && lista.length >= LIMITES_INVITADO.mazos) {
    throw errorDeCupo("En la prueba puedes crear un mazo. Crea tu cuenta para tener todos los que quieras.");
  }
  const ahora = ahoraISO();
  const mazo = {
    id: crypto.randomUUID(), nombre: validarNombreMazo(nombre),
    descripcion: String(descripcion).trim().slice(0, 200),
    creado: ahora, modificado: ahora, tarjetas: [],
  };
  lista.push(mazo);
  guardarMazos(lista);
  return mazo;
}

function modificarMazo(id, cambios) {
  const lista = leerMazos();
  const mazo = lista.find((m) => m.id === id);
  if (!mazo) throw new Error("No se encontró el mazo.");
  cambios(mazo); // si lanza un error, no se guarda nada
  mazo.modificado = ahoraISO();
  guardarMazos(lista);
  return mazo;
}
function actualizarMazo(id, { nombre, descripcion }) {
  const nuevo = validarNombreMazo(nombre);
  return modificarMazo(id, (m) => {
    m.nombre = nuevo;
    m.descripcion = String(descripcion || "").trim().slice(0, 200);
  });
}
function eliminarMazo(id) {
  guardarMazos(leerMazos().filter((m) => m.id !== id));
}

function prepararTarjeta(datos) {
  const anverso = limpiarHtml(datos.anverso);
  const reverso = limpiarHtml(datos.reverso);
  const largoAnverso = textoPlano(anverso).length;
  const largoReverso = textoPlano(reverso).length;
  if (!largoAnverso) throw new Error("El anverso no puede estar vacío.");
  if (!largoReverso) throw new Error("El reverso no puede estar vacío.");
  if (largoAnverso > LIMITE_ANVERSO) {
    throw new Error(`El anverso es muy largo: ${largoAnverso} caracteres de ${LIMITE_ANVERSO}. Una pregunta corta se estudia mejor.`);
  }
  if (largoReverso > LIMITE_REVERSO) {
    throw new Error(`El reverso es muy largo: ${largoReverso} caracteres de ${LIMITE_REVERSO}. Si no cabe, pártelo en dos tarjetas.`);
  }
  return { anverso, reverso, etiquetas: normalizarEtiquetas(datos.etiquetas) };
}

function agregarTarjeta(mazoId, datos) {
  const tarjeta = prepararTarjeta(datos);
  return modificarMazo(mazoId, (m) => {
    if (esInvitado() && m.tarjetas.length >= LIMITES_INVITADO.tarjetas) {
      throw errorDeCupo(`En la prueba puedes tener ${LIMITES_INVITADO.tarjetas} tarjetas por mazo. Crea tu cuenta para llegar a ${LIMITE_TARJETAS}.`);
    }
    if (m.tarjetas.length >= LIMITE_TARJETAS) {
      throw new Error(`Este mazo ya tiene el máximo de ${LIMITE_TARJETAS} tarjetas.`);
    }
    const ahora = ahoraISO();
    m.tarjetas.push({ id: crypto.randomUUID(), ...tarjeta, creado: ahora, modificado: ahora });
  });
}
function editarTarjeta(mazoId, tarjetaId, datos) {
  const nueva = prepararTarjeta(datos);
  return modificarMazo(mazoId, (m) => {
    const t = m.tarjetas.find((x) => x.id === tarjetaId);
    if (!t) throw new Error("No se encontró la tarjeta.");
    Object.assign(t, nueva, { modificado: ahoraISO() });
  });
}
function eliminarTarjeta(mazoId, tarjetaId) {
  return modificarMazo(mazoId, (m) => { m.tarjetas = m.tarjetas.filter((t) => t.id !== tarjetaId); });
}

/* Crea un mazo completo (lo usa la IA tras la confirmación del usuario). Todo o nada. */
function crearMazoConTarjetas(nombre, tarjetas, descripcion = "") {
  const nombreLimpio = validarNombreMazo(nombre);
  if (esInvitado() && leerMazos().length >= LIMITES_INVITADO.mazos) {
    throw errorDeCupo("En la prueba puedes crear un mazo. Crea tu cuenta para tener todos los que quieras.");
  }
  if (!tarjetas.length) throw new Error("El mazo necesita al menos una tarjeta.");
  if (tarjetas.length > LIMITE_TARJETAS) throw new Error(`Un mazo puede tener máximo ${LIMITE_TARJETAS} tarjetas.`);
  const preparadas = tarjetas.map((t, i) => {
    try { return prepararTarjeta({ anverso: textoAHtml(t.anverso), reverso: textoAHtml(t.reverso) }); }
    catch (err) { throw new Error(`Tarjeta ${i + 1}: ${err.message}`); }
  });
  const lista = leerMazos();
  const ahora = ahoraISO();
  const mazo = {
    id: crypto.randomUUID(), nombre: nombreLimpio,
    descripcion: String(descripcion).trim().slice(0, 200), creado: ahora, modificado: ahora,
    tarjetas: preparadas.map((t) => ({ id: crypto.randomUUID(), ...t, creado: ahora, modificado: ahora })),
  };
  lista.push(mazo);
  guardarMazos(lista);
  return mazo;
}

/* ---------- Orden aleatorio para estudiar ---------- */
function barajar(lista) {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { barajar, LIMITE_TARJETAS };
}