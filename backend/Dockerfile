# Build stage — the repo has no Maven wrapper, so the toolchain comes from the image.
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /app

# Dependencies resolve in their own layer so a source-only change does not re-download them.
COPY pom.xml .
RUN mvn -B dependency:go-offline

COPY src ./src
RUN mvn -B clean package -DskipTests

# Runtime stage — JRE only, so the Maven cache and JDK never reach the deployed image.
FROM eclipse-temurin:21-jre
WORKDIR /app

COPY --from=build /app/target/trip-planner-backend-1.0.0.jar app.jar

# Render's free instance has 512MB. The JVM's default heap sizing assumes it owns the machine and
# will be OOM-killed by the container limit, so cap the heap as a share of the cgroup limit.
ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=70"

# Informational only: the app binds ${PORT}, which the platform injects.
EXPOSE 8080

ENTRYPOINT ["java", "-jar", "app.jar"]
