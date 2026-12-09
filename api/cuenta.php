<?php
/**
 * Habit Flow — api/cuenta.php
 * Todo lo que cambia la cuenta: perfil, foto, correo, contrasena y baja.
 *
 * El navegador manda  POST { "accion": "...", ...datos }
 * y recibe            { "ok": true, "cuenta": {...} }   o   { "error": "mensaje" }
 *
 * Acciones: perfil, foto, quitarFoto, verificar, contrasena, correo, eliminar
 */
declare(strict_types=1);
require_once __DIR__ . '/../php/sesion.php';
require_once __DIR__ . '/../php/usuarios.php';

header('Content-Type: application/json; charset=utf-8');

function responder(array $datos, int $codigo = 200): void
{
    http_response_code($codigo);
    echo json_encode($datos, JSON_UNESCAPED_UNICODE);
    exit;
}

function fallar(string $mensaje, int $codigo = 400): void
{
    responder(['error' => $mensaje], $codigo);
}

$id = sesionUsuarioId();
if ($id === null) fallar('Tu sesión terminó. Vuelve a iniciar sesión.', 401);
if ($_SERVER['REQUEST_METHOD'] !== 'POST') fallar('Método no permitido.', 405);

$d = json_decode(file_get_contents('php://input') ?: '', true);
if (!is_array($d)) fallar('La petición no es válida.');

$accion     = (string) ($d['accion'] ?? '');
$contrasena = (string) ($d['contrasena'] ?? '');
const MAL_CONTRASENA = 'La contraseña no es correcta.';

try {
    switch ($accion) {
        case 'perfil':
            perfilGuardar($id, $d);
            break;

        case 'foto':
            perfilGuardarFoto($id, (string) ($d['imagen'] ?? ''));
            break;

        case 'quitarFoto':
            perfilQuitarFoto($id);
            break;

        case 'verificar':
            if (!contrasenaCorrecta($id, $contrasena)) fallar(MAL_CONTRASENA, 403);
            break;

        case 'contrasena':
            $ok = usuarioActualizarContrasena($id, (string) ($d['actual'] ?? ''), (string) ($d['nueva'] ?? ''));
            if (!$ok) fallar(MAL_CONTRASENA, 403);
            break;

        case 'correo':
            if (!usuarioActualizarCorreo($id, (string) ($d['correo'] ?? ''), $contrasena)) fallar(MAL_CONTRASENA, 403);
            break;

        case 'eliminar':
            if (!usuarioEliminar($id, $contrasena)) fallar(MAL_CONTRASENA, 403);
            sesionSalir();
            responder(['ok' => true]);

        default:
            fallar('Acción no válida.');
    }
} catch (InvalidArgumentException | RuntimeException $e) {
    fallar($e->getMessage());
} catch (PDOException $e) {
    // 23000: alguien gano el correo justo antes (restriccion UNIQUE)
    if ($e->getCode() === '23000') fallar('Ya existe otra cuenta con ese correo.');
    fallar('El servidor no pudo guardar el cambio. Inténtalo de nuevo.', 500);
}

responder(['ok' => true, 'cuenta' => cuentaParaNavegador($id)]);
