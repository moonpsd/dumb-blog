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
    idle: "Ausente",
    dnd: "Não perturbe",
    offline: "Offline",
  };

  statusDiv.innerText = statusMap[status] || "Desconhecido";

  statusDot.classList.remove("online", "idle", "dnd", "offline");
  statusDot.classList.add(status);

  // =========================
  // 🎵 SPOTIFY
  // =========================
  if (!song || !artist || !cover || !progressBar) return;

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
    .then((res) => res.json())
    .then((data) => updateUI(data))
    .catch((err) => console.error(err));
}

// inicial + loop
fetchData();
setInterval(fetchData, 5000);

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
    month: "2-digit",
  };

  const formatter = new Intl.DateTimeFormat("pt-BR", options);
  const parts = formatter.formatToParts(now);

  let hour, minute, second, weekday, day, month;

  parts.forEach((p) => {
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

const topicForm = document.getElementById("topic-composer");
const topicTitle = document.getElementById("topic-title");
const topicInput = document.getElementById("topic-text");
const topicImage = document.getElementById("topic-image");
const topicLayout = document.getElementById("topic-layout");
const topicCount = document.getElementById("topic-count");
const topicButton = topicForm.querySelector("button");
const topicFeedback = document.getElementById("topic-feedback");
const topicList = document.getElementById("published-topics");
const topicTemplate = document.getElementById("topic-template");
const topicAdmin = document.getElementById("topic-admin");
const topicAdminForm = document.getElementById("topic-admin-form");
const topicAdminKey = document.getElementById("topic-admin-key");
const topicAdminFeedback = document.getElementById("topic-admin-feedback");
const topicsEndpoint = "/api/topics";
let publicTopics = [];
let verifiedAdminKey = "";
const imageTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
let publishingTopic = false;
const topicDate = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "America/Sao_Paulo",
});

async function requestTopics(method = "GET", query = "", post, key = verifiedAdminKey) {
  const headers = {};
  if (method !== "GET") {
    if (!key) {
      topicAdmin.open = true;
      topicAdminKey.focus();
      throw new Error("Digite a chave de administração.");
    }
    headers.Authorization = `Bearer ${key}`;
  }
  if (post) headers["Content-Type"] = "application/json";

  let response;
  try {
    response = await fetch(topicsEndpoint + query, {
      method,
      headers,
      body: post ? JSON.stringify(post) : undefined,
      signal: AbortSignal.timeout(12000),
    });
  } catch (error) {
    if (error.name === "TimeoutError") {
      throw new Error("O servidor demorou para responder. Tente novamente.");
    }
    throw new Error("Não foi possível conectar à API do blog. Use o site na Vercel ou a prévia local com Node.js.");
  }
  if (response.status === 204) return;
  const data = await response.json().catch(() => null);
  if (!data && [200, 404, 405].includes(response.status)) {
    throw new Error("A API do blog não está disponível neste endereço. O Live Server não executa a API.");
  }
  if (!response.ok || !data) {
    throw new Error(data?.error || "Não foi possível acessar o armazenamento de tópicos.");
  }
  return data;
}

async function deleteTopic(topic, button) {
  button.disabled = true;
  try {
    await requestTopics("DELETE", `?id=${encodeURIComponent(topic.id)}`);
    publicTopics = publicTopics.filter((item) => item.id !== topic.id);
    renderTopics(publicTopics);
    topicInput.focus();
    topicFeedback.textContent = "Tópico apagado do blog.";
  } catch (error) {
    topicFeedback.textContent = error.message;
    button.disabled = false;
  }
}

function renderTopics(topics) {
  const posts = document.createDocumentFragment();
  for (const topic of topics) {
    if (typeof topic?.text !== "string" || !Number.isFinite(topic.createdAt)) continue;

    const date = new Date(topic.createdAt);
    if (Number.isNaN(date.getTime())) continue;

    const post = topicTemplate.content.cloneNode(true);
    const article = post.querySelector("article");
    const image = post.querySelector("img");
    if (topic.hasImage) {
      image.src = `${topicsEndpoint}?image=${encodeURIComponent(topic.id)}`;
      image.loading = "lazy";
      image.hidden = false;
      article.classList.toggle("block-1--featured", topic.layout === "featured");
    }
    const time = post.querySelector("time");
    time.dateTime = date.toISOString();
    time.textContent = topicDate.format(date);
    post.querySelector("h4").textContent =
      (typeof topic.title === "string" && topic.title.trim()) || "Tópico";
    const caption = post.querySelector("p");
    caption.textContent = topic.text;
    caption.hidden = !topic.text;
    const button = post.querySelector(".topic-delete");
    button.hidden = !verifiedAdminKey;
    button.addEventListener("click", () => deleteTopic(topic, button));
    posts.append(post);
  }
  topicList.replaceChildren(posts);
}

function updateTopicComposer() {
  topicCount.textContent = `${topicInput.value.length} / ${topicInput.maxLength}`;
  const hasImage = topicImage.files.length > 0;
  topicButton.disabled =
    publishingTopic ||
    (!topicInput.value.trim() && !hasImage) ||
    (topicLayout.value === "featured" && !hasImage) ||
    topicInput.value.length > topicInput.maxLength;
}

topicForm.addEventListener("input", updateTopicComposer);
topicForm.addEventListener("change", updateTopicComposer);
topicForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  updateTopicComposer();
  if (topicButton.disabled) return;

  const file = topicImage.files[0];
  if (file && (!imageTypes.has(file.type) || file.size > 1_000_000 || file.size === 0)) {
    topicFeedback.textContent = "Selecione uma imagem JPG, PNG, WebP ou GIF de até 1 MB.";
    return;
  }

  const topic = {
    id: crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint32Array(4))).join("-"),
    text: topicInput.value.trim(),
    title: topicTitle.value.trim(),
    layout: topicLayout.value,
  };

  publishingTopic = true;
  topicTitle.readOnly = true;
  topicInput.readOnly = true;
  topicImage.disabled = true;
  topicLayout.disabled = true;
  updateTopicComposer();

  try {
    if (file) {
      topic.image = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
      });
    }
    await topicsReady;
    const saved = await requestTopics("POST", "", topic);
    publicTopics = [saved, ...publicTopics.filter((item) => item.id !== saved.id)];
    renderTopics(publicTopics);
    topicForm.reset();
    topicFeedback.textContent = "Tópico publicado no blog.";
  } catch (error) {
    topicFeedback.textContent = error.message || "Não foi possível publicar o tópico.";
  } finally {
    publishingTopic = false;
    topicTitle.readOnly = false;
    topicInput.readOnly = false;
    topicImage.disabled = false;
    topicLayout.disabled = false;
    updateTopicComposer();
  }
});

const exampleTopics = document.querySelectorAll("[data-example-topic]");
for (const example of exampleTopics) {
  const button = example.querySelector(".topic-delete");
  const id = example.dataset.exampleTopic;
  button.addEventListener("click", async () => {
    button.disabled = true;
    try {
      await requestTopics("DELETE", `?example=${encodeURIComponent(id)}`);
      example.hidden = true;
      topicInput.focus();
      topicFeedback.textContent = "Tópico apagado do blog.";
    } catch (error) {
      topicFeedback.textContent = error.message;
      button.disabled = false;
    }
  });
}

topicAdminForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = topicAdminForm.querySelector("button");
  if (button.disabled) return;
  const key = topicAdminKey.value.trim();
  if (!key) {
    topicAdminFeedback.textContent = "Digite a chave de administração.";
    topicAdminKey.focus();
    return;
  }

  button.disabled = true;
  topicAdminFeedback.textContent = "Verificando a chave…";
  try {
    await requestTopics("POST", "?access=verify", undefined, key);
    verifiedAdminKey = key;
    topicAdminForm.reset();
    topicAdmin.hidden = true;
    topicForm.hidden = false;
    renderTopics(publicTopics);
    for (const example of exampleTopics) {
      example.querySelector(".topic-delete").hidden = false;
    }
    topicTitle.focus();
  } catch (error) {
    topicAdminFeedback.textContent = error.message;
    topicAdminKey.focus();
  } finally {
    button.disabled = false;
  }
});

updateTopicComposer();
const topicsReady = requestTopics().then(({ topics, hiddenExamples }) => {
  publicTopics = topics;
  renderTopics(publicTopics);
  for (const example of exampleTopics) {
    example.hidden = hiddenExamples.includes(example.dataset.exampleTopic);
    example.querySelector(".topic-delete").disabled = false;
  }
}).catch((error) => {
  topicFeedback.textContent = error.message;
});
