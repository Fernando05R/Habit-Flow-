/* ===== Habit Flow · datos de demostración =====
   Siembra una cuenta de prueba con mazos, exámenes e intentos ya hechos, para
   que quien revise el proyecto pueda ver la aplicación llena sin tener que
   registrarse ni esperar a la IA.

   Es un atajo de revisión, no una función del producto: no toca las cuentas de
   nadie más, solo crea (o rehace) la cuenta demo@habitflow.mx. */

const CORREO_DEMO = "demo@habitflow.mx";
const CONTRASENA_DEMO = "demo1234";
const ID_DEMO = "demo-habitflow";

const MAZOS_DEMO = [
  {
    nombre: "Modelo OSI",
    descripcion: "Las siete capas y qué hace cada una.",
    tarjetas: [
      ["¿Qué capa del modelo OSI se encarga del direccionamiento lógico?",
       "La capa 3, de red. Asigna direcciones IP y decide la ruta que siguen los paquetes."],
      ["¿Cuál es la diferencia entre TCP y UDP?",
       "TCP confirma que los datos llegaron y los reordena; UDP los manda sin confirmar. TCP es más confiable, UDP más rápido."],
      ["¿Qué dispositivo trabaja en la capa 2 del modelo OSI?",
       "El switch. Reenvía tramas según la dirección MAC, dentro de la misma red local."],
      ["¿Para qué sirve la capa de transporte?",
       "Para partir los datos en segmentos, numerarlos y entregarlos al programa correcto mediante los puertos."],
      ["¿Qué información añade la capa de enlace de datos?",
       "La dirección MAC de origen y destino, más una comprobación de errores al final de la trama."],
      ["¿En qué capa trabaja el protocolo HTTP?",
       "En la capa 7, de aplicación. Es el lenguaje con el que el navegador le pide páginas a un servidor."],
    ],
  },
  {
    nombre: "Estructuras de datos",
    descripcion: "Repaso para el examen de la unidad 3.",
    tarjetas: [
      ["¿Qué diferencia hay entre una pila y una cola?",
       "En la pila el último en entrar es el primero en salir (LIFO). En la cola, el primero en entrar es el primero en salir (FIFO)."],
      ["¿Qué ventaja tiene una lista enlazada sobre un arreglo?",
       "Insertar o borrar en medio no obliga a recorrer todo moviendo elementos: basta con cambiar a dónde apunta un nodo."],
      ["¿Qué es un árbol binario de búsqueda?",
       "Un árbol donde cada nodo tiene como mucho dos hijos: a la izquierda los valores menores y a la derecha los mayores."],
      ["¿Para qué sirve una tabla hash?",
       "Para encontrar un dato casi al instante a partir de su clave, sin recorrer toda la colección."],
      ["¿Qué es la notación Big O?",
       "Una forma de describir cuánto crece el tiempo o la memoria que gasta un algoritmo cuando crecen los datos."],
    ],
  },
  {
    nombre: "Inglés · verbos irregulares",
    descripcion: "Presente, pasado y participio.",
    tarjetas: [
      ["to begin", "began · begun — empezar"],
      ["to bring", "brought · brought — traer"],
      ["to choose", "chose · chosen — elegir"],
      ["to write", "wrote · written — escribir"],
      ["to think", "thought · thought — pensar"],
      ["to speak", "spoke · spoken — hablar"],
      ["to break", "broke · broken — romper"],
    ],
  },
];

const EXAMENES_DEMO = [
  {
    nombre: "Modelo OSI",
    preguntas: [
      { tipo: "multiple", enunciado: "¿Cuántas capas tiene el modelo OSI?",
        opciones: ["Cinco", "Seis", "Siete", "Ocho"], correcta: 2,
        explicacion: "Son siete: física, enlace, red, transporte, sesión, presentación y aplicación." },
      { tipo: "multiple", enunciado: "¿En qué capa trabaja un router?",
        opciones: ["Capa 1, física", "Capa 2, enlace", "Capa 3, red", "Capa 4, transporte"], correcta: 2,
        explicacion: "El router decide rutas usando direcciones IP, que son de la capa de red." },
      { tipo: "multiple", enunciado: "¿Qué unidad de datos maneja la capa de transporte?",
        opciones: ["Bits", "Tramas", "Paquetes", "Segmentos"], correcta: 3,
        explicacion: "Cada capa nombra distinto a su unidad: bits, tramas, paquetes y segmentos." },
      { tipo: "multiple", enunciado: "¿Cuál de estos protocolos NO es de la capa de aplicación?",
        opciones: ["HTTP", "FTP", "ARP", "DNS"], correcta: 2,
        explicacion: "ARP traduce direcciones IP a MAC y trabaja entre la capa 2 y la 3." },
      { tipo: "abierta", enunciado: "Explica con tus palabras para qué sirve dividir la red en capas.",
        respuesta_modelo: "Para que cada capa resuelva un solo problema y pueda cambiarse sin afectar a las demás. Así un mismo programa funciona por cable o por Wi-Fi, porque solo cambia la capa de abajo." },
    ],
    intentos: [
      { total: 5, correctas: 3, parciales: 1, incorrectas: 1, nota: 7, dias: 6 },
      { total: 5, correctas: 4, parciales: 1, incorrectas: 0, nota: 9, dias: 2 },
    ],
  },
  {
    nombre: "Estructuras de datos",
    preguntas: [
      { tipo: "multiple", enunciado: "¿Qué estructura sigue el principio LIFO?",
        opciones: ["La cola", "La pila", "La lista enlazada", "El árbol"], correcta: 1,
        explicacion: "LIFO significa último en entrar, primero en salir: así funciona una pila." },
      { tipo: "multiple", enunciado: "¿Cuál es la complejidad de buscar en un arreglo desordenado?",
        opciones: ["O(1)", "O(log n)", "O(n)", "O(n²)"], correcta: 2,
        explicacion: "Sin orden no hay atajo: en el peor caso hay que revisar los n elementos." },
      { tipo: "multiple", enunciado: "¿Qué recorrido de un árbol binario de búsqueda devuelve los valores ordenados?",
        opciones: ["Preorden", "Inorden", "Postorden", "Por niveles"], correcta: 1,
        explicacion: "El inorden visita izquierda, raíz y derecha, que es justo el orden de menor a mayor." },
      { tipo: "abierta", enunciado: "¿Cuándo conviene una tabla hash en lugar de una lista?",
        respuesta_modelo: "Cuando se busca mucho por una clave y el orden no importa, porque la tabla hash encuentra el dato casi al instante mientras que la lista hay que recorrerla." },
    ],
    intentos: [
      { total: 4, correctas: 2, parciales: 0, incorrectas: 2, nota: 5, dias: 4 },
    ],
  },
];

/* Fechas repartidas hacia atrás, para que el historial no salga todo el mismo día */
function hace(dias) {
  return new Date(Date.now() - dias * 86400000).toISOString();
}

async function sembrarDemo() {
  const sal = crypto.randomUUID();
  const usuario = {
    id: ID_DEMO,
    nombre: "Ana",
    apellidos: "Ruiz Pérez",
    correo: CORREO_DEMO,
    // el perfil también viene lleno: una cuenta de ejemplo con la ficha en
    // blanco hace pensar que esa pantalla no funciona
    nivel: "universidad",
    institucion: "Instituto Tecnológico de Cancún",
    carrera: "Ingeniería en Sistemas Computacionales",
    anioIngreso: new Date().getFullYear() - 3,
    grado: 7,
    sal,
    hash: await hashContrasena(CONTRASENA_DEMO, sal),
  };

  // se rehace solo la cuenta demo; las demás cuentas del navegador no se tocan
  const usuarios = leerUsuarios().filter((u) => u.id !== ID_DEMO && u.correo !== CORREO_DEMO);
  usuarios.push(usuario);
  localStorage.setItem("hf_usuarios", JSON.stringify(usuarios));

  const mazos = MAZOS_DEMO.map((m, i) => ({
    id: crypto.randomUUID(),
    nombre: m.nombre,
    descripcion: m.descripcion,
    creado: hace(20 - i * 5),
    modificado: hace(9 - i * 3),
    tarjetas: m.tarjetas.map(([anverso, reverso], j) => ({
      id: crypto.randomUUID(),
      anverso, reverso, etiquetas: [],
      creado: hace(20 - i * 5), modificado: hace(20 - i * 5 - j * 0.01),
    })),
  }));
  localStorage.setItem(`hf_mazos_${ID_DEMO}`, JSON.stringify(mazos));

  const examenes = EXAMENES_DEMO.map((e, i) => ({
    id: crypto.randomUUID(),
    nombre: e.nombre,
    creado: hace(18 - i * 6),
    modificado: hace(7 - i * 2),
    preguntas: e.preguntas.map((p) => ({ id: crypto.randomUUID(), ...p })),
    intentos: e.intentos.map(({ dias, ...res }) => ({ id: crypto.randomUUID(), fecha: hace(dias), ...res })),
  }));
  localStorage.setItem(`hf_examenes_${ID_DEMO}`, JSON.stringify(examenes));

  localStorage.setItem("hf_sesion", JSON.stringify({ id: ID_DEMO, nombre: usuario.nombre, correo: CORREO_DEMO }));
}

/* Engancha el botón o enlace que lleve data-demo */
function engancharDemo() {
  document.querySelectorAll("[data-demo]").forEach((boton) => {
    boton.addEventListener("click", async (e) => {
      e.preventDefault();
      boton.disabled = true;
      const textoOriginal = boton.textContent;
      boton.textContent = "Preparando los datos...";
      try {
        await sembrarDemo();
        window.location.href = "dashboard.html";
      } catch (error) {
        boton.disabled = false;
        boton.textContent = textoOriginal;
        const aviso = document.getElementById("mensaje") || document.getElementById("estado");
        if (aviso) aviso.textContent = "No se pudieron cargar los datos de ejemplo: " + error.message;
      }
    });
  });
}
