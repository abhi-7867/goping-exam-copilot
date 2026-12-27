package in.goping.auth.repo;

import in.goping.auth.domain.RoleEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;
import java.util.UUID;

public interface RoleRepository extends JpaRepository<RoleEntity, UUID> {
    Optional<RoleEntity> findByName(String name);

    @Modifying
    @Query(
            value = "INSERT INTO auth_schema.user_roles (user_id, role_id) VALUES (:userId, :roleId) ON CONFLICT DO NOTHING",
            nativeQuery = true
    )
    void assignRoleToUser(@Param("userId") UUID userId, @Param("roleId") UUID roleId);
}
