FROM ghcr.io/home-assistant/home-assistant:2026.12.0

WORKDIR /opt/ha-cem
COPY custom_components/ha_cem/ custom_components/ha_cem/
COPY worker/ haos_app/

ENTRYPOINT ["python3", "-m", "haos_app.worker"]
