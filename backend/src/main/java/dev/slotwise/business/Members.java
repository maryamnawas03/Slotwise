package dev.slotwise.business;

import dev.slotwise.auth.CurrentUser;
import dev.slotwise.auth.Role;
import dev.slotwise.auth.User;
import dev.slotwise.shared.ProblemException;
import java.util.Arrays;
import org.springframework.stereotype.Component;

/**
 * Finds the caller's own business. Every business query starts here, so one tenant can never
 * read or change another tenant's rows.
 */
@Component
public class Members {

    public record Member(User user, Business business) {

        public boolean isOwner() {
            return user.getRole() == Role.OWNER;
        }

        /** Owners manage everyone; staff only themselves. */
        public boolean canManage(java.util.UUID staffId) {
            return isOwner() || staffId.equals(user.getStaffId());
        }
    }

    private final CurrentUser currentUser;
    private final BusinessRepository businesses;

    Members(CurrentUser currentUser, BusinessRepository businesses) {
        this.currentUser = currentUser;
        this.businesses = businesses;
    }

    public Member require(Role... roles) {
        User user = currentUser.require();
        if (user.getBusinessId() == null || !Arrays.asList(roles).contains(user.getRole())) {
            throw ProblemException.forbidden();
        }
        Business business =
                businesses.findById(user.getBusinessId()).orElseThrow(ProblemException::forbidden);
        return new Member(user, business);
    }
}
