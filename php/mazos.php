<?php
/**
 * Habit Flow — mazos.php
 * Mazos, tarjetas y etiquetas.
 * Todas las funciones reciben $usuarioId y lo meten en el WHERE:
 * asi nadie puede leer ni borrar el mazo de otro cambiando el id en la URL.
 */
declare(strict_types=1);
require_once __DIR__ . '/conexion.php';

const LIMITE_TARJETAS = 25;

/* ---------------------------- Mazos ---------------------------- */

function mazoCrear(int $usuarioId, string $nombre, ?string $descripcion = null): int
{
    $st = db()->prepare('INSERT INTO mazos (usuario_id, nombre, descripcion) VALUES (?, ?, ?)');
    $st->execute([$usuarioId, trim($nombre), $descripcion]);
    return (int) db()->lastInsertId();
}

function mazosDelUsuario(int $usuarioId): array
{
    $sql = 'SELECT m.*, COUNT(t.id) AS tarjetas
              FROM mazos m
              LEFT JOIN tarjetas t ON t.mazo_id = m.id
             WHERE m.usuario_id = ?
             GROUP BY m.id
             ORDER BY m.modificado DESC';
    $st = db()->prepare($sql);
    $st->execute([$usuarioId]);
    return $st->fetchAll();
}

function mazoObtener(int $usuarioId, int $mazoId): ?array
{
    $st = db()->prepare('SELECT * FROM mazos WHERE id = ? AND usuario_id = ?');
    $st->execute([$mazoId, $usuarioId]);
    $mazo = $st->fetch();
    if ($mazo === false) return null;

    $mazo['tarjetas'] = tarjetasDelMazo($usuarioId, $mazoId);
    return $mazo;
}

function mazoActualizar(int $usuarioId, int $mazoId, string $nombre, ?string $descripcion): bool
{
    $st = db()->prepare('UPDATE mazos SET nombre = ?, descripcion = ? WHERE id = ? AND usuario_id = ?');
    $st->execute([trim($nombre), $descripcion, $mazoId, $usuarioId]);
    return $st->rowCount() > 0;
}

/** Borra el mazo. Sus tarjetas se van solas por ON DELETE CASCADE. */
function mazoEliminar(int $usuarioId, int $mazoId): bool
{
    $st = db()->prepare('DELETE FROM mazos WHERE id = ? AND usuario_id = ?');
    $st->execute([$mazoId, $usuarioId]);
    return $st->rowCount() > 0;
}

/* --------------------------- Tarjetas --------------------------- */

function tarjetasDelMazo(int $usuarioId, int $mazoId): array
{
    $sql = 'SELECT t.* FROM tarjetas t
              JOIN mazos m ON m.id = t.mazo_id
             WHERE t.mazo_id = ? AND m.usuario_id = ?
             ORDER BY t.orden, t.id';
    $st = db()->prepare($sql);
    $st->execute([$mazoId, $usuarioId]);
    return $st->fetchAll();
}

function tarjetaAgregar(int $usuarioId, int $mazoId, string $anverso, string $reverso): int
{
    if (mazoObtener($usuarioId, $mazoId) === null) {
        throw new RuntimeException('Ese mazo no existe o no es tuyo.');
    }
    $st = db()->prepare('SELECT COUNT(*) FROM tarjetas WHERE mazo_id = ?');
    $st->execute([$mazoId]);
    if ((int) $st->fetchColumn() >= LIMITE_TARJETAS) {
        throw new RuntimeException('Un mazo no puede tener mas de ' . LIMITE_TARJETAS . ' tarjetas.');
    }

    $st = db()->prepare('SELECT COALESCE(MAX(orden), -1) + 1 FROM tarjetas WHERE mazo_id = ?');
    $st->execute([$mazoId]);
    $orden = (int) $st->fetchColumn();

    $st = db()->prepare('INSERT INTO tarjetas (mazo_id, anverso, reverso, orden) VALUES (?, ?, ?, ?)');
    $st->execute([$mazoId, $anverso, $reverso, $orden]);
    mazoTocar($mazoId);
    return (int) db()->lastInsertId();
}

function tarjetaActualizar(int $usuarioId, int $tarjetaId, string $anverso, string $reverso): bool
{
    $sql = 'UPDATE tarjetas t
              JOIN mazos m ON m.id = t.mazo_id
               SET t.anverso = ?, t.reverso = ?
             WHERE t.id = ? AND m.usuario_id = ?';
    $st = db()->prepare($sql);
    $st->execute([$anverso, $reverso, $tarjetaId, $usuarioId]);
    return $st->rowCount() > 0;
}

function tarjetaEliminar(int $usuarioId, int $tarjetaId): bool
{
    $sql = 'DELETE t FROM tarjetas t
              JOIN mazos m ON m.id = t.mazo_id
             WHERE t.id = ? AND m.usuario_id = ?';
    $st = db()->prepare($sql);
    $st->execute([$tarjetaId, $usuarioId]);
    return $st->rowCount() > 0;
}

/** Marca el mazo como modificado al cambiar sus tarjetas. */
function mazoTocar(int $mazoId): void
{
    db()->prepare('UPDATE mazos SET modificado = NOW() WHERE id = ?')->execute([$mazoId]);
}

/* -------------------------- Etiquetas --------------------------- */

function etiquetaObtenerOCrear(int $usuarioId, string $nombre): int
{
    $nombre = mb_strtolower(trim($nombre));
    $st = db()->prepare('SELECT id FROM etiquetas WHERE usuario_id = ? AND nombre = ?');
    $st->execute([$usuarioId, $nombre]);
    $id = $st->fetchColumn();
    if ($id !== false) return (int) $id;

    db()->prepare('INSERT INTO etiquetas (usuario_id, nombre) VALUES (?, ?)')
        ->execute([$usuarioId, $nombre]);
    return (int) db()->lastInsertId();
}

function tarjetaEtiquetar(int $usuarioId, int $tarjetaId, string $nombre): void
{
    $etiquetaId = etiquetaObtenerOCrear($usuarioId, $nombre);
    db()->prepare('INSERT IGNORE INTO tarjeta_etiqueta (tarjeta_id, etiqueta_id) VALUES (?, ?)')
        ->execute([$tarjetaId, $etiquetaId]);
}

function tarjetaQuitarEtiqueta(int $tarjetaId, int $etiquetaId): void
{
    db()->prepare('DELETE FROM tarjeta_etiqueta WHERE tarjeta_id = ? AND etiqueta_id = ?')
        ->execute([$tarjetaId, $etiquetaId]);
}

/** Lo que localStorage no podia: buscar por etiqueta en todos los mazos a la vez. */
function tarjetasPorEtiqueta(int $usuarioId, string $nombre): array
{
    $sql = 'SELECT t.*, m.nombre AS mazo
              FROM tarjetas t
              JOIN mazos m            ON m.id = t.mazo_id
              JOIN tarjeta_etiqueta te ON te.tarjeta_id = t.id
              JOIN etiquetas e         ON e.id = te.etiqueta_id
             WHERE m.usuario_id = ? AND e.nombre = ?
             ORDER BY m.nombre, t.orden';
    $st = db()->prepare($sql);
    $st->execute([$usuarioId, mb_strtolower(trim($nombre))]);
    return $st->fetchAll();
}
