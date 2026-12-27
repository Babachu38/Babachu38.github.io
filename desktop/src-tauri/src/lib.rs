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
use serde::Serialize;
use std::collections::HashMap;
use std::process::{Child, Command, Stdio};
use std::sync::{
    atomic::{AtomicU32, Ordering},
    Mutex,
};
use tauri::State;

const VERSTECKT: &str = "--versteckt";

#[derive(Clone, Serialize)]
struct AnicliJob {
    id: u32,
    kind: String,
    title: String,
    about: String,
    text: String,
    menu: Vec<String>,
    state: String,
}

struct AnicliState {
    next_id: AtomicU32,
    jobs: Mutex<HashMap<u32, AnicliJob>>,
    children: Mutex<HashMap<u32, Child>>,
}

impl Default for AnicliState {
    fn default() -> Self {
        Self {
            next_id: AtomicU32::new(1),
            jobs: Mutex::new(HashMap::new()),
            children: Mutex::new(HashMap::new()),
        }
    }
}

#[derive(Serialize)]
struct AnicliTools {
    version: String,
    players: Vec<AnicliPlayer>,
    git: bool,
    soia: bool,
    updatable: bool,
    player: String,
}

#[derive(Serialize)]
struct AnicliPlayer {
    id: String,
    name: String,
    found: bool,
}

#[cfg(target_os = "windows")]
fn find_bash() -> Option<std::path::PathBuf> {
    let candidates = [
        r"C:\Program Files\Git\bin\bash.exe",
        r"C:\Program Files (x86)\Git\bin\bash.exe",
    ];
    for candidate in candidates {
        let path = std::path::PathBuf::from(candidate);
        if path.exists() {
            return Some(path);
        }
    }
    if let Ok(user) = std::env::var("USERPROFILE") {
        let scoop = std::path::PathBuf::from(user).join(r"scoop\apps\git\current\bin\bash.exe");
        if scoop.exists() {
            return Some(scoop);
        }
        let scoop_link = std::path::PathBuf::from(user).join(r"scoop\shims\bash.exe");
        if scoop_link.exists() {
            return Some(scoop_link);
        }
    }
    None
}

#[cfg(not(target_os = "windows"))]
fn find_bash() -> Option<std::path::PathBuf> {
    Some(std::path::PathBuf::from("/bin/bash"))
}

fn shell_quote(value: &str) -> String {
    format!("'{}'", value.replace('\'', "'\"'\"'"))
}

fn command_output(command: &mut Command) -> Option<String> {
    command
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .output()
        .ok()
        .filter(|output| output.status.success())
        .map(|output| String::from_utf8_lossy(&output.stdout).trim().to_string())
}

#[tauri::command]
fn anicli_tools() -> AnicliTools {
    let bash = find_bash();
    let mut version = "Nicht installiert".to_string();
    let mut ani_found = false;
    if let Some(ref bash) = bash {
        if let Some(found) = command_output(Command::new(bash).args(["-lc", "ani-cli -V"])) {
            if !found.is_empty() {
                version = found;
                ani_found = true;
            }
        }
    }

    let mpv = bash.as_ref().and_then(|bash| {
        command_output(Command::new(bash).args(["-lc", "command -v mpv >/dev/null && printf mpv"]))
    }).is_some();
    let vlc = bash.as_ref().and_then(|bash| {
        command_output(Command::new(bash).args(["-lc", "command -v vlc >/dev/null && printf vlc"]))
    }).is_some();

    AnicliTools {
        version: if ani_found { format!("Version {version}") } else { "Nicht installiert".to_string() },
        players: vec![
            AnicliPlayer { id: "soia-mpv".into(), name: "Soia".into(), found: mpv },
            AnicliPlayer { id: "mpv".into(), name: "mpv".into(), found: mpv },
            AnicliPlayer { id: "vlc".into(), name: "VLC".into(), found: vlc },
        ],
        git: bash.is_some(),
        soia: mpv,
        updatable: ani_found,
        player: if mpv { "mpv".into() } else if vlc { "vlc".into() } else { "soia-mpv".into() },
    }
}

#[tauri::command]
fn anicli_play(
    title: String,
    first: String,
    last: String,
    download: bool,
    quality: String,
    dubbed: bool,
    player: String,
    folder: String,
    state: State<'_, AnicliState>,
) -> Result<AnicliJob, String> {
    let bash = find_bash().ok_or_else(|| "Git for Windows wurde nicht gefunden. Installiere Git und ani-cli.".to_string())?;
    let mut args = vec!["-lc".to_string(), String::new()];
    let mut cli = "ani-cli".to_string();
    if download {
        cli.push_str(" -d");
    }
    if dubbed {
        cli.push_str(" --dub");
    }
    if player == "vlc" {
        cli.push_str(" -v");
    }
    if quality != "best" && quality != "worst" {
        let quality = if quality.ends_with('p') { quality } else { format!("{quality}p") };
        cli.push_str(&format!(" -q {}", shell_quote(&quality)));
    } else if quality == "worst" {
        cli.push_str(" -q 360p");
    }
    let episode = if first == last { first } else { format!("{first}-{last}") };
    cli.push_str(&format!(" -e {} --exit-after-play {}", shell_quote(&episode), shell_quote(&title)));
    args[1] = cli;

    let mut command = Command::new(&bash);
    command.args(&args).stdin(Stdio::null()).stdout(Stdio::piped()).stderr(Stdio::piped());
    if download {
        let folder = folder.trim().replace("~/", &format!("{}/", std::env::var("USERPROFILE").unwrap_or_default()));
        if !folder.is_empty() {
            let path = std::path::PathBuf::from(folder);
            if path.is_dir() {
                command.current_dir(path);
            }
        }
    }
    let child = command.spawn().map_err(|error| format!("ani-cli konnte nicht gestartet werden: {error}"))?;

    let id = state.next_id.fetch_add(1, Ordering::SeqCst);
    let about = if first == last { format!("Episode {last}") } else { format!("Episodes {first}-{last}") };
    let job = AnicliJob {
        id,
        kind: if download { "download".into() } else { "play".into() },
        title,
        about,
        text: "ani-cli startet\u{2026}".into(),
        menu: Vec::new(),
        state: "busy".into(),
    };
    state.jobs.lock().map_err(|_| "Job-Zustand ist gesperrt".to_string())?.insert(id, job.clone());
    state.children.lock().map_err(|_| "Prozess-Zustand ist gesperrt".to_string())?.insert(id, child);
    Ok(job)
}

#[tauri::command]
fn anicli_jobs(state: State<'_, AnicliState>) -> Vec<AnicliJob> {
    let mut jobs = state.jobs.lock().unwrap();
    let mut children = state.children.lock().unwrap();
    let mut finished = Vec::new();
    for (id, job) in jobs.iter_mut() {
        if let Some(child) = children.get_mut(id) {
            if let Ok(Some(status)) = child.try_wait() {
                job.state = if status.success() { "done".into() } else { "failed".into() };
                job.text = if status.success() {
                    if job.kind == "download" { "Gespeichert".into() } else { "ani-cli beendet".into() }
                } else {
                    "ani-cli ist mit einem Fehler beendet".into()
                };
                finished.push(*id);
            }
        }
    }
    for id in finished {
        children.remove(&id);
    }
    let mut list: Vec<AnicliJob> = jobs.values().cloned().collect();
    list.sort_by_key(|job| job.id);
    list
}

#[tauri::command]
fn anicli_stop(id: u32, state: State<'_, AnicliState>) {
    if let Ok(mut children) = state.children.lock() {
        if let Some(mut child) = children.remove(&id) {
            let _ = child.kill();
        }
    }
    if let Ok(mut jobs) = state.jobs.lock() {
        jobs.remove(&id);
    }
}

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
        .manage(AnicliState::default())
        .invoke_handler(tauri::generate_handler![anicli_tools, anicli_play, anicli_jobs, anicli_stop])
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
