# ---------- 1) Build the Angular frontend ----------
FROM node:22-alpine AS web
WORKDIR /web
COPY frontend/package.json ./
RUN npm install --no-audit --no-fund
COPY frontend/ ./
RUN npm run build

# ---------- 2) Build the Spring Boot API (with the frontend baked in) ----------
FROM maven:3.9-eclipse-temurin-21 AS api
WORKDIR /api
COPY backend/pom.xml ./
COPY backend/src ./src
COPY --from=web /web/dist/luvana/browser ./src/main/resources/static
RUN mvn -B -q package -DskipTests

# ---------- 3) Small runtime image ----------
FROM eclipse-temurin:21-jre-alpine
RUN addgroup -S luvana && adduser -S luvana -G luvana
WORKDIR /app
COPY --from=api /api/target/luvana.jar app.jar
USER luvana

# Keep memory low enough for 512 MB free-tier hosts.
ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=65 -XX:+UseSerialGC -Xss512k -XX:TieredStopAtLevel=1"
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]
