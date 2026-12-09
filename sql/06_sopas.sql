-- Habit Flow — 06_sopas.sql
-- Sopas de letras guardadas: la sopa y sus palabras.
-- La cuadricula NO se guarda: se arma nueva cada vez que se juega.
-- Ejecutar:  mysql -u root < sql\06_sopas.sql

USE habitflow;

CREATE TABLE sopas (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  usuario_id  INT NOT NULL,
  nombre      VARCHAR(60)  NOT NULL,
  tema        VARCHAR(100) NOT NULL,
  nivel       ENUM('facil','media','dificil') NOT NULL,
  creado      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  modificado  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
                                ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_sopas_usuario
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
    ON DELETE CASCADE
) ENGINE=InnoDB;

-- tipo:
--   palabra   respuesta que se muestra tal cual (Facil y parte de Medio)
--   concepto  respuesta que se muestra solo con su definicion (Medio y Dificil)
--   trampa    va escondida en la cuadricula pero no responde nada (sin definicion)
CREATE TABLE sopa_palabras (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  sopa_id     INT NOT NULL,
  palabra     VARCHAR(16)  NOT NULL,
  definicion  VARCHAR(120) NULL,
  tipo        ENUM('palabra','concepto','trampa') NOT NULL,
  orden       TINYINT NOT NULL DEFAULT 0,
  CONSTRAINT fk_sopa_palabras_sopa
    FOREIGN KEY (sopa_id) REFERENCES sopas(id)
    ON DELETE CASCADE,
  CONSTRAINT uq_sopa_palabra UNIQUE (sopa_id, palabra)
) ENGINE=InnoDB;
