/// Yzen AI desktop shell.
///
/// The window loads the published site (`build.frontendDist` in tauri.conf.json), so the
/// server-side chat routes keep running with the owner's provider keys and nothing secret
/// is embedded in the .deb. WebKitGTK keeps cookies and localStorage in the app's own data
/// directory (`~/.local/share/com.louai.aiapp`), so a signed-in session survives restarts.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .run(tauri::generate_context!())
        .expect("error while running Yzen AI");
}