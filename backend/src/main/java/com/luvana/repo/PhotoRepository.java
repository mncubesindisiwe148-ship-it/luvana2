package com.luvana.repo;

import com.luvana.model.Photo;
import com.luvana.model.PhotoId;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface PhotoRepository extends JpaRepository<Photo, PhotoId> {

    Optional<Photo> findByUserIdAndSlot(UUID userId, int slot);

    boolean existsByUserId(UUID userId);

    boolean existsByUserIdAndFlaggedTrue(UUID userId);

    /** Slot numbers a user has filled, lowest first. The lowest one is the main photo. */
    @Query("select p.slot from Photo p where p.userId = :userId order by p.slot")
    List<Integer> slots(@Param("userId") UUID userId);

    @Modifying
    @Query("delete from Photo p where p.userId = :userId and p.slot = :slot")
    int deleteSlot(@Param("userId") UUID userId, @Param("slot") int slot);
}
