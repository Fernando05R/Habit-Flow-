-- Habit Flow — 03_reglas.sql
-- Reglas que MySQL vigila por si solo, con disparadores (triggers).
-- Requiere 01_cuentas.sql y 02_contenido.sql
-- Ejecutar:  mysql -u root < sql\03_reglas.sql

USE habitflow;

DELIMITER $$

-- ---------------------------------------------------------
-- Un mazo no puede pasar de 25 tarjetas.
-- ---------------------------------------------------------
CREATE TRIGGER trg_tarjetas_limite
BEFORE INSERT ON tarjetas
FOR EACH ROW
BEGIN
  DECLARE cuantas INT;
  SELECT COUNT(*) INTO cuantas
    FROM tarjetas WHERE mazo_id = NEW.mazo_id;
  IF cuantas >= 25 THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Un mazo no puede tener mas de 25 tarjetas.';
  END IF;
END$$

-- ---------------------------------------------------------
-- Opciones: solo en preguntas multiples, maximo 4,
-- y una sola marcada como correcta.
-- ---------------------------------------------------------
CREATE TRIGGER trg_opciones_insertar
BEFORE INSERT ON opciones
FOR EACH ROW
BEGIN
  DECLARE clase  VARCHAR(20);
  DECLARE cuantas INT;
  DECLARE buenas  INT;

  SELECT tipo INTO clase FROM preguntas WHERE id = NEW.pregunta_id;
  IF clase <> 'multiple' THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Solo las preguntas de opcion multiple llevan opciones.';
  END IF;

  SELECT COUNT(*) INTO cuantas
    FROM opciones WHERE pregunta_id = NEW.pregunta_id;
  IF cuantas >= 4 THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Una pregunta multiple tiene exactamente 4 opciones.';
  END IF;

  IF NEW.es_correcta = 1 THEN
    SELECT COUNT(*) INTO buenas
      FROM opciones WHERE pregunta_id = NEW.pregunta_id AND es_correcta = 1;
    IF buenas >= 1 THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Esta pregunta ya tiene su opcion correcta.';
    END IF;
  END IF;
END$$

-- Lo mismo al editar: no dejar dos correctas.
CREATE TRIGGER trg_opciones_actualizar
BEFORE UPDATE ON opciones
FOR EACH ROW
BEGIN
  DECLARE buenas INT;
  IF NEW.es_correcta = 1 AND OLD.es_correcta = 0 THEN
    SELECT COUNT(*) INTO buenas
      FROM opciones
      WHERE pregunta_id = NEW.pregunta_id AND es_correcta = 1 AND id <> NEW.id;
    IF buenas >= 1 THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Esta pregunta ya tiene su opcion correcta.';
    END IF;
  END IF;
END$$

DELIMITER ;
