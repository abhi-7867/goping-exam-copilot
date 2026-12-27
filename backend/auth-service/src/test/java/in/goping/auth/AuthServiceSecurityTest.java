package in.goping.auth;

import in.goping.auth.domain.*;
import in.goping.auth.dto.AuthDtos.*;
import in.goping.auth.repo.*;
import in.goping.auth.security.JwtService;
import in.goping.auth.service.AuthEmailService;
import in.goping.auth.service.AuthRateLimiter;
import in.goping.auth.service.AuthService;
import in.goping.auth.service.ProfileService;
import in.goping.auth.web.AdminUserController;
import in.goping.auth.web.ProfileController;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class AuthServiceSecurityTest {

    private UserRepository userRepo;
    private UserProfileRepository profileRepo;
    private RefreshTokenRepository refreshRepo;
    private RoleRepository roleRepo;
    private PasswordResetTokenRepository resetRepo;
    private EmailVerificationTokenRepository verifyRepo;
    private StringRedisTemplate redisTemplate;
    private ValueOperations<String, String> valueOps;
    private AuthEmailService emailService;
    private PasswordEncoder encoder;
    private JwtService jwtService;
    private AuthRateLimiter rateLimiter;
    private AuthService authService;

    @SuppressWarnings("unchecked")
    @BeforeEach
    void setUp() {
        userRepo = mock(UserRepository.class);
        profileRepo = mock(UserProfileRepository.class);
        refreshRepo = mock(RefreshTokenRepository.class);
        roleRepo = mock(RoleRepository.class);
        resetRepo = mock(PasswordResetTokenRepository.class);
        verifyRepo = mock(EmailVerificationTokenRepository.class);
        redisTemplate = mock(StringRedisTemplate.class);
        valueOps = mock(ValueOperations.class);
        emailService = mock(AuthEmailService.class);
        when(redisTemplate.opsForValue()).thenReturn(valueOps);

        encoder = new BCryptPasswordEncoder(4); // fast BCrypt for unit tests (prod uses 12)
        jwtService = new JwtService(
                "unit-test-secret-key-must-be-at-least-32-bytes-long!!",
                "https://auth.goping.local",
                900
        );
        rateLimiter = new AuthRateLimiter(redisTemplate, 3, 300, 3, 900);

        authService = new AuthService(
                userRepo, profileRepo, refreshRepo, roleRepo,
                resetRepo, verifyRepo, encoder, jwtService,
                redisTemplate, emailService, rateLimiter,
                14, 30, 15, 24
        );
    }

    @Test
    @DisplayName("Successful signup hashes password with BCrypt, assigns role, and sends hashed email verification token")
    void shouldRegisterUserSecurely() {
        when(userRepo.existsByEmailIgnoreCase("aarav@example.com")).thenReturn(false);
        RoleEntity studentRole = new RoleEntity(UUID.randomUUID(), "STUDENT", "Student");
        when(roleRepo.findByName("STUDENT")).thenReturn(Optional.of(studentRole));

        RegisterRequest req = new RegisterRequest(
                "Aarav Verma", "Aarav@Example.com", "+919876543210",
                "StrongPass#2026", "StrongPass#2026", UserRole.STUDENT
        );

        var result = authService.register(req);

        ArgumentCaptor<UserEntity> userCaptor = ArgumentCaptor.forClass(UserEntity.class);
        verify(userRepo).save(userCaptor.capture());
        UserEntity saved = userCaptor.getValue();

        assertThat(saved.getEmail()).isEqualTo("aarav@example.com");
        assertThat(saved.getPasswordHash()).isNotEqualTo("StrongPass#2026");
        assertThat(encoder.matches("StrongPass#2026", saved.getPasswordHash())).isTrue();
        assertThat(saved.isEmailVerified()).isFalse();

        verify(roleRepo).assignRoleToUser(saved.getId(), studentRole.getId());
        verify(emailService).sendEmailVerification(eq("aarav@example.com"), eq("Aarav Verma"), anyString());
        assertThat(result.body().accessToken()).isNotBlank();
    }

    @Test
    @DisplayName("Rejects duplicate email registration with 409 CONFLICT")
    void shouldRejectDuplicateEmail() {
        when(userRepo.existsByEmailIgnoreCase("dup@example.com")).thenReturn(true);
        RegisterRequest req = new RegisterRequest(
                "Dup", "dup@example.com", null, "StrongPass#1", "StrongPass#1", UserRole.USER
        );
        assertThatThrownBy(() -> authService.register(req))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.CONFLICT));
    }

    @Test
    @DisplayName("Rejects self-registration as ADMIN with 403 FORBIDDEN")
    void shouldBlockAdminSelfRegistration() {
        RegisterRequest req = new RegisterRequest(
                "Hack", "hack@example.com", null, "StrongPass#1", "StrongPass#1", UserRole.ADMIN
        );
        assertThatThrownBy(() -> authService.register(req))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.FORBIDDEN));
    }

    @Test
    @DisplayName("Login succeeds with rememberMe=true and returns 30-day cookie; wrong password returns 401")
    void shouldHandleLoginCorrectAndIncorrect() {
        UserEntity user = new UserEntity(
                UUID.randomUUID(), "u@example.com", null,
                encoder.encode("Correct#99"), "User One", UserRole.STUDENT
        );
        when(userRepo.findByEmailIgnoreCase("u@example.com")).thenReturn(Optional.of(user));
        when(valueOps.increment(anyString())).thenReturn(1L);

        var ok = authService.login(new LoginRequest("u@example.com", "Correct#99", true), "1.2.3.4");
        assertThat(ok.cookieMaxAge()).isEqualTo(Duration.ofDays(30));

        assertThatThrownBy(() -> authService.login(
                new LoginRequest("u@example.com", "Wrong#99", false), "1.2.3.4"))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.UNAUTHORIZED));
    }

    @Test
    @DisplayName("Rate limiter blocks brute-force login attempts with 429 TOO_MANY_REQUESTS")
    void shouldRateLimitLoginBruteForce() {
        when(valueOps.increment(anyString())).thenReturn(4L);
        assertThatThrownBy(() -> rateLimiter.checkLoginAllowed("1.2.3.4:u@example.com"))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.TOO_MANY_REQUESTS));
    }

    @Test
    @DisplayName("Forgot password invalidates prior reset tokens, hashes new token, and stays silent for unknown email")
    void shouldHandleForgotPasswordSafely() {
        when(valueOps.increment(anyString())).thenReturn(1L);
        when(userRepo.findByEmailIgnoreCase("missing@example.com")).thenReturn(Optional.empty());

        authService.requestPasswordReset("missing@example.com", "1.2.3.4");
        verify(emailService, never()).sendPasswordReset(anyString(), anyString(), anyString(), anyLong());

        UserEntity user = new UserEntity(
                UUID.randomUUID(), "alice@example.com", null,
                encoder.encode("OldPass#1"), "Alice", UserRole.USER
        );
        when(userRepo.findByEmailIgnoreCase("alice@example.com")).thenReturn(Optional.of(user));

        authService.requestPasswordReset("alice@example.com", "1.2.3.4");

        verify(resetRepo).invalidateAllActiveForUser(eq(user.getId()), any(Instant.class));
        ArgumentCaptor<String> rawTokenCap = ArgumentCaptor.forClass(String.class);
        verify(emailService).sendPasswordReset(eq("alice@example.com"), eq("Alice"), rawTokenCap.capture(), eq(15L));
        verify(resetRepo).save(argThat(saved -> !saved.getTokenHash().equals(rawTokenCap.getValue())));
    }

    @Test
    @DisplayName("Rejects expired and reused password reset tokens")
    void shouldRejectExpiredAndReusedResetTokens() {
        UUID uid = UUID.randomUUID();
        PasswordResetTokenEntity expired = new PasswordResetTokenEntity(
                UUID.randomUUID(), uid, anyHash("expired-tok"), Instant.now().minusSeconds(60)
        );
        when(resetRepo.findByTokenHash(expired.getTokenHash())).thenReturn(Optional.of(expired));

        assertThatThrownBy(() -> authService.resetPassword(
                new ResetPasswordRequest("expired-tok", "NewPass#123", "NewPass#123")))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("expired");

        PasswordResetTokenEntity used = new PasswordResetTokenEntity(
                UUID.randomUUID(), uid, anyHash("used-tok"), Instant.now().plusSeconds(600)
        );
        used.markUsed();
        when(resetRepo.findByTokenHash(used.getTokenHash())).thenReturn(Optional.of(used));

        assertThatThrownBy(() -> authService.resetPassword(
                new ResetPasswordRequest("used-tok", "NewPass#123", "NewPass#123")))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("already been used");
    }

    @Test
    @DisplayName("Reset password updates BCrypt hash, marks token used, and revokes all refresh sessions")
    void shouldResetPasswordAndRevokeAllSessions() {
        UserEntity user = new UserEntity(
                UUID.randomUUID(), "bob@example.com", null,
                encoder.encode("OldPass#1"), "Bob", UserRole.USER
        );
        PasswordResetTokenEntity token = new PasswordResetTokenEntity(
                UUID.randomUUID(), user.getId(), anyHash("good-tok"), Instant.now().plusSeconds(600)
        );
        when(resetRepo.findByTokenHash(token.getTokenHash())).thenReturn(Optional.of(token));
        when(userRepo.findById(user.getId())).thenReturn(Optional.of(user));

        authService.resetPassword(new ResetPasswordRequest("good-tok", "NewPass#999", "NewPass#999"));

        assertThat(encoder.matches("NewPass#999", user.getPasswordHash())).isTrue();
        assertThat(token.isUsed()).isTrue();
        verify(resetRepo).invalidateAllActiveForUser(eq(user.getId()), any(Instant.class));
        verify(refreshRepo).revokeAllForUser(eq(user.getId()), any(Instant.class));
    }

    @Test
    @DisplayName("Logout revokes refresh token family and blacklists JWT jti in Redis")
    void shouldBlacklistJwtOnLogout() {
        UserEntity user = new UserEntity(
                UUID.randomUUID(), "carol@example.com", null,
                encoder.encode("Carol#123"), "Carol", UserRole.USER
        );
        var issued = jwtService.issueAccessToken(user);
        RefreshTokenEntity refresh = new RefreshTokenEntity(
                UUID.randomUUID(), user.getId(), anyHash("raw-refresh"),
                UUID.randomUUID(), Instant.now().plus(Duration.ofDays(1)), false
        );
        when(refreshRepo.findByTokenHash(refresh.getTokenHash())).thenReturn(Optional.of(refresh));

        authService.logout("raw-refresh", "Bearer " + issued.token());

        verify(refreshRepo).revokeFamily(eq(refresh.getFamilyId()), any(Instant.class));
        verify(valueOps).set(eq("jwt:blacklist:" + issued.jti()), eq("revoked"), any(Duration.class));
    }

    @Test
    @DisplayName("RBAC: USER denied ADMIN endpoint (403); unauthenticated denied (401); ADMIN allowed")
    void shouldEnforceAdminAndProfileAuthorization() {
        AdminUserController adminCtrl = new AdminUserController(userRepo);
        when(userRepo.findAll()).thenReturn(List.of());

        assertThatThrownBy(() -> adminCtrl.listUsers(null, null))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.UNAUTHORIZED));

        assertThatThrownBy(() -> adminCtrl.listUsers(UUID.randomUUID().toString(), "USER"))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.FORBIDDEN));

        assertThat(adminCtrl.listUsers(UUID.randomUUID().toString(), "ADMIN")).isEmpty();

        ProfileController profileCtrl = new ProfileController(mock(ProfileService.class), authService);
        assertThatThrownBy(() -> profileCtrl.getProfile(null))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.UNAUTHORIZED));
    }

    private static String anyHash(String raw) {
        try {
            var md = java.security.MessageDigest.getInstance("SHA-256");
            return java.util.HexFormat.of().formatHex(md.digest(raw.getBytes(java.nio.charset.StandardCharsets.UTF_8)));
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }
}
