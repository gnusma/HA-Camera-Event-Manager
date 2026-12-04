# Camera Event Manager App for Home Assistant OS

Camera Event Manager runs camera event rules, a private archive, notifications
and pause timers in a Supervisor-managed container. Its companion integration
provides the native sidebar, authenticated event links and Home Assistant actions.

[Add the App repository to Home Assistant](https://my.home-assistant.io/redirect/supervisor_add_addon_repository/?repository_url=https%3A%2F%2Fgithub.com%2Fgnusma%2FHA-Camera-Event-Manager-Apps)

1. Install the matching Camera Event Manager integration from its
   [Marketplace repository](https://github.com/gnusma/HA-Camera-Event-Manager).
   An existing integration update takes effect after a Core restart.
2. Add `https://github.com/gnusma/HA-Camera-Event-Manager-Apps` under
   **Settings → Apps → Install app → Repositories**. Use that exact URL
   so Home Assistant assigns the expected App identity. Install **Camera
   Event Manager**. Supervisor builds the initial image on the HAOS host.
3. Configure the same private pairing key in the App and in the integration's
   **Configure** dialog. Select **Run in the HAOS App** and **GitHub App Store
   repository** in that dialog. Follow the [migration instructions](https://github.com/gnusma/HA-Camera-Event-Manager/blob/main/docs/HAOS_APP_MIGRATION.md)
   to import an archive or start with an empty test archive.
4. Start the App, then open **Camera Event Manager** in the sidebar. After
   confirming the App is paired and the data is present, turn on **Auto update**
   on its App information page.

Supervisor detects new App versions in this repository. A compatible App update
rebuilds and restarts the App container, keeping Core running. Its private data
persists under the same App identity. Updates to the Core bridge use Marketplace
and still require the Core restart shown there.
