# MixBox DJ — v1.0 frontend starter

A professional dark DJ workstation UI built with React + Vite.

## Included in this first frontend
- Responsive DJ workstation layout
- Music library with starter demo metadata
- Create folders and filter/search tracks
- Add local audio files from your device
- Real Deck A audio playback for uploaded local audio
- Web Audio API 3-band EQ (low, mid, high) and level control
- Deck B selection preview
- Crossfader UI, quick-FX placeholders
- YouTube playlist URL import placeholder

## Run locally
1. Install Node.js 20+.
2. Extract this ZIP.
3. In the project directory run:

   ```bash
   npm install
   npm run dev
   ```

4. Open the local URL printed by Vite.

## Current limitations
- Demo tracks are sample metadata, not playable recordings.
- YouTube URL submission is a UI placeholder. Add a YouTube Data API integration on the backend to retrieve playlist metadata.
- YouTube playback must use the official YouTube IFrame Player. YouTube audio cannot be extracted or routed through the custom EQ.
- Cloud sync, user accounts, MySQL persistence and audio-object storage are not connected yet.
- The crossfader and Deck B are currently interface previews; real two-deck mixing is a later milestone.
- EQ works on locally uploaded audio in Deck A after selecting a local file and starting playback.

## Planned full-stack structure
```text
mixbox-dj/
  frontend/                 # this React app
  backend/
    src/main/java/...       # Spring Boot REST API
    src/main/resources/
      application.properties
  docs/
    database-schema.md
    api-contract.md
```

## Suggested backend entities
- User
- Folder
- Track
- PlaylistImport
- TrackFolder (many-to-many, if tracks can belong to multiple folders)
- UserAudioAsset
- UserPreference

Never commit API keys. Store secrets in backend environment variables.
