/* ===== Habit Flow · barra de navegación compartida =====
   Se usa en todas las páginas con: <header id="barra"></header> y pintarBarra(); */
function pintarBarra() {
  const sesion = obtenerSesion();
  const actual = location.pathname.split("/").pop() || "index.html";

  const enlaces = [
    ["index.html", "Inicio"],
    ["metodos.html", "Métodos de Estudio"],
  ];
  if (sesion) enlaces.splice(1, 0, ["dashboard.html", "Dashboard"]);

  // las páginas de cada método marcan "Métodos de Estudio" en la barra
  const DE_METODOS = ["flashcards.html", "mazo.html", "estudiar.html", "relacionar.html",
    "cuestionarios.html", "examen.html", "resolver.html", "sopa.html",
    "memorama.html", "completar.html"];
  const seccion = DE_METODOS.includes(actual) ? "metodos.html" : actual;

  const links = enlaces
    .map(([href, texto]) =>
      `<a href="${href}"${href === seccion ? ' aria-current="page"' : ""}>${texto}</a>`)
    .join("");

  const invitado = sesion?.invitado === true;
  let acciones;
  if (invitado) {
    acciones = `<button class="boton boton--auto boton--chico boton--contorno" id="btn-salir-prueba" type="button">Salir de la prueba</button>
       <a class="boton boton--auto boton--chico boton--negro" href="registro.html">Crear Cuenta</a>`;
  } else if (sesion) {
    acciones = `<div class="menu-usuario">
         <button class="barra__usuario" id="btn-usuario" type="button" aria-expanded="false" aria-controls="menu-cuenta">
           <span class="avatar avatar--barra" id="avatar-barra" aria-hidden="true"></span>
           <span class="barra__nombre" id="nombre-barra"></span>
           <svg class="menu-usuario__flecha" viewBox="0 0 20 20" aria-hidden="true"><path d="M5 8l5 5 5-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
         </button>
         <div class="menu-usuario__lista" id="menu-cuenta" hidden>
           <a class="menu-usuario__opcion" href="perfil.html" id="enlace-perfil">Mi perfil</a>
           <a class="menu-usuario__opcion" href="configuracion.html" id="enlace-configuracion">Configuración</a>
           <button class="menu-usuario__opcion menu-usuario__opcion--salir" id="btn-salir" type="button">Cerrar sesión</button>
         </div>
       </div>`;
  } else {
    acciones = `<a class="boton boton--auto boton--chico boton--contorno" href="login.html">Iniciar Sesión</a>
       <a class="boton boton--auto boton--chico boton--negro" href="registro.html">Crear Cuenta</a>`;
  }

  // Franja que le recuerda al invitado que está probando
  const franja = invitado
    ? `<div class="franja-prueba">
         <span>Estás probando Habit Flow. Crea tu cuenta para guardar tu trabajo.</span>
         <a class="boton boton--auto boton--chico" href="registro.html">Crear cuenta</a>
       </div>`
    : "";

  const barra = document.getElementById("barra");
  barra.className = "barra";
  barra.innerHTML = `
    ${franja}
    <div class="barra__interior">
      <a class="marca" href="index.html">HABIT FLOW</a>
      <nav class="barra__enlaces" aria-label="Principal">${links}</nav>
      <div class="barra__acciones">${acciones}</div>
    </div>`;

  if (invitado) {
    document.getElementById("btn-salir-prueba").addEventListener("click", salirDeLaPrueba);
  } else if (sesion) {
    pintarAvatarBarra(sesion);
    document.getElementById("nombre-barra").textContent = sesion.nombre; // textContent evita inyección de HTML
    document.getElementById("btn-salir").addEventListener("click", cerrarSesion);
    engancharMenuUsuario();
  }
}

/* Avatar de la barra: la foto si la hay, y si no las iniciales. */
function pintarAvatarBarra(sesion) {
  const caja = document.getElementById("avatar-barra");
  if (!caja) return;
  const foto = typeof leerFoto === "function" ? leerFoto(sesion.id) : null;
  caja.replaceChildren();
  caja.classList.toggle("avatar--foto", !!foto);
  if (foto) {
    const img = document.createElement("img");
    img.src = foto;
    img.alt = "";
    caja.append(img);
    return;
  }
  // la sesión solo guarda el nombre de pila; el apellido se saca de la cuenta
  const cuenta = typeof usuarioActual === "function" ? usuarioActual() : null;
  const nombre = cuenta?.nombre || sesion.nombre || "";
  const apellidos = cuenta?.apellidos || String(sesion.nombre || "").trim().split(/\s+/)[1] || "";
  caja.textContent = ((nombre[0] || "") + (apellidos[0] || "")).toUpperCase() || "?";
}

/* Despliega el menú de la cuenta. Se cierra al hacer clic afuera o con Escape:
   sin eso se queda abierto encima del contenido y estorba. */
function engancharMenuUsuario() {
  const boton = document.getElementById("btn-usuario");
  const lista = document.getElementById("menu-cuenta");
  if (!boton || !lista) return;

  const abrir = (si) => {
    lista.hidden = !si;
    boton.setAttribute("aria-expanded", String(si));
  };

  boton.addEventListener("click", (e) => {
    e.stopPropagation();
    abrir(lista.hidden);
  });
  document.addEventListener("click", (e) => {
    if (!lista.hidden && !lista.contains(e.target)) abrir(false);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !lista.hidden) { abrir(false); boton.focus(); }
  });
}