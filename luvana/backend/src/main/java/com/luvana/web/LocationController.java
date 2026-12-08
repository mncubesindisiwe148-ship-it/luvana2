package com.luvana.web;

import com.luvana.dto.Dtos.LocationResponse;
import com.luvana.service.LocationService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class LocationController {

    private final LocationService locations;

    public LocationController(LocationService locations) {
        this.locations = locations;
    }

    /** Signed-in users only (everything under /api except /api/auth requires a token). */
    @GetMapping("/api/location/reverse")
    public LocationResponse reverse(@RequestParam double lat, @RequestParam double lon) {
        return new LocationResponse(locations.cityFor(lat, lon));
    }
}
