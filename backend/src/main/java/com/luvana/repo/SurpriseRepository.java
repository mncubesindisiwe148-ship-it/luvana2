package com.luvana.repo;

import com.luvana.model.SurpriseEntry;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SurpriseRepository extends JpaRepository<SurpriseEntry, UUID> {

    /** People still waiting (not paired yet) who joined after {@code since}, longest wait first. */
    @Query("""
            select e from SurpriseEntry e
            where e.matchedWith is null and e.userId <> :me and e.joinedAt > :since
            order by e.joinedAt
            """)
    List<SurpriseEntry> waiting(@Param("me") UUID me, @Param("since") Instant since, Pageable page);

    /** Pairs a waiting person with {@code me}. Returns 0 if someone else got there first. */
    @Modifying
    @Query("update SurpriseEntry e set e.matchedWith = :me where e.userId = :candidate and e.matchedWith is null")
    int claim(@Param("candidate") UUID candidate, @Param("me") UUID me);
}
