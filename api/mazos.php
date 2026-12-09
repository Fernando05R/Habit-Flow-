<?php
/**
 * Habit Flow — api/mazos.php
 * Puente entre el JavaScript y MySQL.
 *
 *   GET   devuelve todos los mazos del usuario, con sus tarjetas
 *   POST  recibe la lista completa y la sincroniza
 *
 * El navegador manda la lista entera, igual que antes se la daba a
 * localStorage. Aqui se compara con lo que hay guardado: lo nuevo se
 * inserta, lo cambiado se actualiza y lo que ya no viene se borra.
 */
declare(strict_types=1);
require_once __DIR__ . '/../php/sesion.php';
require_once __DIR__ . '/../php/conexion.php';

header('Content-Type: application/json; charset=utf-8');

$usuarioId = sesionUsuarioId();
if ($usuarioId === null) {
    http_response_code(401);
    echo json_encode(['error' => 'Sin sesion']);
    exit;
}

try {
    if ($_SERVER['REQUEST_METHOD'] === 'GET') {
        echo json_encode(leerTodo($usuarioId), JSON_UNESCAPED_UNICODE);
        exit;
    }

    if ($_SERVER['REQUEST_METHOD'] === 'POST') {
        $lista = json_decode(file_get_contents('php://input'), true);
        if (!is_array($lista)) {
            http_response_code(400);
            echo json_encode(['error' => 'Lista no valida']);
            exit;
        }
        sincronizar($usuarioId, $lista);
        echo json_encode(['ok' => true]);
        exit;
    }

    http_response_code(405);
    echo json_encode(['error' => 'Metodo no permitido']);
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(['error' => $e->getMessage()]);
}

/* ---------------------------------------------------------------- */

function leerTodo(int $usuarioId): array
{
    $st = db()->prepare('SELECT uuid, nombre, descripcion, creado, modificado
                           FROM mazos WHERE usuario_id = ? ORDER BY modificado DESC');
    $st->execute([$usuarioId]);
    $mazos = $st->fetchAll();

    $tj = db()->prepare('SELECT t.uuid, t.anverso, t.reverso
                           FROM tarjetas t
                           JOIN mazos m ON m.id = t.mazo_id
                          WHERE m.uuid = ? ORDER BY t.orden, t.id');
    $et = db()->prepare('SELECT e.nombre
                           FROM etiquetas e
                           JOIN tarjeta_etiqueta te ON te.etiqueta_id = e.id
                           JOIN tarjetas t ON t.id = te.tarjeta_id
                          WHERE t.uuid = ?');

    foreach ($mazos as $i => $m) {
        $tj->execute([$m['uuid']]);
        $tarjetas = $tj->fetchAll();
        foreach ($tarjetas as $j => $t) {
            $et->execute([$t['uuid']]);
            $tarjetas[$j] = [
                'id'        => $t['uuid'],
                'anverso'   => $t['anverso'],
                'reverso'   => $t['reverso'],
                'etiquetas' => $et->fetchAll(PDO::FETCH_COLUMN),
            ];
        }
        $mazos[$i] = [
            'id'          => $m['uuid'],
            'nombre'      => $m['nombre'],
            'descripcion' => $m['descripcion'] ?? '',
            'creado'      => aIso($m['creado']),
            'modificado'  => aIso($m['modificado']),
            'tarjetas'    => $tarjetas,
        ];
    }
    return $mazos;
}

function sincronizar(int $usuarioId, array $lista): void
{
    db()->beginTransaction();
    try {
        $vivos = [];

        foreach ($lista as $m) {
            if (empty($m['id'])) continue;
            $vivos[] = $m['id'];

            $sql = 'INSERT INTO mazos (usuario_id, uuid, nombre, descripcion, creado, modificado)
                    VALUES (:u, :uuid, :nombre, :desc, :creado, :modif)
                    ON DUPLICATE KEY UPDATE
                      nombre = VALUES(nombre),
                      descripcion = VALUES(descripcion),
                      modificado = VALUES(modificado)';
            db()->prepare($sql)->execute([
                ':u'      => $usuarioId,
                ':uuid'   => $m['id'],
                ':nombre' => $m['nombre'] ?? 'Sin nombre',
                ':desc'   => $m['descripcion'] ?? null,
                ':creado' => aMysql($m['creado']     ?? null),
                ':modif'  => aMysql($m['modificado'] ?? null),
            ]);

            $st = db()->prepare('SELECT id FROM mazos WHERE uuid = ? AND usuario_id = ?');
            $st->execute([$m['id'], $usuarioId]);
            $mazoId = (int) $st->fetchColumn();

            sincronizarTarjetas($usuarioId, $mazoId, $m['tarjetas'] ?? []);
        }

        borrarLosQueYaNoEstan('mazos', 'usuario_id', $usuarioId, $vivos);
        db()->commit();
    } catch (Throwable $e) {
        db()->rollBack();
        throw $e;
    }
}

function sincronizarTarjetas(int $usuarioId, int $mazoId, array $tarjetas): void
{
    $vivas = [];
    foreach ($tarjetas as $orden => $t) {
        if (empty($t['id'])) continue;
        $vivas[] = $t['id'];

        $sql = 'INSERT INTO tarjetas (mazo_id, uuid, anverso, reverso, orden)
                VALUES (:m, :uuid, :a, :r, :o)
                ON DUPLICATE KEY UPDATE
                  anverso = VALUES(anverso),
                  reverso = VALUES(reverso),
                  orden   = VALUES(orden)';
        db()->prepare($sql)->execute([
            ':m'    => $mazoId,
            ':uuid' => $t['id'],
            ':a'    => $t['anverso'] ?? '',
            ':r'    => $t['reverso'] ?? '',
            ':o'    => $orden,
        ]);

        $st = db()->prepare('SELECT id FROM tarjetas WHERE uuid = ?');
        $st->execute([$t['id']]);
        $tarjetaId = (int) $st->fetchColumn();

        sincronizarEtiquetas($usuarioId, $tarjetaId, $t['etiquetas'] ?? []);
    }

    // Tarjetas de este mazo que el navegador ya no manda
    if ($vivas) {
        $huecos = implode(',', array_fill(0, count($vivas), '?'));
        $st = db()->prepare("DELETE FROM tarjetas WHERE mazo_id = ? AND uuid NOT IN ($huecos)");
        $st->execute(array_merge([$mazoId], $vivas));
    } else {
        db()->prepare('DELETE FROM tarjetas WHERE mazo_id = ?')->execute([$mazoId]);
    }
}

function sincronizarEtiquetas(int $usuarioId, int $tarjetaId, array $etiquetas): void
{
    db()->prepare('DELETE FROM tarjeta_etiqueta WHERE tarjeta_id = ?')->execute([$tarjetaId]);

    foreach ($etiquetas as $nombre) {
        $nombre = mb_strtolower(trim((string) $nombre));
        if ($nombre === '') continue;

        $st = db()->prepare('SELECT id FROM etiquetas WHERE usuario_id = ? AND nombre = ?');
        $st->execute([$usuarioId, $nombre]);
        $etiquetaId = $st->fetchColumn();

        if ($etiquetaId === false) {
            db()->prepare('INSERT INTO etiquetas (usuario_id, nombre) VALUES (?, ?)')
                ->execute([$usuarioId, $nombre]);
            $etiquetaId = db()->lastInsertId();
        }

        db()->prepare('INSERT IGNORE INTO tarjeta_etiqueta (tarjeta_id, etiqueta_id) VALUES (?, ?)')
            ->execute([$tarjetaId, (int) $etiquetaId]);
    }
}

function borrarLosQueYaNoEstan(string $tabla, string $columna, int $valor, array $uuids): void
{
    if ($uuids) {
        $huecos = implode(',', array_fill(0, count($uuids), '?'));
        $st = db()->prepare("DELETE FROM $tabla WHERE $columna = ? AND uuid NOT IN ($huecos)");
        $st->execute(array_merge([$valor], $uuids));
    } else {
        db()->prepare("DELETE FROM $tabla WHERE $columna = ?")->execute([$valor]);
    }
}

function aMysql(?string $iso): string
{
    $t = $iso ? strtotime($iso) : false;
    return date('Y-m-d H:i:s', $t ?: time());
}

function aIso(?string $fecha): string
{
    return $fecha ? date('c', strtotime($fecha)) : date('c');
}
