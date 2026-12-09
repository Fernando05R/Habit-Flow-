<?php
/**
 * Habit Flow — sesion.php
 * Quien tiene la sesion abierta. Sustituye a la llave hf_sesion
 * que antes vivia en el navegador.
 */
declare(strict_types=1);

function sesionIniciar(): void
{
    if (session_status() === PHP_SESSION_NONE) {
        session_start();
    }
}

function sesionEntrar(int $usuarioId): void
{
    sesionIniciar();
    // Numero de sesion nuevo al entrar: evita el robo de sesion
    session_regenerate_id(true);
    $_SESSION['usuario_id'] = $usuarioId;
}

function sesionUsuarioId(): ?int
{
    sesionIniciar();
    return isset($_SESSION['usuario_id']) ? (int) $_SESSION['usuario_id'] : null;
}

function sesionSalir(): void
{
    sesionIniciar();
    $_SESSION = [];
    session_destroy();
}

/** Para paginas privadas: si no hay sesion, manda al login. */
function exigirSesion(): int
{
    $id = sesionUsuarioId();
    if ($id === null) {
        header('Location: login.html');
        exit;
    }
    return $id;
}
