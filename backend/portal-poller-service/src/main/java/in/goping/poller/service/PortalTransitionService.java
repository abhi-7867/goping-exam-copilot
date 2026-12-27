package in.goping.poller.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import in.goping.events.EventEnvelope;
import in.goping.events.EventTopics;
import in.goping.events.PortalHealthStatus;
import in.goping.events.payload.PortalHealthPayload;
import in.goping.poller.model.PortalTarget;
import in.goping.poller.model.ProbeResult;
import in.goping.poller.repo.PortalRepository;
import in.goping.poller.service.PortalHysteresisStateMachine.TransitionResult;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/**
 * Transactional Outbox boundary: updates {@code portal_targets} and inserts into
 * {@code outbox_events} within ONE atomic PostgreSQL transaction.
 */
@Service
public class PortalTransitionService {

    private final PortalRepository repository;
    private final ObjectMapper objectMapper;

    public PortalTransitionService(PortalRepository repository, ObjectMapper objectMapper) {
        this.repository = repository;
        this.objectMapper = objectMapper;
    }

    @Transactional
    public EventEnvelope<PortalHealthPayload> commitTransitionAndOutbox(
            PortalTarget target,
            PortalHealthStatus previousStatus,
            ProbeResult probe,
            TransitionResult transition,
            List<Integer> recentLatencies
    ) {
        repository.updatePortalStatus(
                target.portalId(),
                transition.nextState().status(),
                probe.latencyMs(),
                probe.sslDaysLeft(),
                probe.checkedAt()
        );

        PortalHealthPayload payload = new PortalHealthPayload(
                target.portalId(),
                target.portalName(),
                transition.nextState().status(),
                previousStatus,
                probe.latencyMs(),
                probe.sslDaysLeft(),
                probe.checkedAt(),
                target.linkedExamIds(),
                recentLatencies,
                transition.statusNote()
        );

        EventEnvelope<PortalHealthPayload> envelope =
                EventEnvelope.v1(transition.eventType(), probe.checkedAt(), payload);

        try {
            String json = objectMapper.writeValueAsString(envelope);
            repository.insertOutboxEvent(
                    envelope.eventId(),
                    EventTopics.PORTAL_HEALTH_EVENTS,
                    target.portalId(),
                    envelope.eventType(),
                    envelope.schemaVersion(),
                    json
            );
        } catch (JsonProcessingException ex) {
            throw new IllegalStateException("Failed to serialize PortalHealthPayload", ex);
        }

        return envelope;
    }
}
