package in.goping.auth.service;

import in.goping.auth.domain.UserEntity;
import in.goping.auth.domain.UserProfileEntity;
import in.goping.auth.dto.AuthDtos.ProfileUpdateRequest;
import in.goping.auth.dto.AuthDtos.StudentProfileDto;
import in.goping.auth.repo.UserProfileRepository;
import in.goping.auth.repo.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.Arrays;
import java.util.List;
import java.util.UUID;

@Service
public class ProfileService {

    private final UserRepository userRepository;
    private final UserProfileRepository profileRepository;

    public ProfileService(UserRepository userRepository, UserProfileRepository profileRepository) {
        this.userRepository = userRepository;
        this.profileRepository = profileRepository;
    }

    @Transactional(readOnly = true)
    public StudentProfileDto getProfile(UUID userId) {
        UserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found."));
        UserProfileEntity profile = profileRepository.findById(userId)
                .orElseGet(() -> new UserProfileEntity(userId));
        return toDto(user, profile);
    }

    @Transactional
    public StudentProfileDto updateProfile(UUID userId, ProfileUpdateRequest req) {
        UserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found."));

        user.setFullName(req.fullName().trim());
        if (req.mobileNumber() != null) {
            user.setMobileNumber(req.mobileNumber().isBlank() ? null : req.mobileNumber().trim());
        }
        userRepository.save(user);

        UserProfileEntity profile = profileRepository.findById(userId)
                .orElseGet(() -> new UserProfileEntity(userId));
        profile.setDob(req.dob());
        profile.setCategory(req.category());
        profile.setHighestDegree(req.highestDegree());
        profile.setDomicileState(req.domicileState());
        profile.setChannels(String.join(",", req.channels()));
        profile.touch();
        profileRepository.save(profile);

        return toDto(user, profile);
    }

    private StudentProfileDto toDto(UserEntity user, UserProfileEntity profile) {
        List<String> channelList = profile.getChannels() == null || profile.getChannels().isBlank()
                ? List.of()
                : Arrays.stream(profile.getChannels().split(","))
                        .map(String::trim)
                        .filter(s -> !s.isEmpty())
                        .toList();

        return new StudentProfileDto(
                user.getId().toString(),
                user.getFullName(),
                user.getEmail(),
                user.getMobileNumber(),
                user.getRole(),
                user.isEmailVerified(),
                profile.getDob(),
                profile.getCategory(),
                profile.getHighestDegree(),
                profile.getDomicileState(),
                channelList,
                profile.getUpdatedAt()
        );
    }
}
