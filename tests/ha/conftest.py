"""HA's real fixtures in a separate Linux/Python 3.14 environment."""

import pytest


@pytest.fixture(autouse=True)
def custom_integrations(enable_custom_integrations, hass, tmp_path):
    """Load local code and give each test its own event files and database."""
    hass.config.config_dir = str(tmp_path)
    yield
