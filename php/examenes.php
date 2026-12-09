<?php
/**
 * Habit Flow — examenes.php
 * Examenes, preguntas, opciones, intentos y respuestas.
 * Las operaciones que tocan varias tablas van en transaccion:
 * o se guarda todo, o no se guarda nada.
 */
declare(strict_types=1);
require_once __DIR__ . '/conexion.php';

/** Puntos de cada veredicto de la IA. */
const PUNTOS = ['correcta' => 1.0, 'parcial' => 0.5, 'incorrecta' => 0.0];

/* --------------------------- Examenes --------------------------- */

function examenCrear(int $usuarioId, string $nombre, ?string $descripcion = null): int
{
    $st = db()->prepare('INSERT INTO examenes (usuario_id, nombre, descripcion) VALUES (?, ?, ?)');
    $st->execute([$usuarioId, trim($nombre), $descripcion]);
    return (int) db()->lastInsertId();
}

function examenesDelUsuario(int $usuarioId): array
{
    $sql = 'SELECT e.*,
                   COUNT(DISTINCT p.id) AS preguntas,
                   COUNT(DISTINCT i.id) AS intentos
              FROM examenes e
              LEFT JOIN preguntas p ON p.examen_id = e.id
              LEFT JOIN intentos  i ON i.examen_id = e.id
             WHERE e.usuario_id = ?
             GROUP BY e.id
             ORDER BY e.modificado DESC';
    $st = db()->prepare($sql);
    $st->execute([$usuarioId]);
    return $st->fetchAll();
}

function examenObtener(int $usuarioId, int $examenId): ?array
{
    $st = db()->prepare('SELECT * FROM examenes WHERE id = ? AND usuario_id = ?');
    $st->execute([$examenId, $usuarioId]);
    $examen = $st->fetch();
    if ($examen === false) return null;

    $st = db()->prepare('SELECT * FROM preguntas WHERE examen_id = ? ORDER BY orden, id');
    $st->execute([$examenId]);
    $preguntas = $st->fetchAll();

    $op = db()->prepare('SELECT * FROM opciones WHERE pregunta_id = ? ORDER BY orden, id');
    foreach ($preguntas as $i => $p) {
        if ($p['tipo'] === 'multiple') {
            $op->execute([$p['id']]);
            $preguntas[$i]['opciones'] = $op->fetchAll();
        } else {
            $preguntas[$i]['opciones'] = [];
        }
    }

    $examen['preguntas'] = $preguntas;
    return $examen;
}

function examenActualizar(int $usuarioId, int $examenId, string $nombre, ?string $descripcion): bool
{
    $st = db()->prepare('UPDATE examenes SET nombre = ?, descripcion = ? WHERE id = ? AND usuario_id = ?');
    $st->execute([trim($nombre), $descripcion, $examenId, $usuarioId]);
    return $st->rowCount() > 0;
}

function examenEliminar(int $usuarioId, int $examenId): bool
{
    $st = db()->prepare('DELETE FROM examenes WHERE id = ? AND usuario_id = ?');
    $st->execute([$examenId, $usuarioId]);
    return $st->rowCount() > 0;
}

/* --------------------------- Preguntas -------------------------- */

/**
 * Pregunta de opcion multiple: 4 opciones y el indice (0-3) de la correcta.
 * Igual que en el JavaScript original.
 */
function preguntaMultipleAgregar(
    int $usuarioId, int $examenId, string $enunciado,
    array $opciones, int $correcta, ?string $explicacion = null
): int {
    if (examenObtener($usuarioId, $examenId) === null) {
        throw new RuntimeException('Ese examen no existe o no es tuyo.');
    }
    if (count($opciones) !== 4) {
        throw new InvalidArgumentException('Escribe las 4 opciones.');
    }
    if (count(array_unique(array_map('mb_strtolower', $opciones))) !== 4) {
        throw new InvalidArgumentException('Las 4 opciones deben ser distintas.');
    }
    if ($correcta < 0 || $correcta > 3) {
        throw new InvalidArgumentException('Marca cual es la opcion correcta.');
    }

    db()->beginTransaction();
    try {
        $st = db()->prepare(
            'INSERT INTO preguntas (examen_id, tipo, enunciado, explicacion, orden)
             VALUES (?, "multiple", ?, ?, ?)'
        );
        $st->execute([$examenId, $enunciado, $explicacion, siguienteOrden($examenId)]);
        $preguntaId = (int) db()->lastInsertId();

        $op = db()->prepare('INSERT INTO opciones (pregunta_id, texto, es_correcta, orden) VALUES (?, ?, ?, ?)');
        foreach ($opciones as $i => $texto) {
            $op->execute([$preguntaId, $texto, $i === $correcta ? 1 : 0, $i]);
        }

        db()->commit();
        return $preguntaId;
    } catch (Throwable $e) {
        db()->rollBack();   // si falla una opcion, la pregunta tampoco queda
        throw $e;
    }
}

/** Pregunta abierta: lleva respuesta modelo, que es con lo que la IA evalua. */
function preguntaAbiertaAgregar(int $usuarioId, int $examenId, string $enunciado, string $respuestaModelo): int
{
    if (examenObtener($usuarioId, $examenId) === null) {
        throw new RuntimeException('Ese examen no existe o no es tuyo.');
    }
    if (trim($respuestaModelo) === '') {
        throw new InvalidArgumentException('Escribe la respuesta modelo.');
    }
    $st = db()->prepare(
        'INSERT INTO preguntas (examen_id, tipo, enunciado, respuesta_modelo, orden)
         VALUES (?, "abierta", ?, ?, ?)'
    );
    $st->execute([$examenId, $enunciado, $respuestaModelo, siguienteOrden($examenId)]);
    return (int) db()->lastInsertId();
}

function preguntaEliminar(int $usuarioId, int $preguntaId): bool
{
    $sql = 'DELETE p FROM preguntas p
              JOIN examenes e ON e.id = p.examen_id
             WHERE p.id = ? AND e.usuario_id = ?';
    $st = db()->prepare($sql);
    $st->execute([$preguntaId, $usuarioId]);
    return $st->rowCount() > 0;
}

function siguienteOrden(int $examenId): int
{
    $st = db()->prepare('SELECT COALESCE(MAX(orden), -1) + 1 FROM preguntas WHERE examen_id = ?');
    $st->execute([$examenId]);
    return (int) $st->fetchColumn();
}

/* ------------------- Intentos y respuestas ---------------------- */

/**
 * Guarda un intento completo.
 * $respuestas = [ ['pregunta_id'=>1,'opcion_id'=>3,'texto'=>null,
 *                  'veredicto'=>'correcta','comentario'=>null], ... ]
 */
function intentoGuardar(int $usuarioId, int $examenId, array $respuestas): int
{
    if (examenObtener($usuarioId, $examenId) === null) {
        throw new RuntimeException('Ese examen no existe o no es tuyo.');
    }

    $conteo = ['correcta' => 0, 'parcial' => 0, 'incorrecta' => 0];
    $puntos = 0.0;
    foreach ($respuestas as $r) {
        $v = $r['veredicto'] ?? 'incorrecta';
        if (!isset($conteo[$v])) {
            throw new InvalidArgumentException('Veredicto no valido: ' . $v);
        }
        $conteo[$v]++;
        $puntos += PUNTOS[$v];
    }
    $total = count($respuestas);
    $nota  = $total > 0 ? round($puntos / $total * 10, 2) : 0.0;

    db()->beginTransaction();
    try {
        $st = db()->prepare(
            'INSERT INTO intentos (examen_id, usuario_id, total, correctas, parciales, incorrectas, nota)
             VALUES (?, ?, ?, ?, ?, ?, ?)'
        );
        $st->execute([
            $examenId, $usuarioId, $total,
            $conteo['correcta'], $conteo['parcial'], $conteo['incorrecta'], $nota,
        ]);
        $intentoId = (int) db()->lastInsertId();

        $re = db()->prepare(
            'INSERT INTO respuestas (intento_id, pregunta_id, opcion_id, texto, veredicto, comentario)
             VALUES (?, ?, ?, ?, ?, ?)'
        );
        foreach ($respuestas as $r) {
            $re->execute([
                $intentoId,
                $r['pregunta_id'],
                $r['opcion_id']  ?? null,
                $r['texto']      ?? null,
                $r['veredicto']  ?? 'incorrecta',
                $r['comentario'] ?? null,
            ]);
        }

        db()->commit();
        return $intentoId;
    } catch (Throwable $e) {
        db()->rollBack();
        throw $e;
    }
}

function intentosDelExamen(int $usuarioId, int $examenId): array
{
    $sql = 'SELECT i.* FROM intentos i
              JOIN examenes e ON e.id = i.examen_id
             WHERE i.examen_id = ? AND e.usuario_id = ?
             ORDER BY i.fecha DESC';
    $st = db()->prepare($sql);
    $st->execute([$examenId, $usuarioId]);
    return $st->fetchAll();
}

/** El detalle de la revision. En localStorage solo cabian los 10 ultimos; aqui caben todos. */
function intentoDetalle(int $usuarioId, int $intentoId): array
{
    $sql = 'SELECT r.*, p.enunciado, p.tipo, o.texto AS opcion_elegida
              FROM respuestas r
              JOIN intentos  i ON i.id = r.intento_id
              JOIN preguntas p ON p.id = r.pregunta_id
              LEFT JOIN opciones o ON o.id = r.opcion_id
             WHERE r.intento_id = ? AND i.usuario_id = ?
             ORDER BY p.orden, p.id';
    $st = db()->prepare($sql);
    $st->execute([$intentoId, $usuarioId]);
    return $st->fetchAll();
}

function resumenExamen(int $usuarioId, int $examenId): ?array
{
    $sql = 'SELECT COUNT(*) AS cantidad, MAX(i.nota) AS mejor,
                   (SELECT nota FROM intentos WHERE examen_id = i.examen_id
                     ORDER BY fecha DESC LIMIT 1) AS ultimo
              FROM intentos i
              JOIN examenes e ON e.id = i.examen_id
             WHERE i.examen_id = ? AND e.usuario_id = ?';
    $st = db()->prepare($sql);
    $st->execute([$examenId, $usuarioId]);
    $fila = $st->fetch();
    return ($fila && (int) $fila['cantidad'] > 0) ? $fila : null;
}
