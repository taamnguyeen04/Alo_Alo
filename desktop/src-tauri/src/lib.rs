use chrono::{Local, Timelike};
use serde_json::Value;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::Arc;
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tauri::{
    menu::{CheckMenuItem, Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, LogicalSize, Manager, Size, State, Url, WindowEvent,
};
use tauri_plugin_autostart::{MacosLauncher, ManagerExt as AutostartExt};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};
use tauri_plugin_opener::OpenerExt;

const DASHBOARD_URL: &str = "http://localhost:3000/dashboard/chill";
const MINI_URL: &str = "http://localhost:3000/mini";
const ANKI_SPRINT_URL: &str = "http://localhost:3000/anki-sprint";
const SETTINGS_API_URL: &str = "http://localhost:3000/api/settings";
const ANKI_STATUS_API_URL: &str = "http://localhost:3000/api/anki/status";
const TOGGLE_LISTEN_EVENT: &str = "alo:toggle-listen";

struct AnkiSchedulerState {
    in_sprint: AtomicBool,
    strict_mode: AtomicBool,
    paused: AtomicBool,
    interval_minutes: AtomicU64,
    next_due_epoch_sec: AtomicU64,
}

impl AnkiSchedulerState {
    fn new() -> Self {
        Self {
            in_sprint: AtomicBool::new(false),
            strict_mode: AtomicBool::new(false),
            paused: AtomicBool::new(false),
            interval_minutes: AtomicU64::new(15),
            next_due_epoch_sec: AtomicU64::new(0),
        }
    }
}

fn now_epoch_sec() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

fn is_within_active_hours(hour: u32, start: u32, end: u32) -> bool {
    if start == end {
        return true;
    }
    if start < end {
        hour >= start && hour <= end
    } else {
        hour >= start || hour <= end
    }
}

fn toggle_main_window(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let is_visible = window.is_visible().unwrap_or(false);
        if is_visible {
            let _ = window.hide();
        } else {
            let _ = window.show();
            let _ = window.unminimize();
            let _ = window.set_focus();
        }
    }
}

fn show_and_toggle_listen(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
    let _ = app.emit(TOGGLE_LISTEN_EVENT, ());
}

fn launch_anki_sprint_window(app: &AppHandle, state: &AnkiSchedulerState, strict: bool) {
    state.in_sprint.store(true, Ordering::SeqCst);
    state.strict_mode.store(strict, Ordering::SeqCst);

    if let Some(window) = app.get_webview_window("main") {
        let _ = window.set_always_on_top(true);
        let _ = window.set_size(Size::Logical(LogicalSize::new(480.0, 580.0)));
        let _ = window.center();
        if let Ok(url) = Url::parse(ANKI_SPRINT_URL) {
            let _ = window.navigate(url);
        }
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
}

fn restore_mini_window(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.set_size(Size::Logical(LogicalSize::new(360.0, 230.0)));
        if let Ok(url) = Url::parse(MINI_URL) {
            let _ = window.navigate(url);
        }
        let _ = window.hide();
    }
}

#[tauri::command]
fn finish_anki_sprint(app: AppHandle, state: State<'_, Arc<AnkiSchedulerState>>) {
    state.in_sprint.store(false, Ordering::SeqCst);
    state.strict_mode.store(false, Ordering::SeqCst);
    let interval_min = state.interval_minutes.load(Ordering::SeqCst).max(5);
    state
        .next_due_epoch_sec
        .store(now_epoch_sec() + interval_min * 60, Ordering::SeqCst);
    restore_mini_window(&app);
}

#[tauri::command]
fn snooze_anki_sprint(app: AppHandle, state: State<'_, Arc<AnkiSchedulerState>>, minutes: u64) {
    state.in_sprint.store(false, Ordering::SeqCst);
    state.strict_mode.store(false, Ordering::SeqCst);
    let snooze_min = minutes.clamp(1, 60);
    state
        .next_due_epoch_sec
        .store(now_epoch_sec() + snooze_min * 60, Ordering::SeqCst);
    restore_mini_window(&app);
}

fn spawn_anki_scheduler_thread(app: AppHandle, state: Arc<AnkiSchedulerState>) {
    std::thread::spawn(move || {
        let agent = ureq::AgentBuilder::new()
            .timeout(Duration::from_secs(4))
            .build();

        loop {
            std::thread::sleep(Duration::from_secs(20));

            if state.paused.load(Ordering::SeqCst) || state.in_sprint.load(Ordering::SeqCst) {
                continue;
            }

            let settings: Value = match agent.get(SETTINGS_API_URL).call() {
                Ok(resp) => match resp.into_json() {
                    Ok(v) => v,
                    Err(_) => continue,
                },
                Err(_) => continue,
            };

            let enabled = settings
                .get("anki.enabled")
                .and_then(|v| v.as_bool())
                .unwrap_or(false);
            if !enabled {
                state.next_due_epoch_sec.store(0, Ordering::SeqCst);
                continue;
            }

            let interval_min = settings
                .get("anki.intervalMinutes")
                .and_then(|v| v.as_u64())
                .unwrap_or(15)
                .clamp(5, 180);
            let active_start = settings
                .get("anki.activeHoursStart")
                .and_then(|v| v.as_u64())
                .unwrap_or(8) as u32;
            let active_end = settings
                .get("anki.activeHoursEnd")
                .and_then(|v| v.as_u64())
                .unwrap_or(23) as u32;
            let strict = settings
                .get("anki.strictMode")
                .and_then(|v| v.as_bool())
                .unwrap_or(false);

            state.interval_minutes.store(interval_min, Ordering::SeqCst);

            let now = now_epoch_sec();
            let mut next_due = state.next_due_epoch_sec.load(Ordering::SeqCst);
            if next_due == 0 {
                next_due = now + interval_min * 60;
                state.next_due_epoch_sec.store(next_due, Ordering::SeqCst);
                continue;
            }

            if now < next_due {
                continue;
            }

            let current_hour = Local::now().hour();
            if !is_within_active_hours(current_hour, active_start, active_end) {
                continue;
            }

            // Confirm AnkiConnect is reachable and has available cards before popping up.
            let anki_ready = match agent.get(ANKI_STATUS_API_URL).call() {
                Ok(resp) => match resp.into_json::<Value>() {
                    Ok(status) => {
                        let connected = status
                            .get("connected")
                            .and_then(|v| v.as_bool())
                            .unwrap_or(false);
                        let counts = status.get("counts");
                        let total = counts
                            .and_then(|c| c.get("newCount").and_then(|v| v.as_u64()))
                            .unwrap_or(0)
                            + counts
                                .and_then(|c| c.get("dueCount").and_then(|v| v.as_u64()))
                                .unwrap_or(0)
                            + counts
                                .and_then(|c| c.get("leechCount").and_then(|v| v.as_u64()))
                                .unwrap_or(0);
                        connected && total > 0
                    }
                    Err(_) => false,
                },
                Err(_) => false,
            };

            if anki_ready {
                let app_clone = app.clone();
                let state_clone = state.clone();
                let _ = app.run_on_main_thread(move || {
                    launch_anki_sprint_window(&app_clone, &state_clone, strict);
                });
            } else {
                // Retry quietly in 2 minutes if Anki Desktop wasn't open yet.
                state.next_due_epoch_sec.store(now + 120, Ordering::SeqCst);
            }
        }
    });
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let scheduler_state = Arc::new(AnkiSchedulerState::new());

    tauri::Builder::default()
        .manage(scheduler_state.clone())
        .invoke_handler(tauri::generate_handler![
            finish_anki_sprint,
            snooze_anki_sprint
        ])
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_window_state::Builder::default().build())
        .plugin(tauri_plugin_autostart::init(
            MacosLauncher::LaunchAgent,
            None,
        ))
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, _shortcut, event| {
                    if event.state() == ShortcutState::Pressed {
                        show_and_toggle_listen(app);
                    }
                })
                .build(),
        )
        .on_window_event(|window, event| {
            if window.label() == "main" {
                if let WindowEvent::CloseRequested { api, .. } = event {
                    api.prevent_close();
                    let state = window.state::<Arc<AnkiSchedulerState>>();
                    // In Strict Mode during an active Anki sprint, keep the window visible until finished.
                    if state.in_sprint.load(Ordering::SeqCst)
                        && state.strict_mode.load(Ordering::SeqCst)
                    {
                        let _ = window.set_focus();
                        return;
                    }
                    state.in_sprint.store(false, Ordering::SeqCst);
                    let _ = window.hide();
                }
            }
        })
        .setup(move |app| {
            let app_handle = app.handle().clone();

            // Register global Ctrl+Alt+Space shortcut to toggle listening from any Windows app.
            let shortcut = Shortcut::new(Some(Modifiers::CONTROL | Modifiers::ALT), Code::Space);
            if let Err(err) = app.global_shortcut().register(shortcut) {
                eprintln!("[Alo Alo Desktop] Could not register Ctrl+Alt+Space: {err}");
            }

            // Start periodic background Anki Auto-Sprint scheduler thread
            spawn_anki_scheduler_thread(app_handle.clone(), scheduler_state.clone());

            // Build System Tray menu
            let show_item =
                MenuItem::with_id(app, "toggle_show", "Show / Hide", true, None::<&str>)?;
            let listen_item = MenuItem::with_id(
                app,
                "toggle_listen",
                "Toggle Listening (Ctrl+Alt+Space)",
                true,
                None::<&str>,
            )?;
            let anki_now_item = MenuItem::with_id(
                app,
                "start_anki_sprint",
                "Start Anki Sprint Now",
                true,
                None::<&str>,
            )?;
            let pause_anki_item = CheckMenuItem::with_id(
                app,
                "pause_anki_auto",
                "Pause Anki Auto-Sprint",
                true,
                false,
                None::<&str>,
            )?;
            let dashboard_item = MenuItem::with_id(
                app,
                "open_dashboard",
                "Open Full Dashboard (Browser)",
                true,
                None::<&str>,
            )?;
            let autostart_enabled = app.autolaunch().is_enabled().unwrap_or(false);
            let autostart_item = CheckMenuItem::with_id(
                app,
                "toggle_autostart",
                "Autostart with Windows",
                true,
                autostart_enabled,
                None::<&str>,
            )?;
            let separator = PredefinedMenuItem::separator(app)?;
            let quit_item = MenuItem::with_id(app, "quit", "Quit Alo Alo", true, None::<&str>)?;

            let tray_menu = Menu::with_items(
                app,
                &[
                    &show_item,
                    &listen_item,
                    &anki_now_item,
                    &pause_anki_item,
                    &dashboard_item,
                    &autostart_item,
                    &separator,
                    &quit_item,
                ],
            )?;

            let autostart_item_clone = autostart_item.clone();
            let pause_anki_item_clone = pause_anki_item.clone();
            let state_for_menu = scheduler_state.clone();

            let mut tray_builder = TrayIconBuilder::with_id("alo-tray")
                .tooltip("Alo Alo — English Speaking Coach & Anki Sprint")
                .menu(&tray_menu)
                .show_menu_on_left_click(false)
                .on_menu_event(move |app, event| match event.id().as_ref() {
                    "toggle_show" => toggle_main_window(app),
                    "toggle_listen" => show_and_toggle_listen(app),
                    "start_anki_sprint" => {
                        launch_anki_sprint_window(app, &state_for_menu, false);
                    }
                    "pause_anki_auto" => {
                        let next = !state_for_menu.paused.load(Ordering::SeqCst);
                        state_for_menu.paused.store(next, Ordering::SeqCst);
                        let _ = pause_anki_item_clone.set_checked(next);
                    }
                    "open_dashboard" => {
                        let _ = app.opener().open_url(DASHBOARD_URL, None::<&str>);
                    }
                    "toggle_autostart" => {
                        let currently = app.autolaunch().is_enabled().unwrap_or(false);
                        let res = if currently {
                            app.autolaunch().disable()
                        } else {
                            app.autolaunch().enable()
                        };
                        if res.is_ok() {
                            let _ = autostart_item_clone.set_checked(!currently);
                        }
                    }
                    "quit" => {
                        app.exit(0);
                    }
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        toggle_main_window(tray.app_handle());
                    }
                });

            if let Some(icon) = app_handle.default_window_icon() {
                tray_builder = tray_builder.icon(icon.clone());
            }

            tray_builder.build(app)?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running Alo Alo Desktop");
}
