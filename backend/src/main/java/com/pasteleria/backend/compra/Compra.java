package com.pasteleria.backend.compra;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

/* Compra simulada confirmada.
 *
 * El número de orden es único para que reintentar la misma compra no
 * descuente el stock dos veces. Los detalles guardan una copia del
 * nombre y del precio usados en ese momento.
 */
@Entity
@Table(
        name = "compras",
        uniqueConstraints = @UniqueConstraint(
                name = "uk_compras_numero",
                columnNames = "numero"))
public class Compra {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 40)
    private String numero;

    @Column(nullable = false)
    private LocalDateTime fecha;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal total;

    @Column(nullable = false)
    private int unidades;

    @OneToMany(
            mappedBy = "compra",
            cascade = CascadeType.ALL,
            orphanRemoval = true)
    @OrderBy("id ASC")
    private List<DetalleCompra> detalles = new ArrayList<>();

    public Compra() {
    }

    public Compra(
            String numero,
            LocalDateTime fecha,
            BigDecimal total,
            int unidades) {
        this.numero = numero;
        this.fecha = fecha;
        this.total = total;
        this.unidades = unidades;
    }

    public void agregarDetalle(DetalleCompra detalle) {
        detalle.setCompra(this);
        detalles.add(detalle);
    }

    public Long getId() {
        return id;
    }

    public String getNumero() {
        return numero;
    }

    public LocalDateTime getFecha() {
        return fecha;
    }

    public BigDecimal getTotal() {
        return total;
    }

    public int getUnidades() {
        return unidades;
    }

    public List<DetalleCompra> getDetalles() {
        return detalles;
    }
}
