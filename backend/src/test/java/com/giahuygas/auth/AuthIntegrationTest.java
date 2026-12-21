package com.GiaHuyGas.auth;

import com.fasterxml.jackson.databind.JsonNode;
import com.GiaHuyGas.AbstractIntegrationTest;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.GiaHuyGas.user.Role;
import com.GiaHuyGas.user.User;
import com.GiaHuyGas.user.RoleRepository;
import com.GiaHuyGas.user.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MvcResult;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class AuthIntegrationTest extends AbstractIntegrationTest {

    @Autowired UserRepository userRepository;
    @Autowired RoleRepository roleRepository;
    @Autowired PasswordEncoder passwordEncoder;
    @Autowired ObjectMapper objectMapper;

    private MvcResult login(String username, String password) throws Exception {
        return mockMvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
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
        u.setEmploymentStatus(User.EMPLOYMENT_WORKING);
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
        mockMvc.perform(get("/api/demo/admin").header("Authorization", "Bearer " + token))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("PASSWORD_CHANGE_REQUIRED"));
        mockMvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());
    }

    @Test
    void changePasswordFlow() throws Exception {
        String token = data(login("admin", "Admin@123")).get("accessToken").asText();
        MvcResult r = mockMvc.perform(post("/api/auth/change-password")
                .header("Authorization", "Bearer " + token).contentType(MediaType.APPLICATION_JSON)
                .content("{\"currentPassword\":\"Admin@123\",\"newPassword\":\"NewPass123\"}"))
                .andExpect(status().isOk()).andReturn();
        String newToken = data(r).get("accessToken").asText();
        mockMvc.perform(get("/api/demo/admin").header("Authorization", "Bearer " + newToken))
                .andExpect(status().isOk());
        org.junit.jupiter.api.Assertions.assertEquals(401, login("admin", "Admin@123").getResponse().getStatus());
        org.junit.jupiter.api.Assertions.assertEquals(200, login("admin", "NewPass123").getResponse().getStatus());
    }

    @Test
    void weakPasswordRejected() throws Exception {
        String token = data(login("admin", "Admin@123")).get("accessToken").asText();
        mockMvc.perform(post("/api/auth/change-password")
                .header("Authorization", "Bearer " + token).contentType(MediaType.APPLICATION_JSON)
                .content("{\"currentPassword\":\"Admin@123\",\"newPassword\":\"onlyletters\"}"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("WEAK_PASSWORD"));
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
        mockMvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
        mockMvc.perform(get("/api/auth/me"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("UNAUTHENTICATED"));
        mockMvc.perform(get("/api/health")).andExpect(status().isOk());
    }

    @Test
    void roleBasedAccess() throws Exception {
        createUser("nv_staff", "STAFF", false);
        createUser("nv_manager", "MANAGER", false);
        String staff = accessTokenOf("nv_staff");
        String manager = accessTokenOf("nv_manager");
        mockMvc.perform(get("/api/demo/admin").header("Authorization", "Bearer " + staff)).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/demo/report").header("Authorization", "Bearer " + staff)).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/demo/report").header("Authorization", "Bearer " + manager)).andExpect(status().isOk());
        mockMvc.perform(get("/api/demo/admin").header("Authorization", "Bearer " + manager)).andExpect(status().isForbidden());
    }

    @Test
    void refreshRotationAndReuseDetection() throws Exception {
        createUser("nv_rot", "STAFF", false);
        String refresh1 = data(login("nv_rot", "Pass1234")).get("refreshToken").asText();
        MvcResult r2 = mockMvc.perform(post("/api/auth/refresh").contentType(MediaType.APPLICATION_JSON)
                .content("{\"refreshToken\":\"" + refresh1 + "\"}")).andExpect(status().isOk()).andReturn();
        String refresh2 = data(r2).get("refreshToken").asText();
        // dùng lại token cũ => bị từ chối và thu hồi cả phiên
        mockMvc.perform(post("/api/auth/refresh").contentType(MediaType.APPLICATION_JSON)
                .content("{\"refreshToken\":\"" + refresh1 + "\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("REFRESH_TOKEN_REUSED"));
        mockMvc.perform(post("/api/auth/refresh").contentType(MediaType.APPLICATION_JSON)
                .content("{\"refreshToken\":\"" + refresh2 + "\"}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void logoutRevokesRefreshToken() throws Exception {
        createUser("nv_out", "STAFF", false);
        JsonNode d = data(login("nv_out", "Pass1234"));
        String access = d.get("accessToken").asText();
        String refresh = d.get("refreshToken").asText();
        String body = "{\"refreshToken\":\"" + refresh + "\"}";
        mockMvc.perform(post("/api/auth/logout").header("Authorization", "Bearer " + access)
                .contentType(MediaType.APPLICATION_JSON).content(body)).andExpect(status().isOk());
        mockMvc.perform(post("/api/auth/logout").header("Authorization", "Bearer " + access)
                .contentType(MediaType.APPLICATION_JSON).content(body)).andExpect(status().isOk());
        mockMvc.perform(post("/api/auth/refresh").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void lockedOrLeftUserCannotLogin() throws Exception {
        User locked = createUser("nv_locked", "STAFF", false);
        locked.setStatus(User.STATUS_LOCKED);
        userRepository.saveAndFlush(locked);
        User left = createUser("nv_left", "STAFF", false);
        left.setEmploymentStatus(User.EMPLOYMENT_LEFT);
        userRepository.saveAndFlush(left);
        org.junit.jupiter.api.Assertions.assertEquals(403, login("nv_locked", "Pass1234").getResponse().getStatus());
        org.junit.jupiter.api.Assertions.assertEquals(403, login("nv_left", "Pass1234").getResponse().getStatus());
    }

    @Test
    void tokenRejectedAfterLock() throws Exception {
        User u = createUser("nv_later", "STAFF", false);
        String token = accessTokenOf("nv_later");
        mockMvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + token)).andExpect(status().isOk());
        u.setStatus(User.STATUS_LOCKED);
        userRepository.saveAndFlush(u);
        mockMvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + token)).andExpect(status().isUnauthorized());
    }
}
