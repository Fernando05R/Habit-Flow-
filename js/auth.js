/* ===== Habit Flow · registro e inicio de sesión =====
   IMPORTANTE: esto guarda los usuarios en localStorage solo para PROBAR el flujo.
   Cuando el backend esté listo, reemplaza las funciones de la sección "Servicio de usuarios"
   por llamadas fetch() a la API (la validación y la interfaz se quedan igual). */

const CLAVE_USUARIOS = "hf_usuarios";

/* El navegador da unos 5 MB. Si se llena, setItem lanza una excepción que,
   sin atrapar, deja al usuario sin saber por qué no se guardó su trabajo. */
function guardarEnAlmacen(clave, valor) {
  try {
    localStorage.setItem(clave, valor);
  } catch (e) {
    if (e && (e.name === "QuotaExceededError" || e.name === "NS_ERROR_DOM_QUOTA_REACHED" || e.code === 22)) {
      throw new Error("Ya no cabe más en este navegador. Borra algún mazo o examen que ya no uses e inténtalo otra vez.");
    }
    throw new Error("No se pudo guardar en este navegador. Si estás en una ventana privada, inténtalo en una normal.");
  }
}
const CLAVE_SESION = "hf_sesion";
// El servidor de IA (Node) vive aparte de las paginas, que las sirve Apache.
const SERVIDOR_IA = "http://localhost:3000";
const PAGINA_DESTINO = "dashboard.html";

/* ---------- Modo de prueba (invitado) ----------
   El invitado puede usar todas las herramientas de estudio, pero con cupos chicos.
   Su trabajo vive en este navegador y se le pasa a su cuenta cuando se registra. */
const ID_INVITADO = "invitado";
const CLAVE_IA_INVITADO = "hf_ia_invitado";
const LIMITES_INVITADO = { mazos: 1, tarjetas: 5, examenes: 1, preguntas: 5, ia: 1 };

const esInvitado = () => obtenerSesion()?.invitado === true;

function entrarComoInvitado() {
  localStorage.setItem(CLAVE_SESION, JSON.stringify({ id: ID_INVITADO, nombre: "Invitado", invitado: true }));
  sessionStorage.removeItem("hf_destino"); // si venía de una página protegida, ya no aplica
  window.location.href = PAGINA_DESTINO;
}

/* Enlace "pruébalo sin cuenta" de login.html y registro.html.
   Solo aparece para quien no tiene ninguna sesión: si ya está probando, no tiene caso. */
function engancharProbar() {
  const boton = document.getElementById("btn-probar");
  const pie = document.getElementById("pie-prueba");
  if (!boton || !pie) return;
  if (obtenerSesion()) return;
  pie.hidden = false;
  boton.addEventListener("click", entrarComoInvitado);
}

function salirDeLaPrueba() {
  if (!confirm("Si sales de la prueba se borra lo que creaste. ¿Quieres salir?")) return;
  [`hf_mazos_${ID_INVITADO}`, `hf_examenes_${ID_INVITADO}`, CLAVE_IA_INVITADO, CLAVE_SESION]
    .forEach((k) => localStorage.removeItem(k));
  window.location.href = "index.html";
}

/* Cupo de IA: uno por herramienta ("flashcards" y "examenes") */
function usosIA() {
  try { return JSON.parse(localStorage.getItem(CLAVE_IA_INVITADO)) || {}; }
  catch { return {}; }
}
function puedeUsarIA(herramienta) {
  if (!esInvitado()) return true;
  return (usosIA()[herramienta] || 0) < LIMITES_INVITADO.ia;
}
function registrarUsoIA(herramienta) {
  if (!esInvitado()) return;
  const usos = usosIA();
  usos[herramienta] = (usos[herramienta] || 0) + 1;
  guardarEnAlmacen(CLAVE_IA_INVITADO, JSON.stringify(usos));
}

/* Error que, en lugar de un mensaje normal, abre la invitación a registrarse */
function errorDeCupo(mensaje) {
  const error = new Error(mensaje);
  error.muro = true;
  return error;
}

/* Invitación a registrarse. Se arma en cualquier página, sin perder lo que estabas haciendo. */
function mostrarMuroRegistro(motivo) {
  let dlg = document.getElementById("dlg-muro");
  if (!dlg) {
    dlg = document.createElement("dialog");
    dlg.id = "dlg-muro";
    dlg.className = "modal muro";
    dlg.innerHTML = `
      <h2 class="muro__titulo">Crea tu cuenta gratis para seguir</h2>
      <p class="muro__texto" id="muro-motivo"></p>
      <p class="muro__nota">Lo que ya creaste se guarda en tu cuenta nueva.</p>
      <div class="modal__acciones">
        <button type="button" class="boton boton--auto boton--contorno" id="muro-seguir">Seguir probando</button>
        <a class="boton boton--auto" href="registro.html">Crear mi cuenta</a>
      </div>
      <p class="muro__pie">¿Ya tienes cuenta? <a class="enlace" href="login.html">Inicia sesión</a></p>`;
    document.body.append(dlg);
    dlg.querySelector("#muro-seguir").addEventListener("click", () => dlg.close());
  }
  dlg.querySelector("#muro-motivo").textContent = motivo; // textContent evita inyección
  if (!dlg.open) dlg.showModal();
}

/* Atajo para los catch: si el error es de cupo abre el muro, si no deja que lo maneje la página */
function manejarErrorDeCupo(err) {
  if (err && err.muro) { mostrarMuroRegistro(err.message); return true; }
  return false;
}

/* Al registrarse, lo que hizo como invitado pasa a su cuenta nueva */
function migrarDatosInvitado(nuevoId) {
  [["hf_mazos_", "mazos"], ["hf_examenes_", "examenes"]].forEach(([prefijo]) => {
    const datos = localStorage.getItem(prefijo + ID_INVITADO);
    if (!datos) return;
    // si por lo que sea ya hay datos en la cuenta nueva, no se pisan
    if (!localStorage.getItem(prefijo + nuevoId)) guardarEnAlmacen(prefijo + nuevoId, datos);
    localStorage.removeItem(prefijo + ID_INVITADO);
  });
  localStorage.removeItem(CLAVE_IA_INVITADO);
}

/* ---------- Utilidades de interfaz ---------- */
function mostrarMensaje(texto, tipo) {
  const caja = document.getElementById("mensaje");
  caja.textContent = texto;
  caja.className = `mensaje mensaje--visible mensaje--${tipo}`;
}

function limpiarErrores(form) {
  form.querySelectorAll(".campo").forEach((c) => c.classList.remove("campo--error"));
  form.querySelectorAll("[data-error-para]").forEach((s) => (s.textContent = ""));
  const caja = document.getElementById("mensaje");
  caja.className = "mensaje";
  caja.textContent = "";
}

function ponerError(form, campo, texto) {
  const input = form.elements[campo];
  input.closest(".campo").classList.add("campo--error");
  form.querySelector(`[data-error-para="${campo}"]`).textContent = texto;
}

/* ---------- Validaciones ---------- */
const REGEX_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function validarLogin(datos) {
  const errores = {};
  if (!datos.correo) errores.correo = "Escribe tu correo electrónico.";
  else if (!REGEX_CORREO.test(datos.correo)) errores.correo = "Escribe un correo válido, por ejemplo tu@correo.com.";
  if (!datos.contrasena) errores.contrasena = "Escribe tu contraseña.";
  return errores;
}

function validarRegistro(datos) {
  const errores = {};
  if (!datos.nombre) errores.nombre = "Escribe tu nombre.";
  if (!datos.apellidos) errores.apellidos = "Escribe tus apellidos.";
  if (!datos.correo) errores.correo = "Escribe tu correo electrónico.";
  else if (!REGEX_CORREO.test(datos.correo)) errores.correo = "Escribe un correo válido, por ejemplo tu@correo.com.";
  if (!datos.contrasena) errores.contrasena = "Crea una contraseña.";
  else if (datos.contrasena.length < 8) errores.contrasena = "Usa al menos 8 caracteres.";
  return errores;
}

/* ---------- Servicio de usuarios (simulado con localStorage) ---------- */
async function hashContrasena(contrasena, sal) {
  const bytes = new TextEncoder().encode(sal + contrasena);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function leerUsuarios() {
  try { return JSON.parse(localStorage.getItem(CLAVE_USUARIOS)) || []; }
  catch { return []; }
}

async function registrarUsuario({ nombre, apellidos, correo, contrasena }) {
  const usuarios = leerUsuarios();
  if (usuarios.some((u) => u.correo === correo)) {
    throw new Error("Ya existe una cuenta con ese correo. Inicia sesión o usa otro correo.");
  }
  const sal = crypto.randomUUID();
  const usuario = {
    id: crypto.randomUUID(),
    nombre, apellidos, correo, sal,
    hash: await hashContrasena(contrasena, sal),
  };
  usuarios.push(usuario);
  guardarEnAlmacen(CLAVE_USUARIOS, JSON.stringify(usuarios));
  return usuario;
}

/* ---------- Cuenta (las usa perfil.html) ---------- */
function guardarUsuarios(lista) { guardarEnAlmacen(CLAVE_USUARIOS, JSON.stringify(lista)); }

/* ---------- Cuenta guardada en MySQL ----------
   Se trae una vez al abrir la pagina (cargarSesion) y queda en memoria.
   Las cuentas del navegador (modo prueba y datos de ejemplo) siguen igual. */
let CUENTA_EN_MEMORIA = null;
const enServidor = (u) => !!u && u === CUENTA_EN_MEMORIA;

function recordarCuenta(cuenta) {
  CUENTA_EN_MEMORIA = cuenta;
  // copia minima para la barra; "servidor" la distingue de las del modo prueba
  localStorage.setItem(CLAVE_SESION, JSON.stringify({ id: cuenta.id, nombre: cuenta.nombre, correo: cuenta.correo, servidor: true }));
}

/* Manda una accion a api/cuenta.php y devuelve la respuesta, o lanza el error tal cual lo explica PHP. */
async function pedirCuenta(accion, datos = {}) {
  let r;
  try {
    r = await fetch("api/cuenta.php", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accion, ...datos }),
    });
  } catch {
    throw new Error("No hay conexión con el servidor. Revisa que Apache esté encendido en XAMPP.");
  }
  let respuesta = {};
  try { respuesta = await r.json(); } catch { /* respuesta vacia o que no es JSON */ }
  if (r.status === 401) {
    localStorage.removeItem(CLAVE_SESION);
    throw new Error("Tu sesión terminó. Vuelve a iniciar sesión.");
  }
  if (!r.ok) throw new Error(respuesta.error || "El servidor no pudo completar la acción.");
  if (respuesta.cuenta) recordarCuenta(respuesta.cuenta);
  return respuesta;
}

function usuarioActual() {
  const sesion = obtenerSesion();
  if (!sesion || sesion.invitado) return null;
  if (CUENTA_EN_MEMORIA && CUENTA_EN_MEMORIA.id === sesion.id) return CUENTA_EN_MEMORIA;
  return leerUsuarios().find((u) => u.id === sesion.id) || null;
}

/* Cambia los datos del usuario y mantiene la sesión al día (el nombre sale en la barra) */
function modificarUsuario(cambios) {
  const sesion = obtenerSesion();
  const usuarios = leerUsuarios();
  const usuario = usuarios.find((u) => u.id === sesion?.id);
  if (!usuario) throw new Error("No se encontró tu cuenta. Vuelve a iniciar sesión.");
  cambios(usuario, usuarios); // si lanza un error, no se guarda nada
  guardarUsuarios(usuarios);
  localStorage.setItem(CLAVE_SESION, JSON.stringify({ id: usuario.id, nombre: usuario.nombre, correo: usuario.correo }));
  return usuario;
}

async function verificarContrasena(usuario, contrasena) {
  if (!contrasena) throw new Error("Escribe tu contraseña para confirmar.");
  if (enServidor(usuario)) { await pedirCuenta("verificar", { contrasena }); return; }
  const hash = await hashContrasena(contrasena, usuario.sal);
  if (hash !== usuario.hash) throw new Error("La contraseña no es correcta.");
}

/* ---------- Datos de estudiante ----------
   Todo es opcional menos el nombre y los apellidos: nadie se queda fuera de la
   app por no querer decir dónde estudia. A propósito NO se pide fecha de
   nacimiento ni teléfono: no hacen falta para estudiar y, como hay alumnos de
   secundaria, es información de menores que no tiene por qué guardarse aquí. */
const NIVELES_ESTUDIO = [
  // "etiqueta" es la de la lista desplegable; "corto" el que se lee en el perfil
  { valor: "secundaria", etiqueta: "Secundaria", corto: "Secundaria", unidad: "grado", maximo: 3 },
  { valor: "preparatoria", etiqueta: "Preparatoria o bachillerato", corto: "Preparatoria", unidad: "semestre", maximo: 6 },
  { valor: "universidad", etiqueta: "Universidad o licenciatura", corto: "Universidad", unidad: "semestre", maximo: 14, carrera: true },
  { valor: "posgrado", etiqueta: "Posgrado (maestría o doctorado)", corto: "Posgrado", unidad: "semestre", maximo: 8, carrera: true },
  { valor: "otro", etiqueta: "Otro o por mi cuenta", corto: "Estudio por mi cuenta", unidad: "", maximo: 0 },
];
const nivelPorValor = (valor) => NIVELES_ESTUDIO.find((n) => n.valor === valor) || null;

const ANIO_MINIMO = 1980;
const anioMaximo = () => new Date().getFullYear() + 1;

const LARGOS = { nombre: 40, apellidos: 60, institucion: 80, carrera: 80 };

/* Deja el campo listo para guardarse, o lanza un error si no cabe. */
function campoCorto(valor, clave, etiqueta) {
  const limpio = String(valor ?? "").trim().replace(/\s+/g, " ");
  if (limpio.length > LARGOS[clave]) throw new Error(`${etiqueta} no puede pasar de ${LARGOS[clave]} caracteres.`);
  return limpio;
}

async function actualizarPerfil(datos) {
  const nombre = campoCorto(datos.nombre, "nombre", "El nombre");
  const apellidos = campoCorto(datos.apellidos, "apellidos", "Los apellidos");
  if (!nombre) throw new Error("Escribe tu nombre.");
  if (!apellidos) throw new Error("Escribe tus apellidos.");

  const nivel = nivelPorValor(datos.nivel) ? datos.nivel : "";
  const info = nivelPorValor(nivel);
  const institucion = campoCorto(datos.institucion, "institucion", "El nombre de la institución");
  // la carrera solo tiene sentido en universidad y posgrado; en otro nivel se descarta
  const carrera = info?.carrera ? campoCorto(datos.carrera, "carrera", "La carrera") : "";

  let anioIngreso = "";
  if (String(datos.anioIngreso ?? "").trim()) {
    const anio = Number(datos.anioIngreso);
    if (!Number.isInteger(anio) || anio < ANIO_MINIMO || anio > anioMaximo()) {
      throw new Error(`El año de ingreso debe estar entre ${ANIO_MINIMO} y ${anioMaximo()}.`);
    }
    anioIngreso = anio;
  }

  let grado = "";
  if (info?.maximo && String(datos.grado ?? "").trim()) {
    const n = Number(datos.grado);
    if (!Number.isInteger(n) || n < 1 || n > info.maximo) {
      throw new Error(`El ${info.unidad} debe estar entre 1 y ${info.maximo}.`);
    }
    grado = n;
  }

  const cambios = { nombre, apellidos, nivel, institucion, carrera, anioIngreso, grado };
  if (enServidor(usuarioActual())) {
    const { cuenta } = await pedirCuenta("perfil", cambios);
    return cuenta;
  }
  return modificarUsuario((u) => { Object.assign(u, cambios); });
}

/* Cómo se lee el nivel de un usuario en una sola línea: "Universidad · 7º semestre" */
function resumenEstudios(u) {
  const info = nivelPorValor(u?.nivel);
  if (!info) return "";
  const partes = [info.corto];
  if (u.grado && info.unidad) partes.push(`${u.grado}º ${info.unidad}`);
  return partes.join(" · ");
}

/* ---------- Foto de perfil ----------
   Va en su propia llave y NO dentro de hf_usuarios: así la lista de cuentas se
   queda ligera y, si una foto no cabe, no se arrastra la cuenta con ella.
   Se guarda reducida a 256 px en JPEG (unos 30 KB); el navegador solo da unos
   5 MB para toda la app, compartidos con los mazos y los exámenes. */
const LADO_FOTO = 256;
const PESO_MAXIMO_FOTO = 5 * 1024 * 1024;
const TIPOS_FOTO = ["image/jpeg", "image/png", "image/webp"];
const claveFoto = (id) => `hf_foto_${id}`;

function leerFoto(id) {
  if (CUENTA_EN_MEMORIA && CUENTA_EN_MEMORIA.id === id) return CUENTA_EN_MEMORIA.foto || null;
  const dato = localStorage.getItem(claveFoto(id));
  return typeof dato === "string" && dato.startsWith("data:image/") ? dato : null;
}

/* Recorta al cuadrado por el centro y reduce, sin deformar la cara. */
function reducirImagen(archivo) {
  return new Promise((listo, falla) => {
    const url = URL.createObjectURL(archivo);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const lado = Math.min(img.width, img.height);
      const lienzo = document.createElement("canvas");
      lienzo.width = lienzo.height = LADO_FOTO;
      const ctx = lienzo.getContext("2d");
      ctx.drawImage(img, (img.width - lado) / 2, (img.height - lado) / 2, lado, lado, 0, 0, LADO_FOTO, LADO_FOTO);
      listo(lienzo.toDataURL("image/jpeg", 0.8));
    };
    img.onerror = () => { URL.revokeObjectURL(url); falla(new Error("No pudimos abrir esa imagen. Prueba con otra.")); };
    img.src = url;
  });
}

async function guardarFoto(archivo) {
  const usuario = usuarioActual();
  if (!usuario) throw new Error("No se encontró tu cuenta. Vuelve a iniciar sesión.");
  if (!archivo) throw new Error("Elige una imagen.");
  if (!TIPOS_FOTO.includes(archivo.type)) throw new Error("La foto tiene que ser JPG, PNG o WEBP.");
  if (archivo.size > PESO_MAXIMO_FOTO) throw new Error("Esa imagen pesa más de 5 MB. Elige una más ligera.");
  const reducida = await reducirImagen(archivo);
  if (enServidor(usuario)) {
    const { cuenta } = await pedirCuenta("foto", { imagen: reducida });
    return cuenta.foto;
  }
  guardarEnAlmacen(claveFoto(usuario.id), reducida);
  return reducida;
}

async function quitarFoto() {
  const usuario = usuarioActual();
  if (!usuario) return;
  if (enServidor(usuario)) { await pedirCuenta("quitarFoto"); return; }
  localStorage.removeItem(claveFoto(usuario.id));
}

async function cambiarContrasena({ actual, nueva, repetir }) {
  const usuario = usuarioActual();
  if (!usuario) throw new Error("No se encontró tu cuenta. Vuelve a iniciar sesión.");
  if (enServidor(usuario)) {
    // primero lo que se revisa sin servidor; luego PHP verifica la actual y cambia en un solo paso
    if (!actual) throw new Error("Escribe tu contraseña para confirmar.");
    if (!nueva || nueva.length < 8) throw new Error("La contraseña nueva debe tener al menos 8 caracteres.");
    if (nueva !== repetir) throw new Error("Las dos contraseñas nuevas no coinciden.");
    if (nueva === actual) throw new Error("La contraseña nueva debe ser distinta a la actual.");
    await pedirCuenta("contrasena", { actual, nueva });
    return;
  }
  await verificarContrasena(usuario, actual);
  if (!nueva || nueva.length < 8) throw new Error("La contraseña nueva debe tener al menos 8 caracteres.");
  if (nueva !== repetir) throw new Error("Las dos contraseñas nuevas no coinciden.");
  if (nueva === actual) throw new Error("La contraseña nueva debe ser distinta a la actual.");
  const sal = crypto.randomUUID(); // sal nueva en cada cambio
  const hash = await hashContrasena(nueva, sal);
  modificarUsuario((u) => { u.sal = sal; u.hash = hash; });
}

async function cambiarCorreo({ correo, contrasena }) {
  const usuario = usuarioActual();
  if (!usuario) throw new Error("No se encontró tu cuenta. Vuelve a iniciar sesión.");
  const nuevo = String(correo || "").trim().toLowerCase();
  if (!REGEX_CORREO.test(nuevo)) throw new Error("Escribe un correo válido, por ejemplo tu@correo.com.");
  if (nuevo === usuario.correo) throw new Error("Ese ya es tu correo actual.");
  if (enServidor(usuario)) {
    if (!contrasena) throw new Error("Escribe tu contraseña para confirmar.");
    const { cuenta } = await pedirCuenta("correo", { correo: nuevo, contrasena });
    return cuenta;
  }
  await verificarContrasena(usuario, contrasena);
  return modificarUsuario((u, todos) => {
    if (todos.some((otro) => otro.id !== u.id && otro.correo === nuevo)) {
      throw new Error("Ya existe otra cuenta con ese correo.");
    }
    u.correo = nuevo;
  });
}

async function eliminarCuenta(contrasena) {
  const usuario = usuarioActual();
  if (!usuario) throw new Error("No se encontró tu cuenta. Vuelve a iniciar sesión.");
  if (enServidor(usuario)) {
    if (!contrasena) throw new Error("Escribe tu contraseña para confirmar.");
    await pedirCuenta("eliminar", { contrasena });
    // lo que todavia vive en el navegador (examenes, progreso) tambien se va
    [`hf_mazos_${usuario.id}`, `hf_examenes_${usuario.id}`, `hf_completar_${usuario.id}`, claveFoto(usuario.id)]
      .forEach((k) => localStorage.removeItem(k));
    CUENTA_EN_MEMORIA = null;
    localStorage.removeItem(CLAVE_SESION);
    return;
  }
  await verificarContrasena(usuario, contrasena);
  guardarUsuarios(leerUsuarios().filter((u) => u.id !== usuario.id));
  [`hf_mazos_${usuario.id}`, `hf_examenes_${usuario.id}`, `hf_completar_${usuario.id}`, claveFoto(usuario.id)]
    .forEach((k) => localStorage.removeItem(k));
  localStorage.removeItem(CLAVE_SESION);
}

async function autenticarUsuario(correo, contrasena) {
  const usuario = leerUsuarios().find((u) => u.correo === correo);
  const hash = usuario ? await hashContrasena(contrasena, usuario.sal) : null;
  if (!usuario || hash !== usuario.hash) {
    throw new Error("Correo o contraseña incorrectos. Revisa tus datos e inténtalo de nuevo.");
  }
  localStorage.setItem(CLAVE_SESION, JSON.stringify({ id: usuario.id, nombre: usuario.nombre, correo: usuario.correo }));
}

/* Sesión: úsalo en dashboard.html y demás páginas protegidas */
function obtenerSesion() {
  try { return JSON.parse(localStorage.getItem(CLAVE_SESION)); }
  catch { return null; }
}
// La sesion de verdad es la de PHP. Esto solo trae una copia para que
// el resto del codigo siga funcionando igual que antes.
async function cargarSesion() {
  let r;
  try {
    r = await fetch("api/sesion.php", { credentials: "same-origin" });
  } catch {
    return obtenerSesion();   // sin Apache no hay nada que hacer; se deja como esta
  }

  if (r.ok) {
    recordarCuenta(await r.json());
    return obtenerSesion();
  }

  if (r.status === 401) {
    // PHP no tiene sesion. Si la copia del navegador venia del servidor, ya caduco
    // (por ejemplo, se cerro el navegador): se borra para que la pagina mande a
    // iniciar sesion. Las del modo prueba y los datos de ejemplo se quedan.
    // Los ids de MySQL son numeros; los del navegador son texto.
    const local = obtenerSesion();
    if (local && (local.servidor || typeof local.id === "number")) {
      localStorage.removeItem(CLAVE_SESION);
    }
    return obtenerSesion();
  }

  // Cualquier otra respuesta es una falla del servidor, NO una sesion caducada:
  // no se borra nada y se explica en pantalla, en vez de regresar al login en bucle.
  const datos = await r.json().catch(() => ({}));
  const falla = new Error(datos.error || "El servidor tuvo un error al cargar tu cuenta.");
  falla.detalle = datos.detalle || `Respuesta HTTP ${r.status} de api/sesion.php`;
  falla.delServidor = true;
  throw falla;
}

/* Si el servidor falla, la pagina lo dice con la causa, en lugar de quedarse
   en blanco o mandar al login sin explicacion. */
function mostrarFallaServidor(falla) {
  console.error("Habit Flow:", falla.message, "|", falla.detalle);
  const zona = document.querySelector("main") || document.body;
  const titulo = document.createElement("h1");
  titulo.textContent = "No pudimos cargar tu cuenta";
  const texto = document.createElement("p");
  texto.className = "pagina__intro";
  texto.textContent = falla.message;
  const detalle = document.createElement("p");
  detalle.className = "contador";
  detalle.textContent = "Detalle técnico: " + falla.detalle;
  const reintentar = document.createElement("a");
  reintentar.className = "boton boton--auto";
  reintentar.href = location.href;
  reintentar.textContent = "Volver a intentar";
  zona.replaceChildren(titulo, texto, detalle, reintentar);
}

// Arranque de cada pagina protegida: sesion, permiso, datos y pintar.
async function arrancar(iniciar) {
  try {
    await cargarSesion();
  } catch (falla) {
    if (falla.delServidor) return mostrarFallaServidor(falla);
    throw falla;
  }
  protegerPagina();
  if (typeof cargarMazos === "function") await cargarMazos();
  pintarBarra();
  iniciar();
}

function cerrarSesion() {
  localStorage.removeItem(CLAVE_SESION);
  sessionStorage.removeItem("hf_destino");
  window.location.href = "logout.php"; // la portada vuelve a ofrecer las tres opciones
}
/* Páginas que el invitado NO puede abrir: son de la cuenta, no de la prueba */
const SOLO_REGISTRADOS = ["perfil.html", "configuracion.html"];

function protegerPagina() {
  const sesion = obtenerSesion();
  if (sesion?.invitado && SOLO_REGISTRADOS.includes(location.pathname.split("/").pop())) {
    window.location.href = PAGINA_DESTINO;
    return;
  }
  if (!sesion) {
    // Recuerda la página que quería abrir para llevarlo ahí después de iniciar sesión
    sessionStorage.setItem("hf_destino", location.pathname.split("/").pop());
    window.location.href = "login.html";
  }
}

/* ---------- Pantallas ---------- */
function datosDelForm(form) {
  const datos = Object.fromEntries(new FormData(form).entries());
  Object.keys(datos).forEach((k) => {
    datos[k] = k === "contrasena" ? datos[k] : datos[k].trim();
  });
  if (datos.correo) datos.correo = datos.correo.toLowerCase();
  return datos;
}

/* Portada. Son tres estados y en cada uno los botones dicen otra cosa:
   - sin sesión: crear cuenta o probar
   - invitado:   seguir la prueba o crear cuenta
   - con cuenta: ir a su dashboard */
function iniciarPortada() {
  const sesion = obtenerSesion();
  const $ = (id) => document.getElementById(id);
  const principal = $("btn-comenzar");
  const cuentaPie = $("btn-cuenta-pie");
  const probar = [$("btn-probar"), $("btn-probar-pie")].filter(Boolean);

  if (!sesion) { // el HTML ya está escrito para este caso
    probar.forEach((b) => b.addEventListener("click", (e) => { e.preventDefault(); entrarComoInvitado(); }));
    return;
  }

  probar.forEach((b) => { b.hidden = true; }); // quien ya entró no vuelve a "probar"
  if ($("hero-nota")) $("hero-nota").hidden = true; // esa nota es para quien aún no entra

  if (sesion.invitado) {
    if (principal) { principal.href = PAGINA_DESTINO; principal.textContent = "Seguir mi prueba"; }
    if ($("cierre-titulo")) $("cierre-titulo").textContent = "Guarda lo que ya hiciste";
    if ($("cierre-texto")) $("cierre-texto").textContent = "Crea tu cuenta y tu mazo se queda contigo, en esta y en cualquier computadora donde entres.";
    return;
  }

  if (principal) { principal.href = PAGINA_DESTINO; principal.textContent = "Ir a mi dashboard"; }
  if (cuentaPie) { cuentaPie.href = PAGINA_DESTINO; cuentaPie.textContent = "Ir a mi dashboard"; }
  if ($("cierre-titulo")) $("cierre-titulo").textContent = "Tu material te está esperando";
  if ($("cierre-texto")) $("cierre-texto").textContent = "Sigue donde te quedaste o arma algo nuevo para tu próximo examen.";
}

function iniciarLogin() {
  const sesion = obtenerSesion();
  // al invitado no se le rebota: puede venir a entrar a su cuenta de verdad
  if (sesion && !sesion.invitado) { window.location.href = PAGINA_DESTINO; return; }

  const form = document.getElementById("form-login");
  const boton = form.querySelector("button[type=submit]");

  document.getElementById("olvide").addEventListener("click", (e) => {
    e.preventDefault();
    mostrarMensaje("La recuperación de contraseña estará disponible pronto.", "error");
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    limpiarErrores(form);
    const datos = datosDelForm(form);
    const errores = validarLogin(datos);
    if (Object.keys(errores).length) {
      Object.entries(errores).forEach(([campo, texto]) => ponerError(form, campo, texto));
      return;
    }
    boton.disabled = true;
    try {
      await autenticarUsuario(datos.correo, datos.contrasena);
      const destino = sessionStorage.getItem("hf_destino") || PAGINA_DESTINO;
      sessionStorage.removeItem("hf_destino");
      window.location.href = destino;
    } catch (err) {
      mostrarMensaje(err.message, "error");
      boton.disabled = false;
    }
  });
}

function iniciarRegistro() {
  const form = document.getElementById("form-registro");
  const boton = form.querySelector("button[type=submit]");

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    limpiarErrores(form);
    const datos = datosDelForm(form);
    const errores = validarRegistro(datos);
    if (Object.keys(errores).length) {
      Object.entries(errores).forEach(([campo, texto]) => ponerError(form, campo, texto));
      return;
    }
    boton.disabled = true;
    try {
      const usuario = await registrarUsuario(datos);
      migrarDatosInvitado(usuario.id); // lo que hizo probando pasa a su cuenta
      mostrarMensaje("Cuenta creada. Te llevamos a iniciar sesión…", "exito");
      setTimeout(() => (window.location.href = "login.html"), 1200);
    } catch (err) {
      mostrarMensaje(err.message, "error");
      boton.disabled = false;
    }
  });
}