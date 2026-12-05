use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Component, Path, PathBuf};
use tauri::{AppHandle, Manager};
use tauri_plugin_opener::OpenerExt;

#[derive(Serialize, Deserialize, Default)]
struct AppConfig {
    library_path: Option<String>,
}

#[derive(Deserialize)]
struct ExportFile {
    name: String,
    bytes: Vec<u8>,
}

fn config_file(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app.path().app_data_dir().map_err(|error| error.to_string())?;
    fs::create_dir_all(&dir).map_err(|error| error.to_string())?;
    Ok(dir.join("config.json"))
}

fn safe_join(root: &str, rel: &str) -> Result<PathBuf, String> {
    let root_path = PathBuf::from(root);
    if rel.is_empty() {
        return Ok(root_path);
    }
    let mut full = root_path.clone();
    for part in rel.split(['/', '\\']) {
        if part.is_empty() || part == "." {
            continue;
        }
        if part == ".." {
            return Err("Ruta no permitida".into());
        }
        full.push(part);
    }
    let normalized = normalize(&full);
    let root_normalized = normalize(&root_path);
    if !normalized.starts_with(&root_normalized) {
        return Err("Ruta no permitida".into());
    }
    Ok(normalized)
}

fn normalize(path: &Path) -> PathBuf {
    let mut output = PathBuf::new();
    for component in path.components() {
        match component {
            Component::ParentDir => {
                output.pop();
            }
            Component::CurDir => {}
            other => output.push(other.as_os_str()),
        }
    }
    output
}

fn read_config(app: &AppHandle) -> Result<AppConfig, String> {
    let path = config_file(app)?;
    if !path.exists() {
        return Ok(AppConfig::default());
    }
    let text = fs::read_to_string(path).map_err(|error| error.to_string())?;
    serde_json::from_str(&text).map_err(|error| error.to_string())
}

#[tauri::command]
fn app_config_load(app: AppHandle) -> Result<Option<String>, String> {
    Ok(read_config(&app)?.library_path)
}

#[tauri::command]
fn app_config_save(app: AppHandle, path: String) -> Result<(), String> {
    let mut config = read_config(&app)?;
    config.library_path = Some(path);
    let file = config_file(&app)?;
    fs::write(file, serde_json::to_string_pretty(&config).map_err(|error| error.to_string())?)
        .map_err(|error| error.to_string())
}

#[tauri::command]
fn ensure_dir(path: String) -> Result<(), String> {
    fs::create_dir_all(path).map_err(|error| error.to_string())
}

#[tauri::command]
fn library_read_text(root: String, rel: String) -> Result<Option<String>, String> {
    let path = safe_join(&root, &rel)?;
    if !path.exists() {
        return Ok(None);
    }
    fs::read_to_string(path).map(Some).map_err(|error| error.to_string())
}

#[tauri::command]
fn library_write_text(root: String, rel: String, content: String) -> Result<(), String> {
    let path = safe_join(&root, &rel)?;
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|error| error.to_string())?;
    }
    fs::write(path, content).map_err(|error| error.to_string())
}

#[tauri::command]
fn library_read_bytes(root: String, rel: String) -> Result<Option<Vec<u8>>, String> {
    let path = safe_join(&root, &rel)?;
    if !path.exists() {
        return Ok(None);
    }
    fs::read(path).map(Some).map_err(|error| error.to_string())
}

#[tauri::command]
fn library_write_bytes(root: String, rel: String, content: Vec<u8>) -> Result<(), String> {
    let path = safe_join(&root, &rel)?;
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|error| error.to_string())?;
    }
    fs::write(path, content).map_err(|error| error.to_string())
}

#[tauri::command]
fn library_remove(root: String, rel: String) -> Result<(), String> {
    let path = safe_join(&root, &rel)?;
    if !path.exists() {
        return Ok(());
    }
    if path.is_dir() {
        fs::remove_dir_all(path).map_err(|error| error.to_string())
    } else {
        fs::remove_file(path).map_err(|error| error.to_string())
    }
}

#[tauri::command]
fn library_list(root: String, rel: String) -> Result<Vec<String>, String> {
    let path = safe_join(&root, &rel)?;
    if !path.exists() {
        return Ok(Vec::new());
    }
    let mut names = Vec::new();
    for entry in fs::read_dir(path).map_err(|error| error.to_string())? {
        let entry = entry.map_err(|error| error.to_string())?;
        if let Some(name) = entry.file_name().to_str() {
            names.push(name.to_string());
        }
    }
    names.sort();
    Ok(names)
}

#[tauri::command]
fn open_library_dir(app: AppHandle) -> Result<(), String> {
    let path = read_config(&app)?
        .library_path
        .ok_or_else(|| "No hay carpeta de biblioteca".to_string())?;
    app.opener()
        .open_path(path, None::<&str>)
        .map_err(|error| error.to_string())
}

#[tauri::command]
fn export_files(dir: String, files: Vec<ExportFile>) -> Result<(), String> {
    let root = PathBuf::from(&dir);
    fs::create_dir_all(&root).map_err(|error| error.to_string())?;
    for file in files {
        if file.name.contains("..") || file.name.contains('/') || file.name.contains('\\') {
            return Err("Nombre no permitido".into());
        }
        fs::write(root.join(file.name), file.bytes).map_err(|error| error.to_string())?;
    }
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            app_config_load,
            app_config_save,
            ensure_dir,
            library_read_text,
            library_write_text,
            library_read_bytes,
            library_write_bytes,
            library_remove,
            library_list,
            export_files,
            open_library_dir
        ])
        .run(tauri::generate_context!())
        .expect("no se pudo abrir Gran Arcanum");
}
