/* ===== Habit Flow · detalle de un examen: preguntas, edición e historial ===== */
function iniciarExamen() {
  if (!obtenerSesion()) return;
  const id = new URLSearchParams(window.location.search).get("id");
  if (!id || !obtenerExamen(id)) { document.getElementById("no-encontrado").hidden = false; return; }
  document.getElementById("detalle").hidden = false;

  const dlgRen = document.getElementById("dlg-renombrar");
  const dlgPre = document.getElementById("dlg-pregunta");
  [dlgRen, dlgPre].forEach((d) => d.querySelectorAll("[data-cerrar]").forEach((b) => b.addEventListener("click", () => d.close())));

  const btnResolver = document.getElementById("btn-resolver");
  const btnContrarreloj = document.getElementById("btn-contrarreloj");
  const btnAnadir = document.getElementById("btn-anadir");

  function pintar() {
    const ex = obtenerExamen(id);
    document.title = `${ex.nombre} · Habit Flow`;
    document.getElementById("examen-nombre").textContent = ex.nombre;
    const n = ex.preguntas.length;
    document.getElementById("examen-meta").textContent =
      `${n === 1 ? "1 pregunta" : `${n} preguntas`} de ${LIMITE_PREGUNTAS} · Modificado: ${fechaExamen(ex.modificado)}`;
    btnResolver.disabled = n === 0;
    // el contrarreloj solo funciona con preguntas de opción múltiple
    const multiples = ex.preguntas.filter((p) => p.tipo === "multiple").length;
    btnContrarreloj.disabled = multiples === 0;
    btnContrarreloj.title = multiples === 0
      ? "Necesitas al menos una pregunta de opción múltiple."
      : `Usa las ${multiples} preguntas de opción múltiple de este examen.`;
    btnAnadir.disabled = n >= LIMITE_PREGUNTAS;

    const cont = document.getElementById("preguntas");
    cont.replaceChildren();
    if (!n) {
      pintarVacio(cont, {
        dibujo: "examenes",
        titulo: "Este examen todavía está vacío",
        texto: "Agrega preguntas de opción múltiple, con sus cuatro opciones, o preguntas abiertas que la IA te calificará.",
        accion: { texto: "Añadir mi primera pregunta", alTocar: () => btnAnadir.click() },
      });
    }
    ex.preguntas.forEach((p, i) => {
      const art = document.createElement("article");
      art.className = "pregunta-item";
      const tipo = document.createElement("span");
      tipo.className = "pregunta-item__tipo";
      tipo.textContent = p.tipo === "multiple" ? "Opción múltiple" : "Abierta";
      const en = document.createElement("strong");
      en.textContent = `${i + 1}. ${p.enunciado}`;
      art.append(tipo, en);
      if (p.tipo === "multiple") {
        const ul = document.createElement("ul");
        p.opciones.forEach((o, k) => {
          const li = document.createElement("li");
          li.textContent = o;
          if (k === p.correcta) { li.className = "es-correcta"; li.textContent = `${o} ✓`; }
          ul.append(li);
        });
        art.append(ul);
        if (p.explicacion) { const e = document.createElement("p"); e.textContent = `Explicación: ${p.explicacion}`; art.append(e); }
      } else {
        const m = document.createElement("p");
        m.textContent = `Respuesta modelo: ${p.respuesta_modelo}`;
        art.append(m);
      }
      const acc = document.createElement("div");
      acc.className = "pregunta-item__acciones";
      const ed = document.createElement("button");
      ed.type = "button"; ed.className = "enlace enlace--boton"; ed.textContent = "Editar";
      ed.addEventListener("click", () => abrirPregunta(p));
      const el = document.createElement("button");
      el.type = "button"; el.className = "enlace enlace--boton"; el.textContent = "Eliminar";
      el.addEventListener("click", () => {
        if (confirm("¿Eliminar esta pregunta?")) { eliminarPregunta(id, p.id); pintar(); }
      });
      acc.append(ed, el);
      art.append(acc);
      cont.append(art);
    });

    const lista = document.getElementById("intentos");
    lista.replaceChildren();
    const intentos = [...(ex.intentos || [])].reverse();
    if (!intentos.length) {
      pintarVacio(lista, {
        dibujo: "intentos",
        titulo: "Aún no tienes intentos",
        texto: "Cada vez que resuelvas el examen se guarda aquí con su fecha y su calificación, para que veas cómo vas mejorando.",
        accion: n ? { texto: "Resolver el examen", alTocar: () => btnResolver.click() } : null,
      });
    }
    intentos.forEach((it) => {
      const det = document.createElement("details");
      det.className = "intento";
      const sum = document.createElement("summary");
      const nota = document.createElement("span");
      nota.className = "intento__nota";
      nota.textContent = `${it.nota} / 10`;
      const resto = document.createElement("span");
      resto.textContent = `${fechaExamen(it.fecha)} · ${it.correctas} correctas, ${it.parciales} parciales, ${it.incorrectas} incorrectas`;
      sum.append(nota, resto);
      if (it.modo === "contrarreloj") {
        const etq = document.createElement("span");
        etq.className = "etiqueta-modo";
        etq.textContent = `Contrarreloj · ${(it.puntos || 0).toLocaleString("es-MX")} pts`;
        sum.append(etq);
      }
      det.append(sum);
      const cuerpo = document.createElement("div");
      cuerpo.className = "intento__detalle";
      if (it.detalle) pintarRevision(cuerpo, it.detalle);
      else { const p = document.createElement("p"); p.className = "vacio"; p.textContent = "El detalle de este intento ya no se conserva (solo se guardan los 10 más recientes)."; cuerpo.append(p); }
      det.append(cuerpo);
      lista.append(det);
    });
  }

  btnResolver.addEventListener("click", () => { window.location.href = `resolver.html?id=${encodeURIComponent(id)}`; });
  btnContrarreloj.addEventListener("click", () => { window.location.href = `resolver.html?id=${encodeURIComponent(id)}&modo=contrarreloj`; });

  /* Renombrar */
  const msgRen = document.getElementById("mensaje-renombrar");
  document.getElementById("btn-renombrar").addEventListener("click", () => {
    document.getElementById("nuevo-nombre").value = obtenerExamen(id).nombre;
    msgRen.className = "mensaje";
    dlgRen.showModal();
  });
  document.getElementById("form-renombrar").addEventListener("submit", (e) => {
    e.preventDefault();
    try { renombrarExamen(id, document.getElementById("nuevo-nombre").value); dlgRen.close(); pintar(); }
    catch (err) { msgRen.textContent = err.message; msgRen.className = "mensaje mensaje--visible mensaje--error"; }
  });

  document.getElementById("btn-eliminar").addEventListener("click", () => {
    if (confirm("¿Eliminar este examen con todas sus preguntas e intentos? No se puede deshacer.")) {
      eliminarExamen(id);
      window.location.href = "cuestionarios.html";
    }
  });

  /* Añadir / editar pregunta */
  const msgPre = document.getElementById("mensaje-pregunta");
  let formulario = null;
  let editando = null;
  function abrirPregunta(p) {
    editando = p || null;
    formulario = crearFormularioPregunta(p);
    document.getElementById("titulo-pregunta").textContent = p ? "Editar pregunta" : "Nueva pregunta";
    document.getElementById("contenedor-form").replaceChildren(formulario.el);
    msgPre.className = "mensaje";
    dlgPre.showModal();
  }
  btnAnadir.addEventListener("click", () => abrirPregunta(null));
  document.getElementById("form-pregunta").addEventListener("submit", (e) => {
    e.preventDefault();
    try {
      const datos = formulario.leer();
      if (editando) editarPregunta(id, editando.id, datos); else agregarPregunta(id, datos);
      dlgPre.close();
      pintar();
    } catch (err) {
      if (manejarErrorDeCupo(err)) { dlgPre.close(); return; }
      msgPre.textContent = err.message;
      msgPre.className = "mensaje mensaje--visible mensaje--error";
    }
  });

  pintar();
}
