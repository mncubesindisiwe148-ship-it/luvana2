package com.luvana.model;

import java.io.Serializable;
import java.util.Objects;
import java.util.UUID;

/** Primary key of a photo: the owner plus the slot (0-3). */
public class PhotoId implements Serializable {

    private UUID userId;
    private int slot;

    public PhotoId() {
    }

    public PhotoId(UUID userId, int slot) {
        this.userId = userId;
        this.slot = slot;
    }

    @Override
    public boolean equals(Object o) {
        if (this == o) {
            return true;
        }
        if (!(o instanceof PhotoId other)) {
            return false;
        }
        return slot == other.slot && Objects.equals(userId, other.userId);
    }

    @Override
    public int hashCode() {
        return Objects.hash(userId, slot);
    }
}
