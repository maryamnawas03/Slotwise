package dev.slotwise.auth;

import dev.slotwise.auth.AuthApi.LoginInput;
import dev.slotwise.auth.AuthApi.Session;
import dev.slotwise.auth.AuthApi.SignupInput;
import dev.slotwise.auth.AuthApi.UserView;
import dev.slotwise.business.Business;
import dev.slotwise.business.BusinessRepository;
import dev.slotwise.shared.ProblemException;
import java.text.Normalizer;
import java.time.DateTimeException;
import java.time.ZoneId;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class AuthService {

    private static final Map<String, String> CURRENCY_BY_ZONE = Map.of(
            "Asia/Colombo", "LKR",
            "Asia/Kolkata", "INR",
            "Asia/Dubai", "AED",
            "Asia/Singapore", "SGD",
            "Australia/Sydney", "AUD",
            "Europe/London", "GBP");

    private final UserRepository users;
    private final BusinessRepository businesses;
    private final PasswordEncoder passwords;
    private final TokenService tokens;
    /** Compared against when the email is unknown, so a miss takes as long as a wrong password. */
    private final String dummyHash;

    AuthService(
            UserRepository users, BusinessRepository businesses, PasswordEncoder passwords, TokenService tokens) {
        this.users = users;
        this.businesses = businesses;
        this.passwords = passwords;
        this.tokens = tokens;
        this.dummyHash = passwords.encode(UUID.randomUUID().toString());
    }

    @Transactional(readOnly = true)
    Session login(LoginInput input) {
        var user = users.findByEmail(normalizeEmail(input.email()));
        boolean matches = passwords.matches(
                input.password(), user.map(User::getPasswordHash).orElse(dummyHash));
        if (user.isEmpty() || !matches) {
            throw new ProblemException(
                    "invalid-credentials",
                    HttpStatus.UNAUTHORIZED,
                    "Login failed",
                    "That email and password don’t match. Check both and try again.");
        }
        return startSession(user.get());
    }

    @Transactional
    Session signup(SignupInput input) {
        String email = normalizeEmail(input.email());
        if (input.role() == Role.STAFF) {
            throw ProblemException.invalid("Staff accounts are added by the business owner.");
        }
        if (users.existsByEmail(email)) {
            throw emailTaken();
        }
        UUID businessId = null;
        if (input.role() == Role.OWNER) {
            String businessName = input.businessName() == null ? "" : input.businessName().trim();
            if (businessName.isEmpty()) {
                throw ProblemException.invalid("Enter your business name");
            }
            String timeZone = validZone(input.timeZone());
            Business business = new Business(
                    uniqueSlug(businessName), businessName, timeZone, currencyFor(timeZone));
            businessId = businesses.save(business).getId();
        }
        try {
            User user = users.saveAndFlush(new User(
                    email, input.name().trim(), passwords.encode(input.password()), input.role(), businessId, null));
            return startSession(user);
        } catch (DataIntegrityViolationException raced) {
            throw emailTaken();
        }
    }

    private Session startSession(User user) {
        return new Session(tokens.issue(user), UserView.of(user));
    }

    private static ProblemException emailTaken() {
        return new ProblemException(
                "email-taken",
                HttpStatus.CONFLICT,
                "Email in use",
                "An account with this email already exists. Log in instead.");
    }

    private static String normalizeEmail(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }

    static String validZone(String timeZone) {
        try {
            return ZoneId.of(timeZone == null ? "" : timeZone).getId();
        } catch (DateTimeException invalid) {
            throw ProblemException.invalid("Choose a time zone");
        }
    }

    static String currencyFor(String timeZone) {
        return CURRENCY_BY_ZONE.getOrDefault(timeZone, timeZone.startsWith("Europe/") ? "EUR" : "USD");
    }

    private String uniqueSlug(String name) {
        String base = Normalizer.normalize(name, Normalizer.Form.NFKD)
                .toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("^-|-$", "");
        if (base.length() > 50) {
            base = base.substring(0, 50).replaceAll("-$", "");
        }
        if (base.isEmpty()) {
            base = "business";
        }
        String slug = base;
        for (int n = 2; businesses.existsBySlug(slug); n++) {
            slug = base + "-" + n;
        }
        return slug;
    }
}
