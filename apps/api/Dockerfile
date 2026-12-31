# syntax=docker/dockerfile:1
FROM eclipse-temurin:25-jdk-noble AS build
WORKDIR /src
COPY . .
# Test đã chạy ở CI trước bước này, trên PostgreSQL thật.
RUN --mount=type=cache,target=/root/.m2 ./mvnw -B -q -ntp -Dmaven.test.skip=true package \
 && java -Djarmode=tools -jar target/omnistock-api-*.jar extract --layers --destination /out \
 && mv /out/application/omnistock-api-*.jar /out/application/app.jar

FROM eclipse-temurin:25-jre-noble
# Bản vá của Ubuntu ra sớm hơn image nền; CI chặn nếu còn lỗ hổng đã có bản vá.
RUN apt-get update && apt-get -y upgrade && rm -rf /var/lib/apt/lists/*
WORKDIR /app
# Thư viện ít đổi nằm ở lớp riêng, nên mỗi lần phát hành chỉ tải lại lớp cuối.
COPY --from=build /out/dependencies/ ./
COPY --from=build /out/spring-boot-loader/ ./
COPY --from=build /out/snapshot-dependencies/ ./
COPY --from=build /out/application/ ./
USER 10001:10001
EXPOSE 8080
ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=70 -XX:+ExitOnOutOfMemoryError"
HEALTHCHECK --interval=10s --timeout=3s --start-period=60s --start-interval=2s \
  CMD ["bash", "-c", "exec 3<>/dev/tcp/127.0.0.1/8080 && printf 'GET /actuator/health/readiness HTTP/1.0\\r\\n\\r\\n' >&3 && grep -q '\"UP\"' <&3"]
ENTRYPOINT ["java", "-jar", "app.jar"]
