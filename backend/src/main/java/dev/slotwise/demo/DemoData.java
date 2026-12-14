package dev.slotwise.demo;

import dev.slotwise.auth.Role;
import dev.slotwise.auth.User;
import dev.slotwise.auth.UserRepository;
import dev.slotwise.business.Business;
import dev.slotwise.business.BusinessRepository;
import dev.slotwise.business.Service;
import dev.slotwise.business.ServiceRepository;
import dev.slotwise.business.Staff;
import dev.slotwise.business.StaffRepository;
import dev.slotwise.business.WorkingWindow;
import java.math.BigDecimal;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnBooleanProperty;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * The demo salon and the three logins the frontend's login page offers. Off unless
 * DEMO_DATA=true, and it never touches a database that already has the salon.
 */
@Component
@ConditionalOnBooleanProperty("slotwise.demo.enabled")
class DemoData implements ApplicationRunner {

    static final String SLUG = "cinnamon-salon";
    static final String PASSWORD = "slotwise-demo";

    private static final Logger log = LoggerFactory.getLogger(DemoData.class);

    private final BusinessRepository businesses;
    private final ServiceRepository services;
    private final StaffRepository staff;
    private final UserRepository users;
    private final PasswordEncoder passwords;

    DemoData(
            BusinessRepository businesses,
            ServiceRepository services,
            StaffRepository staff,
            UserRepository users,
            PasswordEncoder passwords) {
        this.businesses = businesses;
        this.services = services;
        this.staff = staff;
        this.users = users;
        this.passwords = passwords;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments arguments) {
        if (businesses.existsBySlug(SLUG)) {
            return;
        }
        Business salon = new Business(SLUG, "Cinnamon Salon", "Asia/Colombo", "LKR");
        salon.update(
                "Cinnamon Salon",
                "Cuts, colour and grooming in the heart of Colombo 7",
                "24 Ward Place, Colombo 7",
                "011 555 0142",
                "Asia/Colombo",
                "LKR",
                3);
        businesses.save(salon);

        Service cut = service(salon, "Haircut", "Consultation, wash, cut and finish", 45, 3500);
        Service beard = service(salon, "Beard trim", "Shape, trim and hot towel", 30, 1800);
        Service blowDry = service(salon, "Blow-dry and style", "Wash, blow-dry and styling", 60, 4000);
        Service colour = service(salon, "Full colour", "Single-shade colour with gloss and blow-dry", 120, 12500);

        Staff nimal = person(salon, "Nimal Perera", "Senior stylist", Set.of(cut, beard, blowDry),
                week(List.of(2, 3, 4, 5, 6), "09:00", "13:00", "14:00", "18:00"));
        person(salon, "Amaya de Silva", "Colourist", Set.of(cut, blowDry, colour),
                week(List.of(1, 3, 4, 5, 6), "10:00", "13:30", "14:30", "18:30"));
        person(salon, "Dilan Wickramasinghe", "Barber", Set.of(cut, beard),
                week(List.of(1, 4, 5, 6, 7), "11:00", "15:00", "16:00", "20:00"));

        String hash = passwords.encode(PASSWORD);
        users.save(new User("owner@slotwise.example", "Ruwani Jayasuriya", hash, Role.OWNER, salon.getId(), null));
        users.save(new User("nimal@slotwise.example", "Nimal Perera", hash, Role.STAFF, salon.getId(), nimal.getId()));
        users.save(new User("sanduni@slotwise.example", "Sanduni Fernando", hash, Role.CUSTOMER, null, null));
        log.info("Added the demo salon at /b/{} with three demo logins", SLUG);
    }

    private Service service(Business salon, String name, String description, int minutes, int price) {
        Service service = new Service(salon.getId());
        service.update(name, description, minutes, BigDecimal.valueOf(price));
        return services.save(service);
    }

    private Staff person(Business salon, String name, String title, Set<Service> offers, List<WorkingWindow> hours) {
        Staff member = new Staff(salon.getId());
        member.update(name, title, offers.stream().map(Service::getId).collect(java.util.stream.Collectors.toSet()));
        member.setHours(hours);
        return staff.save(member);
    }

    /** Two shifts with a break, on the given ISO weekdays. */
    private static List<WorkingWindow> week(List<Integer> weekdays, String... times) {
        List<WorkingWindow> windows = new ArrayList<>();
        for (int weekday : weekdays) {
            windows.add(new WorkingWindow(weekday, LocalTime.parse(times[0]), LocalTime.parse(times[1])));
            windows.add(new WorkingWindow(weekday, LocalTime.parse(times[2]), LocalTime.parse(times[3])));
        }
        return windows;
    }
}
