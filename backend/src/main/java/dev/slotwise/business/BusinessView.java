package dev.slotwise.business;

import java.util.UUID;

/** The business as the API shows it: businessSchema in the frontend contract. */
public record BusinessView(
        UUID id,
        String slug,
        String name,
        String tagline,
        String address,
        String phone,
        String timeZone,
        String currency,
        int slotStepMin,
        int cancellationNoticeHours) {

    public static BusinessView of(Business business) {
        return new BusinessView(
                business.getId(),
                business.getSlug(),
                business.getName(),
                business.getTagline(),
                business.getAddress(),
                business.getPhone(),
                business.getTimeZone(),
                business.getCurrency(),
                business.getSlotStepMin(),
                business.getCancellationNoticeHours());
    }
}
