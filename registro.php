<?php
/**
 * Habit Flow — registro.php
 * Recibe el formulario de registro.html y crea la cuenta en MySQL.
 */
declare(strict_types=1);
require_once __DIR__ . '/php/usuarios.php';
require_once __DIR__ . '/php/sesion.php';

function volverConError(string $mensaje): void
{
    header('Location: registro.html?error=' . urlencode($mensaje));
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Location: registro.html');
    exit;
}

$nombre     = trim($_POST['nombre']     ?? '');
$apellidos  = trim($_POST['apellidos']  ?? '');
$correo     = trim($_POST['correo']     ?? '');
$contrasena = (string) ($_POST['contrasena'] ?? '');

if ($nombre === '' || $apellidos === '' || $correo === '' || $contrasena === '') {
    volverConError('Llena todos los campos.');
}

try {
    if (!correoDisponible($correo)) {
        volverConError('Ya existe una cuenta con ese correo.');
    }
    $id = usuarioCrear($nombre, $apellidos, $correo, $contrasena);
} catch (InvalidArgumentException $e) {
    volverConError($e->getMessage());
} catch (PDOException $e) {
    // 23000 = la restriccion UNIQUE de la columna correo
    if ($e->getCode() === '23000') {
        volverConError('Ya existe una cuenta con ese correo.');
    }
    throw $e;
}

sesionEntrar($id);
header('Location: dashboard.html');
exit;
