package dev.slotwise.auth;

import dev.slotwise.auth.AuthApi.LoginInput;
import dev.slotwise.auth.AuthApi.Session;
import dev.slotwise.auth.AuthApi.SignupInput;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/auth")
class AuthController {

    private final AuthService auth;

    AuthController(AuthService auth) {
        this.auth = auth;
    }

    @PostMapping("/login")
    Session login(@Valid @RequestBody LoginInput input) {
        return auth.login(input);
    }

    @PostMapping("/signup")
    @ResponseStatus(HttpStatus.CREATED)
    Session signup(@Valid @RequestBody SignupInput input) {
        return auth.signup(input);
    }
}
