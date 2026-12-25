package com.giahuygas.notification;

import com.giahuygas.common.ApiResponse;
import com.giahuygas.security.AppUserDetails;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/notifications")
@Tag(name = "Notifications", description = "Thông báo nhắc nợ 3 mốc và cảnh báo tồn kho thấp (đánh dấu đọc theo từng người dùng)")
public class NotificationController {

    private final NotificationService notificationService;

    public NotificationController(NotificationService notificationService) {
        this.notificationService = notificationService;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('NOTIFICATION_READ')")
    @Operation(summary = "Danh sách thông báo của người dùng hiện tại")
    public ApiResponse<List<NotificationService.NotificationDto>> list(@AuthenticationPrincipal AppUserDetails principal) {
        return ApiResponse.ok(notificationService.listForUser(principal.getId()));
    }

    @PostMapping("/{id}/read")
    @PreAuthorize("hasAuthority('NOTIFICATION_READ')")
    @Operation(summary = "Đánh dấu đã đọc một thông báo")
    public ApiResponse<Void> markRead(@PathVariable UUID id, @AuthenticationPrincipal AppUserDetails principal) {
        notificationService.markRead(id, principal.getId());
        return ApiResponse.ok("Đã đánh dấu đã đọc", null);
    }

    @PostMapping("/read-all")
    @PreAuthorize("hasAuthority('NOTIFICATION_READ')")
    @Operation(summary = "Đánh dấu đã đọc tất cả thông báo")
    public ApiResponse<Void> markAllRead(@AuthenticationPrincipal AppUserDetails principal) {
        notificationService.markAllRead(principal.getId());
        return ApiResponse.ok("Đã đánh dấu đọc tất cả", null);
    }
}
