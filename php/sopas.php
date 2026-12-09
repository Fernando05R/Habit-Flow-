<?php
/**
 * Habit Flow — sopas.php
 * Sopas de letras guardadas: crear, consultar, editar y borrar.
 *
 * Una sopa tiene respuestas (cada una con su definicion y su tipo: palabra o
 * concepto) y trampas (palabras escondidas que no responden nada).
 * La cuadricula no se guarda: se arma nueva cada vez que se juega.
 *
 * Las reglas de NIVELES_SOPA son las mismas que en js/sopa.js y server/server.js.
 */
declare(strict_types=1);
require_once __DIR__ . '/conexion.php';

const NIVELES_SOPA = [
    //               cuadricula  max respuestas  palabras/conceptos en Medio  trampas
    'facil'   => ['lado' => 10, 'respuestas' => 6,  'trampas' => 0],
    'media'   => ['lado' => 13, 'respuestas' => 8,  'trampas' => 2],
    'dificil' => ['lado' => 16, 'respuestas' => 10, 'trampas' => 4],
];
const MIN_RESPUESTAS_SOPA = 4;
const MIN_DE_CADA_TIPO_MEDIA = 2;
const MAX_DEFINICION_SOPA = 120;
const MIN_DEFINICION_SOPA = 10;

/* ============================ Validacion ============================ */

/** Solo letras sin acento; la Ñ pasa a N (en la cuadricula no hay Ñ). */
function normalizarPalabraSopa(string $valor): string
{
    $v = mb_strtoupper(trim($valor), 'UTF-8');
    $v = strtr($v, ['Á' => 'A', 'É' => 'E', 'Í' => 'I', 'Ó' => 'O', 'Ú' => 'U', 'Ü' => 'U', 'Ñ' => 'N']);
    return (string) preg_replace('/[^A-Z]/', '', $v);
}

/** Las palabras de un texto, en el mismo formato que las de la sopa. */
function palabrasDelTexto(string $texto): array
{
    $partes = preg_split('/[^\p{L}]+/u', $texto, -1, PREG_SPLIT_NO_EMPTY) ?: [];
    return array_map('normalizarPalabraSopa', $partes);
}

/** ¿El texto menciona la palabra (o su plural)? */
function mencionaPalabra(array $palabrasTexto, string $palabra): bool
{
    foreach ($palabrasTexto as $t) {
        if ($t === $palabra || $t === $palabra . 'S' || $t === $palabra . 'ES') return true;
    }
    return false;
}

/**
 * Revisa y limpia una sopa. Devuelve los datos listos para guardar o lanza
 * InvalidArgumentException con el primer problema, explicado para el usuario.
 */
function sopaValidar(array $d): array
{
    $nombre = trim((string) ($d['nombre'] ?? ''));
    $tema   = trim((string) ($d['tema'] ?? ''));
    $nivel  = (string) ($d['nivel'] ?? '');
    if ($nombre === '' || mb_strlen($nombre) > 60) throw new InvalidArgumentException('El nombre debe tener entre 1 y 60 caracteres.');
    if ($tema === '' || mb_strlen($tema) > 100)     throw new InvalidArgumentException('El tema debe tener entre 1 y 100 caracteres.');
    if (!isset(NIVELES_SOPA[$nivel]))               throw new InvalidArgumentException('El nivel no es válido.');
    $reglas = NIVELES_SOPA[$nivel];

    $filas = is_array($d['palabras'] ?? null) ? $d['palabras'] : [];
    $limpias = [];
    foreach ($filas as $i => $f) {
        $n = $i + 1;
        $palabra = normalizarPalabraSopa((string) ($f['palabra'] ?? ''));
        $tipo = (string) ($f['tipo'] ?? '');
        $definicion = trim((string) ($f['definicion'] ?? ''));

        if (!in_array($tipo, ['palabra', 'concepto', 'trampa'], true)) throw new InvalidArgumentException("Renglón $n: el tipo no es válido.");
        if (strlen($palabra) < 3) throw new InvalidArgumentException("Renglón $n: la palabra debe tener al menos 3 letras.");
        if (strlen($palabra) > $reglas['lado']) {
            throw new InvalidArgumentException("Renglón $n: $palabra tiene " . strlen($palabra) . " letras y en este nivel la cuadrícula es de {$reglas['lado']}.");
        }
        if ($tipo === 'trampa') {
            $definicion = '';   // las trampas no responden nada: no llevan definicion
        } else {
            $largo = mb_strlen($definicion);
            if ($largo < MIN_DEFINICION_SOPA) throw new InvalidArgumentException("Renglón $n: escribe la definición de $palabra.");
            if ($largo > MAX_DEFINICION_SOPA) throw new InvalidArgumentException("Renglón $n: la definición de $palabra pasa de " . MAX_DEFINICION_SOPA . ' caracteres.');
        }
        $limpias[] = ['palabra' => $palabra, 'tipo' => $tipo, 'definicion' => $definicion];
    }

    // Que no se repitan y que ninguna este dentro de otra (PRESION y PRESIONARTERIAL)
    $todas = array_column($limpias, 'palabra');
    foreach ($todas as $i => $a) {
        foreach ($todas as $j => $b) {
            if ($i === $j) continue;
            if ($a === $b) throw new InvalidArgumentException("$a está repetida.");
            if (strpos($b, $a) !== false) throw new InvalidArgumentException("$a está dentro de $b: en la cuadrícula se confundirían. Cambia una de las dos.");
        }
    }

    // Ninguna definicion puede mencionar ninguna palabra de la sopa
    foreach ($limpias as $f) {
        if ($f['tipo'] === 'trampa') continue;
        $enTexto = palabrasDelTexto($f['definicion']);
        foreach ($todas as $p) {
            if (mencionaPalabra($enTexto, $p)) {
                $cual = $p === $f['palabra'] ? 'su propia respuesta' : "la palabra $p, que también está en la sopa";
                throw new InvalidArgumentException("La definición de {$f['palabra']} menciona $cual y la regala. Cámbiala.");
            }
        }
    }

    // Cantidades segun el nivel
    $cuenta = ['palabra' => 0, 'concepto' => 0, 'trampa' => 0];
    foreach ($limpias as $f) $cuenta[$f['tipo']]++;
    $respuestas = $cuenta['palabra'] + $cuenta['concepto'];
    if ($respuestas < MIN_RESPUESTAS_SOPA)   throw new InvalidArgumentException('La sopa necesita al menos ' . MIN_RESPUESTAS_SOPA . " respuestas; tiene $respuestas.");
    if ($respuestas > $reglas['respuestas']) throw new InvalidArgumentException("En este nivel caben hasta {$reglas['respuestas']} respuestas; tiene $respuestas.");
    if ($cuenta['trampa'] > $reglas['trampas']) {
        throw new InvalidArgumentException($reglas['trampas'] === 0
            ? 'Fácil no lleva trampas: quítalas o cambia de nivel.'
            : "En este nivel caben hasta {$reglas['trampas']} trampas; tiene {$cuenta['trampa']}.");
    }
    if ($reglas['trampas'] > 0 && $cuenta['trampa'] < 1) throw new InvalidArgumentException('Este nivel necesita al menos 1 trampa.');
    if ($nivel === 'facil' && $cuenta['concepto'] > 0)   throw new InvalidArgumentException('En Fácil todas las respuestas se muestran como palabra.');
    if ($nivel === 'dificil' && $cuenta['palabra'] > 0)  throw new InvalidArgumentException('En Difícil todas las respuestas se muestran como concepto.');
    if ($nivel === 'media' && ($cuenta['palabra'] < MIN_DE_CADA_TIPO_MEDIA || $cuenta['concepto'] < MIN_DE_CADA_TIPO_MEDIA)) {
        throw new InvalidArgumentException('En Medio pon al menos ' . MIN_DE_CADA_TIPO_MEDIA . ' palabras y ' . MIN_DE_CADA_TIPO_MEDIA . ' conceptos.');
    }

    return ['nombre' => $nombre, 'tema' => $tema, 'nivel' => $nivel, 'palabras' => $limpias];
}

/* =============================== CRUD =============================== */

function sopasDelUsuario(int $usuarioId): array
{
    $st = db()->prepare("SELECT s.id, s.nombre, s.tema, s.nivel, s.modificado,
                                SUM(p.tipo <> 'trampa') AS respuestas,
                                SUM(p.tipo =  'trampa') AS trampas
                           FROM sopas s
                           LEFT JOIN sopa_palabras p ON p.sopa_id = s.id
                          WHERE s.usuario_id = ?
                          GROUP BY s.id, s.nombre, s.tema, s.nivel, s.modificado
                          ORDER BY s.modificado DESC, s.id DESC");
    $st->execute([$usuarioId]);
    return array_map(function ($f) {
        $f['id'] = (int) $f['id'];
        $f['respuestas'] = (int) $f['respuestas'];
        $f['trampas'] = (int) $f['trampas'];
        return $f;
    }, $st->fetchAll());
}

function sopaObtener(int $usuarioId, int $sopaId): ?array
{
    $st = db()->prepare('SELECT id, nombre, tema, nivel, creado, modificado FROM sopas WHERE id = ? AND usuario_id = ?');
    $st->execute([$sopaId, $usuarioId]);
    $sopa = $st->fetch();
    if ($sopa === false) return null;

    $st = db()->prepare('SELECT palabra, definicion, tipo FROM sopa_palabras WHERE sopa_id = ? ORDER BY orden, id');
    $st->execute([$sopaId]);
    $sopa['id'] = (int) $sopa['id'];
    $sopa['palabras'] = array_map(function ($f) {
        $f['definicion'] = $f['definicion'] ?? '';
        return $f;
    }, $st->fetchAll());
    return $sopa;
}

function sopaCrear(int $usuarioId, array $datos): int
{
    $s = sopaValidar($datos);
    db()->beginTransaction();
    try {
        db()->prepare('INSERT INTO sopas (usuario_id, nombre, tema, nivel) VALUES (?, ?, ?, ?)')
            ->execute([$usuarioId, $s['nombre'], $s['tema'], $s['nivel']]);
        $id = (int) db()->lastInsertId();
        guardarPalabrasSopa($id, $s['palabras']);
        db()->commit();
        return $id;
    } catch (Throwable $e) {
        db()->rollBack();
        throw $e;
    }
}

/** Devuelve false si la sopa no existe o no es del usuario. */
function sopaActualizar(int $usuarioId, int $sopaId, array $datos): bool
{
    $s = sopaValidar($datos);
    db()->beginTransaction();
    try {
        $st = db()->prepare('UPDATE sopas SET nombre = ?, tema = ?, nivel = ?, modificado = CURRENT_TIMESTAMP
                              WHERE id = ? AND usuario_id = ?');
        $st->execute([$s['nombre'], $s['tema'], $s['nivel'], $sopaId, $usuarioId]);
        // rowCount puede ser 0 si nada cambio: se confirma que la sopa existe y es suya
        $existe = db()->prepare('SELECT 1 FROM sopas WHERE id = ? AND usuario_id = ?');
        $existe->execute([$sopaId, $usuarioId]);
        if ($existe->fetch() === false) { db()->rollBack(); return false; }

        // Las palabras se reemplazan completas: nada mas las referencia
        db()->prepare('DELETE FROM sopa_palabras WHERE sopa_id = ?')->execute([$sopaId]);
        guardarPalabrasSopa($sopaId, $s['palabras']);
        db()->commit();
        return true;
    } catch (Throwable $e) {
        db()->rollBack();
        throw $e;
    }
}

/** Borra la sopa. Sus palabras se van solas por ON DELETE CASCADE. */
function sopaEliminar(int $usuarioId, int $sopaId): bool
{
    $st = db()->prepare('DELETE FROM sopas WHERE id = ? AND usuario_id = ?');
    $st->execute([$sopaId, $usuarioId]);
    return $st->rowCount() > 0;
}

function guardarPalabrasSopa(int $sopaId, array $palabras): void
{
    $st = db()->prepare('INSERT INTO sopa_palabras (sopa_id, palabra, definicion, tipo, orden) VALUES (?, ?, ?, ?, ?)');
    foreach ($palabras as $i => $f) {
        $st->execute([$sopaId, $f['palabra'], $f['definicion'] !== '' ? $f['definicion'] : null, $f['tipo'], $i]);
    }
}
