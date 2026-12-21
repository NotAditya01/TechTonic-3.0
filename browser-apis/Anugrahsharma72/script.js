'use strict';

const textInput = document.getElementById('textInput');
const charCount = document.getElementById('charCount');
const voiceSelect = document.getElementById('voiceSelect');
const rateSlider = document.getElementById('rateSlider');
const pitchSlider = document.getElementById('pitchSlider');
const volumeSlider = document.getElementById('volumeSlider');
const rateValue = document.getElementById('rateValue');
const pitchValue = document.getElementById('pitchValue');
const volumeValue = document.getElementById('volumeValue');
const speakBtn = document.getElementById('speakBtn');
const pauseBtn = document.getElementById('pauseBtn');
const stopBtn = document.getElementById('stopBtn');
const resetBtn = document.getElementById('resetBtn');
const statusText = document.getElementById('statusText');

const synth = window.speechSynthesis;
let voices = [];
let isSpeaking = false;
let isPaused = false;

function setStatus(message, tone = '') {
  statusText.textContent = message;
  statusText.className = 'status';
  if (tone) {
    statusText.classList.add(tone);
  }
}

function updateButtons() {
  pauseBtn.disabled = !isSpeaking;
  stopBtn.disabled = !isSpeaking;
  pauseBtn.textContent = isPaused ? 'Resume' : 'Pause';
}

function updateReadouts() {
  const len = textInput.value.length;
  charCount.textContent = `${len} ${len === 1 ? 'char' : 'chars'}`;
  rateValue.textContent = `${Number(rateSlider.value).toFixed(1)}x`;
  pitchValue.textContent = Number(pitchSlider.value).toFixed(1);
  volumeValue.textContent = `${Math.round(Number(volumeSlider.value) * 100)}%`;
}

function populateVoices() {
  if (!synth) {
    return;
  }

  const previous = voiceSelect.value;
  voices = synth.getVoices();
  voiceSelect.replaceChildren();

  if (voices.length === 0) {
    const option = document.createElement('option');
    option.value = '';
    option.textContent = 'No voices available';
    voiceSelect.appendChild(option);
    return;
  }

  voices.forEach((voice, index) => {
    const option = document.createElement('option');
    option.value = String(index);
    const defaultTag = voice.default ? ' (default)' : '';
    option.textContent = `${voice.name} — ${voice.lang}${defaultTag}`;
    voiceSelect.appendChild(option);
  });

  if (previous !== '' && Number(previous) < voices.length) {
    voiceSelect.value = previous;
  } else {
    const defaultIndex = voices.findIndex((voice) => voice.default);
    voiceSelect.value = String(defaultIndex >= 0 ? defaultIndex : 0);
  }
}

function speak() {
  const text = textInput.value.trim();
  if (!text) {
    setStatus('Enter some text before clicking Speak.', 'is-error');
    textInput.focus();
    return;
  }

  synth.cancel();

  const utterance = new SpeechSynthesisUtterance(text);
  const selectedIndex = Number(voiceSelect.value);
  if (voices[selectedIndex]) {
    utterance.voice = voices[selectedIndex];
  }

  utterance.rate = Number(rateSlider.value);
  utterance.pitch = Number(pitchSlider.value);
  utterance.volume = Number(volumeSlider.value);

  utterance.onstart = () => {
    isSpeaking = true;
    isPaused = false;
    updateButtons();
    setStatus('Speaking...', 'is-speaking');
  };

  utterance.onpause = () => {
    isPaused = true;
    updateButtons();
    setStatus('Paused');
  };

  utterance.onresume = () => {
    isPaused = false;
    updateButtons();
    setStatus('Speaking...', 'is-speaking');
  };

  utterance.onend = () => {
    isSpeaking = false;
    isPaused = false;
    updateButtons();
    setStatus('Finished');
  };

  utterance.onerror = (event) => {
    isSpeaking = false;
    isPaused = false;
    updateButtons();
    if (event.error === 'canceled' || event.error === 'interrupted') {
      return;
    }
    setStatus(`Speech error: ${event.error || 'unknown error'}`, 'is-error');
  };

  synth.speak(utterance);
}

function togglePause() {
  if (!isSpeaking) {
    return;
  }

  if (synth.paused || isPaused) {
    synth.resume();
  } else {
    synth.pause();
  }
}

function stopSpeech() {
  synth.cancel();
  isSpeaking = false;
  isPaused = false;
  updateButtons();
  setStatus('Stopped');
}

function resetControls() {
  rateSlider.value = '1';
  pitchSlider.value = '1';
  volumeSlider.value = '1';
  updateReadouts();
  if (!isSpeaking) {
    setStatus('Ready');
  }
}

updateReadouts();

if (!synth || typeof SpeechSynthesisUtterance === 'undefined') {
  speakBtn.disabled = true;
  voiceSelect.disabled = true;
  setStatus('Web Speech API is not supported in this browser.', 'is-error');
} else {
  populateVoices();
  synth.onvoiceschanged = populateVoices;

  textInput.addEventListener('input', updateReadouts);
  rateSlider.addEventListener('input', updateReadouts);
  pitchSlider.addEventListener('input', updateReadouts);
  volumeSlider.addEventListener('input', updateReadouts);
  speakBtn.addEventListener('click', speak);
  pauseBtn.addEventListener('click', togglePause);
  stopBtn.addEventListener('click', stopSpeech);
  resetBtn.addEventListener('click', resetControls);
}
