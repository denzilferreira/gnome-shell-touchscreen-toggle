#!/bin/sh
# SPDX-License-Identifier: GPL-3.0-or-later
#
# One-time setup: install the root-owned helper and the PolicyKit action that
# lets the active local session run only that helper through pkexec.
#
# Run as root: sudo ./install.sh

set -eu

if [ "$(id -u)" -ne 0 ]; then
    echo "error: install.sh must be run as root (use: sudo $0)" >&2
    exit 1
fi

SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
HELPER_SRC="$SCRIPT_DIR/touchscreen-toggle-helper"
POLICY_SRC="$SCRIPT_DIR/io.github.denzilferreira.touchscreen-toggle.policy"
HELPER_DEST=/usr/local/libexec/touchscreen-toggle-helper
POLICY_DEST=/usr/share/polkit-1/actions/io.github.denzilferreira.touchscreen-toggle.policy

[ -f "$HELPER_SRC" ] || { echo "error: missing $HELPER_SRC" >&2; exit 1; }
[ -f "$POLICY_SRC" ] || { echo "error: missing $POLICY_SRC" >&2; exit 1; }

install -D -m 0755 -o root -g root "$HELPER_SRC" "$HELPER_DEST"
install -D -m 0644 -o root -g root "$POLICY_SRC" "$POLICY_DEST"

if command -v restorecon >/dev/null 2>&1; then
    restorecon -F "$HELPER_DEST" "$POLICY_DEST" 2>/dev/null || true
fi

echo "Installed $HELPER_DEST"
echo "Installed $POLICY_DEST"
echo "Reload or enable the Touchscreen Input Toggle extension to use it."
