"""Install the declared Core manifests needed by the minimal real-HA UI spike."""

import importlib.metadata
import json
import subprocess
import sys
from pathlib import Path

version = importlib.metadata.version("homeassistant")
if version not in {"2026.10.4", "2026.12.0"}:
    raise SystemExit("Use a separate venv with a declared Core target installed")
package = Path(
    importlib.metadata.distribution("homeassistant").locate_file("homeassistant")
)
requirements: list[str] = []
# The services metadata API imports Assist entity classes even though this test
# config never enables a voice pipeline. Install libraries, not integrations.
for domain in ("frontend", "assist_pipeline"):
    manifest = json.loads(
        (package / "components" / domain / "manifest.json").read_text()
    )
    requirements.extend(manifest.get("requirements", []))
subprocess.run([sys.executable, "-m", "pip", "install", *requirements], check=True)
