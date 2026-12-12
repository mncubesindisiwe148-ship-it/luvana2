package com.luvana.repo;

import com.luvana.model.Gender;
import com.luvana.model.Interest;
import com.luvana.model.User;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface UserRepository extends JpaRepository<User, UUID> {

    Optional<User> findByEmailIgnoreCase(String email);

    @Query("""
            select u from User u
            where u.id <> :me
              and u.profileComplete = true
              and u.gender in :genders
              and u.interestedIn in :interests
              and u.id not in (select s.toUserId from Swipe s where s.fromUserId = :me)
            order by u.createdAt desc
            """)
    List<User> discover(@Param("me") UUID me,
                        @Param("genders") Collection<Gender> genders,
                        @Param("interests") Collection<Interest> interests,
                        Pageable page);

    /** People who switched Surprise me on and are a fit for {@code me} who I have never swiped on or been swiped by. */
    @Query("""
            select u from User u
            where u.id <> :me
              and u.profileComplete = true
              and u.surpriseOptIn = true
              and u.gender in :genders
              and u.interestedIn in :interests
              and u.id not in (select s.toUserId from Swipe s where s.fromUserId = :me)
              and u.id not in (select s.fromUserId from Swipe s where s.toUserId = :me)
            order by u.createdAt desc
            """)
    List<User> surpriseCandidates(@Param("me") UUID me,
                                  @Param("genders") Collection<Gender> genders,
                                  @Param("interests") Collection<Interest> interests,
                                  Pageable page);

    @Query("""
            select u from User u
            where u.id in (select s.toUserId from Swipe s where s.fromUserId = :me and s.liked = true)
              and u.id in (select s.fromUserId from Swipe s where s.toUserId = :me and s.liked = true)
            order by u.firstName
            """)
    List<User> matches(@Param("me") UUID me);
}
