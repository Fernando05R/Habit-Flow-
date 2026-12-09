-- Habit Flow — 02_contenido.sql
-- Mazos, tarjetas, etiquetas, cuestionarios y progreso.
-- Requiere haber corrido antes 01_cuentas.sql
-- Ejecutar:  mysql -u root < sql\02_contenido.sql

USE habitflow;

-- ============================================================
--  FLASHCARDS
--  De aquí salen tambien Relacionar, Sopa de letras y Memorama:
--  esos tres no guardan nada, se arman desde un mazo cada vez.
-- ============================================================

CREATE TABLE mazos (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  usuario_id  INT NOT NULL,
  nombre      VARCHAR(120) NOT NULL,
  descripcion VARCHAR(400) NULL,
  creado      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  modificado  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
                                ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_mazos_usuario
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
    ON DELETE CASCADE
) ENGINE=InnoDB;

-- anverso y reverso son TEXT porque el editor guarda HTML.
-- El limite de 25 tarjetas por mazo se valida en PHP, no aqui.
CREATE TABLE tarjetas (
  id      INT AUTO_INCREMENT PRIMARY KEY,
  mazo_id INT NOT NULL,
  anverso TEXT NOT NULL,
  reverso TEXT NOT NULL,
  orden   SMALLINT NOT NULL DEFAULT 0,
  CONSTRAINT fk_tarjetas_mazo
    FOREIGN KEY (mazo_id) REFERENCES mazos(id)
    ON DELETE CASCADE
) ENGINE=InnoDB;

-- Cada usuario tiene su propio juego de etiquetas.
CREATE TABLE etiquetas (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  usuario_id INT NOT NULL,
  nombre     VARCHAR(40) NOT NULL,
  CONSTRAINT fk_etiquetas_usuario
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
    ON DELETE CASCADE,
  CONSTRAINT uq_etiqueta_usuario UNIQUE (usuario_id, nombre)
) ENGINE=InnoDB;

-- Una tarjeta tiene varias etiquetas y una etiqueta marca varias
-- tarjetas: relacion muchos a muchos.
CREATE TABLE tarjeta_etiqueta (
  tarjeta_id  INT NOT NULL,
  etiqueta_id INT NOT NULL,
  PRIMARY KEY (tarjeta_id, etiqueta_id),
  CONSTRAINT fk_te_tarjeta
    FOREIGN KEY (tarjeta_id) REFERENCES tarjetas(id)
    ON DELETE CASCADE,
  CONSTRAINT fk_te_etiqueta
    FOREIGN KEY (etiqueta_id) REFERENCES etiquetas(id)
    ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============================================================
--  CUESTIONARIOS
-- ============================================================

CREATE TABLE examenes (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  usuario_id  INT NOT NULL,
  nombre      VARCHAR(120) NOT NULL,
  descripcion VARCHAR(400) NULL,
  creado      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  modificado  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
                                ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_examenes_usuario
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
    ON DELETE CASCADE
) ENGINE=InnoDB;

-- explicacion la usan las de opcion multiple.
-- respuesta_modelo la usan las abiertas: es con lo que la IA evalua.
CREATE TABLE preguntas (
  id               INT AUTO_INCREMENT PRIMARY KEY,
  examen_id        INT NOT NULL,
  tipo             ENUM('multiple','abierta') NOT NULL,
  enunciado        TEXT NOT NULL,
  explicacion      VARCHAR(300) NULL,
  respuesta_modelo VARCHAR(600) NULL,
  orden            SMALLINT NOT NULL DEFAULT 0,
  CONSTRAINT fk_preguntas_examen
    FOREIGN KEY (examen_id) REFERENCES examenes(id)
    ON DELETE CASCADE
) ENGINE=InnoDB;

-- Siempre 4 por pregunta multiple, con exactamente una correcta.
-- Esa regla se valida en PHP.
CREATE TABLE opciones (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  pregunta_id INT NOT NULL,
  texto       VARCHAR(200) NOT NULL,
  es_correcta TINYINT(1) NOT NULL DEFAULT 0,
  orden       TINYINT NOT NULL DEFAULT 0,
  CONSTRAINT fk_opciones_pregunta
    FOREIGN KEY (pregunta_id) REFERENCES preguntas(id)
    ON DELETE CASCADE
) ENGINE=InnoDB;

-- Un intento es cada vez que el estudiante resuelve el examen.
CREATE TABLE intentos (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  examen_id   INT NOT NULL,
  usuario_id  INT NOT NULL,
  fecha       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  total       SMALLINT NOT NULL,
  correctas   SMALLINT NOT NULL DEFAULT 0,
  parciales   SMALLINT NOT NULL DEFAULT 0,
  incorrectas SMALLINT NOT NULL DEFAULT 0,
  nota        DECIMAL(5,2) NOT NULL,
  CONSTRAINT fk_intentos_examen
    FOREIGN KEY (examen_id) REFERENCES examenes(id)
    ON DELETE CASCADE,
  CONSTRAINT fk_intentos_usuario
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
    ON DELETE CASCADE
) ENGINE=InnoDB;

-- opcion_id se llena en las de opcion multiple; texto en las abiertas.
-- veredicto son los tres que da la IA: 1, 0.5 y 0 puntos.
CREATE TABLE respuestas (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  intento_id  INT NOT NULL,
  pregunta_id INT NOT NULL,
  opcion_id   INT NULL,
  texto       TEXT NULL,
  veredicto   ENUM('correcta','parcial','incorrecta') NULL,
  comentario  TEXT NULL,
  CONSTRAINT fk_respuestas_intento
    FOREIGN KEY (intento_id) REFERENCES intentos(id)
    ON DELETE CASCADE,
  CONSTRAINT fk_respuestas_pregunta
    FOREIGN KEY (pregunta_id) REFERENCES preguntas(id)
    ON DELETE CASCADE,
  CONSTRAINT fk_respuestas_opcion
    FOREIGN KEY (opcion_id) REFERENCES opciones(id)
    ON DELETE SET NULL
) ENGINE=InnoDB;

-- ============================================================
--  COMPLETA LA PALABRA
--  Tres formas de preguntar el mismo termino, para que no se
--  memorice el dibujo de la palabra.
-- ============================================================

CREATE TABLE progreso_completar (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  usuario_id  INT NOT NULL,
  mazo_id     INT NULL,
  termino     VARCHAR(160) NOT NULL,
  forma       ENUM('palabra','frase','concepto') NOT NULL,
  vueltas     SMALLINT NOT NULL DEFAULT 0,
  dominado    TINYINT(1) NOT NULL DEFAULT 0,
  actualizado DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
                                ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_completar_usuario
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
    ON DELETE CASCADE,
  CONSTRAINT fk_completar_mazo
    FOREIGN KEY (mazo_id) REFERENCES mazos(id)
    ON DELETE CASCADE
) ENGINE=InnoDB;
