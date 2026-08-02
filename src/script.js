const searchForm = document.getElementById('searchForm');
const searchInput = document.getElementById('searchInput');
const defContainer = document.getElementById('def-container');
const searchButton = searchForm.querySelector('button[type="submit"]');

let currentAudio = null;

// ----- helpers -----

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function showLoading(word) {
  defContainer.innerHTML = `<p class="placeholder-message">Looking up "${escapeHtml(word)}"...</p>`;
}

function showError(message) {
  defContainer.innerHTML = `<p class="error-message">${escapeHtml(message)}</p>`;
}

// ----- rendering -----

function renderEntry(word, entry) {
  const phoneticText =
    entry.phonetic ||
    (entry.phonetics.find((p) => p.text) || {}).text ||
    '';

  const audioUrl = (entry.phonetics.find((p) => p.audio) || {}).audio || '';

  let html = `<h2 class="word">${escapeHtml(entry.word)}</h2>`;

  if (phoneticText) {
    html += `<p class="phonetic">${escapeHtml(phoneticText)}`;
    html += `<button class="audio-btn" id="audioBtn" ${audioUrl ? '' : 'disabled'} title="Play pronunciation">▶</button>`;
    html += `</p>`;
  }

  entry.meanings.forEach((meaning) => {
    html += `<p class="part-of-speech">${escapeHtml(meaning.partOfSpeech)}</p>`;
    html += `<ol class="definitions">`;

    meaning.definitions.slice(0, 4).forEach((def) => {
      html += `<li>${escapeHtml(def.definition)}`;
      if (def.example) {
        html += `<span class="example">"${escapeHtml(def.example)}"</span>`;
      }
      html += `</li>`;
    });

    html += `</ol>`;

    // synonyms can appear at the meaning level and/or inside each definition
    const meaningSynonyms = new Set(meaning.synonyms || []);
    (meaning.definitions || []).forEach((def) => {
      (def.synonyms || []).forEach((s) => meaningSynonyms.add(s));
    });

    if (meaningSynonyms.size) {
      html += `<p class="tag-label">Synonyms</p><div class="synonyms">`;
      [...meaningSynonyms].slice(0, 8).forEach((syn) => {
        html += `<span class="tag">${escapeHtml(syn)}</span>`;
      });
      html += `</div>`;
    }

    // antonyms, same pattern as synonyms
    const meaningAntonyms = new Set(meaning.antonyms || []);
    (meaning.definitions || []).forEach((def) => {
      (def.antonyms || []).forEach((a) => meaningAntonyms.add(a));
    });

    if (meaningAntonyms.size) {
      html += `<p class="tag-label">Antonyms</p><div class="antonyms">`;
      [...meaningAntonyms].slice(0, 8).forEach((ant) => {
        html += `<span class="tag antonym-tag">${escapeHtml(ant)}</span>`;
      });
      html += `</div>`;
    }
  });

  html += `<button class="save-btn" id="saveBtn">Save word</button>`;

  defContainer.innerHTML = html;

  const audioBtn = document.getElementById('audioBtn');
  if (audioBtn && audioUrl) {
    audioBtn.addEventListener('click', () => {
      if (currentAudio) currentAudio.pause();
      currentAudio = new Audio(audioUrl);
      currentAudio.play().catch(() => {});
    });
  }

  const saveBtn = document.getElementById('saveBtn');
  saveBtn.addEventListener('click', () => saveWord(word, saveBtn));
  updateSaveButtonState(word, saveBtn);
}

// ----- saved words (localStorage) -----

const STORAGE_KEY = 'wordly.saved.v1';

function getSavedWords() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}

function setSavedWords(words) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(words));
  } catch (e) {
    // storage unavailable, ignore
  }
}

function updateSaveButtonState(word, button) {
  const saved = getSavedWords();
  const isSaved = saved.includes(word.toLowerCase());
  button.textContent = isSaved ? 'Saved ✓' : 'Save word';
  button.classList.toggle('saved', isSaved);
}

function saveWord(word, button) {
  const lower = word.toLowerCase();
  let saved = getSavedWords();

  if (saved.includes(lower)) {
    saved = saved.filter((w) => w !== lower);
  } else {
    saved.push(lower);
  }

  setSavedWords(saved);
  updateSaveButtonState(word, button);
}

// ----- fetch / API -----

async function lookupWord(rawWord) {
  const word = rawWord.trim();
  if (!word) return;

  showLoading(word);
  searchButton.disabled = true;

  try {
    const response = await fetch(
      `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`
    );

    if (!response.ok) {
      if (response.status === 404) {
        showError(`No definition found for "${word}". Check the spelling and try again.`);
      } else {
        showError(`Something went wrong (status ${response.status}). Please try again.`);
      }
      return;
    }

    const data = await response.json();

    if (!Array.isArray(data) || data.length === 0) {
      showError(`No definition found for "${word}".`);
      return;
    }

    renderEntry(word, data[0]);
  } catch (err) {
    showError('Could not reach the dictionary service. Check your internet connection.');
  } finally {
    searchButton.disabled = false;
  }
}

// ----- event listener -----

searchForm.addEventListener('submit', (event) => {
  event.preventDefault();
  lookupWord(searchInput.value);
});