/* ===== Habit Flow · ventana para añadir y editar tarjetas (inspirada en Anki) =====
   Uso: abrirEditorTarjeta({ mazoId, tarjeta (opcional, para editar), alCambiar }) */
const ICONO_ALINEAR = {
  izquierda: "M2 3h12M2 6.5h8M2 10h12M2 13.5h8",
  centro: "M2 3h12M4 6.5h8M2 10h12M4 13.5h8",
  derecha: "M2 3h12M6 6.5h8M2 10h12M6 13.5h8",
};
const svgAlinear = (d) =>
  `<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="${d}" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" fill="none"/></svg>`;

const HERRAMIENTAS = [
  ["bold", "<b>B</b>", "Negritas"],
  ["italic", "<i>I</i>", "Cursiva"],
  ["underline", "<u>U</u>", "Subrayado"],
  ["justifyLeft", svgAlinear(ICONO_ALINEAR.izquierda), "Alinear a la izquierda"],
  ["justifyCenter", svgAlinear(ICONO_ALINEAR.centro), "Centrar"],
  ["justifyRight", svgAlinear(ICONO_ALINEAR.derecha), "Alinear a la derecha"],
  ["insertUnorderedList", "• Lista", "Lista con viñetas"],
  ["insertOrderedList", "1. Lista", "Lista numerada"],
  ["subscript", "x<sub>2</sub>", "Subíndice"],
  ["superscript", "x<sup>2</sup>", "Superíndice"],
];

let ed = null;

function construirEditor() {
  if (ed) return ed;
  const botones = HERRAMIENTAS.map(
    ([cmd, etiqueta, nombre]) => `<button type="button" data-cmd="${cmd}" aria-label="${nombre}" title="${nombre}">${etiqueta}</button>`
  ).join("");

  const dlg = document.createElement("dialog");
  dlg.id = "dlg-editor";
  dlg.className = "modal modal--ancho";
  dlg.setAttribute("aria-labelledby", "editor-titulo");
  dlg.innerHTML = `
    <form id="form-editor" novalidate>
      <div class="modal__cabecera">
        <h2 id="editor-titulo">Añadir tarjeta</h2>
        <button type="button" class="modal__cerrar" data-cerrar aria-label="Cerrar">✕</button>
      </div>
      <div id="editor-mensaje" class="mensaje" role="alert"></div>

      <div class="fila-dos">
        <div class="campo">
          <label for="editor-tipo">Tipo</label>
          <select id="editor-tipo" disabled><option>Básico</option></select>
        </div>
        <div class="campo">
          <label for="editor-mazo">Mazo</label>
          <select id="editor-mazo"></select>
        </div>
      </div>

      <div class="barra-formato" role="toolbar" aria-label="Formato de texto">
        ${botones}
        <label class="color-herramienta">Color
          <input type="color" id="editor-color" value="#d70015" aria-label="Color del texto">
        </label>
      </div>

      <div class="campo">
        <label id="lbl-anverso">Anverso</label>
        <div class="editable" id="editor-anverso" contenteditable="true" role="textbox" aria-multiline="true" aria-labelledby="lbl-anverso"></div>
      </div>
      <div class="campo">
        <label id="lbl-reverso">Reverso</label>
        <div class="editable" id="editor-reverso" contenteditable="true" role="textbox" aria-multiline="true" aria-labelledby="lbl-reverso"></div>
      </div>
      <div class="campo">
        <label for="editor-etiquetas">Etiquetas (opcional)</label>
        <input id="editor-etiquetas" type="text" maxlength="120" placeholder="Ejemplo: redes unidad1" autocomplete="off">
      </div>

      <p class="contador" id="editor-contador" role="status"></p>
      <div class="modal__acciones">
        <button type="button" class="boton boton--auto boton--contorno" data-cerrar>Cerrar</button>
        <button type="submit" class="boton boton--auto" id="editor-guardar">Añadir tarjeta</button>
      </div>
    </form>`;
  document.body.append(dlg);

  ed = {
    dlg,
    form: dlg.querySelector("form"),
    titulo: dlg.querySelector("#editor-titulo"),
    mensaje: dlg.querySelector("#editor-mensaje"),
    mazo: dlg.querySelector("#editor-mazo"),
    anverso: dlg.querySelector("#editor-anverso"),
    reverso: dlg.querySelector("#editor-reverso"),
    etiquetas: dlg.querySelector("#editor-etiquetas"),
    contador: dlg.querySelector("#editor-contador"),
    guardar: dlg.querySelector("#editor-guardar"),
    color: dlg.querySelector("#editor-color"),
    barra: dlg.querySelector(".barra-formato"),
    estado: { mazoId: null, tarjeta: null, alCambiar: () => {} },
    ultimo: null,
    rango: null,
  };
  conectarEditor();
  return ed;
}

function conectarEditor() {
  const editores = [ed.anverso, ed.reverso];

  editores.forEach((editor) => {
    editor.addEventListener("focus", () => { ed.ultimo = editor; });
    // Pegar siempre como texto simple: así no entra formato ajeno al editor
    editor.addEventListener("paste", (e) => {
      e.preventDefault();
      const texto = (e.clipboardData || window.clipboardData).getData("text/plain");
      document.execCommand("insertText", false, texto);
    });
    editor.addEventListener("drop", (e) => e.preventDefault());
  });

  // Recuerda la selección para poder aplicar formato después de usar el selector de color
  document.addEventListener("selectionchange", () => {
    const seleccion = window.getSelection();
    if (seleccion.rangeCount && editores.some((x) => x.contains(seleccion.anchorNode))) {
      ed.rango = seleccion.getRangeAt(0).cloneRange();
    }
  });

  ed.barra.addEventListener("mousedown", (e) => {
    if (e.target.closest("button")) e.preventDefault(); // no pierde el foco ni la selección
  });
  ed.barra.addEventListener("click", (e) => {
    const boton = e.target.closest("button[data-cmd]");
    if (boton) aplicarFormato(boton.dataset.cmd);
  });
  ed.color.addEventListener("input", () => aplicarFormato("foreColor", ed.color.value));

  ed.mazo.addEventListener("change", actualizarContador);
  [ed.anverso, ed.reverso].forEach((caja) => caja.addEventListener("input", actualizarContador));
  ed.dlg.querySelectorAll("[data-cerrar]").forEach((b) => b.addEventListener("click", () => ed.dlg.close()));
  ed.form.addEventListener("submit", guardarDesdeEditor);
}

function aplicarFormato(comando, valor = null) {
  const activo = [ed.anverso, ed.reverso].find((x) => x.contains(document.activeElement));
  if (!activo) {
    (ed.ultimo || ed.anverso).focus();
    if (ed.rango) {
      const seleccion = window.getSelection();
      seleccion.removeAllRanges();
      seleccion.addRange(ed.rango);
    }
  }
  document.execCommand("styleWithCSS", false, true);
  document.execCommand(comando, false, valor);
}

function mostrarMensajeEditor(texto, tipo) {
  ed.mensaje.textContent = texto;
  ed.mensaje.className = `mensaje mensaje--visible mensaje--${tipo}`;
}
function limpiarMensajeEditor() {
  ed.mensaje.textContent = "";
  ed.mensaje.className = "mensaje";
}
function actualizarContador() {
  const mazo = obtenerMazo(ed.mazo.value);
  const anverso = textoPlano(ed.anverso.innerHTML).length;
  const reverso = textoPlano(ed.reverso.innerHTML).length;
  const partes = [];
  if (mazo) partes.push(`Tarjetas en el mazo: ${mazo.tarjetas.length} de ${LIMITE_TARJETAS}`);
  partes.push(`Anverso ${anverso}/${LIMITE_ANVERSO}`, `Reverso ${reverso}/${LIMITE_REVERSO}`);
  ed.contador.textContent = partes.join(" · ");
  // se pone en rojo en cuanto se pasa, para que no se entere hasta guardar
  ed.contador.classList.toggle("contador--pasado", anverso > LIMITE_ANVERSO || reverso > LIMITE_REVERSO);
}

function guardarDesdeEditor(e) {
  e.preventDefault();
  limpiarMensajeEditor();
  const datos = { anverso: ed.anverso.innerHTML, reverso: ed.reverso.innerHTML, etiquetas: ed.etiquetas.value };
  try {
    if (ed.estado.tarjeta) {
      editarTarjeta(ed.estado.mazoId, ed.estado.tarjeta.id, datos);
      ed.estado.alCambiar();
      ed.dlg.close();
      return;
    }
    agregarTarjeta(ed.mazo.value, datos);
    ed.estado.mazoId = ed.mazo.value;
    ed.estado.alCambiar(ed.mazo.value);
    ed.anverso.innerHTML = "";
    ed.reverso.innerHTML = "";
    mostrarMensajeEditor("Tarjeta añadida. Puedes seguir agregando.", "exito");
    actualizarContador();
    ed.anverso.focus();
  } catch (err) {
    if (manejarErrorDeCupo(err)) { ed.dlg.close(); return; } // cupo de la prueba: se invita a registrarse
    mostrarMensajeEditor(err.message, "error");
  }
}

function abrirEditorTarjeta({ mazoId, tarjeta = null, alCambiar = () => {} }) {
  construirEditor();
  ed.estado = { mazoId, tarjeta, alCambiar };
  ed.mazo.replaceChildren(
    ...mazosOrdenados().map((m) => {
      const opcion = document.createElement("option");
      opcion.value = m.id;
      opcion.textContent = m.nombre;
      return opcion;
    })
  );
  ed.mazo.value = mazoId;
  ed.mazo.disabled = Boolean(tarjeta);
  ed.titulo.textContent = tarjeta ? "Editar tarjeta" : "Añadir tarjeta";
  ed.guardar.textContent = tarjeta ? "Guardar cambios" : "Añadir tarjeta";
  ed.anverso.innerHTML = tarjeta ? limpiarHtml(tarjeta.anverso) : "";
  ed.reverso.innerHTML = tarjeta ? limpiarHtml(tarjeta.reverso) : "";
  ed.etiquetas.value = tarjeta ? (tarjeta.etiquetas || []).join(" ") : "";
  limpiarMensajeEditor();
  actualizarContador();
  ed.dlg.showModal();
  ed.anverso.focus();
}
