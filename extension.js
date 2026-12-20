// SPDX-License-Identifier: GPL-3.0-or-later
//
// Touchscreen Input Toggle — enable or disable touchscreen touch input at runtime
// from the GNOME Quick Settings menu. Works on Wayland by toggling the kernel
// input device "inhibited" attribute through a root-owned helper.

import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import GUdev from 'gi://GUdev';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {QuickToggle, SystemIndicator} from 'resource:///org/gnome/shell/ui/quickSettings.js';
import {Extension, gettext as _} from 'resource:///org/gnome/shell/extensions/extension.js';

const HELPER_PATH = '/usr/local/libexec/touchscreen-toggle-helper';
const POLICY_PATH =
    '/usr/share/polkit-1/actions/io.github.denzilferreira.touchscreen-toggle.policy';
const PKEXEC_PATH = GLib.find_program_in_path('pkexec') ?? '/usr/bin/pkexec';

Gio._promisify(Gio.Subprocess.prototype, 'communicate_utf8_async');
Gio._promisify(Gio.File.prototype, 'query_info_async', 'query_info_finish');

async function isInstalledFile(path, requireExecutable = false) {
    try {
        const info = await Gio.File.new_for_path(path).query_info_async(
            'standard::type,unix::uid,unix::mode,access::can-execute',
            Gio.FileQueryInfoFlags.NOFOLLOW_SYMLINKS,
            GLib.PRIORITY_DEFAULT,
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

const TouchscreenToggle = GObject.registerClass(
class TouchscreenToggle extends QuickToggle {
    _init(indicator) {
        super._init({
            title: _('Touchscreen'),
            iconName: 'input-touchpad-symbolic',
            toggleMode: true,
        });

        this._indicator = indicator;
        this._busy = false;
        this._destroyed = false;
        this._available = false;
        this._refreshId = 0;

        this.reactive = false;
        this.subtitle = _('Checking…');

        this.connect('notify::checked', () => {
            this._syncIcon();
            this._indicator._syncIndicator();
        });
        this.connect('clicked', () => this._apply(this.checked));
        this.connect('destroy', () => {
            this._destroyed = true;
            this._refreshId++;
        });
    }

    get available() {
        return this._available;
    }

    _syncIcon() {
        this.iconName = this.checked
            ? 'input-touchpad-symbolic'
            : 'touch-disabled-symbolic';
    }

    async _runHelper(argv) {
        const process = Gio.Subprocess.new(argv,
            Gio.SubprocessFlags.STDOUT_PIPE | Gio.SubprocessFlags.STDERR_PIPE);
        const [stdout, stderr] = await process.communicate_utf8_async(null, null);
        if (!process.get_successful()) {
            const detail = (stderr || stdout || '').trim();
            throw new Error(detail ||
                `${_('Command failed')} (${process.get_exit_status()})`);
        }
        return (stdout || '').trim();
    }

    _setUnavailable(subtitle) {
        this._available = false;
        this.reactive = false;
        this.subtitle = subtitle;
        this._indicator._syncIndicator();
    }

    async _checkSetup() {
        const helperOk = await isInstalledFile(HELPER_PATH, true);
        if (!helperOk)
            return false;
        return isInstalledFile(POLICY_PATH);
    }

    async refresh() {
        if (this._destroyed || this._busy)
            return;
        const refreshId = ++this._refreshId;

        const setupOk = await this._checkSetup();
        if (this._destroyed || this._busy || refreshId !== this._refreshId)
            return;

        if (!setupOk) {
            this._setUnavailable(_('Setup required'));
            return;
        }

        let status;
        try {
            status = await this._runHelper([HELPER_PATH, 'status']);
        } catch (error) {
            if (this._destroyed || this._busy || refreshId !== this._refreshId)
                return;
            console.debug(`Touchscreen Input Toggle: ${error.message}`);
            this._setUnavailable(_('Unavailable'));
            return;
        }

        if (this._destroyed || this._busy || refreshId !== this._refreshId)
            return;

        this._available = true;
        this.reactive = true;
        this.checked = status !== 'disabled';
        this.subtitle = status === 'mixed'
            ? _('Mixed')
            : this.checked ? _('On') : _('Off');
        this._syncIcon();
        this._indicator._syncIndicator();
    }

    async _apply(enabled) {
        if (this._busy || this._destroyed || !this._available)
            return;

        this._busy = true;
        this.reactive = false;
        this.subtitle = _('Applying…');

        try {
            const setupOk = await this._checkSetup();
            if (this._destroyed)
                return;
            if (!setupOk)
                throw new Error(_('Setup required'));

            await this._runHelper([
                PKEXEC_PATH,
                HELPER_PATH,
                enabled ? 'enable' : 'disable',
            ]);
        } catch (error) {
            if (!this._destroyed)
                Main.notifyError(_('Touchscreen Input Toggle'), error.message);
        }

        if (this._destroyed)
            return;

        this._busy = false;
        await this.refresh();
    }
});

const TouchscreenIndicator = GObject.registerClass(
class TouchscreenIndicator extends SystemIndicator {
    _init() {
        super._init();

        this._icon = this._addIndicator();
        this._icon.icon_name = 'touch-disabled-symbolic';
        this._icon.visible = false;

        this._toggle = new TouchscreenToggle(this);
        this.quickSettingsItems.push(this._toggle);

        this._toggle.refresh();
    }

    _syncIndicator() {
        this._icon.visible = this._toggle.available && !this._toggle.checked;
    }

    refresh() {
        return this._toggle.refresh();
    }

    destroy() {
        this.quickSettingsItems.forEach(item => item.destroy());
        super.destroy();
    }
});

export default class TouchscreenToggleExtension extends Extension {
    enable() {
        this._indicator = new TouchscreenIndicator();
        Main.panel.statusArea.quickSettings.addExternalIndicator(this._indicator);

        this._menu = Main.panel.statusArea.quickSettings.menu;
        this._menuOpenId = this._menu.connect('open-state-changed',
            (_menu, isOpen) => {
                if (isOpen)
                    this._indicator?.refresh();
            });

        this._udev = new GUdev.Client({subsystems: ['input']});
        this._ueventId = this._udev.connect('uevent',
            () => this._scheduleRefresh());
    }

    _scheduleRefresh() {
        if (this._refreshTimeoutId)
            return;
        this._refreshTimeoutId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 300,
            () => {
                this._refreshTimeoutId = 0;
                this._indicator?.refresh();
                return GLib.SOURCE_REMOVE;
            });
    }

    disable() {
        if (this._menuOpenId) {
            this._menu.disconnect(this._menuOpenId);
            this._menuOpenId = 0;
        }
        if (this._ueventId) {
            this._udev?.disconnect(this._ueventId);
            this._ueventId = 0;
        }
        if (this._refreshTimeoutId) {
            GLib.source_remove(this._refreshTimeoutId);
            this._refreshTimeoutId = 0;
        }
        this._menu = null;
        this._udev = null;
        this._indicator?.destroy();
        this._indicator = null;
    }
}
