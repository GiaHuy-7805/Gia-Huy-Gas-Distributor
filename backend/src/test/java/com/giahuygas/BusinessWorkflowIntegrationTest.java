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
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MvcResult;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Kiểm thử tích hợp toàn luồng nghiệp vụ Workflow v2 trên PostgreSQL 16 thật (Testcontainers + Flyway V1–V5):
 * danh mục/kho, giá thỏa thuận, xác nhận đơn thiếu hàng (sinh đơn bổ sung), thu mua vỏ trả khách,
 * mượn/trả vỏ, thu nợ nâng ngưỡng, báo cáo/đối soát tiền mặt, lọc nhật ký và phân quyền ADMIN/MANAGER.
 */
class BusinessWorkflowIntegrationTest extends AbstractIntegrationTest {

    private static final ZoneId VN_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    @Autowired UserRepository userRepository;
    @Autowired RoleRepository roleRepository;
    @Autowired PasswordEncoder passwordEncoder;
    @Autowired ObjectMapper objectMapper;

    private String adminToken;
    private String managerToken;
    private String gas12CategoryId;
    private String brandId;
    private String gas12ProductId;
    private String quanCustomerId;
    private String leCustomerId;
    private String vangLaiCustomerId;

    @BeforeEach
    void setUpFixture() throws Exception {
        adminToken = loginUser(createActiveUser("it_admin", "ADMIN"));
        managerToken = loginUser(createActiveUser("it_manager", "MANAGER"));

        // Lấy danh mục GAS_NHO từ seed V2
        JsonNode cats = getData(adminToken, "/api/v1/categories?page=1&pageSize=20");
        for (JsonNode c : cats.get("items")) {
            if ("GAS_NHO".equals(c.get("code").asText())) {
                gas12CategoryId = c.get("id").asText();
                break;
            }
        }
        assertNotNull(gas12CategoryId);

        // Tạo thương hiệu & sản phẩm Gas 12kg giá mặc định 615.000đ + nhập tồn 10 bình
        brandId = postData(adminToken, "/api/v1/brands", Map.of(
                "code", "IT-PLX", "name", "Petrolimex IT", "description", "Test", "status", "ACTIVE"
        )).get("id").asText();

        String today = LocalDate.now(VN_ZONE).toString();
        gas12ProductId = postData(adminToken, "/api/v1/products", Map.of(
                "code", "IT-GAS12",
                "name", "Gas 12kg Petrolimex Test",
                "categoryId", gas12CategoryId,
                "brandId", brandId,
                "unit", "bình",
                "hasContainer", true,
                "cylinderWeightKg", 12,
                "status", "DANG_KINH_DOANH",
                "initialPrice", Map.of("price", 615000, "validFrom", today, "note", "Giá test")
        )).get("id").asText();

        postData(adminToken, "/api/v1/inventory/receive", Map.of(
                "lines", List.of(Map.of("productId", gas12ProductId, "quantity", 10)),
                "reference", "PN-IT-01",
                "note", "Nhập đầu kỳ test"
        ));

        // Tạo 3 nhóm khách hàng: QUAN (có giá thỏa thuận 595.000đ), LE, VANG_LAI
        quanCustomerId = postData(adminToken, "/api/v1/customers", Map.of(
                "name", "Quán Phở Test", "phone", "0905000101", "address", "10 Lê Hồng Phong", "group", "QUAN", "allowDebt", true
        )).get("summary").get("id").asText();

        postData(adminToken, "/api/v1/customers/" + quanCustomerId + "/agreed-prices", Map.of(
                "productId", gas12ProductId, "unitPrice", 595000, "effectiveFrom", today, "note", "Giá thỏa thuận test"
        ));

        leCustomerId = postData(adminToken, "/api/v1/customers", Map.of(
                "name", "Khách Lẻ Test", "phone", "0905000102", "address", "20 Trần Phú", "group", "LE", "allowDebt", true
        )).get("summary").get("id").asText();

        vangLaiCustomerId = postData(adminToken, "/api/v1/customers", Map.of(
                "name", "Khách Vãng Lai Test", "phone", "0905000103", "address", "Tại quầy", "group", "VANG_LAI", "allowDebt", false
        )).get("summary").get("id").asText();
    }

    @Test
    void quanNegotiatedPriceAndVangLaiNoDebtEnforced() throws Exception {
        // QUAN được tự động áp giá thỏa thuận 595.000đ (priceSource = GIA_THOA_THUAN)
        JsonNode draftQuan = postData(managerToken, "/api/v1/orders", Map.of(
                "customerId", quanCustomerId,
                "deliveryMode", "PICKUP",
                "lines", List.of(Map.of("productId", gas12ProductId, "quantity", 2, "shellCount", 0)),
                "note", "Test giá thỏa thuận"
        ));
        assertEquals(595000L, draftQuan.get("lines").get(0).get("unitPrice").asLong());
        assertEquals("GIA_THOA_THUAN", draftQuan.get("lines").get(0).get("priceSource").asText());
        assertEquals(1190000L, draftQuan.get("summary").get("totalAmount").asLong());

        // VANG_LAI bị chặn nếu thanh toán thiếu (không được nợ tiền)
        JsonNode draftVl = postData(managerToken, "/api/v1/orders", Map.of(
                "customerId", vangLaiCustomerId,
                "deliveryMode", "PICKUP",
                "lines", List.of(Map.of("productId", gas12ProductId, "quantity", 1, "shellCount", 0)),
                "note", "Test vãng lai"
        ));
        String vlOrderId = draftVl.get("summary").get("id").asText();
        String vlLineId = draftVl.get("lines").get(0).get("id").asText();

        mockMvc.perform(post("/api/v1/orders/" + vlOrderId + "/confirm")
                        .header("Authorization", "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "shellResolutions", List.of(Map.of("orderItemId", vlLineId, "collectedQuantity", 1, "borrowedQuantity", 0)),
                                "buybacks", List.of(),
                                "cashReceivedAmount", 100000,
                                "approveShortage", false,
                                "payoutConfirmed", false
                        ))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.error.code").value("DEBT_NOT_ALLOWED"));
    }

    @Test
    void confirmOrderWithShortageCreatesSupplementDraftOrder() throws Exception {
        // Tồn đang 10, đặt 13 bình → phải duyệt giảm + tự tạo đơn bổ sung 3 bình
        JsonNode draft = postData(managerToken, "/api/v1/orders", Map.of(
                "customerId", leCustomerId,
                "deliveryMode", "PICKUP",
                "lines", List.of(Map.of("productId", gas12ProductId, "quantity", 13, "shellCount", 0)),
                "note", "Đơn thiếu hàng test"
        ));
        String orderId = draft.get("summary").get("id").asText();
        String lineId = draft.get("lines").get(0).get("id").asText();

        // Chưa duyệt thiếu hàng → 409 INSUFFICIENT_STOCK
        mockMvc.perform(post("/api/v1/orders/" + orderId + "/confirm")
                        .header("Authorization", "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "shellResolutions", List.of(Map.of("orderItemId", lineId, "collectedQuantity", 10, "borrowedQuantity", 0)),
                                "buybacks", List.of(),
                                "cashReceivedAmount", 6150000,
                                "approveShortage", false,
                                "payoutConfirmed", false
                        ))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.error.code").value("INSUFFICIENT_STOCK"));

        // Duyệt thiếu hàng kèm lý do → đơn gốc chốt 10 bình, đơn bổ sung nháp 3 bình
        JsonNode confirmed = postData(managerToken, "/api/v1/orders/" + orderId + "/confirm", Map.of(
                "shellResolutions", List.of(Map.of("orderItemId", lineId, "collectedQuantity", 10, "borrowedQuantity", 0)),
                "buybacks", List.of(),
                "cashReceivedAmount", 6150000,
                "approveShortage", true,
                "shortageReason", "Kho chỉ còn 10 bình, tách 3 bình giao sau",
                "payoutConfirmed", false
        ));
        assertEquals("COMPLETED", confirmed.get("order").get("summary").get("status").asText());
        assertEquals(10L, confirmed.get("order").get("lines").get(0).get("quantity").asLong());
        assertNotNull(confirmed.get("supplement"));
        assertEquals("DRAFT", confirmed.get("supplement").get("summary").get("status").asText());
        assertEquals(3L, confirmed.get("supplement").get("lines").get(0).get("quantity").asLong());
    }

    @Test
    void shellBuybackExceedingTotalRequiresPayoutConfirmation() throws Exception {
        // Đặt 1 bình 615.000đ, bán lại 5 vỏ 12kg cùng hãng mới (5 × 150.000 = 750.000đ) -> cửa hàng chi trả khách 135.000đ
        JsonNode draft = postData(managerToken, "/api/v1/orders", Map.of(
                "customerId", leCustomerId,
                "deliveryMode", "PICKUP",
                "lines", List.of(Map.of("productId", gas12ProductId, "quantity", 1, "shellCount", 0)),
                "note", "Thu mua vỏ test"
        ));
        String orderId = draft.get("summary").get("id").asText();
        String lineId = draft.get("lines").get(0).get("id").asText();

        // payoutConfirmed = false → 409 PAYOUT_NOT_CONFIRMED
        mockMvc.perform(post("/api/v1/orders/" + orderId + "/confirm")
                        .header("Authorization", "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "shellResolutions", List.of(Map.of("orderItemId", lineId, "collectedQuantity", 1, "borrowedQuantity", 0)),
                                "buybacks", List.of(Map.of("cylinderWeightKg", 12, "condition", "SAME_BRAND_NEW", "quantity", 5)),
                                "cashReceivedAmount", 0,
                                "approveShortage", false,
                                "payoutConfirmed", false
                        ))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.error.code").value("PAYOUT_NOT_CONFIRMED"));

        // payoutConfirmed = true → COMPLETED với totalAmount = 0, storePayoutAmount = 135.000đ
        JsonNode confirmed = postData(managerToken, "/api/v1/orders/" + orderId + "/confirm", Map.of(
                "shellResolutions", List.of(Map.of("orderItemId", lineId, "collectedQuantity", 1, "borrowedQuantity", 0)),
                "buybacks", List.of(Map.of("cylinderWeightKg", 12, "condition", "SAME_BRAND_NEW", "quantity", 5)),
                "cashReceivedAmount", 0,
                "approveShortage", false,
                "payoutConfirmed", true
        ));
        assertEquals(0L, confirmed.get("order").get("summary").get("totalAmount").asLong());
        assertEquals(135000L, confirmed.get("order").get("summary").get("storePayoutAmount").asLong());
    }

    @Test
    void borrowedShellLifecycleAndReturnShellsReducesBalance() throws Exception {
        JsonNode draft = postData(managerToken, "/api/v1/orders", Map.of(
                "customerId", quanCustomerId,
                "deliveryMode", "PICKUP",
                "lines", List.of(Map.of("productId", gas12ProductId, "quantity", 3, "shellCount", 0)),
                "note", "Mượn vỏ test"
        ));
        String orderId = draft.get("summary").get("id").asText();
        String lineId = draft.get("lines").get(0).get("id").asText();

        JsonNode confirmed = postData(managerToken, "/api/v1/orders/" + orderId + "/confirm", Map.of(
                "shellResolutions", List.of(Map.of("orderItemId", lineId, "collectedQuantity", 1, "borrowedQuantity", 2)),
                "buybacks", List.of(),
                "cashReceivedAmount", 1785000,
                "approveShortage", false,
                "payoutConfirmed", false
        ));
        assertEquals("MUON_VO", confirmed.get("order").get("summary").get("shellStatus").asText());
        assertEquals(2L, confirmed.get("order").get("shellOutstanding").asLong());

        // Thu hồi 1 vỏ → còn mượn đúng 1 vỏ
        JsonNode afterReturn = postData(managerToken, "/api/v1/orders/" + orderId + "/return-shells", Map.of("quantity", 1));
        assertEquals(1L, afterReturn.get("shellOutstanding").asLong());

        // API /shells/debts phản ánh đúng số vỏ còn nợ = 1
        JsonNode shellDebts = getData(managerToken, "/api/v1/shells/debts?page=1&pageSize=20");
        assertEquals(1L, shellDebts.get("total").asLong());
        assertEquals(1L, shellDebts.get("items").get(0).get("outstandingQuantity").asLong());
    }

    @Test
    void debtPaymentAndConsecutiveOntimeThresholdUpgrade() throws Exception {
        LocalDate dueDate = LocalDate.now(VN_ZONE).plusDays(7);

        // Thực hiện 2 đơn ghi nợ và trả đủ đúng hạn liên tiếp → concurrentDebtThreshold tăng từ 1 → 2
        for (int i = 0; i < 2; i++) {
            JsonNode draft = postData(managerToken, "/api/v1/orders", Map.of(
                    "customerId", leCustomerId,
                    "deliveryMode", "PICKUP",
                    "lines", List.of(Map.of("productId", gas12ProductId, "quantity", 1, "shellCount", 0)),
                    "note", "Đơn nợ #" + (i + 1)
            ));
            String orderId = draft.get("summary").get("id").asText();
            String lineId = draft.get("lines").get(0).get("id").asText();

            postData(managerToken, "/api/v1/orders/" + orderId + "/confirm", Map.of(
                    "shellResolutions", List.of(Map.of("orderItemId", lineId, "collectedQuantity", 1, "borrowedQuantity", 0)),
                    "buybacks", List.of(),
                    "cashReceivedAmount", 200000,
                    "debtDueDate", dueDate.toString(),
                    "approveShortage", false,
                    "payoutConfirmed", false
            ));

            JsonNode debts = getData(managerToken, "/api/v1/debts?status=CHUA_DEN_HAN&page=1&pageSize=20");
            String recId = debts.get("items").get(0).get("id").asText();
            long remaining = debts.get("items").get(0).get("remaining").asLong();
            assertEquals(415000L, remaining);

            postData(managerToken, "/api/v1/debts/" + recId + "/payments", Map.of(
                    "amount", remaining, "note", "Trả đủ đúng hạn lần " + (i + 1)
            ));
        }

        JsonNode custDetail = getData(managerToken, "/api/v1/customers/" + leCustomerId);
        assertEquals(2, custDetail.get("summary").get("concurrentDebtThreshold").asInt());
        assertEquals(0L, custDetail.get("summary").get("totalDebt").asLong());
    }

    @Test
    void dashboardReportsInvoicesAndAuditFiltersWorkEndToEnd() throws Exception {
        JsonNode draft = postData(adminToken, "/api/v1/orders", Map.of(
                "customerId", quanCustomerId,
                "deliveryMode", "PICKUP",
                "lines", List.of(Map.of("productId", gas12ProductId, "quantity", 2, "shellCount", 0)),
                "note", "Đơn báo cáo"
        ));
        String orderId = draft.get("summary").get("id").asText();
        String lineId = draft.get("lines").get(0).get("id").asText();

        // Hóa đơn tạm tính hoạt động trên đơn nháp
        JsonNode prov = getData(adminToken, "/api/v1/orders/" + orderId + "/provisional-invoice");
        assertEquals(1190000L, prov.get("totalAmount").asLong());

        // Hoàn thành đơn
        postData(adminToken, "/api/v1/orders/" + orderId + "/confirm", Map.of(
                "shellResolutions", List.of(Map.of("orderItemId", lineId, "collectedQuantity", 2, "borrowedQuantity", 0)),
                "buybacks", List.of(),
                "cashReceivedAmount", 1190000,
                "approveShortage", false,
                "payoutConfirmed", false
        ));

        // Kiểm tra Dashboard, Báo cáo doanh thu (kèm đối soát tiền mặt), Hóa đơn & Lọc nhật ký
        JsonNode dash = getData(adminToken, "/api/v1/dashboard");
        assertTrue(dash.get("todayRevenue").get("amount").asLong() >= 1190000L);

        JsonNode rev = getData(adminToken, "/api/v1/reports/revenue?granularity=DAY&group=ALL");
        assertTrue(rev.get("current").get("revenue").asLong() >= 1190000L);
        assertTrue(rev.get("cashCollectedAmount").asLong() >= 1190000L);

        JsonNode invs = getData(adminToken, "/api/v1/invoices?page=1&pageSize=10");
        assertTrue(invs.get("total").asLong() >= 1L);

        JsonNode auditCreate = getData(adminToken, "/api/v1/audit-logs?action=CREATE&module=ORDER");
        assertTrue(auditCreate.get("total").asLong() >= 1L);
    }

    @Test
    void shipperSettlementAndRefillRemindersReportsWorkEndToEnd() throws Exception {
        // Tạo 1 người giao hàng và lập 1 đơn giao tận nơi
        String shipperId = postData(adminToken, "/api/v1/delivery-persons", Map.of(
                "fullName", "Anh Minh Shipper Test", "phone", "0905888999"
        )).get("id").asText();

        JsonNode draft = postData(managerToken, "/api/v1/orders", Map.of(
                "customerId", quanCustomerId,
                "deliveryMode", "DELIVERY",
                "shipperId", shipperId,
                "lines", List.of(Map.of("productId", gas12ProductId, "quantity", 2, "shellCount", 0)),
                "note", "Test chốt ca giao nhận"
        ));
        String orderId = draft.get("summary").get("id").asText();
        String lineId = draft.get("lines").get(0).get("id").asText();

        // Xác nhận đơn: thu 1 vỏ, mượn 1 vỏ, thu tiền mặt 1.000.000đ, ghi nợ 190.000đ
        String dueDate = LocalDate.now(VN_ZONE).plusDays(5).toString();
        postData(managerToken, "/api/v1/orders/" + orderId + "/confirm", Map.of(
                "shellResolutions", List.of(Map.of("orderItemId", lineId, "collectedQuantity", 1, "borrowedQuantity", 1)),
                "buybacks", List.of(),
                "cashReceivedAmount", 1000000,
                "debtDueDate", dueDate,
                "approveShortage", false,
                "payoutConfirmed", false
        ));

        String today = LocalDate.now(VN_ZONE).toString();
        JsonNode settlement = getData(managerToken, "/api/v1/reports/shipper-settlement?date=" + today);
        assertEquals(today, settlement.get("date").asText());
        assertEquals(1L, settlement.get("totalOrders").asLong());
        assertEquals(0L, settlement.get("pendingDrafts").asLong());
        assertEquals(1000000L, settlement.get("totalNetCashToSubmit").asLong());
        assertEquals(190000L, settlement.get("totalDebtCreated").asLong());
        assertEquals(1L, settlement.get("totalShellsReturned12").asLong());
        assertEquals(1, settlement.get("shippers").size());
        assertEquals("Anh Minh Shipper Test", settlement.get("shippers").get(0).get("shipperName").asText());
        assertEquals(1L, settlement.get("shippers").get(0).get("shellsBorrowed12").asLong());

        // Kiểm tra báo cáo hiệu suất nhân viên giao hàng (so sánh thưởng cuối năm)
        JsonNode perf = getData(managerToken, "/api/v1/reports/shipper-performance?from=" + today + "&to=" + today);
        assertEquals(1L, perf.get("totalCompletedOrders").asLong());
        assertEquals(1190000L, perf.get("totalOrderAmount").asLong());
        assertEquals(2L, perf.get("totalCylinders12").asLong());
        assertEquals("Anh Minh Shipper Test", perf.get("topPerformerName").asText());
        assertEquals(100.0, perf.get("employees").get(0).get("revenueSharePercent").asDouble());

        // Endpoint nhắc chu kỳ gọi gas trả cấu trúc hợp lệ (không lỗi SQL / không crash)
        JsonNode reminders = getData(managerToken, "/api/v1/reports/refill-reminders");
        assertNotNull(reminders.get("totalCount"));
        assertTrue(reminders.get("items").isArray());

        // Kiểm tra đồng bộ thông báo hoạt động không lỗi (sau khi đơn xuất 2 bình, tồn 8 < 10 -> tự sinh LOW_STOCK)
        JsonNode notifs = getData(managerToken, "/api/v1/notifications");
        assertTrue(notifs.isArray() && notifs.size() >= 1);

        // Kiểm tra danh mục Bếp & Linh kiện (V6) + gắn linh kiện riêng/dùng chung
        JsonNode cats = getData(adminToken, "/api/v1/categories?page=1&pageSize=20");
        String stoveCatId = null, partCatId = null;
        for (JsonNode c : cats.get("items")) {
            if ("BEP_GAS".equals(c.get("code").asText())) stoveCatId = c.get("id").asText();
            if ("LINH_KIEN_BEP".equals(c.get("code").asText())) partCatId = c.get("id").asText();
        }
        assertNotNull(stoveCatId);
        assertNotNull(partCatId);

        String stoveId = postData(adminToken, "/api/v1/products", Map.of(
                "code", "IT-BEP-360", "name", "Bếp Rinnai RV-360 IT", "categoryId", stoveCatId, "brandId", brandId,
                "unit", "cái", "hasContainer", false, "status", "DANG_KINH_DOANH",
                "initialPrice", Map.of("price", 1150000, "validFrom", today, "note", "Giá bếp test")
        )).get("id").asText();
        String partId = postData(adminToken, "/api/v1/products", Map.of(
                "code", "IT-LK-MD", "name", "Miếng đồng Rinnai IT", "categoryId", partCatId, "brandId", brandId,
                "unit", "cái", "hasContainer", false, "status", "DANG_KINH_DOANH",
                "initialPrice", Map.of("price", 95000, "validFrom", today, "note", "Giá linh kiện test")
        )).get("id").asText();

        JsonNode linked = postData(managerToken, "/api/v1/stoves/compatibilities", Map.of(
                "stoveProductId", stoveId, "partProductId", partId, "isUniversal", false, "partRole", "MAM_CHIA_LUA", "note", "Chuẩn RV-360"
        ));
        assertEquals(1, linked.get("stoves").size());
        assertEquals(1, linked.get("stoves").get(0).get("dedicatedParts").size());
        assertEquals("Miếng đồng Rinnai IT", linked.get("stoves").get(0).get("dedicatedParts").get(0).get("name").asText());

        // Kiểm tra quy tắc danh sách & tìm kiếm sản phẩm: luôn ưu tiên Gas lên đầu và gõ "gas" không lẫn bếp
        JsonNode allProducts = getData(managerToken, "/api/v1/products?status=DANG_KINH_DOANH&page=1&pageSize=100");
        assertTrue(allProducts.get("items").size() >= 2);
        String firstCategory = allProducts.get("items").get(0).get("categoryCode").asText();
        assertTrue("GAS_NHO".equals(firstCategory) || "GAS_LON".equals(firstCategory));

        JsonNode gasOnly = getData(managerToken, "/api/v1/products?search=gas&status=DANG_KINH_DOANH&page=1&pageSize=100");
        assertTrue(gasOnly.get("items").size() >= 1);
        for (JsonNode item : gasOnly.get("items")) {
            String cat = item.get("categoryCode").asText();
            assertTrue("GAS_NHO".equals(cat) || "GAS_LON".equals(cat) || item.get("hasContainer").asBoolean());
        }
    }

    @Test
    void customerStatusToggleAndManagerRbacEnforced() throws Exception {
        // Đổi trạng thái khách hàng HOAT_DONG -> NGUNG
        JsonNode stopped = patchData(adminToken, "/api/v1/customers/" + leCustomerId + "/status", Map.of("status", "NGUNG"));
        assertEquals("NGUNG", stopped.get("summary").get("status").asText());

        // MANAGER bị chặn 403 ở các API chỉ dành cho ADMIN
        mockMvc.perform(get("/api/v1/audit-logs").header("Authorization", "Bearer " + managerToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(patch("/api/v1/customers/" + leCustomerId + "/debt-mode")
                        .header("Authorization", "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"debtMode\":\"THEO_KY\"}"))
                .andExpect(status().isForbidden());

        mockMvc.perform(put("/api/v1/settings/store-profile")
                        .header("Authorization", "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Test\",\"address\":\"Test\",\"phone\":\"0905\",\"taxCode\":\"\",\"invoiceFooter\":\"\",\"paperSize\":\"A5\"}"))
                .andExpect(status().isForbidden());
    }

    /* -------------------------------- Helpers -------------------------------- */

    private User createActiveUser(String username, String roleCode) {
        User u = new User();
        u.setUsername(username);
        u.setPasswordHash(passwordEncoder.encode("Pass1234"));
        u.setFullName("IT " + username);
        u.setStatus(User.STATUS_ACTIVE);
        u.setMustChangePassword(false);
        Role role = roleRepository.findByCode(roleCode).orElseThrow();
        u.getRoles().add(role);
        return userRepository.saveAndFlush(u);
    }

    private String loginUser(User user) throws Exception {
        MvcResult r = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"" + user.getUsername() + "\",\"password\":\"Pass1234\"}"))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(r.getResponse().getContentAsString()).get("data").get("accessToken").asText();
    }

    private JsonNode getData(String token, String url) throws Exception {
        MvcResult r = mockMvc.perform(get(url).header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(r.getResponse().getContentAsString()).get("data");
    }

    private JsonNode postData(String token, String url, Object body) throws Exception {
        MvcResult r = mockMvc.perform(post(url)
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(r.getResponse().getContentAsString()).get("data");
    }

    private JsonNode patchData(String token, String url, Object body) throws Exception {
        MvcResult r = mockMvc.perform(patch(url)
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(r.getResponse().getContentAsString()).get("data");
    }
}
