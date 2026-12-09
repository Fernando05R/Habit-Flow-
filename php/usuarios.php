<?php
/**
 * Habit Flow — usuarios.php
 * Alta, consulta, edicion y baja de cuentas, mas el perfil y la foto.
 */
declare(strict_types=1);
require_once __DIR__ . '/conexion.php';

/* Mismas reglas que js/auth.js: el servidor no confia en lo que manda el navegador. */
const NIVELES = [
    'secundaria'   => ['maximo' => 3,  'carrera' => false, 'unidad' => 'grado'],
    'preparatoria' => ['maximo' => 6,  'carrera' => false, 'unidad' => 'semestre'],
    'universidad'  => ['maximo' => 14, 'carrera' => true,  'unidad' => 'semestre'],
    'posgrado'     => ['maximo' => 8,  'carrera' => true,  'unidad' => 'semestre'],
    'otro'         => ['maximo' => 0,  'carrera' => false, 'unidad' => ''],
];
const LARGOS        = ['nombre' => 40, 'apellidos' => 60, 'institucion' => 80, 'carrera' => 80];
const ANIO_MINIMO   = 1980;
const CARPETA_FOTOS = 'uploads/fotos';        // relativa a la raiz del proyecto
const PESO_MAX_FOTO = 1024 * 1024;            // la foto llega ya reducida a 256 px (~30 KB)

/* ============================== Cuentas ============================== */

/** Crea la cuenta y devuelve su id. */
function usuarioCrear(string $nombre, string $apellidos, string $correo, string $contrasena): int
{
    if (mb_strlen($contrasena) < 8) {
        throw new InvalidArgumentException('La contraseña debe tener al menos 8 caracteres.');
    }
    if (!filter_var($correo, FILTER_VALIDATE_EMAIL)) {
        throw new InvalidArgumentException('El correo no es válido.');
    }

    $st = db()->prepare('INSERT INTO usuarios (nombre, apellidos, correo, contrasena_hash)
                         VALUES (:nombre, :apellidos, :correo, :hash)');
    $st->execute([
        ':nombre'    => trim($nombre),
        ':apellidos' => trim($apellidos),
        ':correo'    => mb_strtolower(trim($correo)),
        // Aqui la contrasena deja de existir y queda solo su hash
        ':hash'      => password_hash($contrasena, PASSWORD_DEFAULT),
    ]);

    $id = (int) db()->lastInsertId();
    db()->prepare('INSERT INTO perfiles (usuario_id) VALUES (?)')->execute([$id]);
    return $id;
}

function usuarioPorCorreo(string $correo): ?array
{
    $st = db()->prepare('SELECT * FROM usuarios WHERE correo = ?');
    $st->execute([mb_strtolower(trim($correo))]);
    return $st->fetch() ?: null;
}

function usuarioPorId(int $id): ?array
{
    $st = db()->prepare('SELECT id, nombre, apellidos, correo, creado FROM usuarios WHERE id = ?');
    $st->execute([$id]);
    return $st->fetch() ?: null;
}

function correoDisponible(string $correo, ?int $exceptoId = null): bool
{
    $correo = mb_strtolower(trim($correo));
    if ($exceptoId === null) {
        $st = db()->prepare('SELECT 1 FROM usuarios WHERE correo = ?');
        $st->execute([$correo]);
    } else {
        $st = db()->prepare('SELECT 1 FROM usuarios WHERE correo = ? AND id <> ?');
        $st->execute([$correo, $exceptoId]);
    }
    return $st->fetch() === false;
}

/** Login. Devuelve el usuario si la contrasena coincide, null si no. */
function usuarioVerificar(string $correo, string $contrasena): ?array
{
    $u = usuarioPorCorreo($correo);
    if ($u === null || !password_verify($contrasena, $u['contrasena_hash'])) {
        return null;
    }
    unset($u['contrasena_hash']);
    return $u;
}

function contrasenaCorrecta(int $id, string $contrasena): bool
{
    $st = db()->prepare('SELECT contrasena_hash FROM usuarios WHERE id = ?');
    $st->execute([$id]);
    $fila = $st->fetch();
    return $fila !== false && password_verify($contrasena, $fila['contrasena_hash']);
}

/** Cambiar correo pide la contrasena actual. Devuelve false si no coincide. */
function usuarioActualizarCorreo(int $id, string $correoNuevo, string $contrasenaActual): bool
{
    if (!contrasenaCorrecta($id, $contrasenaActual)) return false;
    if (!filter_var($correoNuevo, FILTER_VALIDATE_EMAIL)) {
        throw new InvalidArgumentException('Escribe un correo válido, por ejemplo tu@correo.com.');
    }
    if (!correoDisponible($correoNuevo, $id)) {
        throw new RuntimeException('Ya existe otra cuenta con ese correo.');
    }
    $st = db()->prepare('UPDATE usuarios SET correo = ? WHERE id = ?');
    $st->execute([mb_strtolower(trim($correoNuevo)), $id]);
    return true;
}

/** Devuelve false si la contrasena actual no coincide. */
function usuarioActualizarContrasena(int $id, string $actual, string $nueva): bool
{
    if (!contrasenaCorrecta($id, $actual)) return false;
    if (mb_strlen($nueva) < 8) {
        throw new InvalidArgumentException('La contraseña nueva debe tener al menos 8 caracteres.');
    }
    if ($nueva === $actual) {
        throw new InvalidArgumentException('La contraseña nueva debe ser distinta a la actual.');
    }
    $st = db()->prepare('UPDATE usuarios SET contrasena_hash = ? WHERE id = ?');
    $st->execute([password_hash($nueva, PASSWORD_DEFAULT), $id]);
    return true;
}

/** Baja de la cuenta. Perfil, mazos y examenes se van solos por ON DELETE CASCADE. */
function usuarioEliminar(int $id, string $contrasenaActual): bool
{
    if (!contrasenaCorrecta($id, $contrasenaActual)) return false;
    borrarArchivoFoto($id);
    db()->prepare('DELETE FROM usuarios WHERE id = ?')->execute([$id]);
    return true;
}

/* ============================== Perfil =============================== */

/** Recorta espacios y revisa el largo maximo; devuelve null si quedo vacio. */
function campoCorto($valor, string $clave, string $etiqueta): ?string
{
    $limpio = trim((string) preg_replace('/\s+/u', ' ', (string) ($valor ?? '')));
    if (mb_strlen($limpio) > LARGOS[$clave]) {
        throw new InvalidArgumentException("$etiqueta no puede pasar de " . LARGOS[$clave] . ' caracteres.');
    }
    return $limpio === '' ? null : $limpio;
}

/** Guarda nombre, apellidos y datos de estudiante en una sola transaccion. */
function perfilGuardar(int $usuarioId, array $d): void
{
    $nombre    = campoCorto($d['nombre']    ?? '', 'nombre',    'El nombre');
    $apellidos = campoCorto($d['apellidos'] ?? '', 'apellidos', 'Los apellidos');
    if ($nombre === null)    throw new InvalidArgumentException('Escribe tu nombre.');
    if ($apellidos === null) throw new InvalidArgumentException('Escribe tus apellidos.');

    $nivel = isset(NIVELES[$d['nivel'] ?? '']) ? $d['nivel'] : null;
    $info  = $nivel !== null ? NIVELES[$nivel] : null;

    $institucion = campoCorto($d['institucion'] ?? '', 'institucion', 'El nombre de la institución');
    // la carrera solo tiene sentido en universidad y posgrado
    $carrera = ($info['carrera'] ?? false) ? campoCorto($d['carrera'] ?? '', 'carrera', 'La carrera') : null;

    $anio = null;
    if (trim((string) ($d['anioIngreso'] ?? '')) !== '') {
        $maximo = (int) date('Y') + 1;
        $anio = filter_var($d['anioIngreso'], FILTER_VALIDATE_INT);
        if ($anio === false || $anio < ANIO_MINIMO || $anio > $maximo) {
            throw new InvalidArgumentException('El año de ingreso debe estar entre ' . ANIO_MINIMO . " y $maximo.");
        }
    }

    $grado = null;
    if (($info['maximo'] ?? 0) > 0 && trim((string) ($d['grado'] ?? '')) !== '') {
        $grado = filter_var($d['grado'], FILTER_VALIDATE_INT);
        if ($grado === false || $grado < 1 || $grado > $info['maximo']) {
            throw new InvalidArgumentException("El {$info['unidad']} debe estar entre 1 y {$info['maximo']}.");
        }
    }

    db()->beginTransaction();
    try {
        db()->prepare('UPDATE usuarios SET nombre = ?, apellidos = ? WHERE id = ?')
            ->execute([$nombre, $apellidos, $usuarioId]);

        asegurarPerfil($usuarioId);
        db()->prepare('UPDATE perfiles
                          SET nivel = ?, institucion = ?, carrera = ?, anio_ingreso = ?, grado = ?
                        WHERE usuario_id = ?')
            ->execute([$nivel, $institucion, $carrera, $anio, $grado, $usuarioId]);

        db()->commit();
    } catch (Throwable $e) {
        db()->rollBack();
        throw $e;
    }
}

function perfilObtener(int $usuarioId): ?array
{
    $st = db()->prepare('SELECT * FROM perfiles WHERE usuario_id = ?');
    $st->execute([$usuarioId]);
    return $st->fetch() ?: null;
}

/** Por si una cuenta antigua no tiene su fila de perfil. */
function asegurarPerfil(int $usuarioId): void
{
    $st = db()->prepare('SELECT 1 FROM perfiles WHERE usuario_id = ?');
    $st->execute([$usuarioId]);
    if ($st->fetch() === false) {
        db()->prepare('INSERT INTO perfiles (usuario_id) VALUES (?)')->execute([$usuarioId]);
    }
}

/**
 * Todo lo que el navegador necesita de la cuenta, con los nombres que usa
 * js/auth.js (anioIngreso, grado, foto). Nunca incluye el hash.
 */
function cuentaParaNavegador(int $id): ?array
{
    $st = db()->prepare('SELECT u.id, u.nombre, u.apellidos, u.correo,
                                p.nivel, p.institucion, p.carrera, p.anio_ingreso, p.grado, p.foto
                           FROM usuarios u
                           LEFT JOIN perfiles p ON p.usuario_id = u.id
                          WHERE u.id = ?');
    $st->execute([$id]);
    $f = $st->fetch();
    if ($f === false) return null;

    return [
        'id'          => (int) $f['id'],
        'nombre'      => $f['nombre'],
        'apellidos'   => $f['apellidos'],
        'correo'      => $f['correo'],
        'nivel'       => $f['nivel'] ?? '',
        'institucion' => $f['institucion'] ?? '',
        'carrera'     => $f['carrera'] ?? '',
        'anioIngreso' => $f['anio_ingreso'] !== null ? (int) $f['anio_ingreso'] : '',
        'grado'       => $f['grado'] !== null ? (int) $f['grado'] : '',
        'foto'        => urlFoto($f['foto'] ?? null),
    ];
}

/* =============================== Foto ================================ */

function raizProyecto(): string
{
    return dirname(__DIR__);
}

/** La ruta guardada mas ?v=fecha, para que el navegador no muestre la foto vieja. */
function urlFoto(?string $relativa): ?string
{
    if (!$relativa) return null;
    $absoluta = raizProyecto() . '/' . $relativa;
    return is_file($absoluta) ? $relativa . '?v=' . filemtime($absoluta) : null;
}

/** Recibe la foto como la produce el navegador: data:image/jpeg;base64,... */
function perfilGuardarFoto(int $usuarioId, string $dataUrl): void
{
    $prefijo = 'data:image/jpeg;base64,';
    if (strncmp($dataUrl, $prefijo, strlen($prefijo)) !== 0) {
        throw new InvalidArgumentException('La foto no llegó en un formato válido.');
    }
    $bytes = base64_decode(substr($dataUrl, strlen($prefijo)), true);
    if ($bytes === false || $bytes === '') {
        throw new InvalidArgumentException('La foto no llegó completa. Inténtalo de nuevo.');
    }
    if (strlen($bytes) > PESO_MAX_FOTO) {
        throw new InvalidArgumentException('La foto es demasiado pesada.');
    }
    // Que de verdad sea una imagen JPEG, no otra cosa con la etiqueta cambiada
    $info = @getimagesizefromstring($bytes);
    if ($info === false || $info[2] !== IMAGETYPE_JPEG) {
        throw new InvalidArgumentException('Ese archivo no es una imagen válida.');
    }

    $carpeta = raizProyecto() . '/' . CARPETA_FOTOS;
    if (!is_dir($carpeta) && !mkdir($carpeta, 0775, true)) {
        throw new RuntimeException('No se pudo crear la carpeta de fotos.');
    }
    // El nombre sale solo del id numerico: nadie puede escoger donde se escribe
    $relativa = CARPETA_FOTOS . '/' . $usuarioId . '.jpg';
    if (file_put_contents(raizProyecto() . '/' . $relativa, $bytes) === false) {
        throw new RuntimeException('No se pudo guardar la foto.');
    }

    asegurarPerfil($usuarioId);
    db()->prepare('UPDATE perfiles SET foto = ? WHERE usuario_id = ?')->execute([$relativa, $usuarioId]);
}

function perfilQuitarFoto(int $usuarioId): void
{
    borrarArchivoFoto($usuarioId);
    db()->prepare('UPDATE perfiles SET foto = NULL WHERE usuario_id = ?')->execute([$usuarioId]);
}

function borrarArchivoFoto(int $usuarioId): void
{
    $archivo = raizProyecto() . '/' . CARPETA_FOTOS . '/' . $usuarioId . '.jpg';
    if (is_file($archivo)) unlink($archivo);
}