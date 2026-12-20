// SPDX-License-Identifier: GPL-3.0-or-later
//
// Preferences for the Touchscreen Input Toggle extension: show setup status
// and instructions for installing the privileged helper and PolicyKit action.

import Adw from 'gi://Adw';
import Gdk from 'gi://Gdk';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk';

import {
    ExtensionPreferences,
    gettext as _,
} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

// These must match extension.js, install.sh, and uninstall.sh.
const HELPER_PATH = '/usr/local/libexec/touchscreen-toggle-helper';
const POLICY_PATH =
    '/usr/share/polkit-1/actions/io.github.denzilferreira.touchscreen-toggle.policy';
const INSTALL_COMMAND =
    'git clone https://github.com/denzilferreira/gnome-shell-touchscreen-toggle.git\n' +
    'sudo ./gnome-shell-touchscreen-toggle/install.sh';

function isInstalledFile(path, requireExecutable = false) {
    try {
        const info = Gio.File.new_for_path(path).query_info(
            'standard::type,unix::uid,unix::mode,access::can-execute',
            Gio.FileQueryInfoFlags.NOFOLLOW_SYMLINKS,
            null);
        if (info.get_file_type() !== Gio.FileType.REGULAR)
            return false;
        if (info.get_attribute_uint32('unix::uid') !== 0)
            return false;
        const mode = info.get_attribute_uint32('unix::mode');
        if (mode & 0o022)
            return false;
        if (requireExecutable &&
            !info.get_attribute_boolean('access::can-execute'))
            return false;
        return true;
    } catch {
        return false;
    }
}

function addCopyButton(row, command, window) {
    const copyButton = new Gtk.Button({
        icon_name: 'edit-copy-symbolic',
        valign: Gtk.Align.CENTER,
        tooltip_text: _('Copy commands'),
    });
    copyButton.add_css_class('flat');
    copyButton.connect('clicked', () => {
        Gdk.Display.get_default()?.get_clipboard().set(command);
        window.add_toast(new Adw.Toast({
            title: _('Commands copied to clipboard'),
            timeout: 2,
        }));
    });
    row.add_suffix(copyButton);
}

export default class TouchscreenTogglePreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const page = new Adw.PreferencesPage({
            title: _('Touchscreen Input Toggle'),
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
            const helperInstalled = isInstalledFile(HELPER_PATH, true);
            const policyInstalled = isInstalledFile(POLICY_PATH);
            const setupComplete = helperInstalled && policyInstalled;

            statusRow.title = setupComplete
                ? _('Setup complete')
                : _('Setup required');
            statusRow.subtitle = setupComplete
                ? _('You can toggle the touchscreen from Quick Settings.')
                : _('Run the setup commands below once.');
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
            description: _('This extension needs a small root-owned helper and PolicyKit action to change touchscreen input. This one-time setup cannot be done automatically from this window.'),
        });
        page.add(installGroup);

        const commandRow = new Adw.ActionRow({
            title: _('Run these commands in a terminal'),
            subtitle: INSTALL_COMMAND,
            subtitle_selectable: true,
            subtitle_lines: 2,
        });
        addCopyButton(commandRow, INSTALL_COMMAND, window);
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
