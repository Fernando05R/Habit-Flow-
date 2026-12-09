-- Habit Flow — 04_uuid.sql
-- El navegador genera sus propios ids (crypto.randomUUID) y MySQL
-- genera los suyos. Esta columna los amarra: cada fila guarda tambien
-- el id que le puso el navegador, para reconocerla al volver a guardar.
-- Ejecutar:  mysql -u root < sql\04_uuid.sql

USE habitflow;

ALTER TABLE mazos
  ADD COLUMN uuid CHAR(36) NOT NULL UNIQUE AFTER id;

ALTER TABLE tarjetas
  ADD COLUMN uuid CHAR(36) NOT NULL UNIQUE AFTER id;
