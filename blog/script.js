const userId = "310124585918005249";

let currentTrackId = null;
let animationFrameId = null;

function updateUI(data) {
  const statusDiv = document.getElementById("status");
  const statusDot = document.querySelector(".status-info");
  const progressBar = document.querySelector(".progress-bar");

  const song = document.getElementById("song");
  const artist = document.getElementById("artist");
  const cover = document.getElementById("cover");

  if (!data.success) {
    statusDiv.innerText = "Erro ❌";
    return;
  }

  // =========================
  // 🎯 STATUS DISCORD
  // =========================
  const status = data.data.discord_status;

  const statusMap = {
    online: "Online",
    idle: "Idle",
    dnd: "Do Not Disturb",
    offline: "Offline",
  };

  statusDiv.innerText = statusMap[status] || "Desconhecido";

  statusDot.classList.remove("online", "idle", "dnd", "offline");
  statusDot.classList.add(status);

  // =========================
  // 🎵 SPOTIFY
  // =========================
  const spotify = data.data.spotify;

  if (!spotify) {
    song.innerText = "Nada tocando 🎧";
    artist.innerText = "";
    cover.src = "";

    progressBar.classList.add("hidden");
    document.querySelector(".progress").style.width = "0%";

    currentTrackId = null;
    return;
  }

  // mostrar barra
  progressBar.classList.remove("hidden");

  song.innerText = spotify.song;
  artist.innerText = spotify.artist;
  cover.src = spotify.album_art_url;

  // =========================
  // 📊 PROGRESSO
  // =========================
  if (spotify.track_id !== currentTrackId) {
    currentTrackId = spotify.track_id;
    startProgress(spotify);
  }
}

function startProgress(spotify) {
  const progressEl = document.querySelector(".progress");

  const start = spotify.timestamps.start;
  const end = spotify.timestamps.end;

  if (animationFrameId) {
    cancelAnimationFrame(animationFrameId);
  }

  function animate() {
    const now = Date.now();
    const progress = (now - start) / (end - start);
    const percent = Math.min(progress * 100, 100);

    progressEl.style.width = percent + "%";

    animationFrameId = requestAnimationFrame(animate);
  }

  animate();
}

// 🔄 fetch único
function fetchData() {
  fetch(`https://api.lanyard.rest/v1/users/${userId}`)
    .then(res => res.json())
    .then(data => updateUI(data))
    .catch(err => console.error(err));
}

// inicial + loop
fetchData();
setInterval(fetchData, 5000);

const apiKey = "157c13c1dbab81e4462cbccb5a6ba019";
const user = "Moonpsd";

async function getRecentTracks() {
  try {
    const url = `https://ws.audioscrobbler.com/2.0/?method=user.getrecenttracks&user=${user}&api_key=${apiKey}&format=json&limit=3`;

    const res = await fetch(url);
    const data = await res.json();

    const tracks = data.recenttracks.track;

    if (!tracks || tracks.length === 0) return;

    // 🎵 Música principal (primeira)
    const first = tracks[0];

    document.getElementById("track").innerText = first.name;
    document.getElementById("artist").innerText =
      first.artist["#text"] +
      (first["@attr"]?.nowplaying ? " 🟢 Playing Now" : "");

    document.getElementById("cover").src =
      first.image[2]["#text"] || "https://via.placeholder.com/80";

    // 📜 Lista (resto)
    const container = document.getElementById("player-list");
    container.innerHTML = "";

    tracks.slice(1).forEach(track => {
      const name = track.name;
      const artist = track.artist["#text"];
      const cover = track.image[2]["#text"] || "https://via.placeholder.com/50";

      const div = document.createElement("div");
      div.classList.add("track-item");

      div.innerHTML = `
        <img src="${cover}">
        <div class="track-info">
          <h4>${name}</h4>
          <p>${artist}</p>
        </div>
      `;

      container.appendChild(div);
    });

  } catch (error) {
    console.error("Erro ao buscar Last.fm:", error);
  }
}

// atualiza sozinho
setInterval(getRecentTracks, 10000);
getRecentTracks();

function updateClock() {
  const now = new Date();

  // Fuso horário de Brasília
  const options = {
    timeZone: "America/Sao_Paulo",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    weekday: "short",
    day: "2-digit",
    month: "2-digit"
  };

  const formatter = new Intl.DateTimeFormat("pt-BR", options);
  const parts = formatter.formatToParts(now);

  let hour, minute, second, weekday, day, month;

  parts.forEach(p => {
    if (p.type === "hour") hour = p.value;
    if (p.type === "minute") minute = p.value;
    if (p.type === "second") second = p.value;
    if (p.type === "weekday") weekday = p.value;
    if (p.type === "day") day = p.value;
    if (p.type === "month") month = p.value;
  });

  document.getElementById("time").textContent = `${hour}:${minute}`;
  document.getElementById("seconds").textContent = second;
  document.getElementById("date").textContent = `${weekday}, ${day}/${month}`;
}

setInterval(updateClock, 1000);
updateClock();