package com.pasteleria.backend.producto;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface ProductoRepository extends JpaRepository<Producto, Long> {

    /* Mantiene el orden de creación para que el catálogo sea estable. */
    List<Producto> findAllByOrderByIdAsc();

    /* Bloquea las filas mientras dura la compra. Dos compras simultáneas
     * del último producto se serializan y la segunda ve el stock real.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from Producto p where p.id in :ids")
    List<Producto> buscarParaActualizar(@Param("ids") Collection<Long> ids);

    /* La edición del administrador también bloquea la fila para no
     * sobrescribir con un valor viejo una compra concurrente.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from Producto p where p.id = :id")
    Optional<Producto> buscarPorIdParaActualizar(@Param("id") Long id);
}
