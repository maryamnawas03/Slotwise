package dev.slotwise.auth;

import dev.slotwise.shared.ProblemException;
import java.util.Optional;
import java.util.UUID;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Component;

/** The signed-in account for this request, read fresh from the database. */
@Component
public class CurrentUser {

    private final UserRepository users;

    CurrentUser(UserRepository users) {
        this.users = users;
    }

    /** Empty for guests, such as customers following a manage link. */
    public Optional<User> find() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (!(authentication instanceof JwtAuthenticationToken token)) {
            return Optional.empty();
        }
        // A valid token for an account that no longer exists counts as signed out.
        return Optional.of(users.findById(UUID.fromString(token.getName()))
                .orElseThrow(ProblemException::unauthenticated));
    }

    public User require() {
        return find().orElseThrow(ProblemException::unauthenticated);
    }
}
