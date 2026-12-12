package com.luvana.web;

import com.luvana.dto.Dtos.ReportRequest;
import com.luvana.service.ReportService;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class ReportController {

    private final ReportService reports;

    public ReportController(ReportService reports) {
        this.reports = reports;
    }

    @PostMapping("/api/matches/{otherId}/report")
    public ResponseEntity<Void> report(@AuthenticationPrincipal UUID userId, @PathVariable UUID otherId,
                                       @Valid @RequestBody ReportRequest request) {
        reports.report(userId, otherId, request.reason());
        return ResponseEntity.noContent().build();
    }
}
