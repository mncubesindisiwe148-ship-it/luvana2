package com.luvana.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

/** One person in the "Surprise me" line. matchedWith is empty while they wait and set once they are paired. */
@Entity
@Table(name = "surprise_queue")
public class SurpriseEntry {

    @Id
    private UUID userId;

    @Column(nullable = false)
    private Instant joinedAt = Instant.now();

    private UUID matchedWith;

    protected SurpriseEntry() {
    }

    public SurpriseEntry(UUID userId, UUID matchedWith) {
        this.userId = userId;
        this.matchedWith = matchedWith;
    }

    public UUID getUserId() {
        return userId;
    }

    public Instant getJoinedAt() {
        return joinedAt;
    }

    public UUID getMatchedWith() {
        return matchedWith;
    }
}
