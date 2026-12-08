package com.luvana.repo;

import com.luvana.model.Message;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface MessageRepository extends JpaRepository<Message, UUID> {

    @Query("""
            select m from Message m
            where (m.senderId = :a and m.recipientId = :b) or (m.senderId = :b and m.recipientId = :a)
            order by m.createdAt desc
            """)
    List<Message> conversation(@Param("a") UUID a, @Param("b") UUID b, Pageable page);

    long countByRecipientIdAndReadAtIsNull(UUID recipientId);

    /** Rows of (senderId, unreadCount) for everyone who has written to me and not been read yet. */
    @Query("select m.senderId, count(m) from Message m where m.recipientId = :me and m.readAt is null group by m.senderId")
    List<Object[]> unreadBySender(@Param("me") UUID me);

    @Modifying
    @Query("update Message m set m.readAt = :now where m.recipientId = :me and m.senderId = :other and m.readAt is null")
    int markRead(@Param("me") UUID me, @Param("other") UUID other, @Param("now") Instant now);

    @Modifying
    @Query("delete from Message m where (m.senderId = :a and m.recipientId = :b) or (m.senderId = :b and m.recipientId = :a)")
    int deleteBetween(@Param("a") UUID a, @Param("b") UUID b);
}
