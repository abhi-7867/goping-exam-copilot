package in.goping.exam.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import in.goping.exam.domain.ExamEntity;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.time.LocalDate;
import java.time.Period;
import java.util.*;

/**
 * Evaluates exam eligibility against JSONB rules (age relaxation, degree, domicile)
 * and caches repeated evaluations in Redis {@code elig:cache:{examId}:{ruleHash}} (TTL 1–6h).
 */
@Service
public class EligibilityEvaluator {

    private static final String CACHE_PREFIX = "elig:cache:";

    private final StringRedisTemplate redis;
    private final ObjectMapper objectMapper;
    private final Duration cacheTtl;

    public EligibilityEvaluator(
            StringRedisTemplate redis,
            ObjectMapper objectMapper,
            @Value("${eligibility.cache-ttl-hours:3}") long cacheTtlHours
    ) {
        this.redis = redis;
        this.objectMapper = objectMapper;
        this.cacheTtl = Duration.ofHours(Math.max(1, Math.min(6, cacheTtlHours)));
    }

    public record CandidateCriteria(LocalDate dob, String category, String degree, String domicile) {
    }

    public record EvaluationResult(
            boolean eligible,
            Integer candidateAgeYears,
            int effectiveMaxAge,
            int relaxationYears,
            List<String> explanations
    ) {
    }

    public EvaluationResult evaluate(ExamEntity exam, CandidateCriteria candidate) {
        String ruleKey = buildCacheKey(exam, candidate);
        try {
            String cached = redis.opsForValue().get(ruleKey);
            if (cached != null) {
                return objectMapper.readValue(cached, EvaluationResult.class);
            }
        } catch (Exception ignored) {
        }

        Map<String, Object> cfg = exam.getEligibilityCfg();
        int minAge = asInt(cfg.get("minAge"), 18);
        int maxAge = asInt(cfg.get("maxAge"), 35);
        int relaxationYears = 0;

        Object relaxationObj = cfg.get("relaxation");
        if (relaxationObj instanceof Map<?, ?> relMap && candidate.category() != null) {
            relaxationYears = asInt(relMap.get(candidate.category().toUpperCase()), 0);
        }
        int effectiveMax = maxAge + relaxationYears;

        List<String> explanations = new ArrayList<>();
        boolean ageOk = true;
        Integer ageYears = null;

        if (candidate.dob() != null) {
            LocalDate cutoff = parseCutoffDate(cfg.get("ageCutoffDate"));
            ageYears = Period.between(candidate.dob(), cutoff).getYears();
            if (ageYears < minAge) {
                ageOk = false;
                explanations.add("Underage (" + ageYears + " yrs < min " + minAge + ")");
            } else if (ageYears <= maxAge) {
                explanations.add("Age eligible (" + ageYears + " yrs)");
            } else if (ageYears <= effectiveMax) {
                explanations.add("Age eligible with +" + relaxationYears + " yr " + candidate.category() + " relaxation");
            } else {
                ageOk = false;
                explanations.add("Overage (" + ageYears + " yrs > max " + effectiveMax + " incl. relaxation)");
            }
        }

        boolean degreeOk = true;
        Object degreesObj = cfg.get("degrees");
        if (degreesObj instanceof List<?> list && !list.isEmpty() && candidate.degree() != null) {
            Set<String> allowed = new HashSet<>();
            for (Object item : list) {
                allowed.add(item.toString().toUpperCase());
            }
            degreeOk = allowed.contains(candidate.degree().toUpperCase());
            explanations.add(degreeOk ? "Degree matches requirement" : "Degree mismatch");
        }

        Object domicileObj = cfg.get("domicile");
        if (domicileObj != null && candidate.domicile() != null) {
            String domText = domicileObj.toString().toLowerCase();
            if (domText.contains("all india")) {
                explanations.add("All India eligible");
            } else if (domText.contains("uttar pradesh") && !candidate.domicile().equalsIgnoreCase("Uttar Pradesh")) {
                explanations.add("Non-UP domicile treated as UR");
            }
        }

        EvaluationResult result = new EvaluationResult(
                ageOk && degreeOk, ageYears, effectiveMax, relaxationYears, explanations);

        try {
            redis.opsForValue().set(ruleKey, objectMapper.writeValueAsString(result), cacheTtl);
        } catch (Exception ignored) {
        }
        return result;
    }

    private String buildCacheKey(ExamEntity exam, CandidateCriteria c) {
        String raw = exam.getVersion() + "|" + c.dob() + "|" + c.category() + "|" + c.degree() + "|" + c.domicile();
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(raw.getBytes(StandardCharsets.UTF_8));
            String hash = HexFormat.of().formatHex(digest).substring(0, 16);
            return CACHE_PREFIX + exam.getId() + ":" + hash;
        } catch (Exception ex) {
            return CACHE_PREFIX + exam.getId() + ":" + Integer.toHexString(raw.hashCode());
        }
    }

    private LocalDate parseCutoffDate(Object raw) {
        if (raw == null) return LocalDate.now();
        try {
            return LocalDate.parse(raw.toString());
        } catch (Exception ex) {
            return LocalDate.now();
        }
    }

    private int asInt(Object raw, int fallback) {
        if (raw instanceof Number n) return n.intValue();
        if (raw == null) return fallback;
        try {
            return Integer.parseInt(raw.toString());
        } catch (NumberFormatException ex) {
            return fallback;
        }
    }
}
