const AUDIO_EXT = /\.(mp3|wav|ogg|oga|m4a|aac|flac|aiff|aif|opus)$/i;

const asError = async (response, fallback) => {
  let detail = "";
  try {
    const data = await response.json();
    detail = data.error?.message || data.error_summary || data.message || "";
  } catch {
    try { detail = await response.text(); } catch {}
  }
  throw new Error(detail || fallback);
};

export function detectCloudProvider(value) {
  let host = "";
  try { host = new URL(value).hostname.toLowerCase(); } catch { return ""; }
  if (host === "drive.google.com" || host.endsWith(".googleusercontent.com")) return "google-drive";
  if (host === "dropbox.com" || host.endsWith(".dropbox.com") || host.endsWith(".dropboxusercontent.com")) return "dropbox";
  if (host === "1drv.ms" || host.endsWith(".onedrive.live.com") || host === "onedrive.live.com" || host.endsWith(".sharepoint.com")) return "onedrive";
  return "";
}

const googleFolderId = (value) => {
  const url = new URL(value);
  const match = url.pathname.match(/\/folders\/([a-zA-Z0-9_-]+)/);
  return match?.[1] || url.searchParams.get("id") || "";
};

const encodeShareUrl = (value) => {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  bytes.forEach(byte => { binary += String.fromCharCode(byte); });
  return "u!" + btoa(binary).replace(/=/g, "").replace(/\//g, "_").replace(/\+/g, "-");
};

const isAudio = (name, mimeType = "") => mimeType.startsWith("audio/") || AUDIO_EXT.test(name || "");

async function importGoogleDrive(url, credential) {
  if (!credential.trim()) throw new Error("Add a Google Drive API key to import this public folder.");
  const folderId = googleFolderId(url);
  if (!folderId) throw new Error("This Google Drive link does not look like a folder link.");
  const queue = [{ id: folderId, path: "" }];
  const tracks = [];
  const seen = new Set();
  while (queue.length) {
    const folder = queue.shift();
    if (seen.has(folder.id)) continue;
    seen.add(folder.id);
    let pageToken = "";
    do {
      const params = new URLSearchParams({
        q: "'" + folder.id.replace(/'/g, "\\'") + "' in parents and trashed = false",
        key: credential.trim(),
        pageSize: "1000",
        supportsAllDrives: "true",
        includeItemsFromAllDrives: "true",
        fields: "nextPageToken,files(id,name,mimeType,size,webContentLink,webViewLink)"
      });
      if (pageToken) params.set("pageToken", pageToken);
      const response = await fetch("https://www.googleapis.com/drive/v3/files?" + params.toString());
      if (!response.ok) await asError(response, "Google Drive could not list this folder. Check sharing permissions and API key.");
      const data = await response.json();
      for (const file of data.files || []) {
        if (file.mimeType === "application/vnd.google-apps.folder") {
          queue.push({ id: file.id, path: folder.path ? folder.path + "/" + file.name : file.name });
        } else if (isAudio(file.name, file.mimeType)) {
          tracks.push({
            id: "cloud-gdrive-" + file.id,
            title: file.name.replace(AUDIO_EXT, ""),
            artist: "Google Drive",
            album: folder.path || "Cloud folder",
            duration: "—",
            folder: "",
            source: "Cloud",
            cloudProvider: "google-drive",
            cloudFileId: file.id,
            cloudUrl: file.webContentLink || "https://drive.google.com/uc?export=download&id=" + encodeURIComponent(file.id),
            color: "violet"
          });
        }
      }
      pageToken = data.nextPageToken || "";
    } while (pageToken);
  }
  return tracks;
}

async function importDropbox(url, credential) {
  if (!credential.trim()) throw new Error("Add a Dropbox access token. Dropbox folder listing requires an API token with files.metadata.read and sharing.read.");
  const queue = [{ path: "", display: "" }];
  const tracks = [];
  const visited = new Set();
  while (queue.length) {
    const folder = queue.shift();
    if (visited.has(folder.path)) continue;
    visited.add(folder.path);
    let data = await (async () => {
      const response = await fetch("https://api.dropboxapi.com/2/files/list_folder", {
        method: "POST",
        headers: { Authorization: "Bearer " + credential.trim(), "Content-Type": "application/json" },
        body: JSON.stringify({ path: folder.path, recursive: false, limit: 2000, shared_link: { url } })
      });
      if (!response.ok) await asError(response, "Dropbox could not list this shared folder. Check the token scopes and public link.");
      return response.json();
    })();
    const entries = [...(data.entries || [])];
    while (data.has_more && data.cursor) {
      const next = await fetch("https://api.dropboxapi.com/2/files/list_folder/continue", {
        method: "POST",
        headers: { Authorization: "Bearer " + credential.trim(), "Content-Type": "application/json" },
        body: JSON.stringify({ cursor: data.cursor })
      });
      if (!next.ok) await asError(next, "Dropbox folder pagination failed.");
      data = await next.json();
      entries.push(...(data.entries || []));
    }
    for (const entry of entries) {
      const relativePath = folder.path ? folder.path + "/" + entry.name : entry.name;
      const displayPath = folder.display ? folder.display + "/" + entry.name : entry.name;
      if (entry[".tag"] === "folder") {
        queue.push({ path: relativePath, display: displayPath });
      } else if (entry[".tag"] === "file" && isAudio(entry.name)) {
        tracks.push({
          id: "cloud-dropbox-" + entry.id,
          title: entry.name.replace(AUDIO_EXT, ""),
          artist: "Dropbox",
          album: folder.display || "Cloud folder",
          duration: "—",
          folder: "",
          source: "Cloud",
          cloudProvider: "dropbox",
          cloudPath: relativePath,
          cloudSharedUrl: url,
          cloudToken: credential.trim(),
          color: "blue"
        });
      }
    }
  }
  return tracks;
}

async function importOneDrive(url, credential) {
  if (!credential.trim()) throw new Error("Add a Microsoft Graph access token with Files.Read permission to import this public OneDrive folder.");
  const shareId = encodeShareUrl(url);
  const headers = { Authorization: "Bearer " + credential.trim() };
  const rootResponse = await fetch("https://graph.microsoft.com/v1.0/shares/" + shareId + "/driveItem?$expand=children", { headers });
  if (!rootResponse.ok) await asError(rootResponse, "Microsoft Graph could not open this shared folder. Check the access token and sharing permissions.");
  const root = await rootResponse.json();
  if (!root.folder) throw new Error("This OneDrive link points to a file, not a folder.");
  const tracks = [];
  const walk = async (item, parentPath = "") => {
    let children = item.children || [];
    let nextLink = item["@odata.nextLink"] || item["children@odata.nextLink"] || "";
    while (nextLink) {
      const next = await fetch(nextLink, { headers });
      if (!next.ok) await asError(next, "OneDrive folder pagination failed.");
      const page = await next.json();
      children = children.concat(page.value || []);
      nextLink = page["@odata.nextLink"] || "";
    }
    for (const child of children) {
      const path = parentPath ? parentPath + "/" + child.name : child.name;
      if (child.folder) {
        const childResponse = await fetch("https://graph.microsoft.com/v1.0/drives/" + child.parentReference.driveId + "/items/" + child.id + "?$expand=children", { headers });
        if (!childResponse.ok) await asError(childResponse, "OneDrive could not read a nested folder.");
        await walk(await childResponse.json(), path);
      } else if (child.file && isAudio(child.name, child.file.mimeType)) {
        tracks.push({
          id: "cloud-onedrive-" + child.id,
          title: child.name.replace(AUDIO_EXT, ""),
          artist: "OneDrive",
          album: parentPath || root.name || "Cloud folder",
          duration: "—",
          folder: "",
          source: "Cloud",
          cloudProvider: "onedrive",
          cloudUrl: child["@microsoft.graph.downloadUrl"],
          color: "green"
        });
      }
    }
  };
  await walk(root, "");
  return tracks;
}

export async function importPublicCloudFolder(url, credential) {
  const provider = detectCloudProvider(url);
  if (!provider) throw new Error("Unsupported link. Paste a Google Drive, Dropbox, or OneDrive shared folder URL.");
  if (provider === "google-drive") return { provider, tracks: await importGoogleDrive(url, credential) };
  if (provider === "dropbox") return { provider, tracks: await importDropbox(url, credential) };
  return { provider, tracks: await importOneDrive(url, credential) };
}

export async function resolveCloudAudio(track) {
  if (track.cloudProvider === "dropbox") {
    const response = await fetch("https://content.dropboxapi.com/2/sharing/get_shared_link_file", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + track.cloudToken,
        "Dropbox-API-Arg": JSON.stringify({ url: track.cloudSharedUrl, path: track.cloudPath })
      }
    });
    if (!response.ok) await asError(response, "Dropbox could not stream this audio file.");
    return URL.createObjectURL(await response.blob());
  }
  if (track.cloudUrl) return track.cloudUrl;
  if (track.cloudProvider === "google-drive") return "https://drive.google.com/uc?export=download&id=" + encodeURIComponent(track.cloudFileId);
  throw new Error("This cloud track does not have a playable download URL.");
}
