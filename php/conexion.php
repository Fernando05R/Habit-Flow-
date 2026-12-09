<?php
/**
 * Habit Flow — conexion.php
 * Unico punto donde se abre la base de datos. Todo lo demas la pide aqui.
 */
declare(strict_types=1);

const DB_HOST       = 'localhost';
const DB_NOMBRE     = 'habitflow';
const DB_USUARIO    = 'root';
const DB_CONTRASENA = '';   // XAMPP trae root sin contrasena

function db(): PDO
{
    static $pdo = null;              // se abre una sola vez por peticion

    if ($pdo === null) {
        $dsn = 'mysql:host=' . DB_HOST . ';dbname=' . DB_NOMBRE . ';charset=utf8mb4';
        $pdo = new PDO($dsn, DB_USUARIO, DB_CONTRASENA, [
            // Que los errores lancen excepcion en vez de fallar en silencio
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            // Las filas llegan como arreglo asociativo: $fila['correo']
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            // Preparadas de verdad en MySQL, no simuladas por PHP
            PDO::ATTR_EMULATE_PREPARES   => false,
        ]);
    }

    return $pdo;
}
