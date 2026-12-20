# Touchscreen Input Toggle

A GNOME Shell extension that enables or disables touchscreen touch input at
runtime from the Quick Settings menu — no logout, restart, or driver unload
required. Touchpads, mice, and keyboards are unaffected.

## Screenshots

![Touchscreen Input Toggle tile in Quick Settings with the touchscreen off](screenshots/quick-settings.png)

![Touchscreen Input Toggle preferences showing setup status and instructions](screenshots/preferences.png)

## How it works

The extension discovers input devices tagged `ID_INPUT_TOUCHSCREEN=1` by udev
and toggles each kernel input device's `/sys/class/input/inputN/inhibited`
attribute. When inhibited, the kernel stops delivering touch events to
libinput/Mutter, so touches are ignored by the compositor and all Wayland
clients. Re-enabling writes `0` and touch works again immediately.

Because sysfs input attributes are root-owned, toggling uses a small helper
installed at `/usr/local/libexec/touchscreen-toggle-helper`. A PolicyKit action
installed alongside it permits the active local session to run only that
helper (with no arguments other than `enable` or `disable`) through `pkexec`,
so toggling does not prompt for a password. The helper itself accepts no
device paths or arbitrary values.

Requires a kernel that exposes the input `inhibited` attribute (present in
Fedora 45's kernel; check for `/sys/class/input/input*/inhibited`). If the
helper, attribute, or PolicyKit action is unavailable, the Quick Settings tile
shows "Setup required" or "Unavailable" and is not clickable.

## Install

### From extensions.gnome.org

Install the extension from extensions.gnome.org, then set up the root-owned
helper and PolicyKit action once from the public repository:

```sh
git clone https://github.com/denzilferreira/gnome-shell-touchscreen-toggle.git
sudo ./gnome-shell-touchscreen-toggle/install.sh
```

Open Quick Settings again to refresh the extension status after installing the
helper.

### From source

```sh
git clone https://github.com/denzilferreira/gnome-shell-touchscreen-toggle.git
cd gnome-shell-touchscreen-toggle

# 1. Install the privileged helper and PolicyKit action once
sudo ./install.sh

# 2. Copy the extension into your user extensions directory under the UUID
#    declared in metadata.json
uuid=$(sed -n 's/^ *"uuid": *"\([^"]*\)".*/\1/p' metadata.json)
dest="${XDG_DATA_HOME:-$HOME/.local/share}/gnome-shell/extensions/$uuid"
mkdir -p "$dest"
cp extension.js prefs.js metadata.json README.md LICENSE "$dest/"

# 3. Enable the extension
gnome-extensions enable "$uuid"
```

Log out and back in (or enable the extension from the Extensions app if it is
not already enabled), then click the **Touchscreen** tile in Quick Settings.

To remove the privileged pieces later:

```sh
sudo ./uninstall.sh
```

## Usage

Open Quick Settings (top-right system menu). The **Touchscreen** tile shows:

- **On** / checked: touchscreen input is enabled.
- **Off** / unchecked: touchscreen input is disabled. A small
  `touch-disabled-symbolic` icon also appears in the top bar as a reminder.
- **Unavailable** / **Setup required**: no supported touchscreen was found or
  the helper/policy has not been installed.

Extension preferences (open from the Extensions app or with
`gnome-extensions prefs touchscreen-toggle@denzilferreira.github.io`) show the
setup status, the helper setup commands with a copy button, and next steps.

Clicking the tile toggles all detected touchscreen input devices together.
Keep a keyboard or mouse handy when disabling touch on a touch-only device.

The state is read from the kernel each time, so it is never persisted across
reboots: after a reboot touch input starts enabled again. This avoids locking
out a touch-only device across restarts.

## Files

- `extension.js` — Quick Settings tile, panel reminder icon, hotplug refresh.
- `prefs.js` — preferences page with setup status and copyable install command.
- `touchscreen-toggle-helper` — POSIX shell helper using `udevadm` and sysfs.
- `io.github.denzilferreira.touchscreen-toggle.policy` — PolicyKit action tied to the
  installed helper path.
- `install.sh` / `uninstall.sh` — install/remove the helper and policy as root.
- `metadata.json` — GNOME Shell extension metadata.

## License

Touchscreen Input Toggle is free software licensed under the GNU General Public
License, version 3 or (at your option) any later version. See
[LICENSE](LICENSE).
