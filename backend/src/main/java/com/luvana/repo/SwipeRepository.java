package com.luvana.repo;

import com.luvana.model.Swipe;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SwipeRepository extends JpaRepository<Swipe, UUID> {

    Optional<Swipe> findByFromUserIdAndToUserId(UUID fromUserId, UUID toUserId);

    boolean existsByFromUserIdAndToUserIdAndLikedTrue(UUID fromUserId, UUID toUserId);
}
