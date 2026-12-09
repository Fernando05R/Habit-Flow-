/* ===== Habit Flow · tarjetas de los métodos de estudio =====
   Un solo lugar define los métodos. Las usan la portada, la página de
   Métodos de estudio y el Dashboard, así que cuando el equipo agregue otro
   método se agrega aquí y aparece en las tres.

   Se usa con: <div class="metodos" id="metodos"></div> y pintarMetodos("metodos"); */

const METODOS = [
  {
    nombre: "Flashcards",
    enlace: "flashcards.html",
    color: "azul",
    texto: "Pregunta de un lado, respuesta del otro. Repasa los conceptos clave de tu tema hasta que se te queden.",
    accion: "Probar flashcards",
    muestra: `
      <div class="muestra muestra--ficha">
        <span class="muestra__eti">PREGUNTA</span>
        <strong class="muestra__titulo">¿Qué es la fotosíntesis?</strong>
        <span class="muestra__pie">Toca para ver la respuesta</span>
      </div>`,
  },
  {
    nombre: "Cuestionarios",
    enlace: "cuestionarios.html",
    color: "rosa",
    texto: "Ponte a prueba con preguntas sobre tu tema y mide qué tanto sabes antes del examen.",
    accion: "Probar cuestionarios",
    muestra: `
      <div class="muestra muestra--quiz">
        <span class="muestra__eti">PREGUNTA 3 DE 10</span>
        <strong class="muestra__titulo">¿En qué organelo ocurre la fotosíntesis?</strong>
        <span class="muestra__opcion">Mitocondria</span>
        <span class="muestra__opcion muestra__opcion--ok">Cloroplasto</span>
        <span class="muestra__opcion">Núcleo</span>
      </div>`,
  },
  {
    nombre: "Sopa de letras",
    enlace: "sopa.html",
    color: "verde",
    texto: "Encuentra los términos del tema escondidos en la cuadrícula. Sirve para que se te queden los nombres.",
    accion: "Probar sopa de letras",
    // la fila de en medio deletrea HOJAS y sale marcada como ya encontrada
    muestra: `
      <div class="muestra muestra--sopa" aria-hidden="true">
        ${[..."MTQRL"].map((l) => `<span>${l}</span>`).join("")}
        ${[..."HOJAS"].map((l) => `<span class="muestra__hallada">${l}</span>`).join("")}
        ${[..."VPKEN"].map((l) => `<span>${l}</span>`).join("")}
        ${[..."AGRUC"].map((l) => `<span>${l}</span>`).join("")}
      </div>`,
  },
  {
    nombre: "Memorama",
    enlace: "memorama.html",
    color: "morado",
    texto: "Empareja cada concepto con su definición. Sirve para fijar los términos del tema y lo que significa cada uno.",
    accion: "Probar memorama",
    // dos cartas tapadas y una ya descubierta con su concepto
    muestra: `
      <div class="muestra muestra--memo">
        <span class="muestra__carta muestra__carta--tapada">HF</span>
        <span class="muestra__carta muestra__carta--abierta">
          <span class="muestra__eti">CONCEPTO</span>
          Mitocondria
        </span>
        <span class="muestra__carta muestra__carta--tapada">HF</span>
        <span class="muestra__carta muestra__carta--tapada">HF</span>
      </div>`,
  },
  {
    nombre: "Completa la palabra",
    enlace: "completar.html",
    color: "ambar",
    texto: "Adivina el término que falta, con letras tapadas o dentro de una oración. Fija el vocabulario del tema.",
    accion: "Probar completar",
    muestra: `
      <div class="muestra muestra--completar">
        <span class="muestra__eti">COMPLETAR LETRAS</span>
        <strong class="muestra__palabra">R _ U T _ R</strong>
        <span class="muestra__opcion muestra__opcion--ok">ROUTER</span>
        <span class="muestra__opcion">MONITOR</span>
      </div>`,
  },
];

function pintarMetodos(id) {
  const contenedor = document.getElementById(id);
  if (!contenedor) return;
  contenedor.innerHTML = METODOS.map(
    ({ nombre, enlace, color, texto, accion, muestra }) => `
      <a class="metodo metodo--${color}" href="${enlace}">
        <div class="metodo__muestra">${muestra}</div>
        <div class="metodo__cuerpo">
          <span class="metodo__ia">Con IA</span>
          <h3>${nombre}</h3>
          <p>${texto}</p>
          <span class="metodo__ir">${accion}</span>
        </div>
      </a>`
  ).join("");
}
