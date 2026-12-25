package com.giahuygas.auth;

import com.fasterxml.jackson.databind.JsonNode;
import com.giahuygas.AbstractIntegrationTest;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.giahuygas.user.Role;
import com.giahuygas.user.User;
import com.giahuygas.user.RoleRepository;
import com.giahuygas.user.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.ResultActions;
import com.giahuygas.security.JwtProperties;
import com.giahuygas.security.JwtService;
import jakarta.servlet.DispatcherType;
import jakarta.servlet.RequestDispatcher;

import java.time.Instant;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasItems;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class AuthIntegrationTest extends AbstractIntegrationTest {

    @Autowired UserRepository userRepository;
    @Autowired RoleRepository roleRepository;
    @Autowired PasswordEncoder passwordEncoder;
    @Autowired ObjectMapper objectMapper;
    @Autowired JwtProperties jwtProperties;
    @Autowired RefreshTokenRepository refreshTokenRepository;

    private MvcResult login(String username, String password) throws Exception {
        return mockMvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"username\":\"" + username + "\",\"password\":\"" + password + "\"}")).andReturn();
    }

    private JsonNode data(MvcResult r) throws Exception {
        return objectMapper.readTree(r.getResponse().getContentAsString()).get("data");
    }

    private User createUser(String username, String roleCode, boolean mustChange) {
        User u = new User();
        u.setUsername(username);
        u.setPasswordHash(passwordEncoder.encode("Pass1234"));
        u.setFullName("Test " + username);
        u.setStatus(User.STATUS_ACTIVE);
        u.setMustChangePassword(mustChange);
        Role role = roleRepository.findByCode(roleCode).orElseThrow();
        u.getRoles().add(role);
        return userRepository.saveAndFlush(u);
    }

    private String accessTokenOf(String username) throws Exception {
        return data(login(username, "Pass1234")).get("accessToken").asText();
    }

    @Test
    void seededAdminMustChangePassword() throws Exception {
        MvcResult r = login("admin", "Admin@123");
        org.junit.jupiter.api.Assertions.assertEquals(200, r.getResponse().getStatus());
        JsonNode d = data(r);
        org.junit.jupiter.api.Assertions.assertTrue(d.get("mustChangePassword").asBoolean());
        String token = d.get("accessToken").asText();
        mockMvc.perform(get("/api/v1/test-only/admin").header("Authorization", "Bearer " + token))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error.code").value("PASSWORD_CHANGE_REQUIRED"));
        mockMvc.perform(get("/api/v1/auth/me").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());
    }

    @Test
    void changePasswordFlow() throws Exception {
        String token = data(login("admin", "Admin@123")).get("accessToken").asText();
        MvcResult r = mockMvc.perform(post("/api/v1/auth/change-password")
                .header("Authorization", "Bearer " + token).contentType(MediaType.APPLICATION_JSON)
                .content("{\"currentPassword\":\"Admin@123\",\"newPassword\":\"NewPass123\"}"))
                .andExpect(status().isOk()).andReturn();
        String newToken = data(r).get("accessToken").asText();
        mockMvc.perform(get("/api/v1/test-only/admin").header("Authorization", "Bearer " + newToken))
                .andExpect(status().isOk());
        org.junit.jupiter.api.Assertions.assertEquals(401, login("admin", "Admin@123").getResponse().getStatus());
        org.junit.jupiter.api.Assertions.assertEquals(200, login("admin", "NewPass123").getResponse().getStatus());
    }

    @Test
    void weakPasswordRejected() throws Exception {
        String token = data(login("admin", "Admin@123")).get("accessToken").asText();
        mockMvc.perform(post("/api/v1/auth/change-password")
                .header("Authorization", "Bearer " + token).contentType(MediaType.APPLICATION_JSON)
                .content("{\"currentPassword\":\"Admin@123\",\"newPassword\":\"onlyletters\"}"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.error.code").value("WEAK_PASSWORD"));
    }

    @Test
    void wrongCredentialsAre401() throws Exception {
        org.junit.jupiter.api.Assertions.assertEquals(401, login("admin", "sai").getResponse().getStatus());
        MvcResult r = login("khong-ton-tai", "x");
        org.junit.jupiter.api.Assertions.assertEquals(401, r.getResponse().getStatus());
        org.junit.jupiter.api.Assertions.assertTrue(r.getResponse().getContentAsString(java.nio.charset.StandardCharsets.UTF_8).contains("INVALID_CREDENTIALS"));
    }

    @Test
    void validationAndNoToken() throws Exception {
        mockMvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error.code").value("VALIDATION_ERROR"));
        mockMvc.perform(get("/api/v1/auth/me"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error.code").value("UNAUTHENTICATED"));
        mockMvc.perform(get("/api/v1/health")).andExpect(status().isOk());
    }

    @Test
    void managerCanReadReportsButNotAdminOnlyEndpoints() throws Exception {
        createUser("nv_manager", "MANAGER", false);
        String manager = accessTokenOf("nv_manager");
        mockMvc.perform(get("/api/v1/test-only/report").header("Authorization", "Bearer " + manager))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/test-only/admin").header("Authorization", "Bearer " + manager))
                .andExpect(status().isForbidden());
    }

    @Test
    void refreshRotationAndReuseDetection() throws Exception {
        createUser("nv_rot", "MANAGER", false);
        String refresh1 = data(login("nv_rot", "Pass1234")).get("refreshToken").asText();
        MvcResult r2 = mockMvc.perform(post("/api/v1/auth/refresh").contentType(MediaType.APPLICATION_JSON)
                .content("{\"refreshToken\":\"" + refresh1 + "\"}")).andExpect(status().isOk()).andReturn();
        String refresh2 = data(r2).get("refreshToken").asText();
        // dùng lại token cũ => bị từ chối và thu hồi cả phiên
        mockMvc.perform(post("/api/v1/auth/refresh").contentType(MediaType.APPLICATION_JSON)
                .content("{\"refreshToken\":\"" + refresh1 + "\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error.code").value("REFRESH_TOKEN_REUSED"));
        mockMvc.perform(post("/api/v1/auth/refresh").contentType(MediaType.APPLICATION_JSON)
                .content("{\"refreshToken\":\"" + refresh2 + "\"}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void logoutRevokesRefreshToken() throws Exception {
        createUser("nv_out", "MANAGER", false);
        JsonNode d = data(login("nv_out", "Pass1234"));
        String access = d.get("accessToken").asText();
        String refresh = d.get("refreshToken").asText();
        String body = "{\"refreshToken\":\"" + refresh + "\"}";
        mockMvc.perform(post("/api/v1/auth/logout").header("Authorization", "Bearer " + access)
                .contentType(MediaType.APPLICATION_JSON).content(body)).andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/auth/logout").header("Authorization", "Bearer " + access)
                .contentType(MediaType.APPLICATION_JSON).content(body)).andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/auth/refresh").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void lockedUserCannotLogin() throws Exception {
        User locked = createUser("nv_locked", "MANAGER", false);
        locked.setStatus(User.STATUS_LOCKED);
        userRepository.saveAndFlush(locked);
        org.junit.jupiter.api.Assertions.assertEquals(403, login("nv_locked", "Pass1234").getResponse().getStatus());
    }

    @Test
    void tokenRejectedAfterLock() throws Exception {
        User u = createUser("nv_later", "MANAGER", false);
        String token = accessTokenOf("nv_later");
        mockMvc.perform(get("/api/v1/auth/me").header("Authorization", "Bearer " + token)).andExpect(status().isOk());
        u.setStatus(User.STATUS_LOCKED);
        userRepository.saveAndFlush(u);
        mockMvc.perform(get("/api/v1/auth/me").header("Authorization", "Bearer " + token)).andExpect(status().isUnauthorized());
    }

    private ResultActions getAs(String path, String token) throws Exception {
        return mockMvc.perform(get(path).header("Authorization", "Bearer " + token));
    }

    private ResultActions expectError(ResultActions result, int httpStatus, String code) throws Exception {
        return result.andExpect(status().is(httpStatus))
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.error.code").value(code))
                .andExpect(jsonPath("$.error.message").isNotEmpty())
                .andExpect(jsonPath("$.error.details").isArray())
                .andExpect(jsonPath("$.timestamp").isNotEmpty());
    }

    @Test
    void successEnvelope() throws Exception {
        mockMvc.perform(get("/api/v1/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.status").value("UP"))
                .andExpect(jsonPath("$.message").value("OK"))
                .andExpect(jsonPath("$.timestamp").isNotEmpty())
                .andExpect(jsonPath("$.code").doesNotExist());
    }

    @Test
    void expiredAccessTokenIs401() throws Exception {
        User u = createUser("nv_expired", "MANAGER", false);
        JwtService expiredIssuer = new JwtService(new JwtProperties(
                jwtProperties.secret(), -5, jwtProperties.refreshTtlDays(), jwtProperties.issuer()));
        String token = expiredIssuer.generateAccessToken(u.getId(), u.getUsername());
        expectError(getAs("/api/v1/auth/me", token), 401, "UNAUTHENTICATED");
    }

    @Test
    void expiredRefreshTokenIs401() throws Exception {
        User u = createUser("nv_old", "MANAGER", false);
        String refresh = data(login("nv_old", "Pass1234")).get("refreshToken").asText();
        refreshTokenRepository.findByUserIdAndRevokedAtIsNull(u.getId())
                .forEach(t -> t.setExpiresAt(Instant.now().minusSeconds(60)));
        expectError(mockMvc.perform(post("/api/v1/auth/refresh").contentType(MediaType.APPLICATION_JSON)
                .content("{\"refreshToken\":\"" + refresh + "\"}")), 401, "REFRESH_TOKEN_EXPIRED");
    }

    @Test
    void adminAndManagerPermissions() throws Exception {
        createUser("nv_admin", "ADMIN", false);
        createUser("nv_mgr2", "MANAGER", false);
        String admin = accessTokenOf("nv_admin");
        String manager = accessTokenOf("nv_mgr2");
        for (String path : new String[]{"admin", "report", "user-write"}) {
            getAs("/api/v1/test-only/" + path, admin).andExpect(status().isOk());
        }
        getAs("/api/v1/test-only/report", manager).andExpect(status().isOk());
        expectError(getAs("/api/v1/test-only/admin", manager), 403, "FORBIDDEN");
        expectError(getAs("/api/v1/test-only/user-write", manager), 403, "FORBIDDEN");
        expectError(mockMvc.perform(get("/api/v1/test-only/report")), 401, "UNAUTHENTICATED");
    }

    @Test
    void errorEnvelopeByStatus() throws Exception {
        createUser("nv_err", "ADMIN", false);
        String token = accessTokenOf("nv_err");
        String base = "/api/v1/test-only/";
        expectError(getAs(base + "number/abc", token), 400, "VALIDATION_ERROR")
                .andExpect(jsonPath("$.error.details[0].field").value("value"));
        expectError(getAs(base + "not-found", token), 404, "NOT_FOUND");
        expectError(getAs("/api/v1/khong-co", token), 404, "NOT_FOUND");
        expectError(mockMvc.perform(post(base + "report").header("Authorization", "Bearer " + token)),
                405, "METHOD_NOT_ALLOWED");
        expectError(getAs(base + "conflict", token), 409, "CONFLICT")
                .andExpect(content().string(not(containsString("chi-tiet-noi-bo"))));
        expectError(getAs(base + "rule", token), 422, "RULE_BROKEN");
        expectError(getAs(base + "boom", token), 500, "INTERNAL_ERROR")
                .andExpect(content().string(not(containsString("chi-tiet-noi-bo"))));
    }

    @Test
    void errorPageUsesSameEnvelope() throws Exception {
        expectError(mockMvc.perform(get("/error").with(request -> {
            request.setDispatcherType(DispatcherType.ERROR);
            request.setAttribute(RequestDispatcher.ERROR_STATUS_CODE, 500);
            return request;
        })), 500, "INTERNAL_ERROR");
    }

    @Test
    void validationDetails() throws Exception {
        expectError(mockMvc.perform(post("/api/v1/auth/login")
                .contentType(MediaType.APPLICATION_JSON).content("{}")), 400, "VALIDATION_ERROR")
                .andExpect(jsonPath("$.error.details[*].field", hasItems("username", "password")));
        expectError(mockMvc.perform(post("/api/v1/auth/login")
                .contentType(MediaType.APPLICATION_JSON).content("{")), 400, "INVALID_REQUEST");
    }

    @Test
    void passwordOver72BytesRejected() throws Exception {
        String token = data(login("admin", "Admin@123")).get("accessToken").asText();
        String longPassword = "a1".repeat(40);
        expectError(mockMvc.perform(post("/api/v1/auth/change-password")
                .header("Authorization", "Bearer " + token).contentType(MediaType.APPLICATION_JSON)
                .content("{\"currentPassword\":\"Admin@123\",\"newPassword\":\"" + longPassword + "\"}")),
                422, "PASSWORD_TOO_LONG");
    }
}
