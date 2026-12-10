package com.luvana.web;

import com.luvana.dto.Dtos.LocationResponse;
import com.luvana.service.LocationService;
import com.luvana.service.ProfileService;
import java.util.UUID;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class LocationController {

    private final LocationService locations;
    private final ProfileService profiles;

    public LocationController(LocationService locations, ProfileService profiles) {
        this.locations = locations;
        this.profiles = profiles;
    }

    /** Signed-in users only (everything under /api except /api/auth requires a token). */
    @GetMapping("/api/location/reverse")
    public LocationResponse reverse(@AuthenticationPrincipal UUID userId, @RequestParam double lat,
                                    @RequestParam double lon) {
        String city = locations.cityFor(lat, lon);
        profiles.saveLocation(userId, lat, lon);
        return new LocationResponse(city);
    }
}
