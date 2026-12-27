package in.goping.auth.web;

import in.goping.auth.dto.AuthDtos.AdminUserSummaryDto;
import in.goping.auth.repo.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

/**
 * Admin-only user directory enforcing backend RBAC independently of the API gateway and frontend.
 */
@RestController
@RequestMapping("/api/v1/admin/users")
public class AdminUserController {

    private final UserRepository userRepository;

    public AdminUserController(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @GetMapping
    public List<AdminUserSummaryDto> listUsers(
            @RequestHeader(value = "X-User-Id", required = false) String userId,
            @RequestHeader(value = "X-User-Role", required = false) String role
    ) {
        if (userId == null || userId.isBlank()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authentication required.");
        }
        if (!"ADMIN".equals(role)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "ADMIN role required.");
        }
        return userRepository.findAll().stream()
                .map(u -> new AdminUserSummaryDto(
                        u.getId().toString(),
                        u.getFullName(),
                        u.getEmail(),
                        u.getMobileNumber(),
                        u.getRole(),
                        u.isEmailVerified(),
                        u.isEnabled(),
                        u.getCreatedAt()
                ))
                .toList();
    }
}
