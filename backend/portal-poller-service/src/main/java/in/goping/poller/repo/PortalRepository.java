package in.goping.poller.repo;

import in.goping.events.PortalHealthStatus;
import in.goping.poller.model.PortalTarget;
import in.goping.poller.model.ProbeResult;
import org.springframework.jdbc.core.BatchPreparedStatementSetter;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.sql.PreparedStatement;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.sql.Types;
import java.time.Instant;
import java.util.Arrays;
import java.util.List;

@Repository
public class PortalRepository {

    private final JdbcTemplate jdbc;

    public PortalRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public record OutboxRow(
            long id,
            String eventId,
            String topic,
            String partitionKey,
            String eventType,
            int schemaVersion,
            String payloadJson
    ) {
    }

    public List<PortalTarget> findAllTargets() {
        return jdbc.query(
                """
                SELECT portal_id, portal_name, target_url, category, linked_exam_ids,
                       monitoring_enabled, current_status, last_latency_ms, ssl_days_left, last_checked_at
                FROM poller_schema.portal_targets
                ORDER BY portal_id ASC
                """,
                (rs, rowNum) -> {
                    String rawExams = rs.getString("linked_exam_ids");
                    List<String> linkedExams = (rawExams == null || rawExams.isBlank())
                            ? List.of()
                            : Arrays.stream(rawExams.split(","))
                                    .map(String::trim)
                                    .filter(s -> !s.isEmpty())
                                    .toList();
                    Timestamp ts = rs.getTimestamp("last_checked_at");
                    return new PortalTarget(
                            rs.getString("portal_id"),
                            rs.getString("portal_name"),
                            rs.getString("target_url"),
                            rs.getString("category"),
                            linkedExams,
                            rs.getBoolean("monitoring_enabled"),
                            PortalHealthStatus.valueOf(rs.getString("current_status")),
                            rs.getInt("last_latency_ms"),
                            rs.getInt("ssl_days_left"),
                            ts != null ? ts.toInstant() : null
                    );
                }
        );
    }

    public List<PortalTarget> findEnabledTargets() {
        return findAllTargets().stream()
                .filter(PortalTarget::monitoringEnabled)
                .toList();
    }

    /**
     * High-throughput raw probe log batch insert using Spring JDBC {@code batchUpdate}.
     */
    public int[] batchInsertHealthLogs(List<ProbeResult> logs) {
        if (logs.isEmpty()) {
            return new int[0];
        }

        return jdbc.batchUpdate(
                """
                INSERT INTO poller_schema.portal_health_logs
                    (portal_id, reachable, http_status, latency_ms, ssl_days_left, error_code, checked_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                new BatchPreparedStatementSetter() {
                    @Override
                    public void setValues(PreparedStatement ps, int i) throws SQLException {
                        ProbeResult row = logs.get(i);
                        ps.setString(1, row.portalId());
                        ps.setBoolean(2, row.reachable());
                        if (row.httpStatus() != null) {
                            ps.setInt(3, row.httpStatus());
                        } else {
                            ps.setNull(3, Types.INTEGER);
                        }
                        ps.setInt(4, Math.max(0, row.latencyMs()));
                        ps.setInt(5, row.sslDaysLeft());
                        if (row.errorCode() != null) {
                            ps.setString(6, row.errorCode());
                        } else {
                            ps.setNull(6, Types.VARCHAR);
                        }
                        ps.setTimestamp(7, Timestamp.from(row.checkedAt()));
                    }

                    @Override
                    public int getBatchSize() {
                        return logs.size();
                    }
                }
        );
    }

    public void updatePortalStatus(
            String portalId,
            PortalHealthStatus status,
            int latencyMs,
            int sslDaysLeft,
            Instant checkedAt
    ) {
        jdbc.update(
                """
                UPDATE poller_schema.portal_targets
                SET current_status = ?,
                    last_latency_ms = ?,
                    ssl_days_left = ?,
                    last_checked_at = ?,
                    updated_at = NOW()
                WHERE portal_id = ?
                """,
                status.name(),
                Math.max(0, latencyMs),
                sslDaysLeft,
                Timestamp.from(checkedAt),
                portalId
        );
    }

    public void insertOutboxEvent(
            String eventId,
            String topic,
            String partitionKey,
            String eventType,
            int schemaVersion,
            String payloadJson
    ) {
        jdbc.update(
                """
                INSERT INTO poller_schema.outbox_events
                    (event_id, topic, partition_key, event_type, schema_version, payload_json)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                eventId, topic, partitionKey, eventType, schemaVersion, payloadJson
        );
    }

    /**
     * Fetches unpublished outbox rows using partial index {@code WHERE published_at IS NULL}
     * and {@code FOR UPDATE SKIP LOCKED} so multiple poller replicas never double-publish.
     */
    public List<OutboxRow> lockUnpublishedOutboxEvents(int limit) {
        return jdbc.query(
                """
                SELECT id, event_id, topic, partition_key, event_type, schema_version, payload_json
                FROM poller_schema.outbox_events
                WHERE published_at IS NULL
                ORDER BY id ASC
                LIMIT ?
                FOR UPDATE SKIP LOCKED
                """,
                (rs, rowNum) -> new OutboxRow(
                        rs.getLong("id"),
                        rs.getString("event_id"),
                        rs.getString("topic"),
                        rs.getString("partition_key"),
                        rs.getString("event_type"),
                        rs.getInt("schema_version"),
                        rs.getString("payload_json")
                ),
                limit
        );
    }

    public void markOutboxPublished(long id) {
        jdbc.update(
                "UPDATE poller_schema.outbox_events SET published_at = NOW() WHERE id = ?",
                id
        );
    }
}
