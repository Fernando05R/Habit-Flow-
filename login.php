<?php
/**
 * Habit Flow — login.php
 * Recibe el formulario de login.html y abre la sesion.
 */
declare(strict_types=1);
require_once __DIR__ . '/php/usuarios.php';
require_once __DIR__ . '/php/sesion.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Location: login.html');
    exit;
}

$correo     = trim($_POST['correo'] ?? '');
$contrasena = (string) ($_POST['contrasena'] ?? '');

$usuario = usuarioVerificar($correo, $contrasena);

if ($usuario === null) {
    // Un solo mensaje para los dos casos: no revelar si el correo existe
    header('Location: login.html?error=' . urlencode('Correo o contrasena incorrectos.'));
    exit;
}

sesionEntrar((int) $usuario['id']);
header('Location: dashboard.html');
exit;
