/* ===== Habit Flow · exámenes: datos, calificación y formulario de preguntas =====
   Los exámenes se guardan en el navegador (por usuario) por ahora. Cuando exista la base de datos,
   solo hay que reemplazar las funciones de "Datos"; las pantallas no cambian. */
const LIMITE_PREGUNTAS = 25;
const MAX_INTENTOS_GUARDADOS = 50;

const ahoraExamen = () => new Date().toISOString();
function fechaExamen(iso) {
  return new Date(iso).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" });
}
const recortar = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/* ---------- Datos ---------- */
function claveExamenes() {
  const sesion = obtenerSesion();
  if (!sesion) throw new Error("No hay una sesión iniciada.");
  return `hf_examenes_${sesion.id}`; // cada usuario solo ve los suyos
}
function leerExamenes() {
  try {
    const datos = JSON.parse(localStorage.getItem(claveExamenes()));
    return Array.isArray(datos) ? datos : [];
  } catch { return []; }
}
function guardarExamenes(lista) { guardarEnAlmacen(claveExamenes(), JSON.stringify(lista)); }
function examenesOrdenados() { return leerExamenes().sort((a, b) => b.modificado.localeCompare(a.modificado)); }
function obtenerExamen(id) { return leerExamenes().find((e) => e.id === id) || null; }

function validarNombreExamen(nombre) {
  const limpio = String(nombre || "").trim().replace(/\s+/g, " ");
  if (!limpio) throw new Error("Escribe un nombre para el examen.");
  if (limpio.length > 60) throw new Error("El nombre es muy largo (máximo 60 caracteres).");
  return limpio;
}

function prepararPregunta(p) {
  const enunciado = recortar(p.enunciado, 300);
  if (!enunciado) throw new Error("El enunciado no puede estar vacío.");
  if (p.tipo === "multiple") {
    const opciones = (Array.isArray(p.opciones) ? p.opciones : []).map((o) => recortar(o, 200));
    if (opciones.length !== 4 || opciones.some((o) => !o)) throw new Error("Escribe las 4 opciones.");
    if (new Set(opciones.map((o) => o.toLowerCase())).size !== 4) throw new Error("Las 4 opciones deben ser distintas.");
    const correcta = Number(p.correcta);
    if (!Number.isInteger(correcta) || correcta < 0 || correcta > 3) throw new Error("Marca cuál es la opción correcta.");
    return { tipo: "multiple", enunciado, opciones, correcta, explicacion: recortar(p.explicacion, 300) };
  }
  if (p.tipo === "abierta") {
    const respuesta_modelo = recortar(p.respuesta_modelo, 600);
    if (!respuesta_modelo) throw new Error("Escribe la respuesta modelo (sirve para evaluar tus respuestas).");
    return { tipo: "abierta", enunciado, respuesta_modelo };
  }
  throw new Error("El tipo de pregunta no es válido.");
}

function modificarExamen(id, cambios) {
  const lista = leerExamenes();
  const examen = lista.find((e) => e.id === id);
  if (!examen) throw new Error("No se encontró el examen.");
  cambios(examen); // si lanza un error, no se guarda nada
  examen.modificado = ahoraExamen();
  guardarExamenes(lista);
  return examen;
}
function crearExamen({ nombre }) {
  const lista = leerExamenes();
  if (esInvitado() && lista.length >= LIMITES_INVITADO.examenes) {
    throw errorDeCupo("En la prueba puedes crear un examen. Crea tu cuenta para tener todos los que quieras.");
  }
  const ahora = ahoraExamen();
  const examen = { id: crypto.randomUUID(), nombre: validarNombreExamen(nombre), creado: ahora, modificado: ahora, preguntas: [], intentos: [] };
  lista.push(examen);
  guardarExamenes(lista);
  return examen;
}
function renombrarExamen(id, nombre) {
  const nuevo = validarNombreExamen(nombre);
  return modificarExamen(id, (e) => { e.nombre = nuevo; });
}
function eliminarExamen(id) { guardarExamenes(leerExamenes().filter((e) => e.id !== id)); }

function agregarPregunta(examenId, datos) {
  const pregunta = prepararPregunta(datos);
  return modificarExamen(examenId, (e) => {
    if (esInvitado() && e.preguntas.length >= LIMITES_INVITADO.preguntas) {
      throw errorDeCupo(`En la prueba puedes tener ${LIMITES_INVITADO.preguntas} preguntas por examen. Crea tu cuenta para llegar a ${LIMITE_PREGUNTAS}.`);
    }
    if (e.preguntas.length >= LIMITE_PREGUNTAS) throw new Error(`Este examen ya tiene el máximo de ${LIMITE_PREGUNTAS} preguntas.`);
    e.preguntas.push({ id: crypto.randomUUID(), ...pregunta });
  });
}
function editarPregunta(examenId, preguntaId, datos) {
  const nueva = prepararPregunta(datos);
  return modificarExamen(examenId, (e) => {
    const i = e.preguntas.findIndex((p) => p.id === preguntaId);
    if (i < 0) throw new Error("No se encontró la pregunta.");
    e.preguntas[i] = { id: preguntaId, ...nueva };
  });
}
function eliminarPregunta(examenId, preguntaId) {
  return modificarExamen(examenId, (e) => { e.preguntas = e.preguntas.filter((p) => p.id !== preguntaId); });
}

/* Crea un examen completo (lo usa la IA tras la confirmación). Todo o nada. */
function crearExamenConPreguntas(nombre, preguntas) {
  const nombreLimpio = validarNombreExamen(nombre);
  if (esInvitado() && leerExamenes().length >= LIMITES_INVITADO.examenes) {
    throw errorDeCupo("En la prueba puedes crear un examen. Crea tu cuenta para tener todos los que quieras.");
  }
  if (!preguntas.length) throw new Error("El examen necesita al menos una pregunta.");
  if (preguntas.length > LIMITE_PREGUNTAS) throw new Error(`Un examen puede tener máximo ${LIMITE_PREGUNTAS} preguntas.`);
  const preparadas = preguntas.map(prepararPregunta);
  const lista = leerExamenes();
  const ahora = ahoraExamen();
  const examen = {
    id: crypto.randomUUID(), nombre: nombreLimpio, creado: ahora, modificado: ahora, intentos: [],
    preguntas: preparadas.map((p) => ({ id: crypto.randomUUID(), ...p })),
  };
  lista.push(examen);
  guardarExamenes(lista);
  return examen;
}

/* ---------- Calificación e historial ---------- */
const PUNTOS = { correcta: 1, parcial: 0.5, incorrecta: 0 };

function calcularResultado(veredictos) {
  const total = veredictos.length;
  const correctas = veredictos.filter((v) => v === "correcta").length;
  const parciales = veredictos.filter((v) => v === "parcial").length;
  const incorrectas = total - correctas - parciales;
  const puntos = correctas + parciales * PUNTOS.parcial;
  const nota = total ? Math.round((puntos / total) * 100) / 10 : 0; // de 0 a 10, un decimal
  return { total, correctas, parciales, incorrectas, nota };
}

function guardarIntento(examenId, resultado) {
  const lista = leerExamenes();
  const examen = lista.find((e) => e.id === examenId);
  if (!examen) return; // el examen se eliminó durante el intento
  examen.intentos = [...(examen.intentos || []), { id: crypto.randomUUID(), fecha: ahoraExamen(), ...resultado }].slice(-MAX_INTENTOS_GUARDADOS);
  // para no llenar el almacenamiento, solo los 10 intentos más recientes conservan el detalle de la revisión
  examen.intentos.slice(0, -10).forEach((i) => { delete i.detalle; });
  guardarExamenes(lista); // no cambia la fecha de modificación del examen
}
function resumenIntentos(examen) {
  const intentos = examen.intentos || [];
  if (!intentos.length) return null;
  return { cantidad: intentos.length, ultimo: intentos[intentos.length - 1].nota, mejor: Math.max(...intentos.map((i) => i.nota)) };
}
function mezclarLista(lista) {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

/* ---------- Formulario de una pregunta (editor y vista previa de la IA) ----------
   Devuelve { el, leer() }. leer() lanza un Error con un mensaje claro si hay algo mal. */
let contadorFormularios = 0;
function crearFormularioPregunta(pregunta = null) {
  const n = ++contadorFormularios;
  const p = pregunta || { tipo: "multiple", opciones: ["", "", "", ""], correcta: 0 };
  const el = document.createElement("div");
  el.className = "pregunta-form";

  const campo = (etiqueta, control) => {
    const l = document.createElement("label");
    l.className = "pregunta-form__campo";
    const t = document.createElement("span");
    t.textContent = etiqueta;
    l.append(t, control);
    return l;
  };

  const tipo = document.createElement("select");
  [["multiple", "Opción múltiple"], ["abierta", "Abierta"]].forEach(([v, t]) => {
    const o = document.createElement("option"); o.value = v; o.textContent = t; tipo.append(o);
  });
  tipo.value = p.tipo;

  const enunciado = document.createElement("textarea");
  enunciado.rows = 2; enunciado.maxLength = 300; enunciado.value = p.enunciado || "";

  const bloqueMultiple = document.createElement("div");
  bloqueMultiple.className = "pregunta-form__multiple";
  const opciones = [];
  const radios = [];
  for (let i = 0; i < 4; i++) {
    const fila = document.createElement("div");
    fila.className = "opcion-fila";
    const radio = document.createElement("input");
    radio.type = "radio"; radio.name = `correcta-${n}`; radio.value = String(i);
    radio.setAttribute("aria-label", `Marcar la opción ${i + 1} como correcta`);
    radio.checked = Number(p.correcta) === i;
    const texto = document.createElement("input");
    texto.type = "text"; texto.maxLength = 200; texto.placeholder = `Opción ${i + 1}`;
    texto.value = (p.opciones && p.opciones[i]) || "";
    texto.setAttribute("aria-label", `Texto de la opción ${i + 1}`);
    fila.append(radio, texto);
    bloqueMultiple.append(fila);
    radios.push(radio); opciones.push(texto);
  }
  const ayuda = document.createElement("p");
  ayuda.className = "contador";
  ayuda.textContent = "Marca con el círculo cuál es la opción correcta.";
  const explicacion = document.createElement("input");
  explicacion.type = "text"; explicacion.maxLength = 300; explicacion.value = p.explicacion || "";
  bloqueMultiple.append(ayuda, campo("Explicación breve (opcional)", explicacion));

  const bloqueAbierta = document.createElement("div");
  const modelo = document.createElement("textarea");
  modelo.rows = 3; modelo.maxLength = 600; modelo.value = p.respuesta_modelo || "";
  bloqueAbierta.append(campo("Respuesta modelo (la IA la usa para evaluar)", modelo));

  const alternar = () => {
    bloqueMultiple.hidden = tipo.value !== "multiple";
    bloqueAbierta.hidden = tipo.value !== "abierta";
  };
  tipo.addEventListener("change", alternar);
  alternar();

  el.append(campo("Tipo", tipo), campo("Enunciado", enunciado), bloqueMultiple, bloqueAbierta);

  return {
    el,
    leer() {
      if (tipo.value === "multiple") {
        const marcada = radios.findIndex((r) => r.checked);
        return prepararPregunta({
          tipo: "multiple", enunciado: enunciado.value, opciones: opciones.map((o) => o.value),
          correcta: marcada, explicacion: explicacion.value,
        });
      }
      return prepararPregunta({ tipo: "abierta", enunciado: enunciado.value, respuesta_modelo: modelo.value });
    },
  };
}

/* ---------- Revisión de un intento (la usan resolver.html y examen.html) ---------- */
const ETIQUETAS_VEREDICTO = { correcta: "Correcta", parcial: "Parcial (0.5)", incorrecta: "Incorrecta" };
function pintarRevision(contenedor, detalle) {
  contenedor.replaceChildren();
  detalle.forEach((d, i) => {
    const art = document.createElement("article");
    art.className = `revision revision--${d.veredicto}`;
    const t = document.createElement("strong");
    t.textContent = `${i + 1}. ${d.enunciado}`;
    const v = document.createElement("span");
    v.className = "revision__veredicto";
    v.textContent = ETIQUETAS_VEREDICTO[d.veredicto];
    const linea = (etq, txt) => {
      const p = document.createElement("p");
      const b = document.createElement("b");
      b.textContent = `${etq}: `;
      p.append(b, document.createTextNode(txt || "—"));
      return p;
    };
    art.append(t, v, linea("Tu respuesta", d.respuesta_usuario), linea("Respuesta correcta", d.respuesta_correcta));
    if (d.explicacion) art.append(linea("Explicación", d.explicacion));
    contenedor.append(art);
  });
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { calcularResultado, prepararPregunta, mezclarLista };
}
