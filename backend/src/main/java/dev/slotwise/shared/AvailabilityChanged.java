package dev.slotwise.shared;

/** Published after anything that can change a business's free slots, so open pages refresh. */
public record AvailabilityChanged(String slug) {}
