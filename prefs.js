// SPDX-License-Identifier: GPL-3.0-or-later
//
// Preferences for the Touchscreen Toggle extension: show setup status and
// instructions for installing the privileged helper and PolicyKit action.

import Adw from 'gi://Adw';
import Gdk from 'gi://Gdk';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk';

import {
    ExtensionPreferences,
    gettext as _,
} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

// These must match extension.js, install.sh, and uninstall.sh.
const HELPER_PATH = '/usr/local/libexec/touchscreen-toggle-helper';
const POLICY_PATH =
    '/usr/share/polkit-1/actions/io.github.denzilferreira.touchscreen-toggle.policy';

function addCopyButton(row, command, window) {
    const copyButton = new Gtk.Button({
        icon_name: 'edit-copy-symbolic',
        valign: Gtk.Align.CENTER,
        tooltip_text: _('Copy command'),
    });
    copyButton.add_css_class('flat');
    copyButton.connect('clicked', () => {
        Gdk.Display.get_default()?.get_clipboard().set(command);
        window.add_toast(new Adw.Toast({
            title: _('Command copied to clipboard'),
            timeout: 2,
        }));
    });
    row.add_suffix(copyButton);
}

export default class TouchscreenTogglePreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const page = new Adw.PreferencesPage({
            title: _('Touchscreen Toggle'),
            icon_name: 'input-touchpad-symbolic',
        });
        window.add(page);

        const statusGroup = new Adw.PreferencesGroup({
            title: _('Setup status'),
        });
        page.add(statusGroup);

        const statusIcon = new Gtk.Image({valign: Gtk.Align.CENTER});
        const statusRow = new Adw.ActionRow();
        statusRow.add_prefix(statusIcon);

        const refreshButton = new Gtk.Button({
            icon_name: 'view-refresh-symbolic',
            valign: Gtk.Align.CENTER,
            tooltip_text: _('Check again'),
        });
        refreshButton.add_css_class('flat');
        statusRow.add_suffix(refreshButton);
        statusGroup.add(statusRow);

        const helperIcon = new Gtk.Image({valign: Gtk.Align.CENTER});
        const helperRow = new Adw.ActionRow({
            title: _('System helper'),
            tooltip_text: HELPER_PATH,
        });
        helperRow.add_suffix(helperIcon);
        statusGroup.add(helperRow);

        const policyIcon = new Gtk.Image({valign: Gtk.Align.CENTER});
        const policyRow = new Adw.ActionRow({
            title: _('PolicyKit action'),
            tooltip_text: POLICY_PATH,
        });
        policyRow.add_suffix(policyIcon);
        statusGroup.add(policyRow);

        const updateStatus = () => {
            const helperInstalled =
                GLib.file_test(HELPER_PATH, GLib.FileTest.EXISTS);
            const policyInstalled =
                GLib.file_test(POLICY_PATH, GLib.FileTest.EXISTS);
            const setupComplete = helperInstalled && policyInstalled;

            statusRow.title = setupComplete
                ? _('Setup complete')
                : _('Setup required');
            statusRow.subtitle = setupComplete
                ? _('You can toggle the touchscreen from Quick Settings.')
                : _('Run the install command below once.');
            statusIcon.icon_name = setupComplete
                ? 'object-select-symbolic'
                : 'dialog-warning-symbolic';

            helperRow.subtitle = helperInstalled
                ? _('Installed')
                : _('Not installed');
            helperIcon.icon_name = helperInstalled
                ? 'object-select-symbolic'
                : 'dialog-warning-symbolic';

            policyRow.subtitle = policyInstalled
                ? _('Installed')
                : _('Not installed');
            policyIcon.icon_name = policyInstalled
                ? 'object-select-symbolic'
                : 'dialog-warning-symbolic';
        };
        updateStatus();

        refreshButton.connect('clicked', () => {
            updateStatus();
            window.add_toast(new Adw.Toast({
                title: _('Setup status updated'),
                timeout: 2,
            }));
        });

        const installGroup = new Adw.PreferencesGroup({
            title: _('Setup instructions'),
            description: _('Touchscreen Toggle needs a small root-owned helper and PolicyKit action to change touchscreen input. This one-time setup cannot be done automatically from this window.'),
        });
        page.add(installGroup);

        const installCommand =
            `sudo ${GLib.shell_quote(`${this.path}/install.sh`)}`;
        const commandRow = new Adw.ActionRow({
            title: _('Run this command in a terminal'),
            subtitle: installCommand,
            subtitle_selectable: true,
            subtitle_lines: 0,
        });
        addCopyButton(commandRow, installCommand, window);
        installGroup.add(commandRow);

        const passwordRow = new Adw.ActionRow({
            title: _('Enter your password when prompted'),
            subtitle: _('This installs the helper and PolicyKit action system-wide.'),
        });
        installGroup.add(passwordRow);

        const useRow = new Adw.ActionRow({
            title: _('Open Quick Settings and click the Touchscreen tile'),
            subtitle: _('If the extension was just installed, log out and back in first.'),
        });
        installGroup.add(useRow);
    }
}
