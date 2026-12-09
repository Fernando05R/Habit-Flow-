<?php
/**
 * Habit Flow — completar.php
 * Progreso de "Completa la palabra": tres formas de preguntar
 * el mismo termino para que no se memorice el dibujo de la palabra.
 */
declare(strict_types=1);
require_once __DIR__ . '/conexion.php';

const FORMAS = ['palabra', 'frase', 'concepto'];

function completarRegistrar(int $usuarioId, ?int $mazoId, string $termino, string $forma, bool $acerto): void
{
    if (!in_array($forma, FORMAS, true)) {
        throw new InvalidArgumentException('Forma no valida: ' . $forma);
    }

    // Si ya existe ese termino en esa forma, suma una vuelta; si no, lo crea.
    $st = db()->prepare('SELECT id, vueltas FROM progreso_completar
                          WHERE usuario_id = ? AND termino = ? AND forma = ?');
    $st->execute([$usuarioId, $termino, $forma]);
    $fila = $st->fetch();

    if ($fila === false) {
        db()->prepare('INSERT INTO progreso_completar (usuario_id, mazo_id, termino, forma, vueltas, dominado)
                       VALUES (?, ?, ?, ?, 1, ?)')
            ->execute([$usuarioId, $mazoId, $termino, $forma, $acerto ? 1 : 0]);
    } else {
        db()->prepare('UPDATE progreso_completar SET vueltas = vueltas + 1, dominado = ? WHERE id = ?')
            ->execute([$acerto ? 1 : 0, $fila['id']]);
    }
}

function completarProgreso(int $usuarioId, ?int $mazoId = null): array
{
    $sql = 'SELECT termino, forma, vueltas, dominado, actualizado
              FROM progreso_completar
             WHERE usuario_id = ?' . ($mazoId !== null ? ' AND mazo_id = ?' : '') . '
             ORDER BY dominado, vueltas DESC';
    $st = db()->prepare($sql);
    $st->execute($mazoId !== null ? [$usuarioId, $mazoId] : [$usuarioId]);
    return $st->fetchAll();
}

function completarResumen(int $usuarioId, ?int $mazoId = null): array
{
    $sql = 'SELECT COUNT(*) AS total, SUM(dominado) AS dominados
              FROM progreso_completar
             WHERE usuario_id = ?' . ($mazoId !== null ? ' AND mazo_id = ?' : '');
    $st = db()->prepare($sql);
    $st->execute($mazoId !== null ? [$usuarioId, $mazoId] : [$usuarioId]);
    $f = $st->fetch();
    return ['total' => (int) $f['total'], 'dominados' => (int) ($f['dominados'] ?? 0)];
}

function completarReiniciar(int $usuarioId, ?int $mazoId = null): void
{
    $sql = 'DELETE FROM progreso_completar WHERE usuario_id = ?' . ($mazoId !== null ? ' AND mazo_id = ?' : '');
    db()->prepare($sql)->execute($mazoId !== null ? [$usuarioId, $mazoId] : [$usuarioId]);
}
