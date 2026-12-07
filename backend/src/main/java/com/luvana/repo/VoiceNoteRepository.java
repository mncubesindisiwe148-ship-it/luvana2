package com.luvana.repo;

import com.luvana.model.VoiceNote;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface VoiceNoteRepository extends JpaRepository<VoiceNote, UUID> {

    /** Reads the duration without loading the audio bytes. */
    @Query("select v.durationSeconds from VoiceNote v where v.userId = :id")
    Optional<Integer> findDuration(@Param("id") UUID id);
}
