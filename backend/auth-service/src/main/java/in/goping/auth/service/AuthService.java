package in.goping.auth.service;

import in.goping.auth.domain.*;
import in.goping.auth.dto.AuthDtos.*;
import in.goping.auth.repo.*;
import in.goping.auth.security.JwtService;
import io.jsonwebtoken.Claims;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.UUID;

@Service
public class AuthService {

    private static final String BLACKLIST_KEY_PREFIX = "jwt:blacklist:";
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private final UserRepository userRepository;
    private final UserProfileRepository profileRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final RoleRepository roleRepository;
    private final PasswordResetTokenRepository resetTokenRepository;
    private final EmailVerificationTokenRepository verifyTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final StringRedisTemplate redisTemplate;
    private final AuthEmailService emailService;
    private final AuthRateLimiter rateLimiter;
    private final long refreshTtlDays;
    private final long rememberMeTtlDays;
    private final long resetTtlMinutes;
    private final long verifyEmailTtlHours;

    public AuthService(
            UserRepository userRepository,
            UserProfileRepository profileRepository,
            RefreshTokenRepository refreshTokenRepository,
            RoleRepository roleRepository,
            PasswordResetTokenRepository resetTokenRepository,
            EmailVerificationTokenRepository verifyTokenRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            StringRedisTemplate redisTemplate,
            AuthEmailService emailService,
            AuthRateLimiter rateLimiter,
            @Value("${security.jwt.refresh-ttl-days:14}") long refreshTtlDays,
            @Value("${security.jwt.remember-me-ttl-days:30}") long rememberMeTtlDays,
            @Value("${security.tokens.reset-ttl-minutes:15}") long resetTtlMinutes,
            @Value("${security.tokens.verify-email-ttl-hours:24}") long verifyEmailTtlHours
    ) {
        this.userRepository = userRepository;
        this.profileRepository = profileRepository;
        this.refreshTokenRepository = refreshTokenRepository;
        this.roleRepository = roleRepository;
        this.resetTokenRepository = resetTokenRepository;
        this.verifyTokenRepository = verifyTokenRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.redisTemplate = redisTemplate;
        this.emailService = emailService;
        this.rateLimiter = rateLimiter;
        this.refreshTtlDays = refreshTtlDays;
        this.rememberMeTtlDays = rememberMeTtlDays;
        this.resetTtlMinutes = resetTtlMinutes;
        this.verifyEmailTtlHours = verifyEmailTtlHours;
    }

    public record AuthResult(AuthTokenResponse body, String rawRefreshToken, Duration cookieMaxAge) {
    }

    @Transactional
    public AuthResult register(RegisterRequest req) {
        if (req.role() == UserRole.ADMIN) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "ADMIN accounts cannot self-register.");
        }
        if (!req.password().equals(req.confirmPassword())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Password and confirm password do not match.");
        }
        String normalizedEmail = req.email().trim().toLowerCase();
        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "An account with this email already exists.");
        }

        String mobile = (req.mobileNumber() != null && !req.mobileNumber().isBlank())
                ? req.mobileNumber().trim()
                : null;

        UUID userId = UUID.randomUUID();
        UserEntity user = new UserEntity(
                userId,
                normalizedEmail,
                mobile,
                passwordEncoder.encode(req.password()),
                req.name().trim(),
                req.role()
        );
        userRepository.save(user);
        profileRepository.save(new UserProfileEntity(userId));

        // Maintain normalized user_roles table
        roleRepository.findByName(req.role().name())
                .ifPresent(role -> roleRepository.assignRoleToUser(userId, role.getId()));

        issueAndEmailVerificationToken(user);
        return issueTokenPair(user, UUID.randomUUID(), false);
    }

    @Transactional
    public AuthResult login(LoginRequest req, String clientIp) {
        String rateKey = clientIp + ":" + req.email().trim().toLowerCase();
        rateLimiter.checkLoginAllowed(rateKey);

        UserEntity user = userRepository.findByEmailIgnoreCase(req.email().trim())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid email or password."));

        if (!user.isEnabled() || !passwordEncoder.matches(req.password(), user.getPasswordHash())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid email or password.");
        }

        rateLimiter.resetLoginAttempts(rateKey);
        boolean rememberMe = Boolean.TRUE.equals(req.rememberMe());
        return issueTokenPair(user, UUID.randomUUID(), rememberMe);
    }

    @Transactional
    public void verifyEmail(String rawToken) {
        if (rawToken == null || rawToken.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Verification token is required.");
        }
        EmailVerificationTokenEntity token = verifyTokenRepository.findByTokenHash(sha256Hex(rawToken.trim()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid verification link."));

        if (token.isUsed()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This verification link has already been used.");
        }
        if (token.isExpired(Instant.now())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This verification link has expired. Request a new one.");
        }

        UserEntity user = userRepository.findById(token.getUserId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Account not found."));

        token.markUsed();
        verifyTokenRepository.save(token);
        verifyTokenRepository.invalidateAllActiveForUser(user.getId(), Instant.now());

        user.markEmailVerified();
        userRepository.save(user);
    }

    @Transactional
    public void resendVerificationEmail(UUID userId) {
        UserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Account not found."));
        if (user.isEmailVerified()) {
            return;
        }
        verifyTokenRepository.invalidateAllActiveForUser(user.getId(), Instant.now());
        issueAndEmailVerificationToken(user);
    }

    @Transactional
    public void requestPasswordReset(String rawEmail, String clientIp) {
        String normalizedEmail = rawEmail.trim().toLowerCase();
        rateLimiter.checkResetAllowed(clientIp + ":" + normalizedEmail);

        // Neutral response regardless of account existence to prevent user enumeration.
        userRepository.findByEmailIgnoreCase(normalizedEmail).ifPresent(user -> {
            if (!user.isEnabled()) return;
            resetTokenRepository.invalidateAllActiveForUser(user.getId(), Instant.now());

            String rawToken = generateOpaqueToken();
            PasswordResetTokenEntity entity = new PasswordResetTokenEntity(
                    UUID.randomUUID(),
                    user.getId(),
                    sha256Hex(rawToken),
                    Instant.now().plus(Duration.ofMinutes(resetTtlMinutes))
            );
            resetTokenRepository.save(entity);
            emailService.sendPasswordReset(user.getEmail(), user.getFullName(), rawToken, resetTtlMinutes);
        });
    }

    @Transactional
    public void resetPassword(ResetPasswordRequest req) {
        if (!req.newPassword().equals(req.confirmPassword())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "New password and confirm password do not match.");
        }

        PasswordResetTokenEntity token = resetTokenRepository.findByTokenHash(sha256Hex(req.token().trim()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid password reset link."));

        if (token.isUsed()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This password reset link has already been used.");
        }
        if (token.isExpired(Instant.now())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This password reset link has expired. Please request a new one.");
        }

        UserEntity user = userRepository.findById(token.getUserId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Account not found."));

        user.setPasswordHash(passwordEncoder.encode(req.newPassword()));
        userRepository.save(user);

        // Single-use & invalidate all other reset tokens + revoke all active refresh sessions.
        token.markUsed();
        resetTokenRepository.save(token);
        resetTokenRepository.invalidateAllActiveForUser(user.getId(), Instant.now());
        refreshTokenRepository.revokeAllForUser(user.getId(), Instant.now());
    }

    @Transactional
    public void changePassword(UUID userId, ChangePasswordRequest req) {
        if (!req.newPassword().equals(req.confirmPassword())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "New password and confirm password do not match.");
        }
        UserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Account not found."));
        if (!passwordEncoder.matches(req.currentPassword(), user.getPasswordHash())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Current password is incorrect.");
        }
        user.setPasswordHash(passwordEncoder.encode(req.newPassword()));
        userRepository.save(user);
        refreshTokenRepository.revokeAllForUser(userId, Instant.now());
    }

    @Transactional
    public AuthResult refresh(String rawRefreshToken) {
        if (rawRefreshToken == null || rawRefreshToken.isBlank()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Refresh cookie missing.");
        }

        String hash = sha256Hex(rawRefreshToken);
        RefreshTokenEntity existing = refreshTokenRepository.findByTokenHash(hash)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid refresh token."));

        // Reuse detection: revoke entire token family on replay.
        if (existing.isRevoked()) {
            refreshTokenRepository.revokeFamily(existing.getFamilyId(), Instant.now());
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Refresh token reuse detected. Please sign in again.");
        }

        if (existing.isExpired(Instant.now())) {
            existing.revoke(null);
            refreshTokenRepository.save(existing);
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Refresh token expired.");
        }

        UserEntity user = userRepository.findById(existing.getUserId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Account not found."));

        boolean rememberMe = existing.isRememberMe();
        long ttlDays = rememberMe ? rememberMeTtlDays : refreshTtlDays;

        String newRawRefresh = generateOpaqueToken();
        UUID newTokenId = UUID.randomUUID();
        existing.revoke(newTokenId);
        refreshTokenRepository.save(existing);

        RefreshTokenEntity replacement = new RefreshTokenEntity(
                newTokenId,
                user.getId(),
                sha256Hex(newRawRefresh),
                existing.getFamilyId(),
                Instant.now().plus(Duration.ofDays(ttlDays)),
                rememberMe
        );
        refreshTokenRepository.save(replacement);

        var access = jwtService.issueAccessToken(user);
        Duration maxAge = rememberMe ? Duration.ofDays(rememberMeTtlDays) : Duration.ofSeconds(-1);
        return new AuthResult(toResponse(access, user), newRawRefresh, maxAge);
    }

    @Transactional
    public void logout(String rawRefreshToken, String bearerHeader) {
        if (rawRefreshToken != null && !rawRefreshToken.isBlank()) {
            refreshTokenRepository.findByTokenHash(sha256Hex(rawRefreshToken))
                    .ifPresent(token -> refreshTokenRepository.revokeFamily(token.getFamilyId(), Instant.now()));
        }

        if (bearerHeader != null && bearerHeader.startsWith("Bearer ")) {
            String rawJwt = bearerHeader.substring(7).trim();
            try {
                Claims claims = jwtService.parseClaims(rawJwt);
                String jti = claims.getId();
                Duration ttl = jwtService.remainingTtl(claims);
                if (jti != null && !ttl.isZero()) {
                    redisTemplate.opsForValue().set(BLACKLIST_KEY_PREFIX + jti, "revoked", ttl);
                }
            } catch (Exception ignored) {
                // Expired/invalid token or Redis unreachable during logout; cookie & DB token revoked.
            }
        }
    }

    private void issueAndEmailVerificationToken(UserEntity user) {
        String rawToken = generateOpaqueToken();
        EmailVerificationTokenEntity entity = new EmailVerificationTokenEntity(
                UUID.randomUUID(),
                user.getId(),
                sha256Hex(rawToken),
                Instant.now().plus(Duration.ofHours(verifyEmailTtlHours))
        );
        verifyTokenRepository.save(entity);
        emailService.sendEmailVerification(user.getEmail(), user.getFullName(), rawToken);
    }

    private AuthResult issueTokenPair(UserEntity user, UUID familyId, boolean rememberMe) {
        long ttlDays = rememberMe ? rememberMeTtlDays : refreshTtlDays;
        String rawRefresh = generateOpaqueToken();
        RefreshTokenEntity refreshEntity = new RefreshTokenEntity(
                UUID.randomUUID(),
                user.getId(),
                sha256Hex(rawRefresh),
                familyId,
                Instant.now().plus(Duration.ofDays(ttlDays)),
                rememberMe
        );
        refreshTokenRepository.save(refreshEntity);

        var access = jwtService.issueAccessToken(user);
        Duration maxAge = rememberMe ? Duration.ofDays(rememberMeTtlDays) : Duration.ofSeconds(-1);
        return new AuthResult(toResponse(access, user), rawRefresh, maxAge);
    }

    private AuthTokenResponse toResponse(JwtService.IssuedAccessToken access, UserEntity user) {
        return new AuthTokenResponse(
                access.token(),
                access.expiresInSeconds(),
                new AuthUserDto(
                        user.getId().toString(),
                        user.getEmail(),
                        user.getFullName(),
                        user.getMobileNumber(),
                        user.getRole(),
                        user.isEmailVerified()
                )
        );
    }

    static String generateOpaqueToken() {
        byte[] bytes = new byte[48];
        SECURE_RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    static String sha256Hex(String input) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(input.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 unavailable", e);
        }
    }
}
