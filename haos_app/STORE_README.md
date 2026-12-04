# Camera Event Manager App for Home Assistant OS

Camera Event Manager discovers Home Assistant cameras and sensors, runs monitoring
rules and keeps a private archive of snapshots. It uses the Home Assistant login
through Ingress. The App runs independently of Home Assistant Core.

[Add the App repository to Home Assistant](https://my.home-assistant.io/redirect/supervisor_add_addon_repository/?repository_url=https%3A%2F%2Fgithub.com%2Fgnusma%2FHA-Camera-Event-Manager-Apps)

1. Use Home Assistant OS with Core and Supervisor 2026.12.0 or newer.
2. In **Settings → Apps**, install **Camera Event Manager** from this repository.
   Supervisor builds its image on the Home Assistant host.
3. Choose **Start** and then **Open Web UI**. Enable **Show in sidebar** to
   open Camera Event Manager from Home Assistant's menu. The App is admin-only.
4. Enable **Auto update** to receive future compatible App updates. Install and
   update operations for the standalone App use Supervisor and its own container.

Existing `0.9.3` App users should back up before choosing the first standalone
update manually. Keep the same App installation so Supervisor keeps its data.
For a different App installation, enable **Restore archive backup** only after staging
the verified `import` directory. See the [installation and migration guide](https://github.com/gnusma/HA-Camera-Event-Manager/blob/main/docs/HAOS_APP_MIGRATION.md#standalone-app-094-or-later).

SMTP is optional. Configure a TLS or STARTTLS destination in the App, then
select it in Monitoring Profiles. Android links open events inside Home
Assistant. Background notification images are unavailable in standalone mode.
