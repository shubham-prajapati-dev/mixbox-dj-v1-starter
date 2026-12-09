const AUDIO_EXT = /\.(mp3|wav|ogg|oga|m4a|aac|flac|aiff|aif|opus)(?:$|[?#])/i;

export function detectCloudProvider(value) {
  let host = "";
  try { host = new URL(value).hostname.toLowerCase(); } catch { return ""; }
  if (host === "drive.google.com" || host.endsWith(".googleusercontent.com")) return "google-drive";
  if (host === "dropbox.com" || host.endsWith(".dropbox.com") || host.endsWith(".dropboxusercontent.com")) return "dropbox";
  if (host === "1drv.ms" || host.endsWith(".onedrive.live.com") || host === "onedrive.live.com" || host.endsWith(".sharepoint.com")) return "onedrive";
  return "";
}

function directAudioTrack(value, provider) {
  const url = new URL(value);
  let title = decodeURIComponent(url.pathname.split("/").filter(Boolean).pop() || "Cloud audio");
  if (provider === "dropbox") {
    url.searchParams.delete("dl");
    url.searchParams.set("raw", "1");
    title = title.replace(/[?].*$/, "");
  } else if (provider === "onedrive") {
    url.searchParams.set("download", "1");
  } else if (provider === "google-drive") {
    const pathParts = url.pathname.split("/");
    const fileId = pathParts[pathParts.indexOf("d") + 1] || url.searchParams.get("id");
    if (!fileId) return null;
    title = title.replace(AUDIO_EXT, "") || "Google Drive audio";
    return {
      id: "cloud-gdrive-" + fileId, title, artist: "Google Drive", album: "Public shared link",
      duration: "—", folder: "", source: "Cloud", cloudProvider: provider,
      cloudFileId: fileId, cloudUrl: "https://drive.google.com/uc?export=download&id=" + encodeURIComponent(fileId), color: "violet"
    };
  }
  if (!AUDIO_EXT.test(title)) return null;
  return {
    id: "cloud-" + provider + "-" + encodeURIComponent(url.href),
    title: title.replace(AUDIO_EXT, ""), artist: provider === "dropbox" ? "Dropbox" : "OneDrive",
    album: "Public shared link", duration: "—", folder: "", source: "Cloud",
    cloudProvider: provider, cloudUrl: url.href, color: provider === "dropbox" ? "blue" : "green"
  };
}

/**
 * Anonymous folder enumeration is not a universal capability of public share URLs.
 * This deliberately avoids requesting provider credentials or scraping private APIs.
 */
export async function importPublicCloudFolder(value) {
  let url;
  try { url = new URL(value); } catch { throw new Error("Paste a valid public sharing URL."); }
  if (url.protocol !== "https:") throw new Error("Only secure HTTPS public links are supported.");
  const provider = detectCloudProvider(value);
  if (!provider) throw new Error("Unsupported link. Use a public Google Drive, Dropbox or OneDrive link.");
  const track = directAudioTrack(value, provider);
  if (track) return { provider, tracks: [track] };

  const names = { "google-drive": "Google Drive", dropbox: "Dropbox", onedrive: "OneDrive" };
  throw new Error(
    names[provider] + " public folder links can open in a browser, but this provider does not expose a universal anonymous folder-listing interface to MixBox. " +
    "No API key or access token is required or requested. For now, paste a direct public audio-file link. Full folder scanning needs an officially supported anonymous listing method from the provider."
  );
}

export async function resolveCloudAudio(track) {
  if (track.cloudUrl) return track.cloudUrl;
  if (track.cloudProvider === "google-drive" && track.cloudFileId) {
    return "https://drive.google.com/uc?export=download&id=" + encodeURIComponent(track.cloudFileId);
  }
  throw new Error("This public cloud link does not provide a direct playable audio URL.");
}
