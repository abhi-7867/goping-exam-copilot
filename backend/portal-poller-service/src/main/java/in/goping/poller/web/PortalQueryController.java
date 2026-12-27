package in.goping.poller.web;

import in.goping.poller.model.PortalSnapshotDto;
import in.goping.poller.model.PortalTarget;
import in.goping.poller.repo.PortalRepository;
import in.goping.poller.service.PortalRedisStore;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

/**
 * Public read-only endpoints served fast from Redis snapshots.
 */
@RestController
@RequestMapping("/api/v1/portals")
public class PortalQueryController {

    private final PortalRepository repository;
    private final PortalRedisStore redisStore;

    public PortalQueryController(PortalRepository repository, PortalRedisStore redisStore) {
        this.repository = repository;
        this.redisStore = redisStore;
    }

    @GetMapping({"", "/status"})
    public List<PortalSnapshotDto> listPortalSnapshots() {
        return repository.findAllTargets().stream()
                .map(target -> redisStore.readSnapshot(target).orElseThrow())
                .toList();
    }

    @GetMapping("/{portalId}")
    public PortalSnapshotDto getPortalSnapshot(@PathVariable String portalId) {
        PortalTarget target = repository.findAllTargets().stream()
                .filter(t -> t.portalId().equals(portalId))
                .findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Portal not found."));

        return redisStore.readSnapshot(target).orElseThrow();
    }
}
