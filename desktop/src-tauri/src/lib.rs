// Babachu Desktop: lädt babachu38.github.io in einem eigenen Fenster.
// Extras gegenüber dem Browser: Symbol in der Taskleiste (Fenster schließen = in die Taskleiste),
// Benachrichtigungen bei Spieleanfragen, Autostart, Tastenkürzel Strg+Umschalt+B und nur eine laufende Instanz.
use tauri::{
    menu::{CheckMenuItem, Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Manager, WindowEvent,
};
use tauri_plugin_autostart::{MacosLauncher, ManagerExt};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};

const VERSTECKT: &str = "--versteckt";

fn zeigen(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.unminimize();
        let _ = w.show();
        let _ = w.set_focus();
    }
}

fn neu_laden(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.eval("location.reload()");
        zeigen(app);
    }
}

pub fn run() {
    tauri::Builder::default()
        // Zweiter Start holt einfach das laufende Fenster nach vorne
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| zeigen(app)))
        .plugin(tauri_plugin_window_state::Builder::default().build())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_autostart::init(MacosLauncher::LaunchAgent, Some(vec![VERSTECKT])))
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, _kurz, ereignis| {
                    if ereignis.state() == ShortcutState::Pressed {
                        zeigen(app);
                    }
                })
                .build(),
        )
        .setup(|app| {
            // Strg+Umschalt+B (macOS: Cmd+Shift+B) holt die App jederzeit nach vorne
            #[cfg(target_os = "macos")]
            let mods = Modifiers::SUPER | Modifiers::SHIFT;
            #[cfg(not(target_os = "macos"))]
            let mods = Modifiers::CONTROL | Modifiers::SHIFT;
            let _ = app.global_shortcut().register(Shortcut::new(Some(mods), Code::KeyB));

            // Menü am Taskleisten-Symbol
            let oeffnen = MenuItem::with_id(app, "oeffnen", "Babachu öffnen", true, Some("CmdOrCtrl+Shift+B"))?;
            let laden = MenuItem::with_id(app, "laden", "Neu laden", true, None::<&str>)?;
            let auto_an = app.autolaunch().is_enabled().unwrap_or(false);
            let autostart = CheckMenuItem::with_id(app, "autostart", "Beim Anmelden starten", true, auto_an, None::<&str>)?;
            let trenner = PredefinedMenuItem::separator(app)?;
            let beenden = MenuItem::with_id(app, "beenden", "Beenden", true, None::<&str>)?;
            let menue = Menu::with_items(app, &[&oeffnen, &laden, &autostart, &trenner, &beenden])?;
            let autostart_eintrag = autostart.clone();

            TrayIconBuilder::with_id("babachu")
                .icon(app.default_window_icon().cloned().expect("App-Symbol fehlt"))
                .tooltip("Babachu")
                .menu(&menue)
                .show_menu_on_left_click(false)
                .on_menu_event(move |app, ereignis| match ereignis.id().as_ref() {
                    "oeffnen" => zeigen(app),
                    "laden" => neu_laden(app),
                    "autostart" => {
                        let al = app.autolaunch();
                        let war_an = al.is_enabled().unwrap_or(false);
                        let _ = if war_an { al.disable() } else { al.enable() };
                        let _ = autostart_eintrag.set_checked(al.is_enabled().unwrap_or(!war_an));
                    }
                    "beenden" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|symbol, ereignis| {
                    if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = ereignis {
                        zeigen(symbol.app_handle());
                    }
                })
                .build(app)?;

            // Beim Autostart unsichtbar in der Taskleiste starten
            if std::env::args().any(|a| a == VERSTECKT) {
                if let Some(w) = app.get_webview_window("main") {
                    let _ = w.hide();
                }
            }
            Ok(())
        })
        // Fenster schließen = in die Taskleiste (Freunde können dich weiter einladen)
        .on_window_event(|fenster, ereignis| {
            if let WindowEvent::CloseRequested { api, .. } = ereignis {
                api.prevent_close();
                let _ = fenster.hide();
            }
        })
        .run(tauri::generate_context!())
        .expect("Babachu konnte nicht gestartet werden");
}
