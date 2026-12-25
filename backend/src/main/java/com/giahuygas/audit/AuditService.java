package com.giahuygas.audit;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.giahuygas.common.PageResponse;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Service
public class AuditService {

    private final JdbcTemplate jdbc;
    private final ObjectMapper objectMapper;

    public AuditService(JdbcTemplate jdbc, ObjectMapper objectMapper) {
        this.jdbc = jdbc;
        this.objectMapper = objectMapper;
    }

    @Transactional
    public void record(UUID actorUserId, String action, String entityType, String entityId, Object beforeData, Object afterData) {
        jdbc.update("""
                INSERT INTO audit_logs (actor_user_id, action, entity_type, entity_id, before_data, after_data)
                VALUES (?, ?, ?, ?, CAST(? AS jsonb), CAST(? AS jsonb))
                """,
                actorUserId,
                action,
                entityType,
                entityId,
                toJson(beforeData),
                toJson(afterData));
    }

    @Transactional(readOnly = true)
    public PageResponse<AuditLogResponse> list(UUID actorUserId, String action, String module, String entityType,
                                               String q, Instant from, Instant to, int page, int pageSize) {
        int safePage = Math.max(1, page);
        int safeSize = Math.min(Math.max(1, pageSize), 100);
        StringBuilder where = new StringBuilder(" WHERE 1=1");
        List<Object> params = new ArrayList<>();
        if (actorUserId != null) {
            where.append(" AND a.actor_user_id = ?");
            params.add(actorUserId);
        }
        if (action != null && !action.isBlank()) {
            String act = action.trim().toUpperCase();
            switch (act) {
                case "CREATE" -> where.append(" AND (UPPER(a.action) LIKE '%CREATE%' OR UPPER(a.action) LIKE '%ADD%' OR UPPER(a.action) LIKE '%RECEIVE%')");
                case "CANCEL" -> where.append(" AND (UPPER(a.action) LIKE '%CANCEL%' OR UPPER(a.action) LIKE '%DELETE%' OR UPPER(a.action) LIKE '%LOCK%')");
                case "UPDATE" -> where.append(" AND NOT (UPPER(a.action) LIKE '%CREATE%' OR UPPER(a.action) LIKE '%ADD%' OR UPPER(a.action) LIKE '%RECEIVE%' OR UPPER(a.action) LIKE '%CANCEL%' OR UPPER(a.action) LIKE '%DELETE%' OR UPPER(a.action) LIKE '%LOCK%')");
                default -> {
                    where.append(" AND a.action = ?");
                    params.add(action.trim());
                }
            }
        }
        if (module != null && !module.isBlank()) {
            switch (module.trim().toUpperCase()) {
                case "ORDER" -> where.append(" AND UPPER(a.entity_type) LIKE '%ORDER%'");
                case "CUSTOMER" -> where.append(" AND UPPER(a.entity_type) LIKE '%CUSTOMER%'");
                case "INVENTORY" -> where.append(" AND UPPER(a.entity_type) LIKE '%INVENTORY%'");
                case "PAYMENT" -> where.append(" AND (UPPER(a.entity_type) LIKE '%RECEIVABLE%' OR UPPER(a.entity_type) LIKE '%PAYMENT%')");
                case "SHELL" -> where.append(" AND UPPER(a.entity_type) LIKE '%SHELL%'");
                case "PRICE" -> where.append(" AND (UPPER(a.entity_type) LIKE '%PRICE%' OR UPPER(a.entity_type) LIKE '%PRODUCT%')");
                case "USER" -> where.append(" AND UPPER(a.entity_type) LIKE '%USER%'");
                case "SETTING" -> where.append(" AND (UPPER(a.entity_type) LIKE '%SETTING%' OR UPPER(a.entity_type) LIKE '%STORE%')");
                default -> {}
            }
        }
        if (entityType != null && !entityType.isBlank()) {
            where.append(" AND a.entity_type = ?");
            params.add(entityType.trim());
        }
        if (q != null && !q.isBlank()) {
            where.append(" AND (LOWER(a.action) LIKE ? OR LOWER(a.entity_id) LIKE ? OR LOWER(COALESCE(u.full_name, '')) LIKE ? OR LOWER(COALESCE(a.after_data::text, '')) LIKE ?)");
            String like = "%" + q.trim().toLowerCase() + "%";
            params.add(like);
            params.add(like);
            params.add(like);
            params.add(like);
        }
        if (from != null) {
            where.append(" AND a.created_at >= ?");
            params.add(Timestamp.from(from));
        }
        if (to != null) {
            where.append(" AND a.created_at <= ?");
            params.add(Timestamp.from(to));
        }

        Long total = jdbc.queryForObject("SELECT COUNT(*) FROM audit_logs a LEFT JOIN users u ON u.id = a.actor_user_id" + where, Long.class, params.toArray());
        List<Object> queryParams = new ArrayList<>(params);
        queryParams.add(safeSize);
        queryParams.add((safePage - 1) * safeSize);

        List<AuditLogResponse> items = jdbc.query("""
                SELECT a.id, a.actor_user_id, u.username, u.full_name, a.action, a.entity_type, a.entity_id,
                       a.before_data::text AS before_data, a.after_data::text AS after_data, a.created_at
                FROM audit_logs a
                LEFT JOIN users u ON u.id = a.actor_user_id
                """ + where + " ORDER BY a.created_at DESC LIMIT ? OFFSET ?",
                (rs, rowNum) -> new AuditLogResponse(
                        rs.getObject("id", UUID.class),
                        rs.getObject("actor_user_id", UUID.class),
                        rs.getString("username"),
                        rs.getString("full_name"),
                        rs.getString("action"),
                        rs.getString("entity_type"),
                        rs.getString("entity_id"),
                        rs.getString("before_data"),
                        rs.getString("after_data"),
                        rs.getTimestamp("created_at").toInstant()
                ),
                queryParams.toArray());

        return new PageResponse<>(items, total == null ? 0 : total, safePage, safeSize);
    }

    private String toJson(Object value) {
        if (value == null) return null;
        try {
            return objectMapper.writeValueAsString(value);
        } catch (JsonProcessingException e) {
            return null;
        }
    }

    public record AuditLogResponse(
            UUID id,
            UUID actorUserId,
            String actorUsername,
            String actorFullName,
            String action,
            String entityType,
            String entityId,
            String beforeData,
            String afterData,
            Instant createdAt
    ) {
    }
}
