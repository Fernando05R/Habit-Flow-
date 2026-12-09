# Habit Flow

Aplicación web de métodos de estudio: flashcards, cuestionarios, sopa de letras,
memorama y completa la palabra. Los cinco generan el material con inteligencia
artificial a partir de un tema; las flashcards, la sopa, el memorama y completa la
palabra aceptan además tus propios apuntes o un archivo. Los exámenes, por ahora,
solo parten del tema.

La página abre en **http://localhost:3000**

Para saber cómo se usa, está el **Manual de usuario**. Para saber cómo está
construida por dentro, la **Documentación técnica**. Este archivo es solo para
instalarla y echarla a andar.

**Versión 1.0** · Diciembre de 2026

---

## Cómo arrancarla

Necesitas [Node.js](https://nodejs.org) instalado. Para comprobarlo, abre una
terminal y escribe `node -v`. Si te responde con un número de versión, ya lo
tienes.

### 1. Instalar las dependencias (solo la primera vez)

En la terminal de VS Code:

```bash
cd server
npm install
```

Tarda un minuto. Al final se crea una carpeta `node_modules` dentro de
`server/`. Esa carpeta no se sube a GitHub: cada quien la genera en su
computadora con este mismo comando.

### 2. Crear el archivo de claves

Dentro de la carpeta `server/`, crea un archivo llamado exactamente `.env`
(con el punto al principio, y sin nada antes) con este contenido:

```
PROVEEDOR=groq
GROQ_API_KEY=aqui_va_la_clave
```

Este archivo **no viene en el proyecto a propósito** y nunca se sube a GitHub,
porque la clave funciona como una contraseña: quien la tenga puede gastar la
cuota de quien la sacó.

**Saca la tuya, es gratis y toma dos minutos:**

1. Entra a <https://console.groq.com> y crea una cuenta con tu correo.
   No pide tarjeta.
2. En el menú de la izquierda, abre **API Keys**.
3. Pulsa **Create API Key**, ponle un nombre cualquiera y acepta.
4. Cópiala **en ese momento**: Groq solo la muestra una vez. Si la pierdes,
   borra esa clave y crea otra.
5. Pégala en tu `server/.env`, después del `=`, sin comillas y sin espacios.

Si prefieres usar Gemini en lugar de Groq, la clave se saca igual de rápido en
<https://aistudio.google.com/apikey> y en el `.env` se escribe
`PROVEEDOR=gemini` con `GEMINI_API_KEY=`.

> No la pasen por el chat del grupo ni la dejen a la vista al compartir
> pantalla. Si se filtra, hay que generar una nueva y la vieja deja de servir.

### 3. Encender el servidor

```bash
cd server
npm start
```

Cuando arranque bien, la terminal imprime:

```
Habit Flow listo en http://localhost:3000
```

Mientras esa terminal siga abierta, la página funciona. Para apagarla,
`Ctrl + C`.

### 4. Abrir la página

En el navegador: **http://localhost:3000**

---

## Si algo no funciona

**"npm: no se reconoce..." o "command not found"**
No tienes Node.js instalado, o instalaste y no cerraste la terminal. Ciérrala,
abre una nueva y vuelve a intentar.

**"Cannot find module 'express'"**
Te saltaste el paso 1. Haz `cd server` y luego `npm install`.

**"no se encontró el script start" / `ENOENT package.json`**
La terminal no está en `server/`. Fíjate en lo que dice la línea antes del
cursor: tiene que terminar en `server`. Si no, escribe `cd server`.

**La página abre pero la IA no responde**
Pasa casi siempre por una de dos razones: estás abriendo la página con Live
Server (que usa el puerto `5500`) en vez de con `localhost:3000`; o falta el
archivo `.env` del paso 2. Live Server solo entrega archivos, no habla con la
IA: tiene que ser el `3000`.

**"EADDRINUSE: address already in use"**
Ya tienes otro servidor encendido en el mismo puerto. Busca la terminal donde
quedó corriendo y dale `Ctrl + C`, o cierra VS Code y vuelve a abrirlo.

**La página se ve sin estilos, toda blanca con letras azules**
Estás abriendo el archivo con doble clic en vez de por el navegador. Tiene que
ser escribiendo `localhost:3000` en la barra de direcciones.

---

## Cómo está organizado

```
APP HABIT FLOW/
├── index.html          la portada
├── dashboard.html      el panel de quien ya inició sesión
├── metodos.html        el índice de los cinco métodos
├── login.html  registro.html
├── perfil.html         foto, datos de estudiante y actividad
├── configuracion.html  correo, contraseña y eliminar cuenta
│
├── flashcards.html  mazo.html  estudiar.html  relacionar.html
├── cuestionarios.html  examen.html  resolver.html
├── sopa.html
├── memorama.html
├── completar.html
│
├── css/                las hojas de estilo
├── js/                 el JavaScript de cada página
│
├── .gitignore          lo que NO se sube: node_modules y .env
├── README.md           este archivo
│
└── server/             solo corre en la computadora, nunca se descarga
    ├── server.js           el servidor y las llamadas a la IA
    ├── package.json        la lista de dependencias
    ├── node_modules/       se genera con npm install
    └── .env                las claves (lo crea cada quien)
```

### Un par de cosas que conviene saber antes de tocar el código

Las hojas de estilo se cargan en orden y se van pisando: primero `styles.css`
(colores, tipografía, formularios, botones y ventanas), luego `landing.css`
(la barra de navegación y las tarjetas de los métodos), y al final la hoja
propia de cada página. Si cambias el orden en el HTML, los estilos dejan de
funcionar como esperas.

Las tarjetas de los cinco métodos no están escritas en el HTML: las pinta
`js/metodos.js`, y las usan la portada, el Dashboard y la página de Métodos.
Para agregar un método nuevo se agrega a la lista de arriba de ese archivo y
aparece en las tres páginas solo.

Los datos de cada usuario (sus mazos, sus exámenes, su progreso) se guardan en
el navegador con `localStorage`, no en una base de datos. Eso quiere decir que
una cuenta creada en una computadora no existe en otra.

El servidor existe por una sola razón: hablar con la inteligencia artificial sin
que la clave llegue al navegador. Si estuviera del lado del navegador, cualquiera
podría leerla desde las herramientas de desarrollo y gastar la cuota contratada.

---

## Probar la aplicación sin crear nada

En la pantalla de inicio de sesión hay un enlace para entrar con **datos de
ejemplo**: siembra una cuenta con mazos, exámenes e intentos ya hechos, para ver
la aplicación llena sin tener que llenarla a mano.

```
Correo:     demo@habitflow.mx
Contraseña: demo1234
```

También se puede entrar en **modo de prueba** sin cuenta, desde la portada, con
cupos reducidos: un mazo de cinco tarjetas, un examen de cinco preguntas y una
generación con IA por método.

---

## Qué hace y qué no hace esta versión

Lo que hace está en el documento **Lista de funcionalidades**, que acompaña a la
entrega. En corto, lo que **no** hace todavía:

- No hay base de datos: los datos viven en el navegador de cada computadora.
- No hay recuperación de contraseña.
- Los exámenes no aceptan material de apoyo; las flashcards sí.
- No lee PDF escaneados, porque no hace reconocimiento de texto en imágenes.

Esas no son fallas sin resolver: son decisiones de alcance tomadas para entregar
los cinco métodos funcionando. Están documentadas, con su plan, en el capítulo 12
de la Documentación técnica.