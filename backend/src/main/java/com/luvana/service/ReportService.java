package com.luvana.service;

import com.luvana.model.Report;
import com.luvana.model.User;
import com.luvana.repo.ReportRepository;
import com.luvana.repo.UserRepository;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Reporting a match: the report is saved, the owner is emailed, and the match is removed (so it works as a block). */
@Service
public class ReportService {

    static final Set<String> REASONS = Set.of("PHOTO", "HARASSMENT", "FAKE", "SPAM", "UNDERAGE", "OTHER");

    private final ReportRepository reports;
    private final UserRepository users;
    private final SocialService social;
    private final EmailService email;

    public ReportService(ReportRepository reports, UserRepository users, SocialService social, EmailService email) {
        this.reports = reports;
        this.users = users;
        this.social = social;
        this.email = email;
    }

    @Transactional
    public void report(UUID meId, UUID otherId, String reason) {
        if (!REASONS.contains(reason)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "BAD_REASON", "Choose one of the reasons.");
        }
        User other = users.findById(otherId).orElseThrow(() ->
                new ApiException(HttpStatus.NOT_FOUND, "NO_USER", "That profile isn't available."));
        social.removeMatch(meId, otherId); // also proves they are matched; undone if it fails
        reports.save(new Report(meId, otherId, reason));
        email.notifyOwnerReport(other.getFirstName(), other.getEmail(), reason);
    }
}
