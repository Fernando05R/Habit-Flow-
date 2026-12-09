/* ===== Habit Flow · configuración de la cuenta =====
   Correo, contraseña y borrado. Son las acciones delicadas, por eso están
   aquí y no revueltas con el perfil. */
function iniciarConfiguracion() {
  const usuario = usuarioActual();
  if (!usuario) { document.getElementById("sin-cuenta").hidden = false; return; }
  document.getElementById("configuracion").hidden = false;

  const $ = (x) => document.getElementById(x);
  const mensaje = (caja, texto, tipo) => {
    const el = $(caja);
    el.textContent = texto;
    el.className = texto ? `mensaje mensaje--visible mensaje--${tipo}` : "mensaje";
  };

  /* ---------- Menú lateral ---------- */
  const SECCIONES = ["cuenta", "privacidad"];

  function abrirSeccion(nombre) {
    const elegida = SECCIONES.includes(nombre) ? nombre : SECCIONES[0];
    SECCIONES.forEach((s) => { $("panel-" + s).hidden = s !== elegida; });
    $("cfg-menu").querySelectorAll(".cfg__opcion").forEach((b) => {
      const activa = b.dataset.seccion === elegida;
      b.classList.toggle("cfg__opcion--activa", activa);
      if (activa) b.setAttribute("aria-current", "page");
      else b.removeAttribute("aria-current");
    });
    // queda en la dirección, para poder mandar el enlace directo a una sección
    history.replaceState(null, "", "#" + elegida);
  }

  $("cfg-menu").addEventListener("click", (e) => {
    const boton = e.target.closest(".cfg__opcion");
    if (boton) abrirSeccion(boton.dataset.seccion);
  });

  /* ---------- Resumen de lo que hay guardado ---------- */
  function contar() {
    const mazos = leerMazos();
    const examenes = leerExamenes();
    return {
      mazos: mazos.length,
      tarjetas: mazos.reduce((n, m) => n + m.tarjetas.length, 0),
      examenes: examenes.length,
      intentos: examenes.reduce((n, e) => n + (e.intentos || []).length, 0),
    };
  }

  function pintarResumen() {
    const c = contar();
    const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
    const linea = `${plural(c.mazos, "mazo", "mazos")} con ${plural(c.tarjetas, "tarjeta", "tarjetas")}, ` +
      `y ${plural(c.examenes, "examen", "exámenes")} con ${plural(c.intentos, "intento", "intentos")}.`;
    $("resumen-datos").textContent = "En tu cuenta tienes " + linea;
    $("resumen-borrado").textContent = "Se borrarán " + linea;
  }

  /* ---------- Correo ---------- */
  $("correo-actual").textContent = usuario.correo;

  $("form-correo").addEventListener("submit", async (e) => {
    e.preventDefault();
    const boton = e.target.querySelector("button[type=submit]");
    boton.disabled = true;
    try {
      const actualizado = await cambiarCorreo({ correo: $("correo-nuevo").value, contrasena: $("correo-pass").value });
      e.target.reset();
      $("correo-actual").textContent = actualizado.correo;
      mensaje("msg-correo", "Correo cambiado. Con este inicias sesión de ahora en adelante.", "exito");
    } catch (err) {
      mensaje("msg-correo", err.message, "error");
    } finally {
      boton.disabled = false;
    }
  });

  /* ---------- Contraseña ---------- */
  $("form-contrasena").addEventListener("submit", async (e) => {
    e.preventDefault();
    const boton = e.target.querySelector("button[type=submit]");
    boton.disabled = true;
    try {
      await cambiarContrasena({ actual: $("pass-actual").value, nueva: $("pass-nueva").value, repetir: $("pass-repetir").value });
      e.target.reset();
      mensaje("msg-contrasena", "Contraseña cambiada. Úsala la próxima vez que entres.", "exito");
    } catch (err) {
      mensaje("msg-contrasena", err.message, "error");
    } finally {
      boton.disabled = false;
    }
  });

  /* ---------- Eliminar cuenta ----------
     El botón nace apagado: se enciende solo cuando escribes ELIMINAR. Así nadie
     borra su cuenta de un clic distraído. */
  const PALABRA = "ELIMINAR";
  const revisarPalabra = () => {
    $("btn-eliminar").disabled = $("eliminar-palabra").value.trim().toUpperCase() !== PALABRA;
  };
  $("eliminar-palabra").addEventListener("input", revisarPalabra);

  $("form-eliminar").addEventListener("submit", async (e) => {
    e.preventDefault();
    const boton = $("btn-eliminar");
    try {
      if ($("eliminar-palabra").value.trim().toUpperCase() !== PALABRA) {
        throw new Error(`Escribe ${PALABRA} en mayúsculas para confirmar.`);
      }
      // la contraseña se verifica antes de preguntar, para no asustar de a gratis
      const actual = usuarioActual();
      if (!actual) throw new Error("No se encontró tu cuenta. Vuelve a iniciar sesión.");
      await verificarContrasena(actual, $("eliminar-pass").value);
      if (!confirm("Esto borra tu cuenta y todo tu material para siempre. ¿Seguro que quieres continuar?")) {
        return mensaje("msg-eliminar", "", "error");
      }
      boton.disabled = true;
      await eliminarCuenta($("eliminar-pass").value);
      window.location.href = "index.html";
    } catch (err) {
      mensaje("msg-eliminar", err.message, "error");
      revisarPalabra();
    }
  });

  pintarResumen();
  abrirSeccion(location.hash.replace("#", ""));
}