<?php
/**
 * Habit Flow — api/sesion.php
 * Dice quien tiene la sesion abierta, segun PHP, con los datos de su cuenta.
 *
 *   200  la cuenta
 *   401  no hay sesion (el navegador manda al login)
 *   500  el servidor fallo (el navegador lo MUESTRA; no saca al usuario)
 */
declare(strict_types=1);
require_once __DIR__ . '/../php/sesion.php';
require_once __DIR__ . '/../php/usuarios.php';

header('Content-Type: application/json; charset=utf-8');

try {
    $id = sesionUsuarioId();
    $cuenta = $id !== null ? cuentaParaNavegador($id) : null;
} catch (Throwable $e) {
    // Un error aqui no es "sesion caducada": se explica en vez de sacar al usuario.
    $detalle = $e->getMessage();
    $error = strpos($detalle, 'Unknown column') !== false || strpos($detalle, 'no such column') !== false
        ? 'A la base de datos le falta un cambio. Corre sql\\05_perfil.sql y recarga la página.'
        : 'El servidor no pudo leer tu cuenta.';
    http_response_code(500);
    echo json_encode(['error' => $error, 'detalle' => $detalle], JSON_UNESCAPED_UNICODE);
    exit;
}

if ($cuenta === null) {
    if ($id !== null) sesionSalir();   // la cuenta se elimino con la sesion abierta
    http_response_code(401);
    echo json_encode(['error' => 'Sin sesión'], JSON_UNESCAPED_UNICODE);
    exit;
}

echo json_encode($cuenta, JSON_UNESCAPED_UNICODE);