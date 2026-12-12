package com.luvana.repo;

import com.luvana.model.SurpriseLog;
import java.time.Instant;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SurpriseLogRepository extends JpaRepository<SurpriseLog, UUID> {

    long countByUserIdAndCreatedAtAfter(UUID userId, Instant since);
}
