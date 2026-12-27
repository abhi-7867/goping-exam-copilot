package in.goping.auth.web;

import in.goping.auth.dto.AuthDtos.ChangePasswordRequest;
import in.goping.auth.dto.AuthDtos.MessageResponse;
import in.goping.auth.dto.AuthDtos.ProfileUpdateRequest;
import in.goping.auth.dto.AuthDtos.StudentProfileDto;
import in.goping.auth.service.AuthService;
import in.goping.auth.service.ProfileService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/profile")
public class ProfileController {

    private final ProfileService profileService;
    private final AuthService authService;

    public ProfileController(ProfileService profileService, AuthService authService) {
        this.profileService = profileService;
        this.authService = authService;
    }

    @GetMapping
    public StudentProfileDto getProfile(
            @RequestHeader(value = "X-User-Id", required = false) String userIdHeader
    ) {
        return profileService.getProfile(parseUserId(userIdHeader));
    }

    @PutMapping
    public StudentProfileDto updateProfile(
            @RequestHeader(value = "X-User-Id", required = false) String userIdHeader,
            @Valid @RequestBody ProfileUpdateRequest request
    ) {
        return profileService.updateProfile(parseUserId(userIdHeader), request);
    }

    @PutMapping("/password")
    public MessageResponse changePassword(
            @RequestHeader(value = "X-User-Id", required = false) String userIdHeader,
            @Valid @RequestBody ChangePasswordRequest request
    ) {
        authService.changePassword(parseUserId(userIdHeader), request);
        return MessageResponse.of("Password updated successfully. Please sign in again on other devices.");
    }

    private UUID parseUserId(String userIdHeader) {
        if (userIdHeader == null || userIdHeader.isBlank()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Missing verified user identity header.");
        }
        try {
            return UUID.fromString(userIdHeader);
        } catch (IllegalArgumentException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid X-User-Id format.");
        }
    }
}
