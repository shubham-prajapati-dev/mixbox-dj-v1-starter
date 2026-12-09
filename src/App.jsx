import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  detectCloudProvider,
  importPublicCloudFolder,
  resolveCloudAudio,
} from "./cloudLibrary";
import { analyzeLocalAudio } from "./localAudioAnalysis";
import {
  AudioLines,
  Disc3,
  Folder,
  FolderPlus,
  Headphones,
  Home,
  Library,
  ListMusic,
  MoreHorizontal,
  Music2,
  Pause,
  Play,
  Plus,
  Search,
  Settings,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Upload,
  Volume2,
  Youtube,
  X,
  Radio,
  HardDrive,
  Cloud,
  Sparkles,
  ChevronDown,
  AudioWaveform,
  Trash2,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";

const initialFolders = [
  { id: "all", name: "All tracks", icon: Library },
  { id: "bollywood", name: "Bollywood", icon: Folder },
  { id: "mashups", name: "Mashups", icon: Folder },
  { id: "remixes", name: "Remixes", icon: Folder },
  { id: "punjabi", name: "Punjabi", icon: Folder },
  { id: "dj", name: "DJ Sets", icon: Folder },
  { id: "instrumental", name: "Instrumental", icon: Folder },
];
const seedSongs = [
  {
    id: 1,
    title: "Midnight City Lights",
    artist: "The Night Drivers",
    album: "After Hours",
    duration: "3:42",
    folder: "mashups",
    color: "violet",
    source: "Demo",
  },
  {
    id: 2,
    title: "Electric Feel",
    artist: "MGMT",
    album: "Oracular Spectacular",
    duration: "3:49",
    folder: "remixes",
    color: "orange",
    source: "Demo",
  },
  {
    id: 3,
    title: "Summer of '89",
    artist: "Coastal Club",
    album: "Golden Hour",
    duration: "4:12",
    folder: "bollywood",
    color: "blue",
    source: "Demo",
  },
  {
    id: 4,
    title: "Dil Se Rework",
    artist: "Studio Monsoon",
    album: "Desi Edits Vol. 2",
    duration: "3:28",
    folder: "punjabi",
    color: "pink",
    source: "Demo",
  },
  {
    id: 5,
    title: "Neon Pulse",
    artist: "Aria Nova",
    album: "Frequency",
    duration: "5:06",
    folder: "dj",
    color: "green",
    source: "Demo",
  },
  {
    id: 6,
    title: "Soft Focus",
    artist: "Low Tide",
    album: "Quiet Motion",
    duration: "2:58",
    folder: "instrumental",
    color: "cyan",
    source: "Demo",
  },
];
const fmt = (s) =>
  `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const parseYouTubePlaylistId = (value) => {
  try {
    return new URL(value).searchParams.get("list") || "";
  } catch {
    return "";
  }
};
const camelotKeys = {
  "C major": "8B",
  "A minor": "8A",
  "G major": "9B",
  "E minor": "9A",
  "D major": "10B",
  "B minor": "10A",
  "A major": "11B",
  "F# minor": "11A",
  "E major": "12B",
  "C# minor": "12A",
  "B major": "1B",
  "G# minor": "1A",
  "F# major": "2B",
  "D# minor": "2A",
  "C# major": "3B",
  "A# minor": "3A",
  "G# major": "4B",
  "F minor": "4A",
  "D# major": "5B",
  "C minor": "5A",
  "A# major": "6B",
  "G minor": "6A",
  "F major": "7B",
  "D minor": "7A",
};
const musicalKeys = [
  "C major",
  "C# major",
  "D major",
  "D# major",
  "E major",
  "F major",
  "F# major",
  "G major",
  "G# major",
  "A major",
  "A# major",
  "B major",
  "C minor",
  "C# minor",
  "D minor",
  "D# minor",
  "E minor",
  "F minor",
  "F# minor",
  "G minor",
  "G# minor",
  "A minor",
  "A# minor",
  "B minor",
];
const camelotCompatible = (first, second) => {
  if (!first || !second) return null;
  const a = camelotKeys[first],
    b = camelotKeys[second];
  if (!a || !b) return null;
  const an = Number(a.slice(0, -1)),
    bn = Number(b.slice(0, -1));
  const adjacent =
    an === bn || (an - bn + 12) % 12 === 1 || (bn - an + 12) % 12 === 1;
  return adjacent && (a.slice(-1) === b.slice(-1) || an === bn);
};
const isoDurationToSeconds = (value) => {
  const match = value?.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  return match
    ? Number(match[1] || 0) * 3600 +
        Number(match[2] || 0) * 60 +
        Number(match[3] || 0)
    : 0;
};

function App() {
  const [folders, setFolders] = useState(initialFolders);
  const [songs, setSongs] = useState(seedSongs);
  const [activeFolder, setActiveFolder] = useState("all");
  const [query, setQuery] = useState("");
  const [searchMode, setSearchMode] = useState("local");
  const [onlineResults, setOnlineResults] = useState([]);
  const [onlineSearching, setOnlineSearching] = useState(false);
  const [onlineSearched, setOnlineSearched] = useState(false);
  const [current, setCurrent] = useState(null);
  const [playing, setPlaying] = useState(false);
  const [playingB, setPlayingB] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [showCloudImport, setShowCloudImport] = useState(false);
  const [cloudUrl, setCloudUrl] = useState("");
  const [cloudImporting, setCloudImporting] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [playlistUrl, setPlaylistUrl] = useState("");
  const [youtubeApiKey, setYoutubeApiKey] = useState(
    () => localStorage.getItem("mixbox-youtube-api-key") || "",
  );
  const [importingPlaylist, setImportingPlaylist] = useState(false);
  const [ytApiReady, setYtApiReady] = useState(false);
  const [notice, setNotice] = useState("Your local music workspace is ready.");
  const [deckB, setDeckB] = useState(null);
  const [bass, setBass] = useState(50);
  const [mid, setMid] = useState(50);
  const [treble, setTreble] = useState(50);
  const [cross, setCross] = useState(50);
  const [fadeSeconds, setFadeSeconds] = useState(8);
  const [volume, setVolume] = useState(80);
  const [deckVolumeA, setDeckVolumeA] = useState(80);
  const [deckVolumeB, setDeckVolumeB] = useState(80);
  const [timeA, setTimeA] = useState({ current: 0, duration: 0 });
  const [timeB, setTimeB] = useState({ current: 0, duration: 0 });
  const [loopA, setLoopA] = useState({
    enabled: false,
    seconds: 0,
    start: null,
    end: null,
  });
  const [loopB, setLoopB] = useState({
    enabled: false,
    seconds: 0,
    start: null,
    end: null,
  });
  const [cueA, setCueA] = useState(null);
  const [cueB, setCueB] = useState(null);
  const [bpmA, setBpmA] = useState("");
  const [bpmB, setBpmB] = useState("");
  const [keyA, setKeyA] = useState("");
  const [keyB, setKeyB] = useState("");
  const [energyA, setEnergyA] = useState("3");
  const [energyB, setEnergyB] = useState("3");
  const [analysisBusy, setAnalysisBusy] = useState(false);
  const [analysisSummary, setAnalysisSummary] = useState("");
  const [mixCountdown, setMixCountdown] = useState(null);
  const [mixCheckDone, setMixCheckDone] = useState(false);
  const [smartMixExpanded, setSmartMixExpanded] = useState(false);
  const [bpmSynced, setBpmSynced] = useState(false);
  const [autoDj, setAutoDj] = useState(false);
  const [mixing, setMixing] = useState(false);
  const mixTimerRef = useRef(null);
  const mixLockRef = useRef(false);
  const [localFiles, setLocalFiles] = useState({});
  const audioARef = useRef(null);
  const audioBRef = useRef(null);
  const audioCtx = useRef(null);
  const filters = useRef({});
  const gainARef = useRef(null);
  const gainBRef = useRef(null);
  const fileInput = useRef(null);
  const folderInput = useRef(null);
  const ytPlayerARef = useRef(null);
  const ytPlayerBRef = useRef(null);
  const keyboardDecksRef = useRef({});
  keyboardDecksRef.current = { current, deckB, localFiles };

  useEffect(() => {
    if (mixCountdown === null) return undefined;
    const timer = window.setTimeout(() => {
      if (mixCountdown > 1) setMixCountdown(value => value - 1);
      else { setMixCountdown(null); setMixCheckDone(true); }
    }, 900);
    return () => window.clearTimeout(timer);
  }, [mixCountdown]);

  const smartMix = useMemo(() => {
    const a = Number(bpmA),
      b = Number(bpmB);
    const hasBpm =
      Number.isFinite(a) &&
      Number.isFinite(b) &&
      a >= 40 &&
      a <= 240 &&
      b >= 40 &&
      b <= 240;
    let bpmScore = null,
      suggestedRate = null,
      bpmNote = "Enter both BPM values";
    if (hasBpm) {
      const candidates = [b / a, (b * 2) / a, b / (a * 2)];
      suggestedRate = candidates.sort(
        (x, y) => Math.abs(Math.log(x)) - Math.abs(Math.log(y)),
      )[0];
      const normalizedDiff = Math.abs(
        b *
          (suggestedRate === (b * 2) / a
            ? 0.5
            : suggestedRate === b / (a * 2)
              ? 2
              : 1) -
          a,
      );
      bpmScore = Math.max(0, Math.round(100 - (normalizedDiff / a) * 100));
      bpmNote =
        bpmScore >= 92
          ? "Excellent tempo match"
          : bpmScore >= 80
            ? "Good tempo match"
            : "Tempo needs adjustment";
    }
    const keyMatch = camelotCompatible(keyA, keyB);
    const energyDiff = Math.abs(Number(energyA) - Number(energyB));
    const energyScore = Math.max(0, 100 - energyDiff * 25);
    const parts = [
      bpmScore,
      keyMatch === null ? null : keyMatch ? 100 : 25,
      energyScore,
    ].filter((v) => v !== null);
    const score = parts.length
      ? Math.round(parts.reduce((sum, v) => sum + v, 0) / parts.length)
      : null;
    const recommendation =
      score === null
        ? "Add track details to get a mix suggestion."
        : score >= 85
          ? "Great match — ready to mix."
          : score >= 65
            ? "Usable match — try a gradual transition."
            : "Potential clash — adjust tempo, key or energy first.";
    return {
      score,
      bpmScore,
      bpmNote,
      suggestedRate,
      keyMatch,
      energyDiff,
      recommendation,
    };
  }, [bpmA, bpmB, keyA, keyB, energyA, energyB]);

  const analyzeLoadedLocalTracks = async () => {
    const localA =
      current && current.source === "Local" && localFiles[current.id];
    const localB = deckB && deckB.source === "Local" && localFiles[deckB.id];
    if (!localA && !localB) {
      setNotice(
        "Load local audio files into Deck A and/or Deck B before analysis.",
      );
      return;
    }
    setAnalysisBusy(true);
    setAnalysisSummary("Analysing local audio in your browser…");
    try {
      const [resultA, resultB] = await Promise.all([
        localA ? analyzeLocalAudio(localA) : Promise.resolve(null),
        localB ? analyzeLocalAudio(localB) : Promise.resolve(null),
      ]);
      if (resultA) {
        if (resultA.bpm) setBpmA(String(resultA.bpm));
        if (resultA.key) setKeyA(resultA.key);
        setEnergyA(String(resultA.energy));
      }
      if (resultB) {
        if (resultB.bpm) setBpmB(String(resultB.bpm));
        if (resultB.key) setKeyB(resultB.key);
        setEnergyB(String(resultB.energy));
      }
      const labels = [];
      if (resultA)
        labels.push(
          `A: ${resultA.bpm || "—"} BPM · ${resultA.key || "key unclear"} · energy ${resultA.energy}/5`,
        );
      if (resultB)
        labels.push(
          `B: ${resultB.bpm || "—"} BPM · ${resultB.key || "key unclear"} · energy ${resultB.energy}/5`,
        );
      setAnalysisSummary(labels.join("  |  "));
      setNotice(
        "Local track analysis complete. Check the detected values before applying BPM match.",
      );
    } catch (error) {
      setAnalysisSummary("");
      setNotice(error.message || "Could not analyse one of the local tracks.");
    } finally {
      setAnalysisBusy(false);
    }
  };

  const visibleSongs = useMemo(
    () =>
      songs.filter(
        (s) =>
          (activeFolder === "all" || s.folder === activeFolder) &&
          `${s.title} ${s.artist} ${s.album}`
            .toLowerCase()
            .includes(query.toLowerCase()),
      ),
    [songs, activeFolder, query],
  );

  useEffect(() => {
    if (window.YT?.Player) {
      setYtApiReady(true);
      return;
    }
    const previousCallback = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previousCallback?.();
      setYtApiReady(true);
    };
    if (
      !document.querySelector(
        'script[src="https://www.youtube.com/iframe_api"]',
      )
    ) {
      const script = document.createElement("script");
      script.src = "https://www.youtube.com/iframe_api";
      script.async = true;
      document.head.appendChild(script);
    }
  }, []);

  useEffect(() => {
    const audio = audioARef.current;
    setTimeA({ current: 0, duration: 0 });
    if (!audio || !current || !localFiles[current.id]) {
      if (audio) {
        audio.pause();
        audio.removeAttribute("src");
        audio.load();
      }
      if (!current?.youtubeVideoId) setPlaying(false);
      return;
    }
    audio.pause();
    audio.src = localFiles[current.id];
    audio.load();
    if (playing) audio.play().catch(() => setPlaying(false));
  }, [current, localFiles]);

  useEffect(() => {
    const audio = audioBRef.current;
    setTimeB({ current: 0, duration: 0 });
    if (!audio || !deckB || !localFiles[deckB.id]) {
      if (audio) {
        audio.pause();
        audio.removeAttribute("src");
        audio.load();
      }
      if (!deckB?.youtubeVideoId) setPlayingB(false);
      return;
    }
    audio.pause();
    audio.src = localFiles[deckB.id];
    audio.load();
    if (playingB) audio.play().catch(() => setPlayingB(false));
  }, [deckB, localFiles]);

  useEffect(() => {
    const audio = audioARef.current;
    if (!audio) return;
    if (current?.youtubeVideoId) {
      const player = ytPlayerARef.current;
      if (playing && typeof player?.playVideo === "function")
        player.playVideo();
      else if (!playing && typeof player?.pauseVideo === "function")
        player.pauseVideo();
      audio.pause();
      return;
    }
    if (playing && current && localFiles[current.id])
      audio.play().catch(() => setPlaying(false));
    else audio.pause();
  }, [playing, current, localFiles]);

  useEffect(() => {
    const audio = audioBRef.current;
    if (!audio) return;
    if (deckB?.youtubeVideoId) {
      const player = ytPlayerBRef.current;
      if (playingB && typeof player?.playVideo === "function")
        player.playVideo();
      else if (!playingB && typeof player?.pauseVideo === "function")
        player.pauseVideo();
      audio.pause();
      return;
    }
    if (playingB && deckB && localFiles[deckB.id])
      audio.play().catch(() => setPlayingB(false));
    else audio.pause();
  }, [playingB, deckB, localFiles]);

  const setupAudio = () => {
    if (audioCtx.current || !audioARef.current || !audioBRef.current) return;
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const buildDeck = (audio) => {
      const source = ctx.createMediaElementSource(audio);
      const low = ctx.createBiquadFilter();
      low.type = "lowshelf";
      low.frequency.value = 250;
      const peak = ctx.createBiquadFilter();
      peak.type = "peaking";
      peak.frequency.value = 1000;
      peak.Q.value = 0.8;
      const high = ctx.createBiquadFilter();
      high.type = "highshelf";
      high.frequency.value = 4000;
      const gain = ctx.createGain();
      source
        .connect(low)
        .connect(peak)
        .connect(high)
        .connect(gain)
        .connect(ctx.destination);
      return { low, peak, high, gain };
    };
    const deckAChain = buildDeck(audioARef.current);
    const deckBChain = buildDeck(audioBRef.current);
    audioCtx.current = ctx;
    filters.current = { A: deckAChain, B: deckBChain };
    gainARef.current = deckAChain.gain;
    gainBRef.current = deckBChain.gain;
    // Apply the current crossfader position as soon as the audio graph is created.
    const position = cross / 100;
    deckAChain.gain.gain.value =
      Math.cos((position * Math.PI) / 2) * (volume / 100) * (deckVolumeA / 100);
    deckBChain.gain.gain.value =
      Math.sin((position * Math.PI) / 2) * (volume / 100) * (deckVolumeB / 100);
  };
  const setupAudioRef = useRef(setupAudio);
  setupAudioRef.current = setupAudio;

  useEffect(() => {
    const position = cross / 100;
    const gainA =
      Math.cos((position * Math.PI) / 2) * (volume / 100) * (deckVolumeA / 100);
    const gainB =
      Math.sin((position * Math.PI) / 2) * (volume / 100) * (deckVolumeB / 100);
    try {
      ytPlayerARef.current?.setVolume(Math.round(gainA * 100));
    } catch {}
    try {
      ytPlayerBRef.current?.setVolume(Math.round(gainB * 100));
    } catch {}
  }, [cross, volume, deckVolumeA, deckVolumeB, current, deckB, ytApiReady]);

  useEffect(() => {
    const handleFaderKeys = (event) => {
      const target = event.target;
      const tag = target?.tagName?.toLowerCase();
      const isEditable =
        target?.isContentEditable ||
        (tag === "input" && !target.hasAttribute("data-channel-fader")) ||
        tag === "textarea" ||
        tag === "select";
      if (isEditable || event.altKey || event.ctrlKey || event.metaKey) return;
      const step = event.shiftKey ? 10 : 2;
      const key = event.key.toLowerCase();
      if (key === "s" || key === "x") {
        event.preventDefault();
<<<<<<< HEAD
        if (!current) {
          setNotice("Load a track into Deck A first.");
          return;
        }
        if (current.youtubeVideoId) {
          if (
            typeof ytPlayerARef.current?.playVideo !== "function" ||
            typeof ytPlayerARef.current?.pauseVideo !== "function"
          ) {
            setNotice("Deck A YouTube player is still loading.");
            return;
          }
          setPlaying((value) => !value);
        } else if (localFiles[current.id]) {
          setupAudio();
=======
        const activeA = keyboardDecksRef.current.current;
        if (!activeA) { setNotice("Load a track into Deck A first."); return; }
        if (activeA.youtubeVideoId) {
          if (typeof ytPlayerARef.current?.playVideo !== "function" || typeof ytPlayerARef.current?.pauseVideo !== "function") { setNotice("Deck A YouTube player is still loading."); return; }
          setPlaying(value => !value);
        } else if (keyboardDecksRef.current.localFiles[activeA.id]) {
          setupAudioRef.current();
>>>>>>> 6351adb50d178b1f9186d748b67abd75f0b39921
          audioCtx.current?.resume();
          setPlaying((value) => !value);
        } else
          setNotice("Add a local audio file to Deck A to enable playback.");
        return;
      }
      if (key === "f" || key === "v") {
        event.preventDefault();
<<<<<<< HEAD
        if (!deckB) {
          setNotice("Load a track into Deck B first.");
          return;
        }
        if (deckB.youtubeVideoId) {
          if (
            typeof ytPlayerBRef.current?.playVideo !== "function" ||
            typeof ytPlayerBRef.current?.pauseVideo !== "function"
          ) {
            setNotice("Deck B YouTube player is still loading.");
            return;
          }
          setPlayingB((value) => !value);
        } else if (localFiles[deckB.id]) {
          setupAudio();
=======
        const activeB = keyboardDecksRef.current.deckB;
        if (!activeB) { setNotice("Load a track into Deck B first."); return; }
        if (activeB.youtubeVideoId) {
          if (typeof ytPlayerBRef.current?.playVideo !== "function" || typeof ytPlayerBRef.current?.pauseVideo !== "function") { setNotice("Deck B YouTube player is still loading."); return; }
          setPlayingB(value => !value);
        } else if (keyboardDecksRef.current.localFiles[activeB.id]) {
          setupAudioRef.current();
>>>>>>> 6351adb50d178b1f9186d748b67abd75f0b39921
          audioCtx.current?.resume();
          setPlayingB((value) => !value);
        } else
          setNotice("Add a local audio file to Deck B to enable playback.");
        return;
      }
      if (key === "k" || key === "l") {
        event.preventDefault();
        setCross((value) =>
          Math.max(0, Math.min(100, value + (key === "k" ? -12.5 : 12.5))),
        );
        return;
      }
      const keyActions = {
        ArrowLeft: () => setDeckVolumeA((value) => Math.min(100, value + step)),
        ArrowRight: () => setDeckVolumeA((value) => Math.max(0, value - step)),
        ArrowUp: () => setDeckVolumeB((value) => Math.min(100, value + step)),
        ArrowDown: () => setDeckVolumeB((value) => Math.max(0, value - step)),
      };
      const action = keyActions[event.key];
      if (!action) return;
      event.preventDefault();
      action();
    };
    window.addEventListener("keydown", handleFaderKeys);
    return () => window.removeEventListener("keydown", handleFaderKeys);
  }, []);

  useEffect(() => {
    const a = filters.current.A;
    const b = filters.current.B;
    if (!a || !b) return;
    a.low.gain.value = (bass - 50) * 0.24;
    a.peak.gain.value = (mid - 50) * 0.24;
    a.high.gain.value = (treble - 50) * 0.24;
    // Deck B starts flat; each deck has its own independent signal chain.
    const position = cross / 100;
    const gainA =
      Math.cos((position * Math.PI) / 2) * (volume / 100) * (deckVolumeA / 100);
    const gainB =
      Math.sin((position * Math.PI) / 2) * (volume / 100) * (deckVolumeB / 100);
    // Smooth equal-power crossfade: avoid abrupt volume jumps while dragging.
    const now = audioCtx.current?.currentTime || 0;
    [
      [gainARef.current, gainA],
      [gainBRef.current, gainB],
    ].forEach(([node, value]) => {
      if (!node) return;
      node.gain.cancelScheduledValues(now);
      node.gain.setTargetAtTime(value, now, 0.12);
    });
  }, [bass, mid, treble, volume, cross, deckVolumeA, deckVolumeB]);

  const chooseSong = (song) => {
    setCueA(null);
    setLoopA({ enabled: false, seconds: 0, start: null, end: null });
    setCurrent(song);
    setPlaying(Boolean(localFiles[song.id]));
    if (song?.source === "Cloud" && !localFiles[song.id]) {
      prepareCloudTrack(song)
        .then(() =>
          setNotice(
            "Loaded " + song.title + " into Deck A. Press Play to start.",
          ),
        )
        .catch((error) =>
          setNotice(error.message || "Could not prepare cloud audio."),
        );
    } else {
      setNotice(
        localFiles[song.id] || song.youtubeVideoId
          ? "Loaded " + song.title + " into Deck A."
          : "Demo track selected. Add an audio file to enable playback.",
      );
    }
  };
  const addFiles = (event) => {
    const selected = [...(event.target.files || [])];
    if (!selected.length) return;
    const audioFiles = selected.filter(
      (file) =>
        file.type.startsWith("audio/") ||
        /\.(mp3|wav|ogg|oga|m4a|aac|flac|aiff|aif|opus)$/i.test(file.name),
    );
    if (!audioFiles.length) {
      setNotice("No supported audio files were found in that selection.");
      event.target.value = "";
      return;
    }
    const additions = audioFiles.map((file, i) => {
      const id = Date.now() + i;
      const url = URL.createObjectURL(file);
      setLocalFiles((prev) => ({ ...prev, [id]: url }));
      const relativePath = file.webkitRelativePath || file.name;
      const pathParts = relativePath.split("/");
      const parentFolder =
        pathParts.length > 2
          ? pathParts.slice(1, -1).join(" / ")
          : "My uploads";
      return {
        id,
        title: file.name.replace(/\.[^.]+$/, ""),
        artist: "Local audio file",
        album: parentFolder,
        duration: "—",
        folder: activeFolder === "all" ? "bollywood" : activeFolder,
        color: ["violet", "orange", "blue", "pink", "green"][i % 5],
        source: "Local",
      };
    });
    setSongs((prev) => [...additions, ...prev]);
    const ignored = selected.length - audioFiles.length;
    setNotice(
      `${audioFiles.length} audio file(s) added${ignored ? `; skipped ${ignored} non-audio file(s)` : ""}.`,
    );
    if (!current) setCurrent(additions[0]);
    event.target.value = "";
  };
  const createFolder = () => {
    const name = window.prompt("Name your new folder:");
    if (!name?.trim()) return;
    const id = `folder-${Date.now()}`;
    setFolders((prev) => [...prev, { id, name: name.trim(), icon: Folder }]);
    setActiveFolder(id);
    setNotice(`Folder "${name.trim()}" created.`);
  };
  const moveSong = (song) => {
    const choices = folders.filter((f) => f.id !== "all");
    const name = window.prompt(
      `Move "${song.title}" to which folder?\n${choices.map((f) => f.name).join(", ")}`,
    );
    if (!name) return;
    const target = choices.find(
      (f) => f.name.toLowerCase() === name.trim().toLowerCase(),
    );
    if (!target) {
      setNotice("Folder not found. Use an exact folder name.");
      return;
    }
    setSongs((prev) =>
      prev.map((s) => (s.id === song.id ? { ...s, folder: target.id } : s)),
    );
    setNotice(`Moved "${song.title}" to ${target.name}.`);
  };
  const searchOnline = async (e) => {
    e?.preventDefault?.();
    const term = query.trim();
    if (!term) {
      setNotice("Type a song name or artist to search YouTube.");
      return;
    }
    const key = youtubeApiKey.trim();
    if (!key) {
      setNotice(
        "Add your YouTube Data API v3 key in Import YouTube before online search.",
      );
      setShowImport(true);
      return;
    }
    setOnlineSearching(true);
    setOnlineSearched(true);
    try {
      const params = new URLSearchParams({
        part: "snippet",
        type: "video",
        videoCategoryId: "10",
        maxResults: "20",
        q: term,
        key,
      });
      const response = await fetch(
        `https://www.googleapis.com/youtube/v3/search?${params}`,
      );
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error?.message || "YouTube search failed.");
      const results = (data.items || [])
        .filter((item) => item.id?.videoId)
        .map((item, index) => ({
          id: `yt-search-${item.id.videoId}`,
          youtubeVideoId: item.id.videoId,
          youtubeUrl: `https://www.youtube.com/watch?v=${item.id.videoId}`,
          title: item.snippet?.title || "Untitled video",
          artist: item.snippet?.channelTitle || "YouTube",
          album: "YouTube search",
          duration: "—",
          folder: "online-search",
          color: ["violet", "orange", "blue", "pink", "green", "cyan"][
            index % 6
          ],
          source: "YouTube",
          thumbnail:
            item.snippet?.thumbnails?.medium?.url ||
            item.snippet?.thumbnails?.default?.url ||
            "",
        }));
      setOnlineResults(results);
      setNotice(
        results.length
          ? `Found ${results.length} YouTube results for "${term}".`
          : "No YouTube videos found. Try another search.",
      );
    } catch (error) {
      setOnlineResults([]);
      setNotice(error.message || "Online search failed.");
    } finally {
      setOnlineSearching(false);
    }
  };

  const submitPlaylist = async (e) => {
    e.preventDefault();
    const playlistId = parseYouTubePlaylistId(playlistUrl);
    const key = youtubeApiKey.trim();
    if (!playlistId) {
      setNotice("Paste a valid public YouTube playlist URL with a list= ID.");
      return;
    }
    if (!key) {
      setNotice("Add a YouTube Data API v3 key to import playlist tracks.");
      return;
    }
    setImportingPlaylist(true);
    try {
      localStorage.setItem("mixbox-youtube-api-key", key);
      const api = "https://www.googleapis.com/youtube/v3";
      const p = new URLSearchParams({ part: "snippet", id: playlistId, key });
      const pr = await fetch(`${api}/playlists?${p}`);
      const pd = await pr.json();
      if (!pr.ok)
        throw new Error(pd.error?.message || "Could not access playlist.");
      const playlist = pd.items?.[0];
      if (!playlist) throw new Error("Playlist not found or it is not public.");
      const playlistTitle = playlist.snippet?.title || "YouTube playlist";
      let pageToken = "";
      const items = [];
      do {
        const params = new URLSearchParams({
          part: "snippet,contentDetails",
          playlistId,
          maxResults: "50",
          key,
        });
        if (pageToken) params.set("pageToken", pageToken);
        const response = await fetch(`${api}/playlistItems?${params}`);
        const data = await response.json();
        if (!response.ok)
          throw new Error(
            data.error?.message || "Could not fetch playlist tracks.",
          );
        items.push(...(data.items || []));
        pageToken = data.nextPageToken || "";
      } while (pageToken);
      const tracks = items
        .map((item) => {
          const sn = item.snippet || {};
          const videoId = sn.resourceId?.videoId;
          if (!videoId || ["Deleted video", "Private video"].includes(sn.title))
            return null;
          return {
            videoId,
            title: sn.title || "Untitled video",
            artist: sn.videoOwnerChannelTitle || sn.channelTitle || "YouTube",
            thumbnail:
              sn.thumbnails?.medium?.url || sn.thumbnails?.default?.url || "",
          };
        })
        .filter(Boolean);
      if (!tracks.length)
        throw new Error("No available public videos were found.");
      const details = [];
      for (let i = 0; i < tracks.length; i += 50) {
        const params = new URLSearchParams({
          part: "contentDetails",
          id: tracks
            .slice(i, i + 50)
            .map((t) => t.videoId)
            .join(","),
          key,
        });
        const response = await fetch(`${api}/videos?${params}`);
        const data = await response.json();
        if (!response.ok)
          throw new Error(
            data.error?.message || "Could not fetch video durations.",
          );
        details.push(...(data.items || []));
      }
      const durations = new Map(
        details.map((v) => [
          v.id,
          isoDurationToSeconds(v.contentDetails?.duration),
        ]),
      );
      const folderId = `youtube-${playlistId}`;
      const additions = tracks.map((t, i) => ({
        id: `yt-${playlistId}-${t.videoId}`,
        title: t.title,
        artist: t.artist,
        album: playlistTitle,
        duration: fmt(durations.get(t.videoId) || 0),
        durationSeconds: durations.get(t.videoId) || 0,
        folder: folderId,
        color: ["violet", "orange", "blue", "pink", "green", "cyan"][i % 6],
        source: "YouTube",
        youtubeVideoId: t.videoId,
        youtubeUrl: `https://www.youtube.com/watch?v=${t.videoId}&list=${playlistId}`,
        thumbnail: t.thumbnail,
      }));
      setFolders((prev) =>
        prev.some((folder) => folder.id === folderId)
          ? prev
          : [...prev, { id: folderId, name: playlistTitle, icon: Folder }],
      );
      setSongs((prev) => [
        ...additions,
        ...prev.filter(
          (song) => !additions.some((item) => item.id === song.id),
        ),
      ]);
      setActiveFolder(folderId);
      setShowImport(false);
      setPlaylistUrl("");
      setNotice(
        `Imported ${additions.length} tracks into "${playlistTitle}". Load any track into Deck A or B.`,
      );
    } catch (error) {
      setNotice(
        error.message ||
          "Playlist import failed. Check API key and playlist visibility.",
      );
    } finally {
      setImportingPlaylist(false);
    }
  };
  const selectDeckBTrack = (direction) => {
    const playable = songs.filter(
      (song) =>
        (Boolean(localFiles[song.id]) ||
          Boolean(song.youtubeVideoId) ||
          song.source === "Cloud") &&
        song.id !== current?.id,
    );
    if (!playable.length) {
      setNotice(
        "Add at least two playable local, cloud or YouTube tracks to use both decks.",
      );
      return;
    }
    const index = playable.findIndex((song) => song.id === deckB?.id);
    const nextIndex =
      index < 0
        ? direction > 0
          ? 0
          : playable.length - 1
        : (index + direction + playable.length) % playable.length;
    setPlayingB(false);
    setDeckB(playable[nextIndex]);
    setNotice(`Loaded ${playable[nextIndex].title} into Deck B.`);
  };

  const prepareCloudTrack = async (song) => {
    if (localFiles[song.id]) return localFiles[song.id];
    if (song.source !== "Cloud") return "";
    setNotice(
      "Preparing " + song.title + " from " + song.cloudProvider + "...",
    );
    const url = await resolveCloudAudio(song);
    setLocalFiles((prev) => ({ ...prev, [song.id]: url }));
    return url;
  };
  const loadToDeckA = async (song) => {
    setCueA(null);
    setLoopA({ enabled: false, seconds: 0, start: null, end: null });
    setCurrent(song);
    setPlaying(false);
    setTimeA({ current: 0, duration: 0 });
    if (song.source === "Cloud" && !localFiles[song.id]) {
      try {
        await prepareCloudTrack(song);
        setNotice(
          "Loaded " + song.title + " into Deck A. Press Play to start.",
        );
      } catch (error) {
        setNotice(error.message || "Could not prepare cloud audio.");
      }
      return;
    }
    setNotice(
      localFiles[song.id] || song.youtubeVideoId
        ? `Loaded ${song.title} into Deck A.`
        : "This demo track has no playable audio.",
    );
  };
  const loadToDeckB = async (song) => {
    setCueB(null);
    setLoopB({ enabled: false, seconds: 0, start: null, end: null });
    if (
      !localFiles[song.id] &&
      !song.youtubeVideoId &&
      song.source !== "Cloud"
    ) {
      setNotice("This demo track has no playable audio.");
      return;
    }
    setDeckB(song);
    setPlayingB(false);
    setTimeB({ current: 0, duration: 0 });
    if (song.source === "Cloud" && !localFiles[song.id]) {
      try {
        await prepareCloudTrack(song);
        setNotice(
          "Loaded " + song.title + " into Deck B. Press Play to start.",
        );
      } catch (error) {
        setNotice(error.message || "Could not prepare cloud audio.");
      }
      return;
    }
    setNotice(`Loaded ${song.title} into Deck B.`);
  };
  const importCloudFolder = async (event) => {
    event.preventDefault();
    const link = cloudUrl.trim();
    if (!link) {
      setNotice("Paste a public cloud folder link.");
      return;
    }
    const detected = detectCloudProvider(link);
    if (!detected) {
      setNotice("Use a Google Drive, Dropbox, or OneDrive shared folder link.");
      return;
    }
    setCloudImporting(true);
    try {
      const { provider, tracks } = await importPublicCloudFolder(link);
      if (!tracks.length)
        throw new Error(
          "No supported audio files were found in this shared folder.",
        );
      const folderId = "cloud-" + provider + "-" + Date.now();
      const providerNames = {
        "google-drive": "Google Drive",
        dropbox: "Dropbox",
        onedrive: "OneDrive",
      };
      const folderName =
        (tracks[0].album && tracks[0].album !== "Cloud folder"
          ? tracks[0].album.split("/")[0]
          : providerNames[provider]) + " · Cloud";
      const additions = tracks.map((track, index) => ({
        ...track,
        folder: folderId,
        color: ["violet", "blue", "green", "orange", "pink", "cyan"][index % 6],
      }));
      setFolders((prev) => [
        ...prev,
        { id: folderId, name: folderName, icon: Folder },
      ]);
      setSongs((prev) => [...additions, ...prev]);
      setActiveFolder(folderId);
      setShowCloudImport(false);
      setCloudUrl("");
      setNotice(
        "Imported " +
          additions.length +
          " audio tracks from " +
          providerNames[provider] +
          " into " +
          folderName +
          ".",
      );
    } catch (error) {
      setNotice(
        error.message ||
          "Cloud folder import failed. Check the public link and provider access.",
      );
    } finally {
      setCloudImporting(false);
    }
  };

  const handleDeckDrop = (deck, event) => {
    event.preventDefault();
    const id = event.dataTransfer.getData("text/plain");
    const song = songs.find((item) => String(item.id) === id);
    if (!song) return;
    if (deck === "A") loadToDeckA(song);
    else loadToDeckB(song);
  };
  const setOrJumpCue = (deck) => {
    const time = deck === "A" ? timeA : timeB;
    const cue = deck === "A" ? cueA : cueB;
    const setter = deck === "A" ? setCueA : setCueB;
    if (cue === null) {
      setter(time.current || 0);
      setNotice(
        `Deck ${deck}: Cue point set at ${fmt(time.current || 0)}. Press CUE again to return here.`,
      );
    } else {
      seekDeck(deck, cue);
      setNotice(`Deck ${deck}: Returned to cue point at ${fmt(cue)}.`);
    }
  };

  const setCueAt = (deck, value) => {
    const point = Math.max(0, Number(value) || 0);
    (deck === "A" ? setCueA : setCueB)(point);
    setNotice(`Deck ${deck}: Cue marker set at ${fmt(point)}.`);
  };

  const seekDeck = (deck, value) => {
    const audio = deck === "A" ? audioARef.current : audioBRef.current;
    const player = deck === "A" ? ytPlayerARef.current : ytPlayerBRef.current;
    const next = Number(value);
    if (!Number.isFinite(next)) return;
    if (audio && Number.isFinite(audio.duration)) audio.currentTime = next;
    if (typeof player?.seekTo === "function") player.seekTo(next, true);
    (deck === "A" ? setTimeA : setTimeB)((prev) => ({
      ...prev,
      current: next,
    }));
  };

  const toggleLoop = (deck) => {
    const setter = deck === "A" ? setLoopA : setLoopB;
    setter((prev) => {
      const enabled = !prev.enabled;
      setNotice(
        enabled
          ? "Deck " +
              deck +
              ": Loop armed. Press 1–9 to repeat the last N seconds, or 0 to clear."
          : "Deck " + deck + ": Loop off.",
      );
      return { enabled, seconds: 0, start: null, end: null };
    });
  };

  const setLoopLength = (deck, seconds) => {
    if (seconds === 0) {
      (deck === "A" ? setLoopA : setLoopB)({
        enabled: false,
        seconds: 0,
        start: null,
        end: null,
      });
      setNotice("Deck " + deck + ": Loop cleared. Normal playback resumed.");
      return;
    }
    const time = deck === "A" ? timeA : timeB;
    const duration = time.duration || 0;
    const end = Math.min(time.current, duration || time.current);
    const start = Math.max(0, end - seconds);
    if (end <= start) {
      setNotice(
        "Deck " +
          deck +
          ": Let the track play for at least " +
          seconds +
          " seconds, then press " +
          seconds +
          ".",
      );
      return;
    }
    (deck === "A" ? setLoopA : setLoopB)({
      enabled: true,
      seconds,
      start,
      end,
    });
    setNotice(
      "Deck " +
        deck +
        ": Repeating the last " +
        seconds +
        " seconds (" +
        fmt(start) +
        "–" +
        fmt(end) +
        ").",
    );
  };

  useEffect(() => {
    if (
      loopA.enabled &&
      loopA.seconds > 0 &&
      loopA.end !== null &&
      timeA.current >= loopA.end
    )
      seekDeck("A", loopA.start);
  }, [timeA.current, loopA, current]);

  useEffect(() => {
    if (
      loopB.enabled &&
      loopB.seconds > 0 &&
      loopB.end !== null &&
      timeB.current >= loopB.end
    )
      seekDeck("B", loopB.start);
  }, [timeB.current, loopB, deckB]);

  useEffect(() => {
    const handleLoopKeys = (event) => {
      const target = event.target;
      const tag = target?.tagName?.toLowerCase();
      if (
        target?.isContentEditable ||
        tag === "input" ||
        tag === "textarea" ||
        tag === "select" ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey
      )
        return;
      if (!/^[0-9]$/.test(event.key)) return;
      const seconds = Number(event.key);
      if (loopA.enabled) {
        event.preventDefault();
        setLoopLength("A", seconds);
      }
      if (loopB.enabled) {
        event.preventDefault();
        setLoopLength("B", seconds);
      }
    };
    window.addEventListener("keydown", handleLoopKeys);
    return () => window.removeEventListener("keydown", handleLoopKeys);
  }, [loopA.enabled, loopB.enabled, timeA, timeB]);

  useEffect(() => {
    const handleCueKeys = (event) => {
      const target = event.target;
      const tag = target?.tagName?.toLowerCase();
      if (
        target?.isContentEditable ||
        tag === "input" ||
        tag === "textarea" ||
        tag === "select" ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey
      )
        return;
      const key = event.key.toLowerCase();
      if (key === "s") {
        event.preventDefault();
        setOrJumpCue("A");
      }
      if (key === "f") {
        event.preventDefault();
        setOrJumpCue("B");
      }
    };
    window.addEventListener("keydown", handleCueKeys);
    return () => window.removeEventListener("keydown", handleCueKeys);
  }, [cueA, cueB, timeA.current, timeB.current]);

  const syncBpm = () => {
    const master = Number(bpmA);
    const target = Number(bpmB);
    if (!current || !deckB) {
      setNotice("Load a track into both decks before syncing BPM.");
      return;
    }
    if (
      !Number.isFinite(master) ||
      !Number.isFinite(target) ||
      master < 40 ||
      master > 240 ||
      target < 40 ||
      target > 240
    ) {
      setNotice("Enter a valid BPM for both decks (40–240) before syncing.");
      return;
    }
    const rate = master / target;
    if (deckB.youtubeVideoId) {
      if (typeof ytPlayerBRef.current?.setPlaybackRate !== "function") {
        setNotice("Deck B YouTube player is still loading. Try again shortly.");
        return;
      }
      ytPlayerBRef.current.setPlaybackRate(rate);
    } else {
      const audioB = audioBRef.current;
      if (!audioB || !localFiles[deckB.id]) {
        setNotice("Deck B needs playable local audio before BPM sync.");
        return;
      }
      audioB.playbackRate = rate;
    }
    setBpmSynced(true);
    setNotice(
      `Deck B tempo matched to Deck A: ${master} BPM. Playback speed adjusted to ${(master / target).toFixed(3)}×.`,
    );
  };
  const resetBpmSync = () => {
    if (audioBRef.current) audioBRef.current.playbackRate = 1;
    if (typeof ytPlayerBRef.current?.setPlaybackRate === "function")
      ytPlayerBRef.current.setPlaybackRate(1);
    setBpmSynced(false);
    setNotice("Deck B tempo sync reset to its original speed.");
  };

  const startAutoMix = () => {
    if (mixLockRef.current) return;
    if (!current || !deckB) {
      setNotice(
        "Load one playable track into each deck before starting a mix.",
      );
      return;
    }
    const playableA = Boolean(localFiles[current.id] || current.youtubeVideoId);
    const playableB = Boolean(localFiles[deckB.id] || deckB.youtubeVideoId);
    if (!playableA || !playableB) {
      setNotice(
        "Auto Mix supports playable local audio and YouTube tracks only.",
      );
      return;
    }
    if (
      deckB.youtubeVideoId &&
      typeof ytPlayerBRef.current?.playVideo !== "function"
    ) {
      setNotice("Deck B YouTube player is still loading. Try again shortly.");
      return;
    }
    if (bpmA && bpmB) syncBpm();
    mixLockRef.current = true;
    setMixing(true);
    setPlayingB(true);
    const start = cross;
    const duration = fadeSeconds * 1000;
    const startedAt = Date.now();
    if (mixTimerRef.current) clearInterval(mixTimerRef.current);
    mixTimerRef.current = setInterval(() => {
      const progress = Math.min(1, (Date.now() - startedAt) / duration);
      setCross(start + (100 - start) * progress);
      if (progress >= 1) {
        clearInterval(mixTimerRef.current);
        mixTimerRef.current = null;
        const outgoing = current;
        setCurrent(deckB);
        setDeckB(outgoing);
        setPlaying(true);
        setPlayingB(false);
        setCross(0);
        setTimeA({ current: 0, duration: 0 });
        setTimeB({ current: 0, duration: 0 });
        setMixing(false);
        mixLockRef.current = false;
        setNotice(
          "Smooth transition complete. The incoming track is now on Deck A.",
        );
      }
    }, 100);
    setNotice(
      `Auto Mix started: crossfading smoothly over ${fadeSeconds} seconds.`,
    );
  };

  useEffect(
    () => () => {
      if (mixTimerRef.current) clearInterval(mixTimerRef.current);
    },
    [],
  );

  useEffect(() => {
    if (!autoDj || !playing || !deckB || !timeA.duration || mixing) return;
    if (timeA.duration - timeA.current <= 15) startAutoMix();
  }, [autoDj, playing, deckB, timeA.current, timeA.duration, mixing]);

  const playDeckB = () => {
    if (!deckB) {
      selectDeckBTrack(1);
      return;
    }
    if (deckB.youtubeVideoId) {
      if (
        typeof ytPlayerBRef.current?.playVideo !== "function" ||
        typeof ytPlayerBRef.current?.pauseVideo !== "function"
      ) {
        setNotice("YouTube player is still loading. Try again shortly.");
        return;
      }
      setPlayingB((value) => !value);
      return;
    }
    if (!localFiles[deckB.id]) {
      setNotice(
        "Deck B needs a local audio file or an imported YouTube track.",
      );
      return;
    }
    setupAudio();
    audioCtx.current?.resume();
    setPlayingB((value) => !value);
  };
  const FolderIcon = folders.find((f) => f.id === activeFolder)?.icon || Folder;

  return (
    <div className={`app-shell ${sidebarCollapsed ? "sidebar-collapsed" : ""}`}>
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">
            <AudioLines size={23} />
          </div>
          <div>
            <b>
              mixbox<span>dj</span>
            </b>
            <small>PERSONAL MUSIC WORKSTATION</small>
          </div>
          <button
            className="sidebar-toggle"
            title="Hide sidebar"
            onClick={() => setSidebarCollapsed(true)}
          >
            <PanelLeftClose size={17} />
          </button>
        </div>
        <button
          className={`nav-link ${activeFolder === "all" ? "active" : ""}`}
          onClick={() => setActiveFolder("all")}
        >
          <Home size={17} /> Overview
        </button>
        <div className="side-label">
          YOUR LIBRARY{" "}
          <button title="Create folder" onClick={createFolder}>
            <Plus size={15} />
          </button>
        </div>
        <div className="folder-list">
          {folders.map((f) => (
            <button
              key={f.id}
              className={`nav-link ${activeFolder === f.id ? "active" : ""}`}
              onClick={() => setActiveFolder(f.id)}
            >
              <f.icon size={17} />
              <span>{f.name}</span>
              {f.id === "all" && <em>{songs.length}</em>}
            </button>
          ))}
        </div>
        <button className="new-folder" onClick={createFolder}>
          <FolderPlus size={16} /> New folder
        </button>
        <div className="sidebar-bottom">
          <button
            className="storage-card cloud-storage-button"
            onClick={() => setShowCloudImport(true)}
          >
            <div className="storage-title">
              <Cloud size={15} /> Cloud library <span>CONNECT</span>
            </div>
            <div className="storage-bar">
              <i />
            </div>
            <small>Import shared folders from Drive, Dropbox or OneDrive</small>
          </button>
          <button className="nav-link">
            <Settings size={17} /> Settings
          </button>
          <div className="profile">
            <div className="avatar">M</div>
            <div>
              <b>My MixBox</b>
              <small>Personal workspace</small>
            </div>
            <MoreHorizontal size={18} />
          </div>
        </div>
      </aside>
      {sidebarCollapsed && (
        <button
          className="sidebar-reopen"
          title="Show sidebar"
          aria-label="Show sidebar"
          onClick={() => setSidebarCollapsed(false)}
        >
          <PanelLeftOpen size={19} />
        </button>
      )}

<<<<<<< HEAD
      <main className="main">
        <header className="topbar">
          <div className="crumb">
            Workspace <span>/</span>{" "}
            <b>
              {activeFolder === "all"
                ? "Overview"
                : folders.find((f) => f.id === activeFolder)?.name}
            </b>
=======
        <section className="mixer-section">
          <div className="mixer-heading"><div><div className="eyebrow"><AudioLines size={13}/> PERFORMANCE MODE</div><h2>DJ Console<span className="period">.</span></h2></div><div className="live-pill"><i/> MIXER STANDBY</div></div>
          <div className="decks">
            <Deck label="DECK A" accent="purple" song={current} playing={playing} time={timeA} loopEnabled={loopA.enabled} loopSeconds={loopA.seconds} onLoopToggle={() => toggleLoop("A")} cueSet={cueA !== null} cueTime={cueA} onSetCue={value => setCueAt("A", value)} onCue={() => setOrJumpCue("A")} bpm={bpmA} onBpmChange={value => { setBpmA(value); if (audioBRef.current) audioBRef.current.playbackRate = 1; setBpmSynced(false); }} onSeek={value => seekDeck("A", value)} onDrop={e => handleDeckDrop("A", e)} onPlay={() => { if (current?.youtubeVideoId) { if (typeof ytPlayerARef.current?.playVideo !== "function" || typeof ytPlayerARef.current?.pauseVideo !== "function") { setNotice("YouTube player is still loading. Try again shortly."); return; } setPlaying(value => !value); } else if(current && localFiles[current.id]) { setupAudio(); audioCtx.current?.resume(); setPlaying(!playing); } else setNotice("Add a local audio file to enable Deck A playback."); }} onBack={() => { const idx = visibleSongs.findIndex(s => s.id === current?.id); chooseSong(visibleSongs[(idx - 1 + visibleSongs.length) % visibleSongs.length]); }} onNext={() => { const idx = visibleSongs.findIndex(s => s.id === current?.id); chooseSong(visibleSongs[(idx + 1) % visibleSongs.length]); }} isLocal={!!(current && localFiles[current.id])} youtubeVideoId={current?.youtubeVideoId} ytApiReady={ytApiReady} ytPlayerRef={ytPlayerARef} playerVolume={Math.round(Math.cos((cross / 100) * Math.PI / 2) * (volume / 100) * (deckVolumeA / 100) * 100)} onYoutubeTime={setTimeA} onYoutubePlayState={setPlaying}/>
            <Deck label="DECK B" accent="blue" song={deckB} playing={playingB} time={timeB} loopEnabled={loopB.enabled} loopSeconds={loopB.seconds} onLoopToggle={() => toggleLoop("B")} cueSet={cueB !== null} cueTime={cueB} onSetCue={value => setCueAt("B", value)} onCue={() => setOrJumpCue("B")} bpm={bpmB} onBpmChange={value => { setBpmB(value); if (audioBRef.current) audioBRef.current.playbackRate = 1; setBpmSynced(false); }} onSeek={value => seekDeck("B", value)} onDrop={e => handleDeckDrop("B", e)} onPlay={playDeckB} onBack={() => selectDeckBTrack(-1)} onNext={() => selectDeckBTrack(1)} isLocal={!!(deckB && localFiles[deckB.id])} youtubeVideoId={deckB?.youtubeVideoId} ytApiReady={ytApiReady} ytPlayerRef={ytPlayerBRef} playerVolume={Math.round(Math.sin((cross / 100) * Math.PI / 2) * (volume / 100) * (deckVolumeB / 100) * 100)} onYoutubeTime={setTimeB} onYoutubePlayState={setPlayingB}/>
>>>>>>> 6351adb50d178b1f9186d748b67abd75f0b39921
          </div>
          <div className="top-actions">
            <div className="status">
              <i /> AUDIO ENGINE READY
            </div>
            <button className="icon-button">
              <Settings size={17} />
            </button>
            <div className="avatar small">M</div>
          </div>
        </header>
        <section className="content">
          <div className="welcome-row">
            <div>
              <div className="eyebrow">
                <Sparkles size={13} /> YOUR SOUND. YOUR SPACE.
              </div>
              <h1>
                Music Library<span className="period">.</span>
              </h1>
              <p>Organize your sound and take control of the mix.</p>
            </div>
            <div className="welcome-actions">
              <button
                className="button secondary"
                onClick={() => setShowCloudImport(true)}
              >
                <Cloud size={16} /> Cloud Library
              </button>
              <button
                className="button secondary"
                onClick={() => setShowImport(true)}
              >
                <Youtube size={16} /> Import YouTube
              </button>
              <button
                className="button secondary"
                onClick={() => folderInput.current?.click()}
              >
                <FolderPlus size={16} /> Add folder
              </button>
              <button
                className="button primary"
                onClick={() => fileInput.current?.click()}
              >
                <Upload size={16} /> Add music
              </button>
              <input
                ref={fileInput}
                type="file"
                accept="audio/*"
                multiple
                hidden
                onChange={addFiles}
              />
              <input
                ref={folderInput}
                type="file"
                accept="audio/*"
                multiple
                webkitdirectory=""
                directory=""
                hidden
                onChange={addFiles}
              />
            </div>
          </div>
<<<<<<< HEAD
          <div className="stats-grid">
            <div className="stat-card">
              <div className="stat-icon purple">
                <Music2 size={18} />
              </div>
              <div>
                <small>TRACKS IN LIBRARY</small>
                <strong>{songs.length}</strong>
              </div>
              <span className="stat-note">+ local uploads</span>
            </div>
            <div className="stat-card">
              <div className="stat-icon amber">
                <Folder size={18} />
              </div>
              <div>
                <small>COLLECTIONS</small>
                <strong>{folders.length - 1}</strong>
              </div>
              <span className="stat-note">Your folders</span>
            </div>
            <div className="stat-card">
              <div className="stat-icon green">
                <Headphones size={18} />
              </div>
              <div>
                <small>DECKS READY</small>
                <strong>02</strong>
              </div>
              <span className="stat-note">Dual deck setup</span>
            </div>
          </div>
          <div className="section-heading">
            <div>
              <h2>
                <FolderIcon size={19} />{" "}
                {searchMode === "online"
                  ? "Online YouTube Search"
                  : "Local Music Search"}
              </h2>
              <span>
                {searchMode === "online"
                  ? `${onlineResults.length} online results`
                  : `${visibleSongs.length} tracks in this view`}
              </span>
            </div>
            <div className="list-tools">
              <div className="search-box">
                <Search size={16} />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && searchMode === "online")
                      searchOnline();
                  }}
                  placeholder={
                    searchMode === "online"
                      ? "Search YouTube songs or artists..."
                      : "Search your folders..."
                  }
                />
                {searchMode === "online" && (
                  <button
                    className="search-submit"
                    onClick={searchOnline}
                    disabled={onlineSearching}
                  >
                    {onlineSearching ? "..." : "Search"}
                  </button>
                )}
              </div>
            </div>
          </div>
          <div className="search-mode-tabs">
            <button
              className={searchMode === "local" ? "active" : ""}
              onClick={() => {
                setSearchMode("local");
                setQuery("");
                setOnlineResults([]);
                setOnlineSearched(false);
              }}
            >
              <HardDrive size={15} /> Local search{" "}
              <span>{visibleSongs.length}</span>
            </button>
            <button
              className={searchMode === "online" ? "active" : ""}
              onClick={() => {
                setSearchMode("online");
                setQuery("");
                setOnlineResults([]);
                setOnlineSearched(false);
              }}
            >
              <Youtube size={15} /> Online search <span>YouTube</span>
            </button>
          </div>
          <div className="track-table">
            <div className="table-head">
              <span>#</span>
              <span>TITLE</span>
              <span>ALBUM</span>
              <span>SOURCE</span>
              <span>TIME</span>
              <span></span>
            </div>
            {(searchMode === "online" ? onlineResults : visibleSongs).map(
              (song, i) => (
                <div
                  className={`track-row ${current?.id === song.id ? "selected" : ""}`}
                  key={song.id}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData("text/plain", String(song.id));
                    e.dataTransfer.effectAllowed = "copy";
                  }}
                  onDoubleClick={() => loadToDeckA(song)}
                >
                  <span className="track-number">
                    {current?.id === song.id && playing ? (
                      <AudioWaveform size={16} />
                    ) : (
                      String(i + 1).padStart(2, "0")
                    )}
                  </span>
                  <div className="track-title">
                    {song.thumbnail ? (
                      <img
                        className="track-thumb"
                        src={song.thumbnail}
                        alt=""
                        loading="lazy"
                      />
                    ) : (
                      <div className={`cover ${song.color}`}>
                        <Disc3 size={20} />
                      </div>
                    )}
                    <div className="track-meta">
                      <b>{song.title}</b>
                      <small>{song.artist}</small>
                      <div className="load-actions">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            loadToDeckA(song);
                          }}
                        >
                          Load A
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            loadToDeckB(song);
                          }}
                        >
                          Load B
                        </button>
                      </div>
                    </div>
                  </div>
                  <span className="album">{song.album}</span>
                  <span>
                    <i
                      className={`source-dot ${song.source === "Local" ? "local" : ""}`}
                    />
                    {song.source}
                  </span>
                  <span className="duration">{song.duration}</span>
                  <button
                    className="row-more"
                    title={
                      searchMode === "online"
                        ? "Open on YouTube"
                        : "Move to folder"
                    }
                    onClick={() =>
                      searchMode === "online"
                        ? window.open(
                            song.youtubeUrl,
                            "_blank",
                            "noopener,noreferrer",
                          )
                        : moveSong(song)
                    }
                  >
                    <MoreHorizontal size={18} />
                  </button>
                </div>
              ),
            )}
            {searchMode === "local" && !visibleSongs.length && (
              <div className="empty-state">
                <Music2 size={28} />
                <b>No tracks found in your library</b>
                <span>Switch to Online search to find it on YouTube.</span>
              </div>
            )}
            {searchMode === "online" &&
              !onlineSearching &&
              !onlineResults.length && (
                <div className="empty-state">
                  <Youtube size={28} />
                  <b>
                    {onlineSearched
                      ? "No YouTube results found"
                      : "Search YouTube from MixBox DJ"}
                  </b>
                  <span>
                    {onlineSearched
                      ? "Try another song or artist."
                      : "If a track isn't in your folders, search for it online here."}
                  </span>
                </div>
              )}
            {onlineSearching && (
              <div className="empty-state">
                <Search size={24} />
                <b>Searching YouTube...</b>
                <span>Finding matching videos for your query.</span>
              </div>
            )}
          </div>
          <div className="hint-line">
            <Sparkles size={14} /> Tip: Double-click a track to load it into
            Deck A. Add your own audio files to enable EQ and playback in this
            preview.
          </div>

          <section className="mixer-section">
            <div className="mixer-heading">
              <div>
                <div className="eyebrow">
                  <AudioLines size={13} /> PERFORMANCE MODE
                </div>
                <h2>
                  DJ Console<span className="period">.</span>
                </h2>
              </div>
              <div className="live-pill">
                <i /> MIXER STANDBY
              </div>
            </div>
            <div className="decks">
              <Deck
                label="DECK A"
                accent="purple"
                song={current}
                playing={playing}
                time={timeA}
                loopEnabled={loopA.enabled}
                loopSeconds={loopA.seconds}
                onLoopToggle={() => toggleLoop("A")}
                cueSet={cueA !== null}
                onCue={() => setOrJumpCue("A")}
                bpm={bpmA}
                onBpmChange={(value) => {
                  setBpmA(value);
                  if (audioBRef.current) audioBRef.current.playbackRate = 1;
                  setBpmSynced(false);
                }}
                onSeek={(value) => seekDeck("A", value)}
                onDrop={(e) => handleDeckDrop("A", e)}
                onPlay={() => {
                  if (current?.youtubeVideoId) {
                    if (
                      typeof ytPlayerARef.current?.playVideo !== "function" ||
                      typeof ytPlayerARef.current?.pauseVideo !== "function"
                    ) {
                      setNotice(
                        "YouTube player is still loading. Try again shortly.",
                      );
                      return;
                    }
                    setPlaying((value) => !value);
                  } else if (current && localFiles[current.id]) {
                    setupAudio();
                    audioCtx.current?.resume();
                    setPlaying(!playing);
                  } else
                    setNotice(
                      "Add a local audio file to enable Deck A playback.",
                    );
                }}
                onBack={() => {
                  const idx = visibleSongs.findIndex(
                    (s) => s.id === current?.id,
                  );
                  chooseSong(
                    visibleSongs[
                      (idx - 1 + visibleSongs.length) % visibleSongs.length
                    ],
                  );
                }}
                onNext={() => {
                  const idx = visibleSongs.findIndex(
                    (s) => s.id === current?.id,
                  );
                  chooseSong(visibleSongs[(idx + 1) % visibleSongs.length]);
                }}
                isLocal={!!(current && localFiles[current.id])}
                youtubeVideoId={current?.youtubeVideoId}
                ytApiReady={ytApiReady}
                ytPlayerRef={ytPlayerARef}
                playerVolume={Math.round(
                  Math.cos(((cross / 100) * Math.PI) / 2) *
                    (volume / 100) *
                    (deckVolumeA / 100) *
                    100,
                )}
                onYoutubeTime={setTimeA}
                onYoutubePlayState={setPlaying}
              />
              <Deck
                label="DECK B"
                accent="blue"
                song={deckB}
                playing={playingB}
                time={timeB}
                loopEnabled={loopB.enabled}
                loopSeconds={loopB.seconds}
                onLoopToggle={() => toggleLoop("B")}
                cueSet={cueB !== null}
                onCue={() => setOrJumpCue("B")}
                bpm={bpmB}
                onBpmChange={(value) => {
                  setBpmB(value);
                  if (audioBRef.current) audioBRef.current.playbackRate = 1;
                  setBpmSynced(false);
                }}
                onSeek={(value) => seekDeck("B", value)}
                onDrop={(e) => handleDeckDrop("B", e)}
                onPlay={playDeckB}
                onBack={() => selectDeckBTrack(-1)}
                onNext={() => selectDeckBTrack(1)}
                isLocal={!!(deckB && localFiles[deckB.id])}
                youtubeVideoId={deckB?.youtubeVideoId}
                ytApiReady={ytApiReady}
                ytPlayerRef={ytPlayerBRef}
                playerVolume={Math.round(
                  Math.sin(((cross / 100) * Math.PI) / 2) *
                    (volume / 100) *
                    (deckVolumeB / 100) *
                    100,
                )}
                onYoutubeTime={setTimeB}
                onYoutubePlayState={setPlayingB}
              />
            </div>
            <div className="auto-dj-bar">
              <div className="auto-dj-copy">
                <b>
                  <Radio size={15} /> AUTO DJ
                </b>
                <span>
                  {autoDj
                    ? "Automatic transition armed · starts 15 seconds before Deck A ends"
                    : "Manual or automatic seamless transition"}
                </span>
                <small>
                  Works with local + YouTube decks. Enter BPM on both decks for
                  tempo matching; YouTube does not expose audio for automatic
                  beat-grid analysis.
                </small>
              </div>
              <div className="auto-dj-actions">
                <button
                  className={`auto-dj-toggle ${autoDj ? "active" : ""}`}
                  onClick={() => {
                    setAutoDj((value) => !value);
                    setNotice(
                      autoDj
                        ? "Auto DJ disabled."
                        : "Auto DJ enabled. Load the next track in Deck B; transition starts near the end of Deck A.",
                    );
                  }}
                  disabled={mixing}
                >
                  {autoDj ? "AUTO DJ ON" : "AUTO DJ OFF"}
                </button>
                <label className="fade-time-control">
                  <span>FADE TIME · {fadeSeconds}s</span>
                  <input
                    type="range"
                    min="3"
                    max="20"
                    step="1"
                    value={fadeSeconds}
                    onChange={(e) => setFadeSeconds(Number(e.target.value))}
                    disabled={mixing}
                  />
                </label>
                <button
                  className="auto-dj-next"
                  onClick={startAutoMix}
                  disabled={mixing}
                >
                  {mixing ? "MIXING…" : `↗ NEXT MIX · ${fadeSeconds}s`}
                </button>
                {mixing && (
                  <button
                    className="auto-dj-cancel"
                    onClick={() => {
                      if (mixTimerRef.current)
                        clearInterval(mixTimerRef.current);
                      mixTimerRef.current = null;
                      setMixing(false);
                      mixLockRef.current = false;
                      setPlayingB(false);
                      setNotice("Auto Mix cancelled.");
                    }}
                  >
                    CANCEL
                  </button>
                )}
              </div>
            </div>
            <section className="smart-mix-panel">
              <div className="smart-mix-heading">
                <div>
                  <div className="eyebrow">
                    <Sparkles size={13} /> SMART TRANSITION ASSISTANT
                  </div>
                  <h3>Mix compatibility</h3>
                </div>
                <div className="mix-score">
                  <strong>
                    {smartMix.score === null ? "—" : smartMix.score}
                  </strong>
                  <small>
                    {smartMix.score === null ? "NO SCORE" : "MATCH SCORE"}
                  </small>
                </div>
              </div>
              <div className="smart-local-actions">
                <button
                  onClick={analyzeLoadedLocalTracks}
                  disabled={
                    analysisBusy ||
                    (!(current?.source === "Local" && localFiles[current.id]) &&
                      !(deckB?.source === "Local" && localFiles[deckB.id]))
                  }
                >
                  {analysisBusy
                    ? "ANALYSING LOCAL AUDIO…"
                    : "✦ ANALYSE LOADED LOCAL TRACKS"}
                </button>
                <span>
                  {analysisSummary ||
                    "Analyses loaded local files for estimated BPM, key and energy."}
                </span>
              </div>
              <div className="smart-mix-controls">
                <label>
                  <span>DECK A KEY</span>
                  <select
                    value={keyA}
                    onChange={(e) => setKeyA(e.target.value)}
                  >
                    <option value="">Select key</option>
                    {musicalKeys.map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span>DECK B KEY</span>
                  <select
                    value={keyB}
                    onChange={(e) => setKeyB(e.target.value)}
                  >
                    <option value="">Select key</option>
                    {musicalKeys.map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span>DECK A ENERGY</span>
                  <select
                    value={energyA}
                    onChange={(e) => setEnergyA(e.target.value)}
                  >
                    {[1, 2, 3, 4, 5].map((v) => (
                      <option key={v} value={v}>
                        {v} ·{" "}
                        {["Very low", "Low", "Medium", "High", "Peak"][v - 1]}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span>DECK B ENERGY</span>
                  <select
                    value={energyB}
                    onChange={(e) => setEnergyB(e.target.value)}
                  >
                    {[1, 2, 3, 4, 5].map((v) => (
                      <option key={v} value={v}>
                        {v} ·{" "}
                        {["Very low", "Low", "Medium", "High", "Peak"][v - 1]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="smart-mix-result">
                <span
                  className={
                    smartMix.bpmScore === null
                      ? ""
                      : smartMix.bpmScore >= 85
                        ? "good"
                        : "caution"
                  }
                >
                  {smartMix.bpmNote}
                </span>
                <span>
                  {smartMix.keyMatch === null
                    ? "Select both musical keys"
                    : smartMix.keyMatch
                      ? "Harmonic match · Camelot compatible"
                      : "Key clash · consider another track"}
                </span>
                <span>Energy gap: {smartMix.energyDiff} level(s)</span>
                <b>{smartMix.recommendation}</b>
              </div>
              <small className="smart-mix-disclaimer">
                Local files are analysed in your browser using audio decoding,
                frequency/chroma and rhythm-envelope estimates. Results are
                approximate: BPM may be half/double-time, key confidence varies
                by genre, and energy is a rough loudness estimate. YouTube
                tracks still require manual details.
              </small>
              <div className="smart-mix-actions">
                <button
                  onClick={() => {
                    if (!bpmA || !bpmB) {
                      setNotice(
                        "Enter BPM on both decks before applying tempo match.",
                      );
                      return;
                    }
                    syncBpm();
                  }}
                >
                  APPLY BPM MATCH
                </button>
                <button
                  onClick={() => {
                    setKeyA("");
                    setKeyB("");
                    setEnergyA("3");
                    setEnergyB("3");
                    setNotice("Smart transition details reset.");
                  }}
                >
                  RESET DETAILS
                </button>
              </div>
            </section>
            <div className="mixer-panel">
              <div className="eq-area">
                <div className="panel-label">
                  <SlidersHorizontal size={15} /> CHANNEL EQ <span>DECK A</span>
                </div>
                <div className="eq-controls">
                  <Knob label="LOW" value={bass} set={setBass} />
                  <Knob label="MID" value={mid} set={setMid} />
                  <Knob label="HIGH" value={treble} set={setTreble} />
                  <Knob label="LEVEL" value={volume} set={setVolume} />
                </div>
              </div>
              <div className="channel-faders">
                <div className="panel-label">
                  CHANNEL FADERS <small>KEYBOARD CONTROL</small>
                </div>
                <div className="channel-fader-pair">
                  <label className="channel-fader deck-a-fader">
                    <span>A · DECK 1</span>
                    <input
                      data-channel-fader="A"
                      aria-label="Deck A channel volume. Left arrow increases, right arrow decreases."
                      type="range"
                      min="0"
                      max="100"
                      value={deckVolumeA}
                      onChange={(e) => setDeckVolumeA(+e.target.value)}
                    />
                    <b>{deckVolumeA}</b>
                    <small className="fader-key-hint">← UP · DOWN →</small>
                  </label>
                  <label className="channel-fader deck-b-fader">
                    <span>B · DECK 2</span>
                    <input
                      data-channel-fader="B"
                      aria-label="Deck B channel volume. Up arrow increases, down arrow decreases."
                      type="range"
                      min="0"
                      max="100"
                      value={deckVolumeB}
                      onChange={(e) => setDeckVolumeB(+e.target.value)}
                    />
                    <b>{deckVolumeB}</b>
                    <small className="fader-key-hint">↑ UP · DOWN ↓</small>
                  </label>
                </div>
              </div>
              <div className="cross-area">
                <div className="panel-label">CROSSFADER</div>
                <div className="cross-labels">
                  <span>A</span>
                  <span>B</span>
                </div>
                <input
                  className="cross-slider"
                  type="range"
                  min="0"
                  max="100"
                  value={cross}
                  onChange={(e) => setCross(+e.target.value)}
                />
                <div className="cross-value">
                  {cross < 45 ? "DECK A" : cross > 55 ? "DECK B" : "CENTER"} ·{" "}
                  {cross}%
                </div>
                <div className="bpm-sync-actions">
                  <button className="sync-button" onClick={syncBpm}>
                    ↔ {bpmSynced ? "BPM SYNCED" : "SYNC BPM (A → B)"}
                  </button>
                  {bpmSynced && (
                    <button className="sync-reset" onClick={resetBpmSync}>
                      Reset
                    </button>
                  )}
                </div>
                <small className="sync-hint">
                  Deck A is the tempo master · K: left / L: right (4 presses to
                  full)
                </small>
              </div>
              <div className="fx-area">
                <div className="panel-label">QUICK FX</div>
                <button
                  className="fx-button"
                  onClick={() =>
                    setNotice(
                      "Echo effect is planned for the next audio-engine milestone.",
                    )
                  }
                >
                  ECHO
                </button>
                <button
                  className="fx-button"
                  onClick={() =>
                    setNotice(
                      "Filter effect is planned for the next audio-engine milestone.",
                    )
                  }
                >
                  FILTER
                </button>
                <button
                  className="fx-button"
                  onClick={() => {
                    toggleLoop("A");
                    toggleLoop("B");
                  }}
                >
                  LOOP A+B
                </button>
              </div>
            </div>
=======
          <section className="smart-mix-panel">
            <div className="smart-mix-heading"><div><div className="eyebrow"><Sparkles size={13}/> SMART TRANSITION ASSISTANT</div><h3>Mix compatibility</h3></div>
              <div className="smart-mix-heading-actions">
                <div className="mix-score"><strong>{smartMix.score === null ? "—" : smartMix.score}</strong><small>{smartMix.score === null ? "NO SCORE" : "MATCH SCORE"}</small></div>
                <button className="smart-mix-expand" onClick={() => setSmartMixExpanded(value => !value)} aria-expanded={smartMixExpanded} aria-label={smartMixExpanded ? "Collapse mix compatibility" : "Expand mix compatibility"}>{smartMixExpanded ? "HIDE" : "DETAILS"} <ChevronDown size={15}/></button>
              </div>
            </div>
            {smartMixExpanded && <>
            <div className="smart-local-actions"><button onClick={analyzeLoadedLocalTracks} disabled={analysisBusy || (!(current?.source === "Local" && localFiles[current.id]) && !(deckB?.source === "Local" && localFiles[deckB.id]))}>{analysisBusy ? "ANALYSING LOCAL AUDIO…" : "✦ ANALYSE LOADED LOCAL TRACKS"}</button><span>{analysisSummary || "Analyses loaded local files for estimated BPM, key and energy."}</span></div>
            <div className="smart-mix-controls">
              <label><span>DECK A KEY</span><select value={keyA} onChange={e=>setKeyA(e.target.value)}><option value="">Select key</option>{musicalKeys.map(k=><option key={k} value={k}>{k}</option>)}</select></label>
              <label><span>DECK B KEY</span><select value={keyB} onChange={e=>setKeyB(e.target.value)}><option value="">Select key</option>{musicalKeys.map(k=><option key={k} value={k}>{k}</option>)}</select></label>
              <label><span>DECK A ENERGY</span><select value={energyA} onChange={e=>setEnergyA(e.target.value)}>{[1,2,3,4,5].map(v=><option key={v} value={v}>{v} · {["Very low","Low","Medium","High","Peak"][v-1]}</option>)}</select></label>
              <label><span>DECK B ENERGY</span><select value={energyB} onChange={e=>setEnergyB(e.target.value)}>{[1,2,3,4,5].map(v=><option key={v} value={v}>{v} · {["Very low","Low","Medium","High","Peak"][v-1]}</option>)}</select></label>
            </div>
            <div className="mix-countdown-row">
              <button className="mix-check-button" onClick={() => { setMixCheckDone(false); setMixCountdown(3); }} disabled={mixCountdown !== null}>
                {mixCountdown !== null ? "CHECKING COMPATIBILITY…" : "✦ RUN MIX COMPATIBILITY"}
              </button>
              <div className={`mix-countdown-display ${mixCountdown !== null ? "is-counting" : mixCheckDone ? "is-done" : ""}`} aria-live="polite">
                {mixCountdown !== null ? mixCountdown : mixCheckDone ? "READY" : "3 · 2 · 1"}
              </div>
              <small>{mixCountdown !== null ? "Analysing the transition…" : mixCheckDone ? "Compatibility check complete" : "Press to start a 3-second mix countdown"}</small>
            </div>
            <div className="smart-mix-result">
              <span className={smartMix.bpmScore === null ? "" : smartMix.bpmScore >= 85 ? "good" : "caution"}>{smartMix.bpmNote}</span>
              <span>{smartMix.keyMatch === null ? "Select both musical keys" : smartMix.keyMatch ? "Harmonic match · Camelot compatible" : "Key clash · consider another track"}</span>
              <span>Energy gap: {smartMix.energyDiff} level(s)</span>
              <b>{smartMix.recommendation}</b>
            </div>
            <small className="smart-mix-disclaimer">Local files are analysed in your browser using audio decoding, frequency/chroma and rhythm-envelope estimates. Results are approximate: BPM may be half/double-time, key confidence varies by genre, and energy is a rough loudness estimate. YouTube tracks still require manual details.</small>
            <div className="smart-mix-actions"><button onClick={() => { if (!bpmA || !bpmB) { setNotice("Enter BPM on both decks before applying tempo match."); return; } syncBpm(); }}>APPLY BPM MATCH</button><button onClick={() => { setKeyA(""); setKeyB(""); setEnergyA("3"); setEnergyB("3"); setNotice("Smart transition details reset."); }}>RESET DETAILS</button></div>
            </>}
>>>>>>> 6351adb50d178b1f9186d748b67abd75f0b39921
          </section>
        </section>
      </main>
      <footer className="player-bar">
        <div className="now-playing">
          <div className={`cover mini ${current?.color || "purple"}`}>
            <Disc3 size={18} />
          </div>
          <div>
            <b>{current?.title || "Select a track"}</b>
            <small>{current?.artist || "Your next mix starts here"}</small>
          </div>
        </div>
        <div className="player-controls">
          <div className="transport">
            <button
              onClick={() => {
                const idx = visibleSongs.findIndex((s) => s.id === current?.id);
                chooseSong(
                  visibleSongs[
                    (idx - 1 + visibleSongs.length) % visibleSongs.length
                  ],
                );
              }}
            >
              <SkipBack size={17} />
            </button>
            <button
              className="play-main"
              onClick={() => {
                if (current && localFiles[current.id]) {
                  setupAudio();
                  audioCtx.current?.resume();
                  setPlaying(!playing);
                } else setNotice("Choose a local audio track to play.");
              }}
            >
              {playing ? (
                <Pause size={17} fill="currentColor" />
              ) : (
                <Play size={17} fill="currentColor" />
              )}
            </button>
            <button
              onClick={() => {
                const idx = visibleSongs.findIndex((s) => s.id === current?.id);
                chooseSong(visibleSongs[(idx + 1) % visibleSongs.length]);
              }}
            >
              <SkipForward size={17} />
            </button>
          </div>
          <div className="progress-wrap">
            <span>--:--</span>
            <div className="progress">
              <i />
            </div>
            <span>{current?.duration || "--:--"}</span>
          </div>
        </div>
        <div className="player-right">
          <Volume2 size={17} />
          <div className="volume-line">
            <i />
          </div>
          <button className="icon-button">
            <ListMusic size={17} />
          </button>
        </div>
      </footer>
      <audio
        ref={audioARef}
        onTimeUpdate={(e) =>
          setTimeA({
            current: e.currentTarget.currentTime || 0,
            duration: Number.isFinite(e.currentTarget.duration)
              ? e.currentTarget.duration
              : 0,
          })
        }
        onLoadedMetadata={(e) =>
          setTimeA({
            current: e.currentTarget.currentTime || 0,
            duration: Number.isFinite(e.currentTarget.duration)
              ? e.currentTarget.duration
              : 0,
          })
        }
        onEnded={() => setPlaying(false)}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
      />
      <audio
        ref={audioBRef}
        onTimeUpdate={(e) =>
          setTimeB({
            current: e.currentTarget.currentTime || 0,
            duration: Number.isFinite(e.currentTarget.duration)
              ? e.currentTarget.duration
              : 0,
          })
        }
        onLoadedMetadata={(e) =>
          setTimeB({
            current: e.currentTarget.currentTime || 0,
            duration: Number.isFinite(e.currentTarget.duration)
              ? e.currentTarget.duration
              : 0,
          })
        }
        onEnded={() => setPlayingB(false)}
        onPlay={() => setPlayingB(true)}
        onPause={() => setPlayingB(false)}
      />
      {showCloudImport && (
        <div
          className="modal-backdrop"
          onClick={() => !cloudImporting && setShowCloudImport(false)}
        >
          <form
            className="modal cloud-modal"
            onSubmit={importCloudFolder}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-top">
              <div>
                <div className="eyebrow">
                  <Cloud size={13} /> CLOUD LIBRARY
                </div>
                <h2>Connect a public folder</h2>
              </div>
              <button
                type="button"
                className="icon-button"
                onClick={() => setShowCloudImport(false)}
              >
                <X size={18} />
              </button>
            </div>
            <p>
              Paste a public shared folder or direct audio-file link. MixBox
              detects Google Drive, Dropbox or OneDrive automatically. No API
              key or access token is requested.
            </p>
            <label>PUBLIC SHARED LINK</label>
            <input
              autoFocus
              type="url"
              value={cloudUrl}
              onChange={(e) => setCloudUrl(e.target.value)}
              placeholder="Paste your public folder or audio-file URL"
            />
            <div className="modal-note">
              <Cloud size={16} /> The link must be accessible without signing
              in. Direct public audio-file links can be loaded when the provider
              exposes a playable URL. Some providers do not expose anonymous
              folder listings to third-party apps; MixBox will explain when a
              folder link cannot be scanned.
            </div>
            <div className="modal-actions">
              <button
                type="button"
                className="button secondary"
                onClick={() => setShowCloudImport(false)}
                disabled={cloudImporting}
              >
                Cancel
              </button>
              <button
                className="button primary"
                type="submit"
                disabled={cloudImporting}
              >
                {cloudImporting
                  ? "Checking public link..."
                  : "Open public link"}
              </button>
            </div>
          </form>
        </div>
      )}
      {showImport && (
        <div className="modal-backdrop" onClick={() => setShowImport(false)}>
          <form
            className="modal"
            onSubmit={submitPlaylist}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-top">
              <div>
                <div className="eyebrow">
                  <Youtube size={13} /> PLAYLIST IMPORT
                </div>
                <h2>Import from YouTube</h2>
              </div>
              <button
                type="button"
                className="icon-button"
                onClick={() => setShowImport(false)}
              >
                <X size={18} />
              </button>
            </div>
            <p>
              Import every available video from a public playlist into a new
              folder. Playback uses YouTube's official embedded player.
            </p>
            <label>YOUTUBE DATA API V3 KEY</label>
            <input
              value={youtubeApiKey}
              onChange={(e) => setYoutubeApiKey(e.target.value)}
              placeholder="Paste your API key"
              type="password"
              autoComplete="off"
            />
            <label>PUBLIC PLAYLIST URL</label>
            <input
              autoFocus
              value={playlistUrl}
              onChange={(e) => setPlaylistUrl(e.target.value)}
              placeholder="https://www.youtube.com/playlist?list=..."
            />
            <div className="modal-note">
              <Youtube size={16} /> Your key is saved in this browser only.
              Restrict it to your site referrer and enable YouTube Data API v3.
              Videos are streamed by YouTube, not downloaded.
            </div>
            <div className="modal-actions">
              <button
                type="button"
                className="button secondary"
                onClick={() => setShowImport(false)}
              >
                Cancel
              </button>
              <button
                className="button primary"
                type="submit"
                disabled={importingPlaylist}
              >
                {importingPlaylist ? "Importing..." : "Import playlist"}
              </button>
            </div>
          </form>
        </div>
      )}
      {notice && (
        <div className="toast" onClick={() => setNotice("")}>
          {notice}
          <X size={14} />
        </div>
      )}
    </div>
  );
}

<<<<<<< HEAD
function Deck({
  label,
  accent,
  song,
  playing,
  time,
  loopEnabled,
  loopSeconds,
  onLoopToggle,
  cueSet,
  onCue,
  bpm,
  onBpmChange,
  onSeek,
  onDrop,
  onPlay,
  onBack,
  onNext,
  isLocal,
  youtubeVideoId,
  ytApiReady,
  ytPlayerRef,
  playerVolume,
  onYoutubeTime,
  onYoutubePlayState,
}) {
  const duration = time?.duration || 0;
  const currentTime = time?.current || 0;
  const progress = duration ? (currentTime / duration) * 100 : 0;
  return (
    <div
      className={`deck-card ${accent} ${playing ? "is-playing" : ""}`}
      onDragOver={(e) => e.preventDefault()}
      onDrop={onDrop}
    >
      <div className="deck-top">
        <span className="deck-name">{label}</span>
        <span className="deck-source">
          <i />{" "}
          {song?.source === "Cloud"
            ? "CLOUD AUDIO"
            : isLocal
              ? "LOCAL AUDIO"
              : youtubeVideoId
                ? "YOUTUBE ONLINE"
                : "TRACK PREVIEW"}
        </span>
      </div>
      <div className="deck-trackline">
        <div className="deck-track-copy">
          <b>{song?.title || "No track loaded"}</b>
          <span>
            {song?.artist || "Drag a track here or load from your library"}
          </span>
        </div>
        <span className="deck-track-duration">{fmt(duration || 0)}</span>
      </div>
      {youtubeVideoId && (
        <YoutubeDeckPlayer
          key={youtubeVideoId}
          videoId={youtubeVideoId}
          apiReady={ytApiReady}
          playerRef={ytPlayerRef}
          playerVolume={playerVolume}
          onTime={onYoutubeTime}
          onPlayState={onYoutubePlayState}
        />
      )}
      <div className="deck-wave-wrap">
        <div className="deck-waveform">
          {Array.from({ length: 76 }, (_, i) => (
            <i key={i} style={{ height: `${8 + ((i * 19 + 11) % 29)}px` }} />
          ))}
        </div>
        <div className="deck-wave-progress" style={{ width: `${progress}%` }} />
      </div>
      <div className="deck-performance">
        {!youtubeVideoId && (
          <div className="deck-jog" aria-label={`${label} virtual turntable`}>
            <div className="jog-vinyl">
              {Array.from({ length: 5 }, (_, i) => (
                <i key={i} />
              ))}
              <div className={`jog-label ${song?.color || accent}`}>
                <Disc3 size={26} />
              </div>
            </div>
            <div className="jog-arm">
              <i />
            </div>
          </div>
        )}
        <div className="deck-track-controls">
          <div className="deck-time">
            <b>{fmt(currentTime)}</b>
            <span>/ {fmt(duration)}</span>
          </div>
          <input
            className="deck-scrub"
            aria-label={`${label} seek position`}
            type="range"
            min="0"
            max={duration || 0}
            step="0.1"
            value={Math.min(currentTime, duration || 0)}
            disabled={!isLocal || !duration}
            onChange={(e) => onSeek(e.target.value)}
          />
          <div className="deck-transport">
            <button onClick={onBack} title="Previous track">
              <SkipBack size={17} />
            </button>
            <button
              className="deck-play"
              onClick={onPlay}
              title={playing ? "Pause" : "Play"}
            >
              {playing ? <Pause size={18} /> : <Play size={18} />}
            </button>
            <button onClick={onNext} title="Next track">
              <SkipForward size={17} />
            </button>
            <button
              className={`deck-loop-button ${loopEnabled ? "active" : ""}`}
              onClick={onLoopToggle}
              title={loopEnabled ? "Loop armed" : "Enable loop, then press 1–9"}
            >
              LP{loopSeconds ? " " + loopSeconds + "s" : ""}
            </button>
            <button
              className={`deck-cue-button ${cueSet ? "active" : ""}`}
              onClick={onCue}
              title={
                cueSet
                  ? "Return to saved cue point · keyboard S/F"
                  : "Set cue point · keyboard S/F"
              }
            >
              <span>CUE</span>
            </button>
            <label className="bpm-input">
              <input
                aria-label={`${label} BPM`}
                type="number"
                min="40"
                max="240"
                step="0.1"
                value={bpm}
                placeholder="—"
                onChange={(e) => onBpmChange(e.target.value)}
              />
              <small>MANUAL BPM</small>
            </label>
          </div>
=======
function Deck({ label, accent, song, playing, time, loopEnabled, loopSeconds, onLoopToggle, cueSet, cueTime, onSetCue, onCue, bpm, onBpmChange, onSeek, onDrop, onPlay, onBack, onNext, isLocal, youtubeVideoId, ytApiReady, ytPlayerRef, playerVolume, onYoutubeTime, onYoutubePlayState }) {
  const duration = time?.duration || 0;
  const currentTime = time?.current || 0;
  const progress = duration ? (currentTime / duration) * 100 : 0;
  return <div className={`deck-card ${accent} ${playing ? "is-playing" : ""}`} onDragOver={e => e.preventDefault()} onDrop={onDrop}>
    <div className="deck-top">
      <span className="deck-name">{label}</span>
      <span className="deck-source"><i/> {song?.source === "Cloud" ? "CLOUD AUDIO" : isLocal ? "LOCAL AUDIO" : youtubeVideoId ? "YOUTUBE ONLINE" : "TRACK PREVIEW"}</span>
    </div>
    <div className="deck-trackline">
      <div className="deck-track-copy"><b>{song?.title || "No track loaded"}</b><span>{song?.artist || "Drag a track here or load from your library"}</span></div>
      <span className="deck-track-duration">{fmt(duration || 0)}</span>
    </div>
    {youtubeVideoId && <YoutubeDeckPlayer key={youtubeVideoId} videoId={youtubeVideoId} apiReady={ytApiReady} playerRef={ytPlayerRef} playerVolume={playerVolume} onTime={onYoutubeTime} onPlayState={onYoutubePlayState}/>}
    <div className="deck-wave-wrap deck-wave-interactive" role="slider" tabIndex={duration ? 0 : -1} aria-label={`${label} waveform: tap to set cue point`} aria-valuemin="0" aria-valuemax={duration} aria-valuenow={currentTime}
      onClick={e => { if (!duration) return; const rect = e.currentTarget.getBoundingClientRect(); const point = Math.max(0, Math.min(duration, ((e.clientX - rect.left) / rect.width) * duration)); onSetCue(point); onSeek(point); }}
      onKeyDown={e => { if (!duration || (e.key !== "Enter" && e.key !== " ")) return; e.preventDefault(); onSetCue(currentTime); }}>
      <div className="deck-waveform">{Array.from({length:76},(_,i)=><i key={i} style={{height:8 + ((i*19+11)%29)}}/>)}</div>
      <div className="deck-wave-progress" style={{width:`${progress}%`}}/>
      {cueTime !== null && cueTime !== undefined && duration > 0 && <div className="deck-cue-marker" style={{left:`${Math.min(100, cueTime / duration * 100)}%`}} title={`Cue point ${fmt(cueTime)}`}><i/><span>CUE</span></div>}
    </div>
    <div className="deck-performance">
      {!youtubeVideoId && <div className="deck-jog" aria-label={`${label} virtual turntable`}>
        <div className="jog-vinyl">{Array.from({length:5},(_,i)=><i key={i}/>)}<div className={`jog-label ${song?.color || accent}`}><Disc3 size={26}/></div></div>
        <div className="jog-arm"><i/></div>
      </div>}
      <div className="deck-track-controls">
        <div className="deck-time"><b>{fmt(currentTime)}</b><span>/ {fmt(duration)}</span></div>
        <input className="deck-scrub" aria-label={`${label} seek position`} type="range" min="0" max={duration || 0} step="0.1" value={Math.min(currentTime, duration || 0)} disabled={!isLocal || !duration} onChange={e => onSeek(e.target.value)}/>
        <div className="deck-transport">
          <button onClick={onBack} title="Previous track"><SkipBack size={17}/></button>
          <button className="deck-play" onClick={onPlay} title={`${playing ? "Pause" : "Play"} · keyboard ${label === "DECK A" ? "X" : "V"}`}>{playing ? <Pause size={18}/> : <Play size={18}/>}<kbd>{label === "DECK A" ? "X" : "V"}</kbd></button>
          <button onClick={onNext} title="Next track"><SkipForward size={17}/></button>
          <button className={`deck-loop-button ${loopEnabled ? "active" : ""}`} onClick={onLoopToggle} title={loopEnabled ? "Loop armed" : "Enable loop, then press 1–9"}>LOOP{loopSeconds ? " " + loopSeconds + "s" : ""}</button><button className={`deck-cue-button ${cueSet ? "active" : ""}`} onClick={onCue} title={cueSet ? "Return to saved cue point · click waveform to move marker" : "Set or return to cue point · click waveform to place marker"}><span>CUE</span></button>
          <label className="bpm-input"><input aria-label={`${label} BPM`} type="number" min="40" max="240" step="0.1" value={bpm} placeholder="—" onChange={e => onBpmChange(e.target.value)}/><small>MANUAL BPM</small></label>
>>>>>>> 6351adb50d178b1f9186d748b67abd75f0b39921
        </div>
      </div>
    </div>
  );
}
function YoutubeDeckPlayer({
  videoId,
  apiReady,
  playerRef,
  playerVolume,
  onTime,
  onPlayState,
}) {
  const hostRef = useRef(null);
  useEffect(() => {
    if (!apiReady || !window.YT?.Player || !hostRef.current || !videoId) return;
    const player = new window.YT.Player(hostRef.current, {
      width: "100%",
      height: "200",
      videoId,
      playerVars: {
        playsinline: 1,
        rel: 0,
        controls: 1,
        origin: window.location.origin,
      },
      events: {
        onReady: (event) => {
          playerRef.current = event.target;
          event.target.setVolume(Math.max(0, Math.min(100, playerVolume || 0)));
          onTime({ current: 0, duration: event.target.getDuration() || 0 });
        },
        onStateChange: (event) => {
          const state = event.data;
          if (state === window.YT.PlayerState.PLAYING) onPlayState(true);
          else if (
            state === window.YT.PlayerState.PAUSED ||
            state === window.YT.PlayerState.ENDED
          )
            onPlayState(false);
          onTime({
            current: event.target.getCurrentTime() || 0,
            duration: event.target.getDuration() || 0,
          });
        },
        onError: () => onPlayState(false),
      },
    });
    const timer = window.setInterval(() => {
      if (playerRef.current !== player) return;
      try {
        onTime({
          current: player.getCurrentTime() || 0,
          duration: player.getDuration() || 0,
        });
      } catch {}
    }, 500);
    return () => {
      window.clearInterval(timer);
      try {
        player.destroy();
      } catch {}
      if (playerRef.current === player) playerRef.current = null;
    };
  }, [videoId, apiReady]);
  return (
    <div className="youtube-deck-player">
      <div className="youtube-player-label">
        <Youtube size={13} /> YOUTUBE ONLINE PLAYER
      </div>
      <div ref={hostRef} className="youtube-player-host" />
    </div>
  );
}

function Knob({ label, value, set }) {
  const angle = -135 + value * 2.7;
  return (
    <div className="knob-wrap">
      <div
        className="knob"
        style={{ "--angle": `${angle}deg` }}
        onDoubleClick={() => set(50)}
      >
        <div className="knob-dot" />
      </div>
      <b>{label}</b>
      <small>{value}</small>
      <input
        aria-label={`${label} EQ`}
        type="range"
        min="0"
        max="100"
        value={value}
        onChange={(e) => set(+e.target.value)}
      />
    </div>
  );
}

export default App;
