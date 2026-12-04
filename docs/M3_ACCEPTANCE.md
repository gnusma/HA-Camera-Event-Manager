# M3 verification in disposable Home Assistant

Use the same WSL distro, local accounts, ports and Core versions from
[M2 verification](M2_ACCEPTANCE.md). The fixture camera renders generated
JPEGs and the fixture push service records submissions. The mailbox runs a
real SMTP conversation over TLS and accepts only its reserved synthetic
addresses. It never relays. Keep its process, key and mail outside source.

1. Build the bundle and run portable and HA fixture checks. Copy source,
   tests and scripts into the Linux worktree. While both instances are
   stopped, run `python3 scripts/install-m1-fixture.py VERSION --milestone M3`
   for each named disposable Core. The helper keeps matching M2 code and
   private settings backups.
2. In the Linux worktree create the ignored `.ha-cem-dev/m3-smtp` directory
   and generate a temporary TLS certificate:

   ```bash
   umask 077
   mkdir -p .ha-cem-dev/m3-smtp
   openssl req -x509 -newkey rsa:2048 -nodes -days 7 -subj /CN=localhost \
     -addext subjectAltName=IP:127.0.0.1,DNS:localhost \
     -keyout .ha-cem-dev/m3-smtp/key.pem -out .ha-cem-dev/m3-smtp/cert.pem
   python3 scripts/synthetic-smtp.py
   ```

3. Use a separate Linux process for the selected HA venv. The shipped
   Core SMTP manifest for both versions requires `aiosmtplib==5.1.3`.
   Set `REQUESTS_CA_BUNDLE` to the absolute fixture certificate path for
   that HA process only. Start the selected Core with its matching
   disposable config. The test CA does not change Windows or production
   trust stores. Run one Core at a time.
4. From Windows set `HA_CEM_M3_TLS=1`, run
   `node frontend/scripts/prepare-m1-fixture.mjs VERSION`, then run
   `npm run test:ha --prefix frontend` with that disposable instance's
   administrator and reader sessions. The prep helper enables only the
   fixed fixture TLS recipient. The browser exercises actual native capture,
   exact event links, legacy-script adapter calls, pause changes and channel
   filtering. SMTP submission is checked separately from received MIME.
5. In Linux run `python3 scripts/inspect-m3-mail.py VERSION` to compare each
   captured email's decoded JPEG bytes to the associated indexed event files.
   The checker opens the matching Core DB read-only.
6. Preserve screenshots. Run `node frontend/scripts/restart-proof.mjs VERSION prepare`.
   Stop and restart that Core as in M2. With the new throwaway session
   refreshed, run the proof helper with `verify` and the browser suite with
   `HA_CEM_RESUME_ONLY=1`. The proof checks a saved JPEG digest and the
   indefinite pause. The resume test waits for a one-minute pause to cease
   applying and confirms the indefinite pause remains. Stop both isolated
   processes afterward.

For the remaining Android check, use a test Companion account on an
authorized disposable HA instance and existing test LAN and tunnel access.
Check the device channel and inline preview, then open Snapshot and body
links for two successive events in both environments. Verify Archive and
explicit Live View separately. Record what the device actually displayed.
No live hardware, vendor account or production configuration is required
for the WSL tests above.
