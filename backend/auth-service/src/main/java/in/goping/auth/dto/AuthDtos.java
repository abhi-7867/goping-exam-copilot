package in.goping.auth.dto;

import in.goping.auth.domain.UserRole;
import jakarta.validation.constraints.*;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public final class AuthDtos {

    private AuthDtos() {
    }

    public record RegisterRequest(
            @NotBlank @Size(min = 2, max = 120) String name,
            @NotBlank @Email @Size(max = 180) String email,
            @Pattern(regexp = "^$|^[+]?[0-9\\s-]{10,15}$", message = "Enter a valid 10-digit mobile number")
            String mobileNumber,
            @NotBlank @Size(min = 8, max = 72) String password,
            @NotBlank String confirmPassword,
            @NotNull UserRole role
    ) {
    }

    public record LoginRequest(
            @NotBlank @Email String email,
            @NotBlank String password,
            Boolean rememberMe
    ) {
    }

    public record ForgotPasswordRequest(
            @NotBlank @Email String email
    ) {
    }

    public record ResetPasswordRequest(
            @NotBlank String token,
            @NotBlank @Size(min = 8, max = 72) String newPassword,
            @NotBlank String confirmPassword
    ) {
    }

    public record VerifyEmailRequest(
            @NotBlank String token
    ) {
    }

    public record ChangePasswordRequest(
            @NotBlank String currentPassword,
            @NotBlank @Size(min = 8, max = 72) String newPassword,
            @NotBlank String confirmPassword
    ) {
    }

    public record MessageResponse(
            String message,
            Instant timestamp
    ) {
        public static MessageResponse of(String message) {
            return new MessageResponse(message, Instant.now());
        }
    }

    public record AuthUserDto(
            String id,
            String email,
            String name,
            String mobileNumber,
            UserRole role,
            boolean emailVerified
    ) {
    }

    public record AuthTokenResponse(
            String accessToken,
            long expiresInSeconds,
            AuthUserDto user
    ) {
    }

    public record StudentProfileDto(
            String userId,
            String fullName,
            String email,
            String mobileNumber,
            UserRole role,
            boolean emailVerified,
            LocalDate dob,
            String category,
            String highestDegree,
            String domicileState,
            List<String> channels,
            Instant updatedAt
    ) {
    }

    public record ProfileUpdateRequest(
            @NotBlank @Size(min = 2, max = 120) String fullName,
            @Pattern(regexp = "^$|^[+]?[0-9\\s-]{10,15}$", message = "Enter a valid mobile number")
            String mobileNumber,
            LocalDate dob,
            @NotBlank @Pattern(regexp = "GEN|OBC|SC|ST|EWS") String category,
            @NotBlank @Size(max = 64) String highestDegree,
            @NotBlank @Size(max = 64) String domicileState,
            @NotNull List<@Pattern(regexp = "WEB_PUSH|EMAIL|TELEGRAM") String> channels
    ) {
    }

    public record AdminUserSummaryDto(
            String id,
            String fullName,
            String email,
            String mobileNumber,
            UserRole role,
            boolean emailVerified,
            boolean enabled,
            Instant createdAt
    ) {
    }

    public record ApiErrorResponse(
            String code,
            String message,
            Instant timestamp
    ) {
        public static ApiErrorResponse of(String code, String message) {
            return new ApiErrorResponse(code, message, Instant.now());
        }
    }
}
