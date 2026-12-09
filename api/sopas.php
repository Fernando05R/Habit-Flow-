<?php
/**
 * Habit Flow — api/sopas.php
 * Puente entre js/sopa.js y MySQL.
 *
 *   GET                         lista de "Mis sopas"
 *   GET  ?id=5                  una sopa con sus palabras
 *   POST { accion: "crear",      sopa: {...} }
 *   POST { accion: "actualizar", id: 5, sopa: {...} }
 *   POST { accion: "eliminar",   id: 5 }
 *
 * Respuestas: { ok: true, ... }  o  { error: "mensaje" }
 */
declare(strict_types=1);
require_once __DIR__ . '/../php/sesion.php';
require_once __DIR__ . '/../php/sopas.php';

header('Content-Type: application/json; charset=utf-8');

function responderSopa(array $datos, int $codigo = 200): void
{
    http_response_code($codigo);
    echo json_encode($datos, JSON_UNESCAPED_UNICODE);
    exit;
}

$usuarioId = sesionUsuarioId();
if ($usuarioId === null) responderSopa(['error' => 'Inicia sesión para guardar tus sopas.'], 401);

try {
    if ($_SERVER['REQUEST_METHOD'] === 'GET') {
        if (isset($_GET['id'])) {
            $sopa = sopaObtener($usuarioId, (int) $_GET['id']);
            if ($sopa === null) responderSopa(['error' => 'Esa sopa no existe o no es tuya.'], 404);
            responderSopa(['ok' => true, 'sopa' => $sopa]);
        }
        responderSopa(['ok' => true, 'sopas' => sopasDelUsuario($usuarioId)]);
    }

    if ($_SERVER['REQUEST_METHOD'] !== 'POST') responderSopa(['error' => 'Método no permitido.'], 405);

    $d = json_decode(file_get_contents('php://input') ?: '', true);
    if (!is_array($d)) responderSopa(['error' => 'La petición no es válida.'], 400);
    $id = (int) ($d['id'] ?? 0);
    $datos = is_array($d['sopa'] ?? null) ? $d['sopa'] : [];

    switch ((string) ($d['accion'] ?? '')) {
        case 'crear':
            $nuevo = sopaCrear($usuarioId, $datos);
            responderSopa(['ok' => true, 'sopa' => sopaObtener($usuarioId, $nuevo)]);

        case 'actualizar':
            if (!sopaActualizar($usuarioId, $id, $datos)) responderSopa(['error' => 'Esa sopa no existe o no es tuya.'], 404);
            responderSopa(['ok' => true, 'sopa' => sopaObtener($usuarioId, $id)]);

        case 'eliminar':
            if (!sopaEliminar($usuarioId, $id)) responderSopa(['error' => 'Esa sopa no existe o no es tuya.'], 404);
            responderSopa(['ok' => true]);

        default:
            responderSopa(['error' => 'Acción no válida.'], 400);
    }
} catch (InvalidArgumentException $e) {
    responderSopa(['error' => $e->getMessage()], 400);
} catch (Throwable $e) {
    $detalle = $e->getMessage();
    $error = strpos($detalle, 'sopa') !== false && (strpos($detalle, "doesn't exist") !== false || strpos($detalle, 'no such table') !== false)
        ? 'A la base de datos le faltan las tablas de la sopa. Corre sql\\06_sopas.sql.'
        : 'El servidor no pudo guardar la sopa. Inténtalo de nuevo.';
    responderSopa(['error' => $error, 'detalle' => $detalle], 500);
}
