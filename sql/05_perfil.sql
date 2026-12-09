-- Habit Flow — 05_perfil.sql
-- Corrige la tabla perfiles:
--   * "anio" era TINYINT, que solo llega a 127: no cabia un ano como 2023.
--   * Las columnas toman los nombres que usa la app: anio_ingreso y grado.
-- Ejecutar:  mysql -u root < sql\05_perfil.sql

USE habitflow;

ALTER TABLE perfiles
  CHANGE anio     anio_ingreso SMALLINT NULL,
  CHANGE semestre grado        TINYINT  NULL;
