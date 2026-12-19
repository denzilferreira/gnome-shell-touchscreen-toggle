#!/bin/sh
# SPDX-License-Identifier: GPL-3.0-or-later
#
# Remove the privileged helper and PolicyKit action installed by install.sh.
#
# Run as root: sudo ./uninstall.sh

set -eu

if [ "$(id -u)" -ne 0 ]; then
    echo "error: uninstall.sh must be run as root (use: sudo $0)" >&2
    exit 1
fi

HELPER_DEST=/usr/local/libexec/touchscreen-toggle-helper
POLICY_DEST=/usr/share/polkit-1/actions/io.github.denzilferreira.touchscreen-toggle.policy

rm -f "$HELPER_DEST" "$POLICY_DEST"
echo "Removed $HELPER_DEST"
echo "Removed $POLICY_DEST"
