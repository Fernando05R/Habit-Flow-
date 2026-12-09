<?php
/**
 * Habit Flow — cuenta.php
 * Pagina de prueba: demuestra que la sesion y los datos vienen de MySQL.
 * Borrala cuando el dashboard real ya lea de la base de datos.
 */
declare(strict_types=1);
require_once __DIR__ . '/php/sesion.php';
require_once __DIR__ . '/php/usuarios.php';
require_once __DIR__ . '/php/mazos.php';
require_once __DIR__ . '/php/examenes.php';

$id      = exigirSesion();
$usuario = usuarioPorId($id);
$perfil  = perfilObtener($id);
$mazos   = mazosDelUsuario($id);
$examenes = examenesDelUsuario($id);

/** Escapa el texto antes de pintarlo: evita que alguien inyecte HTML. */
function e(?string $t): string
{
    return htmlspecialchars((string) $t, ENT_QUOTES, 'UTF-8');
}
?>
<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Mi cuenta — Habit Flow</title>
<style>
  body   { font-family: system-ui, sans-serif; max-width: 640px; margin: 48px auto; padding: 0 20px; color: #1d1d1f; }
  h1     { font-size: 26px; margin-bottom: 4px; }
  .nota  { color: #6e6e73; font-size: 14px; margin-top: 0; }
  table  { border-collapse: collapse; width: 100%; margin: 24px 0; }
  th, td { text-align: left; padding: 10px 12px; border-bottom: 1px solid #e5e5ea; font-size: 15px; }
  th     { color: #6e6e73; font-weight: 500; width: 40%; }
  .salir { display: inline-block; margin-top: 16px; color: #ff2d55; text-decoration: none; }
</style>
</head>
<body>

<h1>Hola, <?= e($usuario['nombre']) ?></h1>
<p class="nota">Estos datos salieron de MySQL, no del navegador.</p>

<table>
  <tr><th>Nombre completo</th><td><?= e($usuario['nombre'] . ' ' . $usuario['apellidos']) ?></td></tr>
  <tr><th>Correo</th>         <td><?= e($usuario['correo']) ?></td></tr>
  <tr><th>Cuenta creada</th>  <td><?= e($usuario['creado']) ?></td></tr>
  <tr><th>Id en la tabla</th> <td><?= (int) $usuario['id'] ?></td></tr>
  <tr><th>Institucion</th>    <td><?= $perfil && $perfil['institucion'] ? e($perfil['institucion']) : '—' ?></td></tr>
  <tr><th>Mazos</th>          <td><?= count($mazos) ?></td></tr>
  <tr><th>Examenes</th>       <td><?= count($examenes) ?></td></tr>
</table>

<a class="salir" href="logout.php">Cerrar sesion</a>

</body>
</html>
