package com.giahuygas;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.giahuygas.user.Role;
import com.giahuygas.user.RoleRepository;
import com.giahuygas.user.User;
import com.giahuygas.user.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MvcResult;

import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class PayrollAndVietQrIntegrationTest extends AbstractIntegrationTest {

    private static final ZoneId VN_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    @Autowired UserRepository userRepository;
    @Autowired RoleRepository roleRepository;
    @Autowired PasswordEncoder passwordEncoder;
    @Autowired ObjectMapper objectMapper;
    @Autowired JdbcTemplate jdbc;

    private String adminToken;
    private String managerToken;
    private String staffAId;
    private String staffBId;

    @BeforeEach
    void setUp() throws Exception {
        adminToken = loginUser(createActiveUser("pay_admin", "ADMIN"));
        managerToken = loginUser(createActiveUser("pay_manager", "MANAGER"));

        staffAId = postData(adminToken, "/api/v1/delivery-persons", Map.of(
                "fullName", "Nguyễn Văn An", "phone", "0905111222", "note", "NV test A"
        )).get("id").asText();
        staffBId = postData(adminToken, "/api/v1/delivery-persons", Map.of(
                "fullName", "Trần Văn Bình", "phone", "0905333444", "note", "NV test B"
        )).get("id").asText();
    }

    @Test
    void payrollRbacPaidLeaveNonOverlapAdvanceGuardAndBonusProposalsWorkEndToEnd() throws Exception {
        LocalDate today = LocalDate.now(VN_ZONE);
        String month = YearMonth.from(today).toString();

        mockMvc.perform(post("/api/v1/payroll/initialize?month=" + month)
                        .header("Authorization", "Bearer " + managerToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/v1/payroll/approve-all?month=" + month)
                        .header("Authorization", "Bearer " + managerToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(put("/api/v1/payroll/staff/" + staffAId)
                        .header("Authorization", "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "baseSalary", 9000000, "standardWorkDays", 26, "fuelAllowance", 600000, "payrollMonth", month
                        ))))
                .andExpect(status().isForbidden());

        JsonNode initRes = postData(adminToken, "/api/v1/payroll/initialize?month=" + month, Map.of());
        assertTrue(initRes.get("created").asInt() >= 2);

        String d1 = today.withDayOfMonth(1).toString();
        String d2 = today.withDayOfMonth(2).toString();
        String d3 = today.withDayOfMonth(3).toString();
        String d4 = today.withDayOfMonth(4).toString();

        postData(managerToken, "/api/v1/payroll/attendance", Map.of(
                "deliveryPersonId", staffAId, "workDate", d1, "status", "PAID_LEAVE", "note", "Việc gia đình"
        ));

        mockMvc.perform(post("/api/v1/payroll/attendance")
                        .header("Authorization", "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "deliveryPersonId", staffBId, "workDate", d1, "status", "PAID_LEAVE", "note", "Trùng lịch"
                        ))))
                .andExpect(status().isConflict());

        postData(managerToken, "/api/v1/payroll/attendance", Map.of(
                "deliveryPersonId", staffAId, "workDate", d2, "status", "PAID_LEAVE"
        ));
        postData(managerToken, "/api/v1/payroll/attendance", Map.of(
                "deliveryPersonId", staffAId, "workDate", d3, "status", "PAID_LEAVE"
        ));
        mockMvc.perform(post("/api/v1/payroll/attendance")
                        .header("Authorization", "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "deliveryPersonId", staffAId, "workDate", d4, "status", "PAID_LEAVE"
                        ))))
                .andExpect(status().isConflict());

        String todayStr = today.toString();
        if (!todayStr.equals(d1) && !todayStr.equals(d2) && !todayStr.equals(d3)) {
            postData(managerToken, "/api/v1/payroll/attendance", Map.of(
                    "deliveryPersonId", staffBId, "workDate", todayStr, "status", "PAID_LEAVE", "note", "Nghỉ phép hôm nay"
            ));
            JsonNode todayLeaves = getData(managerToken, "/api/v1/payroll/today-leaves");
            assertEquals(1, todayLeaves.size());
            assertEquals("Trần Văn Bình", todayLeaves.get(0).get("fullName").asText());
        }

        mockMvc.perform(post("/api/v1/payroll/advances")
                        .header("Authorization", "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "deliveryPersonId", staffAId, "payrollMonth", month,
                                "advanceDate", todayStr, "amount", 500000, "note", "Ứng sớm"
                        ))))
                .andExpect(status().isConflict());

        postData(managerToken, "/api/v1/payroll/attendance/batch", Map.of(
                "entries", List.of(
                        Map.of("deliveryPersonId", staffAId, "workDate", today.withDayOfMonth(5).toString(), "status", "FULL", "overtimeHours", 2.0),
                        Map.of("deliveryPersonId", staffAId, "workDate", today.withDayOfMonth(6).toString(), "status", "FULL", "overtimeHours", 0.0),
                        Map.of("deliveryPersonId", staffAId, "workDate", today.withDayOfMonth(7).toString(), "status", "FULL", "overtimeHours", 0.0),
                        Map.of("deliveryPersonId", staffAId, "workDate", today.withDayOfMonth(8).toString(), "status", "FULL", "overtimeHours", 0.0)
                )
        ));

        JsonNode adv = postData(managerToken, "/api/v1/payroll/advances", Map.of(
                "deliveryPersonId", staffAId, "payrollMonth", month,
                "advanceDate", todayStr, "amount", 1000000, "note", "Ứng đợt 1"
        ));
        assertEquals(1000000L, adv.get("amount").asLong());

        mockMvc.perform(post("/api/v1/payroll/advances")
                        .header("Authorization", "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "deliveryPersonId", staffAId, "payrollMonth", month,
                                "advanceDate", todayStr, "amount", 5000000, "note", "Vượt hạn mức"
                        ))))
                .andExpect(status().isConflict());

        JsonNode proposal = postData(managerToken, "/api/v1/payroll/adjustments", Map.of(
                "deliveryPersonId", staffAId, "payrollMonth", month,
                "kind", "BONUS", "amount", 250000, "reason", "Giao gấp cuối tuần"
        ));
        assertEquals("PENDING", proposal.get("status").asText());
        String proposalId = proposal.get("id").asText();

        mockMvc.perform(post("/api/v1/payroll/adjustments/" + proposalId + "/review")
                        .header("Authorization", "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"approve\":true}"))
                .andExpect(status().isForbidden());

        postData(adminToken, "/api/v1/payroll/adjustments/" + proposalId + "/review", Map.of("approve", true));
        postData(adminToken, "/api/v1/payroll/approve-all?month=" + month, Map.of());

        JsonNode monthly = getData(adminToken, "/api/v1/payroll?month=" + month);
        JsonNode rowA = null;
        for (JsonNode r : monthly.get("rows")) {
            if (staffAId.equals(r.get("deliveryPersonId").asText())) {
                rowA = r;
                break;
            }
        }
        assertNotNull(rowA);
        assertEquals(7.0, rowA.get("workedDays").asDouble(), 0.01);
        assertEquals(2.0, rowA.get("overtimeHours").asDouble(), 0.01);
        assertEquals(1000000L, rowA.get("totalAdvance").asLong());
        assertTrue(rowA.get("totalBonus").asLong() >= 250000L);
        assertEquals("FINALIZED", rowA.get("status").asText());
    }

    @Test
    void retailRicePerKgAndVietQrAutoConfirmWebhookWorkEndToEnd() throws Exception {
        String today = LocalDate.now(VN_ZONE).toString();

        JsonNode cats = getData(adminToken, "/api/v1/categories?page=1&pageSize=20");
        String gaoCatId = null;
        for (JsonNode c : cats.get("items")) {
            if ("GAO".equals(c.get("code").asText())) gaoCatId = c.get("id").asText();
        }
        assertNotNull(gaoCatId);

        String riceBrandId = postData(adminToken, "/api/v1/brands", Map.of(
                "code", "IT-NANGHOA", "name", "Gạo Nàng Hoa IT", "description", "Gạo", "status", "ACTIVE"
        )).get("id").asText();

        String riceProductId = postData(adminToken, "/api/v1/products", Map.of(
                "code", "IT-GAO-NH",
                "name", "Gạo Nàng Hoa",
                "categoryId", gaoCatId,
                "brandId", riceBrandId,
                "unit", "kg",
                "hasContainer", false,
                "status", "DANG_KINH_DOANH",
                "initialPrice", Map.of("price", 21200, "validFrom", today, "note", "Giá bán lẻ theo kg")
        )).get("id").asText();

        postData(adminToken, "/api/v1/inventory/receive", Map.of(
                "lines", List.of(Map.of("productId", riceProductId, "quantity", 100)),
                "reference", "PN-GAO-01",
                "note", "Nhập 4 bao 25kg"
        ));

        String customerId = postData(adminToken, "/api/v1/customers", Map.of(
                "name", "Chị Hoa Mua Gạo", "phone", "0905777888", "address", "18 Cầu Bè", "group", "LE", "allowDebt", true
        )).get("summary").get("id").asText();

        JsonNode order = postData(managerToken, "/api/v1/orders", Map.of(
                "customerId", customerId,
                "deliveryMode", "PICKUP",
                "lines", List.of(Map.of("productId", riceProductId, "quantity", 10, "shellCount", 0)),
                "note", "Sớt lẻ 10kg từ bao 25kg"
        ));
        String orderId = order.get("summary").get("id").asText();
        String orderCode = order.get("summary").get("code").asText();
        assertEquals(212000L, order.get("summary").get("totalAmount").asLong());
        assertEquals("DRAFT", order.get("summary").get("status").asText());

        JsonNode qr = getData(managerToken, "/api/v1/payments/vietqr/orders/" + orderId);
        assertEquals("MB", qr.get("bankCode").asText());
        assertEquals("070820057979", qr.get("accountNumber").asText());
        assertEquals(212000L, qr.get("amountToPay").asLong());
        assertTrue(qr.get("qrImageUrl").asText().contains("amount=212000"));

        mockMvc.perform(post("/api/v1/payments/vietqr/webhook")
                        .header("X-Api-Key", "WRONG-KEY")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "orderCode", orderCode,
                                "content", "TT " + orderCode,
                                "transferAmount", 212000,
                                "referenceCode", "MB-TEST-99999"
                        ))))
                .andExpect(status().isUnauthorized());

        String validApiKey = jdbc.queryForObject("SELECT webhook_api_key FROM vietqr_settings WHERE id = 1", String.class);
        String strippedOrderCode = orderCode.replace("-", "");
        MvcResult outgoingRes = mockMvc.perform(post("/api/v1/payments/vietqr/webhook")
                        .header("Authorization", "Apikey " + validApiKey)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "id", 10001,
                                "gateway", "MBBank",
                                "accountNumber", "070820057979",
                                "content", "GH " + strippedOrderCode,
                                "transferType", "out",
                                "transferAmount", 212000,
                                "referenceCode", "FT26363OUT01"
                        ))))
                .andExpect(status().isOk())
                .andReturn();
        assertEquals("IGNORED_OUTGOING", objectMapper.readTree(outgoingRes.getResponse().getContentAsString()).get("data").get("status").asText());

        MvcResult webhookRes = mockMvc.perform(post("/api/v1/payments/vietqr/webhook")
                        .header("Authorization", "Apikey " + validApiKey)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "id", 10002,
                                "gateway", "MBBank",
                                "accountNumber", "070820057979",
                                "content", "MBVCB.9999 GH " + strippedOrderCode + " CT tu 0905777888",
                                "transferType", "in",
                                "transferAmount", 212000,
                                "referenceCode", "MB-TEST-99999"
                        ))))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode webhookData = objectMapper.readTree(webhookRes.getResponse().getContentAsString()).get("data");
        assertEquals("CONFIRMED", webhookData.get("status").asText());

        JsonNode updatedOrder = getData(managerToken, "/api/v1/orders/" + orderId);
        assertEquals("COMPLETED", updatedOrder.get("summary").get("status").asText());
        assertEquals("PAID", updatedOrder.get("summary").get("paymentStatus").asText());
        assertEquals(212000L, updatedOrder.get("summary").get("paidAmount").asLong());

        Long remainingRiceKg = jdbc.queryForObject(
                "SELECT full_quantity FROM inventory_balances WHERE product_id = ?",
                Long.class, java.util.UUID.fromString(riceProductId));
        assertEquals(90L, remainingRiceKg);

        MvcResult duplicateRes = mockMvc.perform(post("/api/v1/payments/vietqr/webhook")
                        .header("X-Api-Key", validApiKey)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "orderCode", orderCode,
                                "content", "TT " + orderCode,
                                "transferAmount", 212000,
                                "referenceCode", "MB-TEST-99999"
                        ))))
                .andExpect(status().isOk())
                .andReturn();
        assertEquals("CONFIRMED", objectMapper.readTree(duplicateRes.getResponse().getContentAsString()).get("data").get("status").asText());
    }

    private User createActiveUser(String username, String roleCode) {
        User u = new User();
        u.setUsername(username);
        u.setPasswordHash(passwordEncoder.encode("Strong@1234"));
        u.setFullName("User " + username);
        u.setStatus("ACTIVE");
        u.setMustChangePassword(false);
        Role role = roleRepository.findByCode(roleCode).orElseThrow();
        u.getRoles().add(role);
        return userRepository.save(u);
    }

    private String loginUser(User u) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("username", u.getUsername(), "password", "Strong@1234"))))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("data").get("accessToken").asText();
    }

    private JsonNode getData(String token, String uri) throws Exception {
        MvcResult res = mockMvc.perform(get(uri).header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("data");
    }

    private JsonNode postData(String token, String uri, Object body) throws Exception {
        MvcResult res = mockMvc.perform(post(uri)
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("data");
    }
}
