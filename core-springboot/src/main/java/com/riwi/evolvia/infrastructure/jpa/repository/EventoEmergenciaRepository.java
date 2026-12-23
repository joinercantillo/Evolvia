package com.riwi.evolvia.infrastructure.jpa.repository;

import com.riwi.evolvia.infrastructure.jpa.entity.EventoEmergenciaEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;
import java.util.List;

@Repository
public interface EventoEmergenciaRepository extends JpaRepository<EventoEmergenciaEntity, Long> {

	@Query("SELECT e FROM EventoEmergenciaEntity e WHERE e.usuarioId = ?1 ORDER BY e.fechaCreacion DESC")
	List<EventoEmergenciaEntity> findByUsuarioIdOrderByFechaCreacionDesc(Integer usuarioId);

	@Query("SELECT e FROM EventoEmergenciaEntity e WHERE e.entrenadorDestinatarioId = ?1 ORDER BY e.fechaCreacion DESC")
	List<EventoEmergenciaEntity> findByEntrenadorDestinatarioIdOrderByFechaCreacionDesc(Integer entrenadorDestinatarioId);

	boolean existsByIdempotencyKey(String idempotencyKey);
}
