/* ===== SOPA DE LETRAS · HABIT FLOW =====
   Mis sopas (guardadas en MySQL por api/sopas.php), crear con IA o a mano,
   editor, juego por nivel y resultados.

   Fácil   palabras a la vista, sin trampas: se pintan en verde al encontrarlas.
   Medio   mitad palabras y mitad definiciones, con trampas.
   Difícil solo definiciones, con trampas.
   En Medio y Difícil las marcas son neutras: el resultado se ve hasta el final. */

// Mismas reglas que php/sopas.php y server/server.js: si cambias una, cambia las tres.
const nivelesSopa = {
    facil: { n: 10, respuestas: 6, trampas: 0, pistas: 2, d: [[0, 1], [1, 0]] },
    // diagonales que se leen de izquierda a derecha: bajando (↘) y subiendo (↗)
    media: { n: 13, respuestas: 8, trampas: 2, pistas: 1, d: [[0, 1], [1, 0], [1, 1], [-1, 1]] },
    // todas las direcciones, también al revés
    dificil: {
        n: 16, respuestas: 10, trampas: 4, pistas: 1,
        d: [[0, 1], [1, 0], [1, 1], [-1, 1], [0, -1], [-1, 0], [-1, -1], [1, -1]]
    }
};
const NOMBRE_NIVEL = { facil: "Fácil", media: "Medio", dificil: "Difícil" };
const MIN_RESPUESTAS_SOPA = 4;
const MIN_DE_CADA_TIPO_MEDIA = 2;
const MIN_DEFINICION_SOPA = 10;
const MAX_DEFINICION_SOPA = 120;
const SIN_SERVIDOR_IA = "No se pudo conectar con el servidor de la IA. Revisa que esté encendido: en la carpeta server, corre npm start.";

/* ---------- Palabras ---------- */

// Solo letras sin acento; la Ñ pasa a N (en la cuadrícula no hay Ñ)
function normalizarSopa(palabra) {
    return String(palabra ?? "")
        .toUpperCase()
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "")
        .replace(/[^A-Z]/g, "");
}

// ¿La definición menciona la palabra o su plural? Así regalaría la respuesta.
function mencionaPalabra(definicion, palabra) {
    return String(definicion)
        .split(/[^\p{L}]+/u)
        .filter(Boolean)
        .map(normalizarSopa)
        .some(t => t === palabra || t === palabra + "S" || t === palabra + "ES");
}

/* Las mismas reglas que php/sopas.php, pero aquí se juntan TODOS los problemas
   para marcarlos en su renglón. PHP vuelve a revisar al guardar. */
function validarSopaLocal(sopa) {
    const errores = [];          // { fila: número o null, mensaje }
    const reglas = nivelesSopa[sopa.nivel];
    const filas = sopa.palabras.map(f => ({ ...f, palabra: normalizarSopa(f.palabra), definicion: String(f.definicion || "").trim() }));

    if (!sopa.nombre.trim()) errores.push({ fila: null, mensaje: "Ponle nombre a la sopa." });
    if (!sopa.tema.trim()) errores.push({ fila: null, mensaje: "Escribe el tema." });

    filas.forEach((f, i) => {
        if (f.palabra.length < 3) {
            errores.push({ fila: i, mensaje: "La palabra debe tener al menos 3 letras." });
        } else if (f.palabra.length > reglas.n) {
            errores.push({ fila: i, mensaje: `${f.palabra} tiene ${f.palabra.length} letras y en ${NOMBRE_NIVEL[sopa.nivel]} la cuadrícula es de ${reglas.n}.` });
        }
        if (f.tipo !== "trampa") {
            if (f.definicion.length < MIN_DEFINICION_SOPA) errores.push({ fila: i, mensaje: "Escribe la definición." });
            else if (f.definicion.length > MAX_DEFINICION_SOPA) errores.push({ fila: i, mensaje: `La definición pasa de ${MAX_DEFINICION_SOPA} caracteres.` });
        }
    });

    // repetidas o una dentro de otra (PRESION y PRESIONARTERIAL)
    filas.forEach((a, i) => {
        if (a.palabra.length < 3) return;
        filas.forEach((b, j) => {
            if (j <= i || b.palabra.length < 3) return;
            if (a.palabra === b.palabra) errores.push({ fila: j, mensaje: `${b.palabra} está repetida.` });
            else if (b.palabra.includes(a.palabra) || a.palabra.includes(b.palabra)) {
                const [chica, grande] = a.palabra.length < b.palabra.length ? [a.palabra, b.palabra] : [b.palabra, a.palabra];
                errores.push({ fila: j, mensaje: `${chica} está dentro de ${grande}: en la cuadrícula se confundirían.` });
            }
        });
    });

    // ninguna definición puede mencionar ninguna palabra de la sopa
    const todas = filas.map(f => f.palabra).filter(p => p.length >= 3);
    filas.forEach((f, i) => {
        if (f.tipo === "trampa" || !f.definicion) return;
        const delatada = todas.find(p => mencionaPalabra(f.definicion, p));
        if (delatada) {
            errores.push({
                fila: i,
                mensaje: delatada === f.palabra
                    ? "La definición menciona su propia respuesta y la regala."
                    : `La definición menciona ${delatada}, que también está en la sopa, y la regala.`
            });
        }
    });

    // cantidades del nivel
    const cuenta = { palabra: 0, concepto: 0, trampa: 0 };
    filas.forEach(f => cuenta[f.tipo]++);
    const respuestas = cuenta.palabra + cuenta.concepto;
    const general = (mensaje) => errores.push({ fila: null, mensaje });
    if (respuestas < MIN_RESPUESTAS_SOPA) general(`La sopa necesita al menos ${MIN_RESPUESTAS_SOPA} respuestas; tiene ${respuestas}.`);
    if (respuestas > reglas.respuestas) general(`En ${NOMBRE_NIVEL[sopa.nivel]} caben hasta ${reglas.respuestas} respuestas; tiene ${respuestas}.`);
    if (cuenta.trampa > reglas.trampas) {
        general(reglas.trampas === 0 ? "Fácil no lleva trampas: quítalas o cambia de nivel." : `En ${NOMBRE_NIVEL[sopa.nivel]} caben hasta ${reglas.trampas} trampas; tiene ${cuenta.trampa}.`);
    }
    if (reglas.trampas > 0 && cuenta.trampa < 1) general(`${NOMBRE_NIVEL[sopa.nivel]} necesita al menos 1 trampa.`);
    if (sopa.nivel === "facil" && cuenta.concepto > 0) general("En Fácil todas las respuestas se muestran como palabra.");
    if (sopa.nivel === "dificil" && cuenta.palabra > 0) general("En Difícil todas las respuestas se muestran como concepto.");
    if (sopa.nivel === "media" && (cuenta.palabra < MIN_DE_CADA_TIPO_MEDIA || cuenta.concepto < MIN_DE_CADA_TIPO_MEDIA)) {
        general(`En Medio pon al menos ${MIN_DE_CADA_TIPO_MEDIA} palabras y ${MIN_DE_CADA_TIPO_MEDIA} conceptos.`);
    }

    return { errores, cuenta, respuestas };
}

/* ---------- Cuadrícula ----------
   Coloca las palabras de la más larga a la más corta en las direcciones del
   nivel, y rellena con letras al azar. Si no caben, vuelve a intentar. */
function crearSopa(palabras, nivel) {

    const { n, d } = nivelesSopa[nivel];

    for (let intento = 0; intento < 100; intento++) {

        const letras = Array(n * n).fill("");
        const rutas = Object.create(null);
        let correcto = true;

        const ordenadas = [...palabras].sort((a, b) => b.length - a.length);

        for (const palabra of ordenadas) {

            const opciones = [];

            for (let fila = 0; fila < n; fila++) {
                for (let columna = 0; columna < n; columna++) {
                    for (const [dr, dc] of d) {

                        const ruta = [];

                        for (let k = 0; k < palabra.length; k++) {
                            const y = fila + k * dr;
                            const x = columna + k * dc;
                            const i = y * n + x;
                            if (y < 0 || y >= n || x < 0 || x >= n || (letras[i] && letras[i] !== palabra[k])) break;
                            ruta.push(i);
                        }

                        if (ruta.length === palabra.length) opciones.push(ruta);
                    }
                }
            }

            if (!opciones.length) { correcto = false; break; }

            const ruta = opciones[Math.floor(Math.random() * opciones.length)];
            rutas[palabra] = ruta;
            ruta.forEach((i, k) => { letras[i] = palabra[k]; });
        }

        if (correcto) {
            return {
                n,
                rutas,
                letras: letras.map(letra => letra || String.fromCharCode(65 + Math.floor(Math.random() * 26)))
            };
        }
    }

    throw new Error("No se pudo armar la cuadrícula. Intenta nuevamente.");
}

function barajar(lista) {
    const copia = [...lista];
    for (let i = copia.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copia[i], copia[j]] = [copia[j], copia[i]];
    }
    return copia;
}

/* ---------- Hablar con api/sopas.php ---------- */
async function pedirSopas(metodo, cuerpo = null, consulta = "") {
    let r;
    try {
        r = await fetch("api/sopas.php" + consulta, {
            method: metodo,
            credentials: "same-origin",
            headers: cuerpo ? { "Content-Type": "application/json" } : undefined,
            body: cuerpo ? JSON.stringify(cuerpo) : undefined
        });
    } catch {
        throw new Error("No hay conexión con el servidor. Revisa que Apache esté encendido en XAMPP.");
    }
    const datos = await r.json().catch(() => ({}));
    if (!r.ok) {
        const falla = new Error(datos.error || "El servidor no pudo completar la acción.");
        falla.estado = r.status;
        falla.detalle = datos.detalle;
        throw falla;
    }
    return datos;
}

function mensajeDeConexion(error) {
    return error instanceof TypeError && /fetch/i.test(error.message) ? SIN_SERVIDOR_IA : error.message;
}

/* =====================================================================
   Pantalla
   ===================================================================== */
function iniciarSopa() {

    const $ = id => document.getElementById(id);
    const VISTAS = ["lista", "crear", "editor", "juego"];

    let puedeGuardar = true;   // false si no hay cuenta en MySQL (modo prueba)
    let sopaActual = null;     // { id, nombre, tema, nivel, palabras: [{ palabra, definicion, tipo }] }
    let hayCambios = false;    // en el editor, para no perder cambios por un clic
    let materialUsado = "";    // para que "Completar con IA" use los mismos apuntes

    function mostrar(vista) {
        VISTAS.forEach(v => { $("vista-" + v).hidden = v !== vista; });
        if (vista !== "juego") clearInterval(reloj);
        window.scrollTo(0, 0);
    }

    function aviso(id, texto, tipo = "") {
        const caja = $(id);
        caja.textContent = texto;
        caja.className = "sopa-aviso" + (tipo ? " sopa-aviso--" + tipo : "");
        caja.hidden = !texto;
    }

    document.querySelectorAll("[data-volver]").forEach(boton => {
        boton.addEventListener("click", () => {
            if (!$("vista-editor").hidden && hayCambios && !confirm("Tienes cambios sin guardar. ¿Salir de todos modos?")) return;
            hayCambios = false;
            cargarLista();
        });
    });

    /* ================================================================
       MIS SOPAS
       ================================================================ */
    async function cargarLista() {
        mostrar("lista");
        const lista = $("lista-sopas");
        lista.replaceChildren();
        aviso("aviso-lista", "");

        let sopas = [];
        try {
            sopas = (await pedirSopas("GET")).sopas;
            puedeGuardar = true;
        } catch (error) {
            if (error.estado === 401) {
                puedeGuardar = false;
                aviso("aviso-lista", "Estás en el modo de prueba: puedes crear y jugar una sopa, pero para guardarlas necesitas una cuenta.");
            } else {
                aviso("aviso-lista", error.message + (error.detalle ? " (Detalle técnico: " + error.detalle + ")" : ""), "error");
            }
            return;
        }

        if (!sopas.length) {
            const vacio = document.createElement("p");
            vacio.className = "sopa-vacio";
            vacio.textContent = "Todavía no tienes sopas. Crea la primera con IA o a mano.";
            lista.append(vacio);
            return;
        }

        sopas.forEach(s => {
            const tarjeta = document.createElement("article");
            tarjeta.className = "sopa-tarjeta";

            const titulo = document.createElement("h3");
            titulo.textContent = s.nombre;

            const meta = document.createElement("p");
            meta.className = "sopa-tarjeta__meta";
            const fecha = new Date(String(s.modificado).replace(" ", "T"));
            meta.textContent = `${NOMBRE_NIVEL[s.nivel]} · ${s.respuestas} respuestas` +
                (s.trampas ? ` · ${s.trampas} ${s.trampas === 1 ? "trampa" : "trampas"}` : "") +
                (isNaN(fecha) ? "" : ` · ${fecha.toLocaleDateString("es-MX")}`);

            const botones = document.createElement("div");
            botones.className = "sopa-botones";
            const boton = (texto, clase, accion) => {
                const b = document.createElement("button");
                b.type = "button";
                b.className = "boton boton--auto boton--chico " + clase;
                b.textContent = texto;
                b.addEventListener("click", accion);
                return b;
            };
            botones.append(
                boton("Jugar", "", () => abrirSopa(s.id, "jugar")),
                boton("Editar", "boton--contorno", () => abrirSopa(s.id, "editar")),
                boton("Borrar", "boton--contorno", () => borrarSopa(s))
            );

            tarjeta.append(titulo, meta, botones);
            lista.append(tarjeta);
        });
    }

    async function abrirSopa(id, para) {
        try {
            const { sopa } = await pedirSopas("GET", null, "?id=" + id);
            sopaActual = sopa;
            materialUsado = "";
            if (para === "jugar") jugar(sopa);
            else abrirEditor("Editar sopa", "");
        } catch (error) {
            aviso("aviso-lista", error.message, "error");
        }
    }

    async function borrarSopa(s) {
        if (!confirm(`¿Borrar la sopa “${s.nombre}”? No se puede deshacer.`)) return;
        try {
            await pedirSopas("POST", { accion: "eliminar", id: s.id });
            await cargarLista();
        } catch (error) {
            aviso("aviso-lista", error.message, "error");
        }
    }

    $("btn-crear-ia").addEventListener("click", () => {
        $("estado").textContent = "";
        mostrar("crear");
        $("tema").focus();
    });

    $("btn-crear-mano").addEventListener("click", () => {
        sopaActual = { id: null, nombre: "", tema: "", nivel: "media", palabras: [] };
        materialUsado = "";
        // arranca con los renglones que pide Medio, vacíos, para no empezar de cero
        for (let i = 0; i < 4; i++) sopaActual.palabras.push({ palabra: "", definicion: "", tipo: "palabra" });
        for (let i = 0; i < 4; i++) sopaActual.palabras.push({ palabra: "", definicion: "", tipo: "concepto" });
        for (let i = 0; i < 2; i++) sopaActual.palabras.push({ palabra: "", definicion: "", tipo: "trampa" });
        abrirEditor("Crear sopa a mano", "");
    });

    /* ================================================================
       CREAR CON IA
       ================================================================ */
    // Lee el documento en el servidor de IA y devuelve su texto
    async function leerDocumento(archivo) {
        if (archivo.size > 12 * 1024 * 1024) throw new Error("El archivo supera los 12 MB.");
        const respuesta = await fetch(SERVIDOR_IA + "/api/extraer?nombre=" + encodeURIComponent(archivo.name), {
            method: "POST",
            headers: { "Content-Type": "application/octet-stream" },
            body: archivo
        });
        const resultado = await respuesta.json().catch(() => ({}));
        if (!respuesta.ok) throw new Error(resultado.error || "No se pudo leer el documento.");
        return resultado.texto || "";
    }

    async function generarConIA({ tema, nivel, material, excluir = [] }) {
        const respuesta = await fetch(SERVIDOR_IA + "/api/sopa", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ tema, dificultad: nivel, material: material.slice(0, 15000), excluir })
        });
        const resultado = await respuesta.json().catch(() => ({}));
        registrarUsoIA("sopa"); // la llamada ya se hizo, se cuenta aunque falle después
        if (!respuesta.ok) throw new Error(resultado.error || "No se pudo generar la sopa de letras.");
        if (!Array.isArray(resultado.respuestas)) throw new Error("La IA no devolvió una sopa válida.");
        return resultado;
    }

    $("sopa-form").onsubmit = async e => {
        e.preventDefault();

        // En el modo de prueba la IA se puede usar una vez por herramienta
        if (!puedeUsarIA("sopa")) {
            return mostrarMuroRegistro("En la prueba puedes generar una sopa de letras con IA. Crea tu cuenta para usarla sin límite.");
        }
        const tema = $("tema").value.trim();
        if (!tema) { $("estado").textContent = "Escribe un tema para generar la sopa."; return; }

        $("generar").disabled = true;
        $("estado").textContent = "Generando la sopa de letras...";

        try {
            let material = $("material").value.trim();
            const archivo = $("archivo").files[0];
            if (archivo) material += "\n" + await leerDocumento(archivo);

            const nivel = $("nivel").value;
            const r = await generarConIA({ tema, nivel, material });
            materialUsado = material;

            sopaActual = {
                id: null,
                nombre: tema.slice(0, 60),
                tema: tema.slice(0, 100),
                nivel,
                palabras: [
                    ...r.respuestas.map(x => ({ palabra: x.palabra, definicion: x.definicion, tipo: x.tipo })),
                    ...(r.trampas || []).map(t => ({ palabra: t, definicion: "", tipo: "trampa" }))
                ]
            };

            const faltan = r.pedidas - r.respuestas.length;
            abrirEditor("Revisa tu sopa", faltan > 0
                ? `Salieron ${r.respuestas.length} de las ${r.pedidas} respuestas que pediste: ` +
                  (material ? "tu material no daba para más sin inventar." : "algunas no cumplían las reglas y se quitaron.") +
                  " Puedes agregar más a mano o con «Completar con IA»."
                : "");
            $("estado").textContent = "";
        } catch (error) {
            $("estado").textContent = mensajeDeConexion(error);
        } finally {
            $("generar").disabled = false;
        }
    };

    /* ================================================================
       EDITOR
       ================================================================ */
    function abrirEditor(titulo, textoAviso) {
        $("editor-titulo").textContent = titulo;
        $("editor-nombre").value = sopaActual.nombre;
        $("editor-tema").value = sopaActual.tema;
        $("editor-nivel").value = sopaActual.nivel;
        aviso("editor-aviso", textoAviso);
        $("editor-guardar").hidden = !puedeGuardar;
        $("editor-jugar").textContent = puedeGuardar ? "Guardar y jugar" : "Jugar sin guardar";
        hayCambios = sopaActual.id === null;   // lo recién generado aún no está guardado
        pintarFilas();
        mostrar("editor");
    }

    // Lo que hay en pantalla, como objeto sopa
    function leerEditor() {
        return {
            id: sopaActual.id,
            nombre: $("editor-nombre").value.trim(),
            tema: $("editor-tema").value.trim(),
            nivel: $("editor-nivel").value,
            palabras: sopaActual.palabras
        };
    }

    function pintarFilas() {
        const cont = $("editor-filas");
        cont.replaceChildren();

        sopaActual.palabras.forEach((f, i) => {
            const fila = document.createElement("div");
            fila.className = "sopa-fila" + (f.tipo === "trampa" ? " sopa-fila--trampa" : "");
            fila.dataset.i = i;

            const palabra = document.createElement("input");
            palabra.value = f.palabra;
            palabra.maxLength = 16;
            palabra.placeholder = "Palabra";
            palabra.setAttribute("aria-label", `Palabra ${i + 1}`);
            palabra.addEventListener("input", () => { f.palabra = palabra.value; cambio(); });

            const tipo = document.createElement("select");
            tipo.setAttribute("aria-label", `Tipo de la palabra ${i + 1}`);
            [["palabra", "Palabra"], ["concepto", "Concepto"], ["trampa", "Trampa"]].forEach(([v, t]) => tipo.append(new Option(t, v)));
            tipo.value = f.tipo;
            tipo.addEventListener("change", () => { f.tipo = tipo.value; cambio(); pintarFilas(); });

            let definicion;
            if (f.tipo === "trampa") {
                definicion = document.createElement("p");
                definicion.className = "sopa-fila__sin-definicion";
                definicion.textContent = "Las trampas no llevan definición: están escondidas, pero no responden nada.";
            } else {
                definicion = document.createElement("textarea");
                definicion.rows = 2;
                definicion.maxLength = MAX_DEFINICION_SOPA;
                definicion.value = f.definicion || "";
                definicion.placeholder = "Definición (sin mencionar ninguna palabra de la sopa)";
                definicion.setAttribute("aria-label", `Definición de la palabra ${i + 1}`);
                definicion.addEventListener("input", () => { f.definicion = definicion.value; cambio(); });
            }

            const quitar = document.createElement("button");
            quitar.type = "button";
            quitar.className = "sopa-fila__quitar";
            quitar.textContent = "✕";
            quitar.setAttribute("aria-label", `Quitar la palabra ${i + 1}`);
            quitar.addEventListener("click", () => { sopaActual.palabras.splice(i, 1); cambio(); pintarFilas(); });

            const error = document.createElement("p");
            error.className = "sopa-fila__error";

            fila.append(palabra, tipo, definicion, quitar, error);
            cont.append(fila);
        });

        revisarEditor();
    }

    function cambio() {
        hayCambios = true;
        revisarEditor();
    }

    // Revisa en vivo y marca cada problema en su renglón
    function revisarEditor() {
        const sopa = leerEditor();
        const { errores, cuenta, respuestas } = validarSopaLocal(sopa);
        const reglas = nivelesSopa[sopa.nivel];

        document.querySelectorAll("#editor-filas .sopa-fila").forEach(fila => {
            const propios = errores.filter(e => e.fila === Number(fila.dataset.i));
            fila.classList.toggle("sopa-fila--error", propios.length > 0);
            fila.querySelector(".sopa-fila__error").textContent = propios.map(e => e.mensaje).join(" ");
        });

        $("editor-errores").replaceChildren(...errores.filter(e => e.fila === null).map(e => {
            const li = document.createElement("li");
            li.textContent = e.mensaje;
            return li;
        }));

        const partes = sopa.nivel === "media"
            ? `${respuestas} de ${reglas.respuestas} respuestas (${cuenta.palabra} palabras y ${cuenta.concepto} conceptos)`
            : `${respuestas} de ${reglas.respuestas} respuestas`;
        $("editor-resumen").textContent = `${NOMBRE_NIVEL[sopa.nivel]}: ${partes}` +
            (reglas.trampas ? ` · ${cuenta.trampa} de ${reglas.trampas} trampas` : " · sin trampas");

        $("agregar-respuesta").disabled = respuestas >= reglas.respuestas;
        $("agregar-trampa").disabled = cuenta.trampa >= reglas.trampas;
        $("completar-ia").disabled = respuestas >= reglas.respuestas && cuenta.trampa >= reglas.trampas;
        return errores;
    }

    ["editor-nombre", "editor-tema"].forEach(id => $(id).addEventListener("input", cambio));

    // Al cambiar de nivel, los tipos se acomodan solos a lo que pide el nivel nuevo
    $("editor-nivel").addEventListener("change", () => {
        const nivel = $("editor-nivel").value;
        const respuestas = sopaActual.palabras.filter(f => f.tipo !== "trampa");
        let texto = "";
        if (nivel === "facil") {
            respuestas.forEach(f => { f.tipo = "palabra"; });
            texto = "En Fácil todas las respuestas se muestran como palabra.";
        } else if (nivel === "dificil") {
            respuestas.forEach(f => { f.tipo = "concepto"; });
            texto = "En Difícil todas las respuestas se muestran solo con su definición.";
        } else {
            const palabras = respuestas.filter(f => f.tipo === "palabra").length;
            if (palabras < MIN_DE_CADA_TIPO_MEDIA || respuestas.length - palabras < MIN_DE_CADA_TIPO_MEDIA) {
                const conceptos = Math.ceil(respuestas.length / 2);
                respuestas.forEach((f, i) => { f.tipo = i < conceptos ? "concepto" : "palabra"; });
                texto = "Acomodamos Medio en mitad conceptos y mitad palabras. Puedes cambiar cualquiera.";
            }
        }
        sopaActual.nivel = nivel;
        aviso("editor-aviso", texto);
        cambio();
        pintarFilas();
    });

    $("agregar-respuesta").addEventListener("click", () => {
        const nivel = $("editor-nivel").value;
        const conceptos = sopaActual.palabras.filter(f => f.tipo === "concepto").length;
        const palabras = sopaActual.palabras.filter(f => f.tipo === "palabra").length;
        const tipo = nivel === "facil" ? "palabra" : nivel === "dificil" ? "concepto" : (conceptos <= palabras ? "concepto" : "palabra");
        sopaActual.palabras.push({ palabra: "", definicion: "", tipo });
        cambio();
        pintarFilas();
        $("editor-filas").lastElementChild.querySelector("input").focus();
    });

    $("agregar-trampa").addEventListener("click", () => {
        sopaActual.palabras.push({ palabra: "", definicion: "", tipo: "trampa" });
        cambio();
        pintarFilas();
        $("editor-filas").lastElementChild.querySelector("input").focus();
    });

    // Pide a la IA lo que falta, sin repetir lo que ya está
    $("completar-ia").addEventListener("click", async () => {
        const sopa = leerEditor();
        if (!sopa.tema) return aviso("editor-aviso", "Escribe el tema para que la IA sepa qué completar.", "error");
        if (!puedeUsarIA("sopa")) {
            return mostrarMuroRegistro("En la prueba puedes generar una sopa de letras con IA. Crea tu cuenta para usarla sin límite.");
        }
        const reglas = nivelesSopa[sopa.nivel];
        const excluir = sopa.palabras.map(f => normalizarSopa(f.palabra)).filter(p => p.length >= 3);

        $("completar-ia").disabled = true;
        aviso("editor-aviso", "Pidiéndole a la IA lo que falta...");
        try {
            const r = await generarConIA({ tema: sopa.tema, nivel: sopa.nivel, material: materialUsado, excluir });
            let respuestas = sopa.palabras.filter(f => f.tipo !== "trampa").length;
            let trampas = sopa.palabras.filter(f => f.tipo === "trampa").length;
            let agregadas = 0;
            // se quitan los renglones vacíos para que no estorben
            sopaActual.palabras = sopaActual.palabras.filter(f => normalizarSopa(f.palabra) || (f.definicion || "").trim());
            respuestas = sopaActual.palabras.filter(f => f.tipo !== "trampa").length;
            trampas = sopaActual.palabras.filter(f => f.tipo === "trampa").length;
            for (const x of r.respuestas) {
                if (respuestas >= reglas.respuestas) break;
                sopaActual.palabras.push({ palabra: x.palabra, definicion: x.definicion, tipo: x.tipo });
                respuestas++; agregadas++;
            }
            for (const t of r.trampas || []) {
                if (trampas >= reglas.trampas) break;
                sopaActual.palabras.push({ palabra: t, definicion: "", tipo: "trampa" });
                trampas++; agregadas++;
            }
            aviso("editor-aviso", agregadas ? `La IA agregó ${agregadas}. Revísalas antes de guardar.` : "La IA no encontró palabras nuevas que cumplan las reglas.");
            cambio();
            pintarFilas();
        } catch (error) {
            aviso("editor-aviso", mensajeDeConexion(error), "error");
        } finally {
            revisarEditor();
        }
    });

    $("editor-cancelar").addEventListener("click", () => {
        if (hayCambios && !confirm("Tienes cambios sin guardar. ¿Salir de todos modos?")) return;
        hayCambios = false;
        cargarLista();
    });

    async function guardar(yJugar) {
        // los renglones totalmente vacíos no cuentan
        sopaActual.palabras = sopaActual.palabras.filter(f => normalizarSopa(f.palabra) || (f.definicion || "").trim());
        pintarFilas();
        const errores = revisarEditor();
        if (errores.length) {
            aviso("editor-aviso", "Corrige lo marcado en rojo antes de guardar.", "error");
            return;
        }
        const sopa = leerEditor();
        sopa.palabras = sopa.palabras.map(f => ({ ...f, palabra: normalizarSopa(f.palabra) }));

        if (!puedeGuardar) {           // modo prueba: se juega, pero no se guarda
            sopaActual = sopa;
            hayCambios = false;
            return jugar(sopa);
        }

        $("editor-guardar").disabled = $("editor-jugar").disabled = true;
        try {
            const r = sopa.id
                ? await pedirSopas("POST", { accion: "actualizar", id: sopa.id, sopa })
                : await pedirSopas("POST", { accion: "crear", sopa });
            sopaActual = r.sopa;
            hayCambios = false;
            if (yJugar) jugar(r.sopa);
            else cargarLista();
        } catch (error) {
            aviso("editor-aviso", error.message, "error");
        } finally {
            $("editor-guardar").disabled = $("editor-jugar").disabled = false;
        }
    }

    $("editor-guardar").addEventListener("click", () => guardar(false));
    $("editor-jugar").addEventListener("click", () => guardar(true));

    /* ================================================================
       JUEGO
       ================================================================ */
    const tablero = $("tablero");
    let partida = null;
    let reloj;
    let primera = null;
    let origen = null;

    function jugar(sopa) {
        sopaActual = sopa;
        mostrar("juego");
        empezar();
    }

    function empezar() {
        const sopa = sopaActual;
        const nivel = sopa.nivel;
        const reglas = nivelesSopa[nivel];
        const respuestas = sopa.palabras.filter(f => f.tipo !== "trampa");
        const trampas = nivel === "facil" ? [] : sopa.palabras.filter(f => f.tipo === "trampa").map(f => f.palabra);
        const conceptos = barajar(respuestas.filter(f => f.tipo === "concepto"));   // el orden cambia en cada partida

        partida = {
            nivel,
            conNeutras: nivel !== "facil",            // Medio y Difícil no dicen si vas bien
            respuestas,
            trampas,
            conceptos,
            limite: respuestas.length,                // tantas marcas como respuestas
            marcadas: new Set(),                      // Medio y Difícil
            encontradas: new Set(),                   // Fácil
            pistasRestantes: reglas.pistas,
            pistasUsadas: 0,
            terminado: false,
            pintura: new Map(),                       // casilla -> cuántas palabras la pintan
            datos: crearSopa([...respuestas.map(f => f.palabra), ...trampas], nivel),
            inicio: Date.now()
        };
        primera = null;
        origen = null;

        $("titulo-juego").textContent = sopa.nombre;
        $("juego-nivel").textContent = {
            facil: "Fácil · Las palabras van de izquierda a derecha o de arriba abajo.",
            media: "Medio · También en diagonal. Algunas solo tienen su definición y hay palabras trampa.",
            dificil: "Difícil · En cualquier dirección, también al revés. Solo definiciones, y hay palabras trampa."
        }[nivel];
        $("instruccion").textContent = partida.conNeutras
            ? `Marca la palabra que responde a cada una. Tienes ${partida.limite} marcas y sabrás tu resultado hasta que termines.`
            : "Selecciona la primera y última letra de cada palabra o arrastra entre ellas.";

        // Cuadrícula
        tablero.replaceChildren();
        tablero.style.gridTemplateColumns = `repeat(${partida.datos.n}, minmax(0, 1fr))`;
        partida.datos.letras.forEach((letra, i) => {
            const boton = document.createElement("button");
            boton.type = "button";
            boton.textContent = letra;
            boton.dataset.i = i;
            boton.setAttribute("aria-label", `${letra}, fila ${Math.floor(i / partida.datos.n) + 1}, columna ${i % partida.datos.n + 1}`);
            // con teclado (Enter o espacio) se elige letra por letra
            boton.addEventListener("click", e => { if (e.detail === 0) elegir(i); });
            tablero.appendChild(boton);
        });

        // Palabras a la vista
        const aLaVista = respuestas.filter(f => f.tipo === "palabra");
        $("bloque-palabras").hidden = !aLaVista.length;
        $("palabras").replaceChildren(...aLaVista.map(f => {
            const li = document.createElement("li");
            li.textContent = f.palabra;
            li.dataset.p = f.palabra;
            return li;
        }));

        // Definiciones, numeradas
        $("bloque-conceptos").hidden = !conceptos.length;
        $("conceptos").replaceChildren(...conceptos.map(f => {
            const li = document.createElement("li");
            li.textContent = f.definicion;
            return li;
        }));

        $("bloque-marcas").hidden = !partida.conNeutras;
        pintarMarcas();

        $("terminar").hidden = !partida.conNeutras;
        $("pista").hidden = false;
        $("reiniciar").hidden = false;
        $("resultados").hidden = true;
        $("mensaje").textContent = "";
        actualizarPista();

        clearInterval(reloj);
        tiempo();
        reloj = setInterval(tiempo, 1000);
        progreso();
    }

    function tiempo() {
        const segundos = Math.floor((Date.now() - partida.inicio) / 1000);
        $("tiempo").textContent = String(Math.floor(segundos / 60)).padStart(2, "0") + ":" + String(segundos % 60).padStart(2, "0");
    }

    function progreso() {
        // Medio y Difícil cuentan marcas mientras juegas y aciertos al terminar
        const aciertos = partida.respuestas.filter(f => partida.marcadas.has(f.palabra)).length;
        const hechas = !partida.conNeutras ? partida.encontradas.size : partida.terminado ? aciertos : partida.marcadas.size;
        $("conteo").textContent = !partida.conNeutras
            ? `${hechas} / ${partida.limite} encontradas`
            : partida.terminado ? `Acertaste ${hechas} de ${partida.limite}` : `Marcadas ${hechas} de ${partida.limite}`;
        $("avance").classList.toggle("neutro", partida.conNeutras && !partida.terminado);
        $("avance").max = partida.limite;
        $("avance").value = hechas;
    }

    function actualizarPista() {
        const n = partida.pistasRestantes;
        $("pista").textContent = n ? `Pista (${n})` : "Sin pistas";
        $("pista").disabled = n === 0 || partida.terminado;
    }

    // Pinta o despinta las casillas de una palabra sin borrar las que comparte con otra
    function pintar(ruta, clase, sumar) {
        ruta.forEach(k => {
            const clave = clase + ":" + k;
            const veces = (partida.pintura.get(clave) || 0) + (sumar ? 1 : -1);
            partida.pintura.set(clave, Math.max(0, veces));
            tablero.children[k].classList.toggle(clase, veces > 0);
            if (sumar) tablero.children[k].classList.remove("pista");
        });
    }

    function pintarMarcas() {
        const lista = $("marcas");
        if (!partida.marcadas.size) {
            const li = document.createElement("li");
            li.className = "sopa-marcas__vacio";
            li.textContent = "Todavía no marcas ninguna.";
            lista.replaceChildren(li);
            return;
        }
        lista.replaceChildren(...[...partida.marcadas].map(p => {
            const li = document.createElement("li");
            li.append(document.createTextNode(p));
            if (!partida.terminado) {
                const quitar = document.createElement("button");
                quitar.type = "button";
                quitar.textContent = "✕";
                quitar.setAttribute("aria-label", `Quitar la marca de ${p}`);
                quitar.addEventListener("click", () => desmarcar(p));
                li.append(quitar);
            }
            return li;
        }));
    }

    function desmarcar(p) {
        if (partida.terminado || !partida.marcadas.has(p)) return;
        partida.marcadas.delete(p);
        pintar(partida.datos.rutas[p], "marcada", false);
        pintarMarcas();
        progreso();
        $("mensaje").textContent = `Quitaste la marca de ${p}.`;
    }

    // Casillas entre dos letras, en línea recta (horizontal, vertical o diagonal)
    function ruta(a, b) {
        const n = partida.datos.n;
        const dr = Math.floor(b / n) - Math.floor(a / n);
        const dc = b % n - a % n;
        if (dr && dc && Math.abs(dr) !== Math.abs(dc)) return [];
        return Array.from({ length: Math.max(Math.abs(dr), Math.abs(dc)) + 1 },
            (_, k) => a + k * (Math.sign(dr) * n + Math.sign(dc)));
    }

    function elegir(i) {
        if (partida.terminado) return;

        if (primera === null) {
            primera = i;
            tablero.children[i].classList.add("elegida");
            return;
        }

        const indices = ruta(primera, i);
        tablero.children[primera].classList.remove("elegida");
        primera = null;

        const texto = indices.map(k => partida.datos.letras[k]).join("");
        const invertida = [...texto].reverse().join("");
        const colocadas = Object.keys(partida.datos.rutas);
        // debe ser exactamente el camino de una palabra colocada, no solo las mismas letras
        const palabra = [texto, invertida].find(p => colocadas.includes(p) &&
            partida.datos.rutas[p].length === indices.length &&
            partida.datos.rutas[p].every(k => indices.includes(k)));

        if (!partida.conNeutras) return elegirFacil(palabra, indices);

        if (!palabra) {
            $("mensaje").textContent = "Esa no es una palabra de la sopa.";
            return;
        }
        if (partida.marcadas.has(palabra)) {
            $("mensaje").textContent = `Ya marcaste ${palabra}.`;
            return;
        }
        if (partida.marcadas.size >= partida.limite) {
            $("mensaje").textContent = `Ya usaste tus ${partida.limite} marcas. Quita una en «Tus marcas» o termina.`;
            return;
        }
        partida.marcadas.add(palabra);
        pintar(partida.datos.rutas[palabra], "marcada", true);
        pintarMarcas();
        progreso();
        const quedan = partida.limite - partida.marcadas.size;
        $("mensaje").textContent = quedan
            ? `Marcaste ${palabra}. Te ${quedan === 1 ? "queda 1 marca" : `quedan ${quedan} marcas`}.`
            : `Marcaste ${palabra}. Ya usaste todas tus marcas: cuando quieras, termina y revisa.`;
    }

    function elegirFacil(palabra, indices) {
        const esRespuesta = palabra && partida.respuestas.some(f => f.palabra === palabra);
        if (!esRespuesta) {
            $("mensaje").textContent = "Esa no es una de las palabras. Intenta de nuevo.";
            return;
        }
        if (partida.encontradas.has(palabra)) {
            $("mensaje").textContent = `Ya encontraste ${palabra}.`;
            return;
        }
        partida.encontradas.add(palabra);
        pintar(indices, "encontrada", true);
        $("palabras").querySelector(`[data-p="${palabra}"]`)?.classList.add("lista-ok");
        $("mensaje").textContent = "¡Correcto! Encontraste " + palabra;
        progreso();
        if (partida.encontradas.size === partida.limite) terminar(true);
    }

    // Selección con ratón y pantalla táctil: tocar dos letras o arrastrar entre ellas
    function indice(e) {
        const boton = document.elementFromPoint(e.clientX, e.clientY)?.closest("button[data-i]");
        return boton && tablero.contains(boton) ? Number(boton.dataset.i) : null;
    }

    tablero.addEventListener("pointerdown", e => {
        if (e.button !== 0) return;
        origen = indice(e);
        if (origen !== null) tablero.setPointerCapture(e.pointerId);
    });

    tablero.addEventListener("pointerup", e => {
        const fin = indice(e);
        if (origen !== null && fin !== null) {
            if (origen !== fin) {
                if (primera !== null) tablero.children[primera].classList.remove("elegida");
                primera = null;
                elegir(origen);
                elegir(fin);
            } else {
                elegir(fin);
            }
        }
        origen = null;
    });

    tablero.addEventListener("pointercancel", () => { origen = null; });

    /* ---------- Pista ----------
       Marca la primera letra de una respuesta que falta. En Fácil (y para las
       palabras a la vista de Medio) dice cuál es; para un concepto dice a qué
       definición responde y cuántas letras tiene, pero no la palabra. */
    $("pista").onclick = () => {
        if (!partida || partida.terminado || partida.pistasRestantes === 0) return;

        const hechas = partida.conNeutras ? partida.marcadas : partida.encontradas;
        // primero las definiciones (en el orden en que se ven) y luego las palabras a la vista
        const candidata = [...partida.conceptos, ...partida.respuestas.filter(f => f.tipo === "palabra")]
            .find(f => !hechas.has(f.palabra));
        if (!candidata) {
            $("mensaje").textContent = "Ya marcaste todas las respuestas posibles: no hay pista que dar.";
            return;
        }

        tablero.querySelectorAll(".pista").forEach(b => b.classList.remove("pista"));
        tablero.children[partida.datos.rutas[candidata.palabra][0]].classList.add("pista");
        partida.pistasRestantes--;
        partida.pistasUsadas++;
        actualizarPista();

        if (candidata.tipo === "concepto") {
            const numero = partida.conceptos.indexOf(candidata) + 1;
            $("mensaje").textContent = `Pista: la respuesta de la definición ${numero} empieza en la letra marcada y tiene ${candidata.palabra.length} letras.`;
        } else {
            $("mensaje").textContent = `Pista: ${candidata.palabra} empieza en la letra marcada.`;
        }
    };

    $("terminar").onclick = () => {
        if (!partida || partida.terminado) return;
        const sobran = partida.limite - partida.marcadas.size;
        if (sobran > 0 && !confirm(`Te ${sobran === 1 ? "queda 1 marca" : `quedan ${sobran} marcas`} sin usar. ¿Terminar de todos modos?`)) return;
        terminar(false);
    };

    $("reiniciar").onclick = () => { if (sopaActual) empezar(); };
    $("otra-vez").onclick = () => { if (sopaActual) empezar(); };

    /* ---------- Resultados ---------- */
    function terminar(completoFacil) {
        partida.terminado = true;
        tiempo();
        clearInterval(reloj);
        primera = null;
        tablero.querySelectorAll(".elegida, .pista").forEach(b => b.classList.remove("elegida", "pista"));

        const { respuestas, trampas, marcadas, encontradas, conNeutras } = partida;
        const acerto = (p) => (conNeutras ? marcadas : encontradas).has(p);

        if (conNeutras) {
            // se destapa la cuadrícula: verde lo acertado, punteado lo que faltó, morado/rojo las trampas
            tablero.querySelectorAll(".marcada").forEach(b => b.classList.remove("marcada"));
            respuestas.forEach(f => pintar(partida.datos.rutas[f.palabra], acerto(f.palabra) ? "encontrada" : "faltante", true));
            trampas.forEach(t => pintar(partida.datos.rutas[t], marcadas.has(t) ? "trampa-caida" : "trampa", true));
        }

        const aciertos = respuestas.filter(f => acerto(f.palabra)).length;
        const caidas = trampas.filter(t => marcadas.has(t));
        const pistas = `Pistas: ${partida.pistasUsadas} de ${nivelesSopa[partida.nivel].pistas}`;
        $("resultado-resumen").textContent = conNeutras
            ? `Encontraste ${aciertos} de ${respuestas.length} respuestas · ` +
              (caidas.length ? `Caíste en ${caidas.length} ${caidas.length === 1 ? "trampa" : "trampas"}` : "No caíste en ninguna trampa") +
              ` · ${pistas} · Tiempo: ${$("tiempo").textContent}`
            : `¡Encontraste las ${respuestas.length} palabras en ${$("tiempo").textContent}! · ${pistas}`;

        // Repaso: todas las respuestas con su definición, primero las que faltaron
        const ordenadas = [...respuestas].sort((a, b) => acerto(a.palabra) - acerto(b.palabra));
        $("resultado-lista").replaceChildren(...ordenadas.map(f => {
            const li = document.createElement("li");
            const icono = document.createElement("span");
            const bien = acerto(f.palabra);
            icono.className = bien ? "ok" : "mal";
            icono.textContent = bien ? "✓" : "✗";
            icono.setAttribute("aria-label", bien ? "Acertaste" : "Te faltó");
            const texto = document.createElement("span");
            const fuerte = document.createElement("strong");
            fuerte.textContent = f.palabra;
            texto.append(fuerte, document.createTextNode(": " + f.definicion));
            li.append(icono, texto);
            return li;
        }));

        $("resultado-trampas").textContent = trampas.length
            ? "Trampas: " + trampas.map(t => marcadas.has(t) ? `${t} (caíste en esta)` : t).join(" · ")
            : "";

        $("pista").hidden = true;
        $("terminar").hidden = true;
        $("reiniciar").hidden = true;
        $("mensaje").textContent = completoFacil ? "¡Felicidades! Completaste la sopa." : "";
        pintarMarcas();
        progreso();
        $("resultados").hidden = false;
        $("resultados").scrollIntoView({ behavior: "smooth", block: "start" });
    }

    cargarLista();
}
