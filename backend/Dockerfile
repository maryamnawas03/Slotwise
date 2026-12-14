# Built by the host (Render), so nothing here needs Docker on a laptop.

# 1. Build the jar. Tests run in GitHub Actions, so they are skipped here.
FROM eclipse-temurin:25-jdk-alpine AS build
WORKDIR /app
COPY .mvn .mvn
COPY mvnw pom.xml ./
RUN ./mvnw -B -q dependency:go-offline
COPY src src
RUN ./mvnw -B -q package -DskipTests && cp target/*.jar app.jar

# 2. Run it on a small JRE as a non-root user.
FROM eclipse-temurin:25-jre-alpine
WORKDIR /app
RUN addgroup -S app && adduser -S app -G app
COPY --from=build /app/app.jar app.jar
USER app

# Render's free instance has 512 MB. Keep the heap well under that, use the lean serial
# collector and the quick C1 compiler, and shrink thread stacks. Override with JAVA_TOOL_OPTIONS.
ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=60 -XX:+UseSerialGC -XX:TieredStopAtLevel=1 -Xss512k -XX:ReservedCodeCacheSize=48m"
# Render sets PORT; 8080 is the fallback in application.properties.
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]
