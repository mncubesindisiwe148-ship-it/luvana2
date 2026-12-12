package com.luvana.repo;

import com.luvana.model.Swipe;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SwipeRepository extends JpaRepository<Swipe, UUID> {

    Optional<Swipe> findByFromUserIdAndToUserId(UUID fromUserId, UUID toUserId);

    boolean existsByFromUserIdAndToUserIdAndLikedTrue(UUID fromUserId, UUID toUserId);

    /** How many likes each of these people has received: rows of {userId, count}. */
    @Query("select s.toUserId, count(s) from Swipe s where s.liked = true and s.toUserId in :ids group by s.toUserId")
    List<Object[]> likeCounts(@Param("ids") java.util.Collection<UUID> ids);

    /** People who liked me and whom I have not answered yet (newest first). */
    @Query("""
            select s from Swipe s
            where s.toUserId = :me and s.liked = true
              and s.fromUserId not in (select t.toUserId from Swipe t where t.fromUserId = :me)
            order by s.createdAt desc
            """)
    List<Swipe> pendingLikes(@Param("me") UUID me, Pageable page);

    /** Likes that arrived after {@code since} and are still unanswered. */
    @Query("""
            select count(s) from Swipe s
            where s.toUserId = :me and s.liked = true and s.createdAt > :since
              and s.fromUserId not in (select t.toUserId from Swipe t where t.fromUserId = :me)
            """)
    long countNewLikes(@Param("me") UUID me, @Param("since") Instant since);

    /** Matches that formed after {@code since} because the OTHER person liked me back. */
    @Query("""
            select count(s) from Swipe s
            where s.toUserId = :me and s.liked = true and s.createdAt > :since
              and s.fromUserId in (select t.toUserId from Swipe t where t.fromUserId = :me and t.liked = true)
            """)
    long countNewMatches(@Param("me") UUID me, @Param("since") Instant since);
}
