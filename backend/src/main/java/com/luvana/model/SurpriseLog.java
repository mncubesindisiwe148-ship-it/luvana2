package com.luvana.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

/** One "Surprise me" that a person started. */
@Entity
@Table(name = "surprise_log")
public class SurpriseLog {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false)
    private UUID userId;

    @Column(nullable = false)
    private UUID partnerId;

    @Column(nullable = false)
    private Instant createdAt = Instant.now();

    protected SurpriseLog() {
    }

    public SurpriseLog(UUID userId, UUID partnerId) {
        this.userId = userId;
        this.partnerId = partnerId;
    }
}
