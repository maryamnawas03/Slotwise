package dev.slotwise.auth;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.UUID;

/** Request and response bodies for /auth, matching the frontend contract. */
final class AuthApi {

    private AuthApi() {}

    static final String EMAIL = "Enter an email address like name@example.com";
    /** Bean Validation's @Email allows "a@b"; the frontend wants a dot in the domain. */
    static final String EMAIL_PATTERN = "^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$";

    record LoginInput(
            @NotBlank(message = EMAIL) @Email(regexp = EMAIL_PATTERN, message = EMAIL) String email,
            @NotBlank(message = "Enter your password") String password) {}

    /** Owners also send businessName and timeZone; customers leave them out. */
    record SignupInput(
            @NotBlank(message = "Enter your name") @Size(max = 80, message = "Keep this under 80 characters")
                    String name,
            @NotBlank(message = EMAIL) @Email(regexp = EMAIL_PATTERN, message = EMAIL) String email,
            @NotNull(message = "Use at least 8 characters") @Size(min = 8, message = "Use at least 8 characters")
                    String password,
            @NotNull(message = "Choose owner or customer") Role role,
            @Size(max = 80, message = "Keep this under 80 characters") String businessName,
            String timeZone) {}

    record UserView(UUID id, String name, String email, Role role, UUID businessId, UUID staffId) {

        static UserView of(User user) {
            return new UserView(
                    user.getId(),
                    user.getName(),
                    user.getEmail(),
                    user.getRole(),
                    user.getBusinessId(),
                    user.getStaffId());
        }
    }

    record Session(String token, UserView user) {}
}
