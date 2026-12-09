<?php
/**
 * Habit Flow — diagnostico.php
 * Revisa archivos, base de datos y sesion, y dice que falla y que hacer.
 * Solo para desarrollo: BORRALO cuando todo funcione.
 */
declare(strict_types=1);
ini_set('display_errors', '0');

// Muestra correos de las cuentas: solo se abre desde la misma computadora
if (!in_array($_SERVER['REMOTE_ADDR'] ?? '', ['127.0.0.1', '::1'], true)) {
    http_response_code(403);
    exit('El diagnóstico solo está disponible en la computadora donde corre el proyecto.');
}

$R = __DIR__;
$filas = [];
function fila(string $que, bool $bien, string $detalle, string $hacer = ''): void
{
    global $filas;
    $filas[] = compact('que', 'bien', 'detalle', 'hacer');
}
function contiene(string $archivo, string $texto): ?bool
{
    return is_file($archivo) ? strpos((string) file_get_contents($archivo), $texto) !== false : null;
}

/* ---------- 1. PHP ---------- */
fila('Versión de PHP', version_compare(PHP_VERSION, '7.4', '>='), PHP_VERSION, 'Se necesita PHP 7.4 o más nuevo.');

/* ---------- 2. Archivos (y que sean la versión correcta) ---------- */
$archivos = [
    ['php/conexion.php',   null,                              ''],
    ['php/sesion.php',     'function sesionEntrar',           ''],
    ['php/usuarios.php',   'function cuentaParaNavegador',    'Es la versión vieja: copia el usuarios.php de Perfil y Configuración.'],
    ['api/sesion.php',     "'detalle'",                       'Es la versión vieja: copia el sesion.php del arreglo del login.'],
    ['api/cuenta.php',     "case 'perfil'",                   'Falta: copia el cuenta.php de Perfil y Configuración.'],
    ['js/auth.js',         'function mostrarFallaServidor',   'Es la versión vieja: copia el auth.js del arreglo del login.'],
    ['login.php',          "Location: dashboard.html",        'Al final debe decir header(\'Location: dashboard.html\').'],
    ['php/sopas.php',      'function sopaValidar',            'Falta: copia el sopas.php de la carpeta php de la Sopa.'],
    ['api/sopas.php',      'function responderSopa',          'Falta: copia el sopas.php de la carpeta api de la Sopa.'],
    ['js/sopa.js',         'api/sopas.php',                   'Es la versión vieja: copia el sopa.js nuevo de la Sopa.'],
    ['sopa.html',          'vista-editor',                    'Es la versión vieja: copia el sopa.html nuevo de la Sopa.'],
    ['server/server.js',   'pedidasTrampas',                  'Es la versión vieja: copia el server.js nuevo y reinicia Node (Ctrl+C y npm start).'],
];
foreach ($archivos as [$ruta, $marca, $hacer]) {
    $existe = is_file("$R/$ruta");
    $ok = $existe && ($marca === null || contiene("$R/$ruta", $marca));
    fila("Archivo $ruta", $ok, $existe ? ($ok ? 'versión correcta' : 'versión vieja') : 'NO EXISTE', $existe ? $hacer : "Falta el archivo $ruta.");
}

/* ---------- 3. Base de datos ---------- */
$hayBase = false;
try {
    require_once "$R/php/conexion.php";
    db()->query('SELECT 1');
    $hayBase = true;
    fila('Conexión a MySQL', true, 'conectado');
} catch (Throwable $e) {
    fila('Conexión a MySQL', false, $e->getMessage(), 'Enciende MySQL en el panel de XAMPP y revisa php/conexion.php.');
}

if ($hayBase) {
    try {
        $st = db()->query('SELECT * FROM perfiles LIMIT 0');
        $columnas = [];
        for ($i = 0; $i < $st->columnCount(); $i++) $columnas[] = $st->getColumnMeta($i)['name'];
        $nuevas = in_array('anio_ingreso', $columnas, true) && in_array('grado', $columnas, true);
        fila('Tabla perfiles', $nuevas, implode(', ', $columnas),
            'Falta el cambio de la tabla: corre  mysql -u root < C:\\xampp\\htdocs\\PHP-HABIT-FLOW\\sql\\05_perfil.sql');
    } catch (Throwable $e) {
        fila('Tabla perfiles', false, $e->getMessage(), 'Corre primero sql\\01_cuentas.sql.');
    }
    foreach (['sopas', 'sopa_palabras'] as $tabla) {
        try {
            db()->query("SELECT 1 FROM $tabla LIMIT 0");
            fila("Tabla $tabla", true, 'existe');
        } catch (Throwable $e) {
            fila("Tabla $tabla", false, $e->getMessage(),
                'Falta crear las tablas de la sopa: corre  mysql -u root < C:\\xampp\\htdocs\\PHP-HABIT-FLOW\\sql\\06_sopas.sql');
        }
    }
    try {
        $n = (int) db()->query('SELECT COUNT(*) FROM usuarios')->fetchColumn();
        $correos = db()->query('SELECT id, correo FROM usuarios ORDER BY id')->fetchAll();
        fila('Cuentas registradas', $n > 0, $n . ': ' . implode(', ', array_map(function ($u) { return "#{$u['id']} {$u['correo']}"; }, $correos)),
            'No hay ninguna cuenta: crea una en registro.html.');
    } catch (Throwable $e) {
        fila('Cuentas registradas', false, $e->getMessage());
    }
}

/* ---------- 4. Sesión ---------- */
$carpeta = session_save_path() ?: sys_get_temp_dir();
fila('Carpeta donde PHP guarda las sesiones', is_dir($carpeta) && is_writable($carpeta), $carpeta,
    'PHP no puede escribir ahí: las sesiones no se guardan. Revisa session.save_path en php.ini (XAMPP usa C:\\xampp\\tmp).');

if (is_file("$R/php/sesion.php")) require_once "$R/php/sesion.php";
if (session_status() === PHP_SESSION_NONE) session_start();
$uid = isset($_SESSION['usuario_id']) ? (int) $_SESSION['usuario_id'] : null;
fila('Sesión abierta en este navegador', $uid !== null, $uid !== null ? "usuario #$uid" : 'ninguna',
    'Primero intenta iniciar sesión en login.html y luego vuelve a abrir esta página.');

/* ---------- 5. Lo mismo que hace api/sesion.php al entrar ---------- */
if ($uid !== null && $hayBase) {
    try {
        if (!function_exists('cuentaParaNavegador')) require_once "$R/php/usuarios.php";
        $cuenta = cuentaParaNavegador($uid);
        fila('Leer tu cuenta (lo que pide el dashboard)', $cuenta !== null,
            $cuenta ? json_encode($cuenta, JSON_UNESCAPED_UNICODE) : 'la sesión apunta a una cuenta que ya no existe',
            'Cierra sesión y vuelve a entrar.');
    } catch (Throwable $e) {
        fila('Leer tu cuenta (lo que pide el dashboard)', false, $e->getMessage(), 'Esta es la causa del bucle. Revisa el mensaje.');
    }
}

$fallas = array_filter($filas, function ($f) { return !$f['bien']; });
?>
<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<title>Diagnóstico · Habit Flow</title>
<style>
  body   { font-family: system-ui, sans-serif; max-width: 900px; margin: 40px auto; padding: 0 20px; color: #1d1d1f; }
  h1     { font-size: 24px; margin-bottom: 4px; }
  .nota  { color: #6e6e73; margin-top: 0; }
  table  { border-collapse: collapse; width: 100%; margin-top: 20px; font-size: 14px; }
  td     { padding: 10px; border-bottom: 1px solid #e5e5ea; vertical-align: top; }
  .ok    { color: #1d8a3a; font-weight: 700; }
  .mal   { color: #d70015; font-weight: 700; }
  .hacer { color: #d70015; margin-top: 4px; }
  code   { word-break: break-all; }
</style>
</head>
<body>
<h1>Diagnóstico de Habit Flow</h1>
<p class="nota"><?= $fallas ? count($fallas) . ' problema(s) encontrado(s). Arréglalos de arriba hacia abajo.' : 'Todo en orden.' ?></p>
<table>
<?php foreach ($filas as $f): ?>
  <tr>
    <td class="<?= $f['bien'] ? 'ok' : 'mal' ?>"><?= $f['bien'] ? '✔' : '✘' ?></td>
    <td><strong><?= htmlspecialchars($f['que']) ?></strong></td>
    <td><code><?= htmlspecialchars($f['detalle']) ?></code>
      <?php if (!$f['bien'] && $f['hacer']): ?><div class="hacer"><?= htmlspecialchars($f['hacer']) ?></div><?php endif; ?>
    </td>
  </tr>
<?php endforeach; ?>
</table>
</body>
</html>
