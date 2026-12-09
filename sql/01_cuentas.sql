-- Habit Flow — 01_cuentas.sql
-- Cuentas de estudiante y su perfil.
-- Ejecutar:  mysql -u root < sql\01_cuentas.sql

CREATE DATABASE IF NOT EXISTS habitflow
  DEFAULT CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE habitflow;

-- La contraseña NUNCA se guarda: solo su hash (password_hash de PHP).
CREATE TABLE usuarios (
  id               INT AUTO_INCREMENT PRIMARY KEY,
  nombre           VARCHAR(60)  NOT NULL,
  apellidos        VARCHAR(80)  NOT NULL,
  correo           VARCHAR(120) NOT NULL UNIQUE,
  contrasena_hash  VARCHAR(255) NOT NULL,
  creado           DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- Todos los campos son opcionales, por eso va aparte de usuarios.
CREATE TABLE perfiles (
  usuario_id   INT PRIMARY KEY,
  nivel        VARCHAR(40)  NULL,
  institucion  VARCHAR(120) NULL,
  carrera      VARCHAR(120) NULL,
  anio         TINYINT      NULL,
  semestre     TINYINT      NULL,
  foto         VARCHAR(255) NULL,
  CONSTRAINT fk_perfiles_usuario
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
    ON DELETE CASCADE
) ENGINE=InnoDB;
