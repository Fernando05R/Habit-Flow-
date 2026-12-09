/* ===== Habit Flow · perfil del usuario =====
   Quién eres: foto, datos de estudiante y tu actividad.
   El correo, la contraseña y el borrado de la cuenta viven en configuracion.html:
   son cosas de la cuenta, no del perfil, y mezclarlas hacía que el botón de
   borrar todo quedara al lado del de cambiar tu nombre. */
function iniciarPerfil() {
  const usuario = usuarioActual();
  if (!usuario) { document.getElementById("sin-cuenta").hidden = false; return; }
  document.getElementById("perfil").hidden = false;

  const $ = (x) => document.getElementById(x);
  const mensaje = (caja, texto, tipo) => {
    const el = $(caja);
    el.textContent = texto;
    el.className = texto ? `mensaje mensaje--visible mensaje--${tipo}` : "mensaje";
  };

  /* ---------- Portada ---------- */
  const iniciales = (u) =>
    ((u.nombre || "")[0] || "").toUpperCase() + ((u.apellidos || "")[0] || "").toUpperCase();

  function pintarFoto(u) {
    const caja = $("avatar");
    const foto = leerFoto(u.id);
    caja.replaceChildren();
    caja.classList.toggle("avatar--foto", !!foto);
    if (foto) {
      const img = document.createElement("img");
      img.src = foto;
      img.alt = "";
      caja.append(img);
    } else {
      caja.textContent = iniciales(u) || "?";
    }
    $("btn-foto").textContent = foto ? "Cambiar foto" : "Subir foto";
    $("quitar-foto")?.toggleAttribute("hidden", !foto);
  }

  function pintarPortada(u) {
    pintarFoto(u);
    $("perfil-nombre").textContent = `${u.nombre} ${u.apellidos}`.trim();
    $("perfil-correo").textContent = u.correo;

    const estudios = resumenEstudios(u);
    $("perfil-estudios").textContent = estudios;
    $("perfil-estudios").hidden = !estudios;

    const lugar = [u.institucion, u.carrera].filter(Boolean).join(" · ");
    $("perfil-institucion").textContent = lugar;
    $("perfil-institucion").hidden = !lugar;

    document.title = `${u.nombre} · Habit Flow`;
  }

  /* ---------- Formulario de datos ---------- */
  function llenarListas() {
    const nivel = $("nivel");
    NIVELES_ESTUDIO.forEach((n) => nivel.append(new Option(n.etiqueta, n.valor)));
    const anio = $("anio");
    for (let a = anioMaximo(); a >= ANIO_MINIMO; a--) anio.append(new Option(String(a), String(a)));
  }

  /* La carrera y el semestre dependen del nivel: en secundaria no hay carrera,
     y "semestre" no se llama igual en todos lados. */
  function ajustarPorNivel() {
    const info = nivelPorValor($("nivel").value);
    $("campo-carrera").hidden = !info?.carrera;
    if (!info?.carrera) $("carrera").value = "";

    const hayGrado = !!info?.maximo;
    $("campo-grado").hidden = !hayGrado;
    if (!hayGrado) { $("grado").value = ""; return; }
    $("etiqueta-grado").textContent = info.unidad === "grado" ? "Grado actual" : "Semestre actual";
    $("grado").max = String(info.maximo);
    $("grado").placeholder = `1 a ${info.maximo}`;
    // al bajar de nivel, un "7" que venía de universidad ya no cabe en secundaria:
    // se borra aquí y no al guardar, para no rebotar al usuario con un error
    if (Number($("grado").value) > info.maximo) $("grado").value = "";
  }

  function llenarFormulario(u) {
    $("nombre").value = u.nombre || "";
    $("apellidos").value = u.apellidos || "";
    $("nivel").value = nivelPorValor(u.nivel) ? u.nivel : "";
    $("institucion").value = u.institucion || "";
    ajustarPorNivel(); // antes de escribir carrera y grado, para que ya estén visibles
    $("carrera").value = u.carrera || "";
    $("anio").value = u.anioIngreso ? String(u.anioIngreso) : "";
    $("grado").value = u.grado ? String(u.grado) : "";
  }

  /* ---------- Actividad (todo sale de lo que ya existe) ---------- */
  function calcularEstadisticas() {
    const mazos = leerMazos();
    const examenes = leerExamenes();
    const tarjetas = mazos.reduce((n, m) => n + m.tarjetas.length, 0);
    const preguntas = examenes.reduce((n, e) => n + e.preguntas.length, 0);
    const intentos = examenes.flatMap((e) => e.intentos || []);
    const notas = intentos.map((i) => i.nota);
    const promedio = notas.length ? Math.round((notas.reduce((a, b) => a + b, 0) / notas.length) * 10) / 10 : null;
    const mejor = notas.length ? Math.max(...notas) : null;
    return { mazos: mazos.length, tarjetas, examenes: examenes.length, preguntas, intentos: intentos.length, promedio, mejor };
  }

  function pintarEstadisticas() {
    const e = calcularEstadisticas();
    const cont = $("estadisticas");
    cont.replaceChildren();
    const dato = (valor, etiqueta) => {
      const caja = document.createElement("div");
      caja.className = "estadistica";
      const n = document.createElement("strong");
      n.textContent = valor;
      const t = document.createElement("span");
      t.textContent = etiqueta;
      caja.append(n, t);
      return caja;
    };
    cont.append(
      dato(String(e.mazos), e.mazos === 1 ? "mazo" : "mazos"),
      dato(String(e.tarjetas), e.tarjetas === 1 ? "tarjeta" : "tarjetas"),
      dato(String(e.examenes), e.examenes === 1 ? "examen" : "exámenes"),
      dato(String(e.preguntas), e.preguntas === 1 ? "pregunta" : "preguntas"),
      dato(String(e.intentos), e.intentos === 1 ? "intento" : "intentos"),
      dato(e.promedio === null ? "—" : String(e.promedio), "promedio"),
      dato(e.mejor === null ? "—" : String(e.mejor), "mejor nota")
    );
  }

  /* ---------- Foto ---------- */
  $("btn-foto").addEventListener("click", () => $("archivo-foto").click());

  $("archivo-foto").addEventListener("change", async (e) => {
    const archivo = e.target.files?.[0];
    e.target.value = ""; // permite volver a elegir el mismo archivo
    if (!archivo) return;
    try {
      await guardarFoto(archivo);
      pintarFoto(usuarioActual());
      pintarBarra();
      mensaje("msg-foto", "Listo, cambiamos tu foto.", "exito");
    } catch (err) {
      mensaje("msg-foto", err.message, "error");
    }
  });

  // el botón de quitar se arma solo cuando hace falta
  const quitar = document.createElement("button");
  quitar.id = "quitar-foto";
  quitar.type = "button";
  quitar.className = "enlace enlace--boton perfil__quitar-foto";
  quitar.textContent = "Quitar foto";
  quitar.hidden = true;
  $("btn-foto").after(quitar);
  quitar.addEventListener("click", async () => {
    try {
      await quitarFoto();
      pintarFoto(usuarioActual());
      pintarBarra();
      mensaje("msg-foto", "Quitamos tu foto. Volviste a tus iniciales.", "exito");
    } catch (err) {
      mensaje("msg-foto", err.message, "error");
    }
  });

  /* ---------- Guardar ---------- */
  $("nivel").addEventListener("change", ajustarPorNivel);

  $("form-datos").addEventListener("submit", async (e) => {
    e.preventDefault();
    const boton = e.target.querySelector("button[type=submit]");
    if (boton) boton.disabled = true;   // evita guardar dos veces mientras responde el servidor
    try {
      const actualizado = await actualizarPerfil({
        nombre: $("nombre").value,
        apellidos: $("apellidos").value,
        nivel: $("nivel").value,
        institucion: $("institucion").value,
        carrera: $("carrera").value,
        anioIngreso: $("anio").value,
        grado: $("grado").value,
      });
      pintarPortada(actualizado);
      llenarFormulario(actualizado);
      pintarBarra(); // el nombre y la foto también salen arriba
      mensaje("msg-datos", "Listo, guardamos tus datos.", "exito");
    } catch (err) {
      mensaje("msg-datos", err.message, "error");
    } finally {
      if (boton) boton.disabled = false;
    }
  });

  llenarListas();
  llenarFormulario(usuario);
  pintarPortada(usuario);
  pintarEstadisticas();
}