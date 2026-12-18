use tauri::{
    menu::{CheckMenuItem, Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, Manager, WindowEvent,
};
use tauri_plugin_autostart::{MacosLauncher, ManagerExt as AutostartExt};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};
use tauri_plugin_opener::OpenerExt;

const DASHBOARD_URL: &str = "http://localhost:3000/dashboard/chill";
const TOGGLE_LISTEN_EVENT: &str = "alo:toggle-listen";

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

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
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
                    // Minimize to tray instead of quitting so global shortcuts stay active.
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .setup(|app| {
            let app_handle = app.handle().clone();

            // Register global Ctrl+Alt+Space shortcut to toggle listening from any Windows app.
            let shortcut = Shortcut::new(Some(Modifiers::CONTROL | Modifiers::ALT), Code::Space);
            if let Err(err) = app.global_shortcut().register(shortcut) {
                eprintln!("[Alo Alo Desktop] Could not register Ctrl+Alt+Space: {err}");
            }

            // Build System Tray menu
            let show_item = MenuItem::with_id(app, "toggle_show", "Show / Hide", true, None::<&str>)?;
            let listen_item = MenuItem::with_id(
                app,
                "toggle_listen",
                "Toggle Listening (Ctrl+Alt+Space)",
                true,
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
                    &dashboard_item,
                    &autostart_item,
                    &separator,
                    &quit_item,
                ],
            )?;

            let autostart_item_clone = autostart_item.clone();
            let mut tray_builder = TrayIconBuilder::with_id("alo-tray")
                .tooltip("Alo Alo — English Speaking Coach")
                .menu(&tray_menu)
                .show_menu_on_left_click(false)
                .on_menu_event(move |app, event| match event.id().as_ref() {
                    "toggle_show" => toggle_main_window(app),
                    "toggle_listen" => show_and_toggle_listen(app),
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
