# syntax=docker/dockerfile:1

FROM maven:3.9.9-eclipse-temurin-21-alpine AS build
WORKDIR /app

# Dùng Google Maven Central Asia Mirror để tránh bị Maven Central chặn 429 trên Render
COPY maven-settings.xml /root/.m2/settings.xml
COPY pom.xml ./
RUN mvn -B -ntp dependency:resolve dependency:resolve-plugins

COPY src ./src
RUN mvn -B -ntp -DskipTests package

FROM eclipse-temurin:21-jre-alpine AS runtime
WORKDIR /app

RUN addgroup -S app && adduser -S app -G app
COPY --from=build /app/target/*.jar /app/app.jar
RUN chown -R app:app /app

USER app
EXPOSE 8080

HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=5 \
  CMD sh -c 'wget -qO- "http://127.0.0.1:${PORT:-8080}/api/v1/health" || exit 1'

# Giới hạn 62% RAM heap để chạy ổn định trên gói miễn phí Render (512MB RAM) không bị OOMKilled
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=62.0", "-Djava.security.egd=file:/dev/./urandom", "-jar", "/app/app.jar"]
