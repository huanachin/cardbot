FROM mcr.microsoft.com/devcontainers/base:noble
COPY zscaler.crt /usr/local/share/ca-certificates/zscaler.crt
RUN apt-get update && apt-get install -y ca-certificates && update-ca-certificates
