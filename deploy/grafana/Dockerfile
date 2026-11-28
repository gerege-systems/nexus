# The users' Grafana: one image a platform builds as it is and configures by environment alone (README.md), and the dashboards boards.mjs writes.
# The version is the one the operators' Grafana runs; the plugin is pinned and baked in, so a start needs no network.
FROM grafana/grafana:13.2.4

# Outside /var/lib/grafana: a volume mounted there (the sessions) must not hide the plugin.
ENV GF_PATHS_PLUGINS=/opt/grafana/plugins
USER root
RUN mkdir -p /opt/grafana/plugins && chown -R grafana:root /opt/grafana
USER grafana
RUN grafana cli --pluginsDir /opt/grafana/plugins plugins install yesoreyeram-infinity-datasource 4.1.8

COPY grafana.ini /etc/grafana/grafana.ini
COPY provisioning /etc/grafana/provisioning
COPY dashboards /opt/grafana/dashboards
