#!/usr/bin/env bash
#
# Build (if needed) and run NovaCart.
# The Spring Boot backend also serves the frontend, so this single command
# starts both at http://localhost:8080
#
set -euo pipefail

cd "$(dirname "$0")"

JAR="target/eplatform-0.0.1-SNAPSHOT.jar"

if ! command -v java >/dev/null 2>&1; then
  echo "Java is required (JDK 21+). Install it and try again." >&2
  exit 1
fi

# Rebuild if the jar is missing or any source/config is newer than the jar.
needs_build=0
if [ ! -f "$JAR" ]; then
  needs_build=1
elif [ -n "$(find src pom.xml -newer "$JAR" -print -quit 2>/dev/null)" ]; then
  needs_build=1
fi

if [ "$needs_build" -eq 1 ]; then
  if ! command -v mvn >/dev/null 2>&1; then
    echo "Maven is required to build the app. Install Maven or build the jar first." >&2
    exit 1
  fi
  echo "Building NovaCart..."
  mvn -q -DskipTests package
fi

echo "Starting NovaCart at http://localhost:8080 (Ctrl+C to stop)"
exec java -jar "$JAR" "$@"
