package com.giahuygas.security;

import com.giahuygas.common.JsonErrorWriter;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Optional;
import java.util.Set;

/**
 * Đọc "Authorization: Bearer ..." và nạp người dùng vào SecurityContext.
 * Không khai báo @Component: filter được tạo trong SecurityConfig để không bị Spring Boot đăng ký lặp lần hai.
 */
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    /** Khi bị bắt đổi mật khẩu, chỉ các đường dẫn này được phép gọi. */
    private static final Set<String> ALLOWED_WHEN_PASSWORD_CHANGE_REQUIRED = Set.of(
            "/api/v1/auth/change-password",
            "/api/v1/auth/me",
            "/api/v1/auth/logout");

    private final JwtService jwtService;
    private final AppUserDetailsService userDetailsService;
    private final JsonErrorWriter errorWriter;

    public JwtAuthenticationFilter(JwtService jwtService, AppUserDetailsService userDetailsService, JsonErrorWriter errorWriter) {
        this.jwtService = jwtService;
        this.userDetailsService = userDetailsService;
        this.errorWriter = errorWriter;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String header = request.getHeader(HttpHeaders.AUTHORIZATION);
        if (header != null && header.startsWith("Bearer ")) {
            String token = header.substring(7).trim();
            Optional<AppUserDetails> user = jwtService.parseUserId(token)
                    .flatMap(userDetailsService::loadById)
                    .filter(AppUserDetails::isEnabled);
            if (user.isPresent()) {
                AppUserDetails details = user.get();
                if (details.isMustChangePassword() && !ALLOWED_WHEN_PASSWORD_CHANGE_REQUIRED.contains(request.getRequestURI())) {
                    errorWriter.write(response, HttpStatus.FORBIDDEN, "PASSWORD_CHANGE_REQUIRED",
                            "Bạn cần đổi mật khẩu trước khi tiếp tục");
                    return;
                }
                UsernamePasswordAuthenticationToken authentication =
                        new UsernamePasswordAuthenticationToken(details, null, details.getAuthorities());
                authentication.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
                SecurityContextHolder.getContext().setAuthentication(authentication);
            }
        }
        chain.doFilter(request, response);
    }
}
