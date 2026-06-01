/**
 * Ses Dosyasını Tahmin Etme Programı
 * Ses dosyalarını oynatır, bitince dosya adını erkek sesiyle söyler.
 * Yapımcı: Yurtseven
 */

(function () {
    'use strict';

    // ===========================
    // DOM Elements
    // ===========================
    const $ = (sel) => document.querySelector(sel);
    const $$ = (sel) => document.querySelectorAll(sel);

    const uploadArea = $('#uploadArea');
    const fileInput = $('#fileInput');
    const uploadSection = $('#uploadSection');
    const nowPlaying = $('#nowPlaying');
    const playlistSection = $('#playlistSection');
    const playlist = $('#playlist');

    const audioPlayer = $('#audioPlayer');
    const playBtn = $('#playBtn');
    const prevBtn = $('#prevBtn');
    const nextBtn = $('#nextBtn');
    const stopBtn = $('#stopBtn');

    const trackName = $('#trackName');
    const trackStatus = $('#trackStatus');
    const trackCounter = $('#trackCounter');
    const progressBar = $('#progressBar');
    const progressFill = $('#progressFill');
    const currentTimeEl = $('#currentTime');
    const totalTimeEl = $('#totalTime');
    const totalTracks = $('#totalTracks');

    const delaySlider = $('#delaySlider');
    const delayValue = $('#delayValue');
    const speechRate = $('#speechRate');
    const rateValue = $('#rateValue');
    const autoNext = $('#autoNext');
    const shuffleMode = $('#shuffleMode');
    const settingsToggle = $('#settingsToggle');
    const settingsPanel = $('#settingsPanel');

    const announcementIndicator = $('#announcementIndicator');
    const announcementText = $('#announcementText');
    const countdownIndicator = $('#countdownIndicator');
    const countdownNumber = $('#countdownNumber');
    const countdownCircle = $('#countdownCircle');

    const clearBtn = $('#clearBtn');
    const addMoreBtn = $('#addMoreBtn');

    const visualizerCanvas = $('#visualizerCanvas');
    const visualizerCtx = visualizerCanvas.getContext('2d');

    const footerDate = $('#footerDate');

    // ===========================
    // Set Footer Date
    // ===========================
    function setFooterDate() {
        const now = new Date();
        const options = { year: 'numeric', month: 'long', day: 'numeric' };
        footerDate.textContent = now.toLocaleDateString('tr-TR', options);
    }
    setFooterDate();

    // ===========================
    // State
    // ===========================
    let tracks = [];
    let currentIndex = -1;
    let isPlaying = false;
    let isSpeaking = false;
    let countdownTimer = null;
    let countdownInterval = null;
    let audioContext = null;
    let analyser = null;
    let animationFrame = null;
    let sourceNode = null;
    let isSourceConnected = false;

    // ===========================
    // Settings
    // ===========================
    settingsToggle.addEventListener('click', () => {
        settingsPanel.classList.toggle('open');
    });

    delaySlider.addEventListener('input', () => {
        const val = parseFloat(delaySlider.value);
        delayValue.textContent = val === 0 ? 'Yok' : `${val} saniye`;
    });

    speechRate.addEventListener('input', () => {
        const rate = parseFloat(speechRate.value);
        rateValue.textContent = `${rate.toFixed(1)}x`;
        // Apply playback speed to audio file in real-time
        audioPlayer.playbackRate = rate;
    });

    const volumeSlider = $('#volumeSlider');
    const volumeValue = $('#volumeValue');

    volumeSlider.addEventListener('input', () => {
        const vol = parseFloat(volumeSlider.value);
        volumeValue.textContent = `${Math.round(vol * 100)}%`;
        audioPlayer.volume = vol;
    });

    // ===========================
    // Voice Loading (MALE ONLY)
    // ===========================
    let voices = [];

    // Keywords to identify and BLOCK female voices
    const femaleKeywords = [
        'female', 'kadın', 'woman', 'girl', 'kız',
        'zira', 'hazel', 'susan', 'linda', 'karen', 'lisa',
        'samantha', 'victoria', 'kate', 'moira', 'fiona',
        'alice', 'ellen', 'anna', 'maria', 'sara', 'sarah',
        'joana', 'nora', 'helena', 'yelda', 'filiz', 'emel',
        'microsoft zira', 'google uk english female',
        'google us english female', 'cortana',
        'siri female', 'tessa', 'karen', 'veena',
        'ioana', 'helena', 'sabina', 'kalpana', 'heami',
        'yuna', 'damayanti', 'almira'
    ];

    // Keywords to positively identify male voices
    const maleKeywords = [
        'male', 'erkek', 'man', 'boy',
        'david', 'mark', 'james', 'daniel', 'george',
        'microsoft david', 'microsoft mark',
        'mehmet', 'tolga', 'ahmet', 'richard', 'thomas',
        'google uk english male', 'google us english male',
        'alex', 'fred', 'ralph', 'bruce',
        'rishi', 'mohan', 'yuri', 'pavel',
        'luca', 'diego', 'jorge', 'enrique',
        'onur', 'kerem', 'murat', 'cem'
    ];

    function isFemaleVoice(voice) {
        const nameLower = voice.name.toLowerCase();
        return femaleKeywords.some(k => nameLower.includes(k));
    }

    function isMaleVoice(voice) {
        const nameLower = voice.name.toLowerCase();
        return maleKeywords.some(k => nameLower.includes(k));
    }

    function loadVoices() {
        voices = speechSynthesis.getVoices();
    }

    speechSynthesis.addEventListener('voiceschanged', loadVoices);
    loadVoices();

    // ===========================
    // File Upload
    // ===========================
    uploadArea.addEventListener('click', () => fileInput.click());
    addMoreBtn.addEventListener('click', () => fileInput.click());

    uploadArea.addEventListener('dragover', (e) => {
        e.preventDefault();
        uploadArea.classList.add('dragover');
    });

    uploadArea.addEventListener('dragleave', () => {
        uploadArea.classList.remove('dragover');
    });

    uploadArea.addEventListener('drop', (e) => {
        e.preventDefault();
        uploadArea.classList.remove('dragover');
        handleFiles(e.dataTransfer.files);
    });

    fileInput.addEventListener('change', (e) => {
        handleFiles(e.target.files);
        fileInput.value = '';
    });

    function handleFiles(fileList) {
        const validExtensions = ['mp3', 'wav', 'ogg', 'm4a', 'flac', 'aac', 'opus', 'amr'];
        const audioFiles = Array.from(fileList).filter(f => {
            const ext = getExtension(f.name).toLowerCase();
            return f.type.startsWith('audio/') || validExtensions.includes(ext);
        });

        if (audioFiles.length === 0) {
            uploadArea.classList.add('shake');
            setTimeout(() => uploadArea.classList.remove('shake'), 400);
            return;
        }

        audioFiles.forEach(file => {
            tracks.push({
                file,
                name: getCleanName(file.name),
                ext: getExtension(file.name),
                url: URL.createObjectURL(file),
                played: false
            });
        });

        if (shuffleMode.checked) {
            shuffleArray(tracks);
        }

        updateUI();

        if (currentIndex === -1) {
            currentIndex = 0;
            loadTrack(currentIndex);
        }
    }

    function getCleanName(filename) {
        return filename.replace(/\.[^/.]+$/, '')
            .replace(/[-_]/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
    }

    function getExtension(filename) {
        const parts = filename.split('.');
        return parts.length > 1 ? parts.pop().toUpperCase() : '';
    }

    function shuffleArray(arr) {
        for (let i = arr.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [arr[i], arr[j]] = [arr[j], arr[i]];
        }
    }

    // ===========================
    // UI Updates
    // ===========================
    function updateUI() {
        const hasTracks = tracks.length > 0;

        uploadSection.classList.toggle('has-files', hasTracks);
        nowPlaying.classList.toggle('active', hasTracks);
        playlistSection.classList.toggle('active', hasTracks);
        totalTracks.textContent = `${tracks.length} parça`;

        renderPlaylist();
    }

    function renderPlaylist() {
        playlist.innerHTML = '';

        tracks.forEach((track, i) => {
            const li = document.createElement('li');
            li.className = 'playlist-item';
            if (i === currentIndex) li.classList.add('active');
            if (track.played) li.classList.add('played');

            li.innerHTML = `
                <div class="playlist-item-index">${i + 1}</div>
                <div class="playlist-item-info">
                    <div class="playlist-item-name" title="${track.name}">${track.played ? track.name : '• • •'}</div>
                    <div class="playlist-item-ext">${track.ext}</div>
                </div>
                <div class="playlist-item-status">
                    <div class="eq-bars">
                        <span></span><span></span><span></span>
                    </div>
                </div>
                <button class="playlist-item-remove" title="Kaldır">✕</button>
            `;

            li.addEventListener('click', (e) => {
                if (e.target.closest('.playlist-item-remove')) return;
                cancelAllPending();
                currentIndex = i;
                loadTrack(currentIndex);
                playTrack();
            });

            li.querySelector('.playlist-item-remove').addEventListener('click', (e) => {
                e.stopPropagation();
                removeTrack(i);
            });

            playlist.appendChild(li);
        });
    }

    function removeTrack(index) {
        if (index === currentIndex && isPlaying) {
            audioPlayer.pause();
            isPlaying = false;
        }

        URL.revokeObjectURL(tracks[index].url);
        tracks.splice(index, 1);

        if (tracks.length === 0) {
            currentIndex = -1;
            resetPlayer();
        } else if (index < currentIndex) {
            currentIndex--;
        } else if (index === currentIndex) {
            if (currentIndex >= tracks.length) currentIndex = 0;
            loadTrack(currentIndex);
        }

        updateUI();
    }

    function resetPlayer() {
        audioPlayer.src = '';
        trackName.textContent = '❓';
        trackName.classList.remove('revealed');
        trackName.classList.add('hidden-name');
        trackStatus.textContent = 'Dinleyin ve Tahmin Edin';
        trackCounter.textContent = '0 / 0';
        progressFill.style.width = '0%';
        currentTimeEl.textContent = '0:00';
        totalTimeEl.textContent = '0:00';
        updatePlayButton(false);
        nowPlaying.classList.remove('active');
        playlistSection.classList.remove('active');
        uploadSection.classList.remove('has-files');
    }

    // ===========================
    // Track Loading & Playback
    // ===========================
    function loadTrack(index) {
        if (index < 0 || index >= tracks.length) return;

        currentIndex = index;
        const track = tracks[index];

        audioPlayer.src = track.url;

        // HIDE the track name — show question mark
        trackName.textContent = '❓';
        trackName.classList.add('hidden-name');
        trackName.classList.remove('revealed');

        trackCounter.textContent = `${index + 1} / ${tracks.length}`;
        trackStatus.textContent = 'Dinleyin ve Tahmin Edin';
        progressFill.style.width = '0%';
        currentTimeEl.textContent = '0:00';

        announcementIndicator.classList.remove('active');
        countdownIndicator.classList.remove('active');

        renderPlaylist();
    }

    function playTrack() {
        if (tracks.length === 0) return;

        initAudioContext();

        // Apply current speed setting
        audioPlayer.playbackRate = parseFloat(speechRate.value);

        audioPlayer.play().then(() => {
            isPlaying = true;
            updatePlayButton(true);
            trackStatus.textContent = 'Çalıyor — Tahmin Edin!';
            startVisualizer();
        }).catch(err => {
            console.warn('Oynatma hatası:', err);
        });
    }

    function pauseTrack() {
        audioPlayer.pause();
        isPlaying = false;
        updatePlayButton(false);
    }

    function updatePlayButton(playing) {
        const playIcon = playBtn.querySelector('.play-icon');
        const pauseIcon = playBtn.querySelector('.pause-icon');
        playIcon.style.display = playing ? 'none' : 'inline';
        pauseIcon.style.display = playing ? 'inline' : 'none';
    }

    // ===========================
    // Controls
    // ===========================
    playBtn.addEventListener('click', () => {
        if (tracks.length === 0) return;

        if (isPlaying) {
            pauseTrack();
        } else {
            if (currentIndex === -1) currentIndex = 0;
            if (!audioPlayer.src || audioPlayer.src === window.location.href) {
                loadTrack(currentIndex);
            }
            playTrack();
        }
    });

    prevBtn.addEventListener('click', () => {
        if (tracks.length === 0) return;
        cancelAllPending();

        if (audioPlayer.currentTime > 3) {
            audioPlayer.currentTime = 0;
            return;
        }

        currentIndex = (currentIndex - 1 + tracks.length) % tracks.length;
        loadTrack(currentIndex);
        playTrack();
    });

    nextBtn.addEventListener('click', () => {
        if (tracks.length === 0) return;
        cancelAllPending();
        playNextTrack();
    });

    stopBtn.addEventListener('click', () => {
        cancelAllPending();
        audioPlayer.pause();
        audioPlayer.currentTime = 0;
        isPlaying = false;
        updatePlayButton(false);
        trackStatus.textContent = 'Durduruldu';
        stopVisualizer();
    });

    clearBtn.addEventListener('click', () => {
        cancelAllPending();
        audioPlayer.pause();
        isPlaying = false;
        tracks.forEach(t => URL.revokeObjectURL(t.url));
        tracks = [];
        currentIndex = -1;
        resetPlayer();
        updateUI();
    });

    // ===========================
    // Progress Bar
    // ===========================
    audioPlayer.addEventListener('timeupdate', () => {
        if (audioPlayer.duration) {
            const pct = (audioPlayer.currentTime / audioPlayer.duration) * 100;
            progressFill.style.width = `${pct}%`;
            currentTimeEl.textContent = formatTime(audioPlayer.currentTime);
        }
    });

    audioPlayer.addEventListener('loadedmetadata', () => {
        totalTimeEl.textContent = formatTime(audioPlayer.duration);
    });

    progressBar.addEventListener('click', (e) => {
        if (!audioPlayer.duration) return;
        const rect = progressBar.getBoundingClientRect();
        const pct = (e.clientX - rect.left) / rect.width;
        audioPlayer.currentTime = pct * audioPlayer.duration;
    });

    function formatTime(sec) {
        if (isNaN(sec)) return '0:00';
        const m = Math.floor(sec / 60);
        const s = Math.floor(sec % 60);
        return `${m}:${s.toString().padStart(2, '0')}`;
    }

    // ===========================
    // Audio Ended → Announce
    // ===========================
    audioPlayer.addEventListener('ended', () => {
        isPlaying = false;
        updatePlayButton(false);
        stopVisualizer();

        tracks[currentIndex].played = true;

        const delay = parseFloat(delaySlider.value) * 1000;
        trackStatus.textContent = 'Bekleniyor...';

        if (delay > 0) {
            startCountdown(delay, () => {
                revealAndAnnounce();
            });
        } else {
            revealAndAnnounce();
        }
    });

    // ===========================
    // Reveal Track Name & Announce
    // ===========================
    function revealAndAnnounce() {
        const name = tracks[currentIndex].name;

        // REVEAL the name visually
        trackName.textContent = name;
        trackName.classList.remove('hidden-name');
        trackName.classList.add('revealed');

        renderPlaylist();

        // Then announce with speech
        announceTrackName();
    }

    // ===========================
    // Countdown
    // ===========================
    function startCountdown(durationMs, callback) {
        countdownIndicator.classList.add('active');
        announcementIndicator.classList.remove('active');

        const totalSeconds = durationMs / 1000;
        let remaining = totalSeconds;
        const circumference = 2 * Math.PI * 26;

        countdownNumber.textContent = Math.ceil(remaining);
        countdownCircle.style.strokeDasharray = circumference;
        countdownCircle.style.strokeDashoffset = 0;

        const startTime = Date.now();

        countdownInterval = setInterval(() => {
            const elapsed = (Date.now() - startTime) / 1000;
            remaining = totalSeconds - elapsed;

            if (remaining <= 0) {
                clearInterval(countdownInterval);
                countdownInterval = null;
                countdownIndicator.classList.remove('active');
                callback();
                return;
            }

            countdownNumber.textContent = Math.ceil(remaining);
            const offset = (elapsed / totalSeconds) * circumference;
            countdownCircle.style.strokeDashoffset = offset;
        }, 50);
    }

    // ===========================
    // Speech Synthesis (MALE ONLY)
    // ===========================
    function announceTrackName() {
        if (currentIndex < 0 || currentIndex >= tracks.length) return;

        const name = tracks[currentIndex].name;
        trackStatus.textContent = 'Dosya adı söyleniyor...';
        announcementIndicator.classList.add('active');
        announcementText.textContent = `"${name}" söyleniyor...`;

        const utterance = new SpeechSynthesisUtterance(name);
        utterance.rate = 1.0; // TTS always at normal speed
        utterance.volume = 1;

        let selectedVoice = null;
        let isDefiniteMale = false;

        // Priority 1: Tolga (Specific request)
        const tolgaVoice = voices.find(v => v.name.toLowerCase().includes('tolga'));
        
        // Priority 2: Any Turkish male
        const turkishMale = voices.find(v =>
            v.lang.toLowerCase().startsWith('tr') &&
            isMaleVoice(v) &&
            !isFemaleVoice(v)
        );

        if (tolgaVoice) {
            selectedVoice = tolgaVoice;
            isDefiniteMale = true;
        } else if (turkishMale) {
            selectedVoice = turkishMale;
            isDefiniteMale = true;
        } else {
            // Fallback for Android/Chrome where default is often female and unnamed
            const turkishNonFemale = voices.find(v =>
                v.lang.toLowerCase().startsWith('tr') &&
                !isFemaleVoice(v)
            );
            const anyNonFemale = voices.find(v => !isFemaleVoice(v));
            selectedVoice = turkishNonFemale || anyNonFemale || null;
        }

        utterance.voice = selectedVoice;
        utterance.lang = selectedVoice ? selectedVoice.lang : 'tr-TR';

        // Critical fix for Android: If we couldn't find a guaranteed male voice (like Tolga),
        // we forcefully drop the pitch to make the default female voice sound like a man.
        utterance.pitch = isDefiniteMale ? 0.9 : 0.1;

        isSpeaking = true;

        utterance.onend = () => {
            isSpeaking = false;
            announcementIndicator.classList.remove('active');

            if (autoNext.checked) {
                // Small pause before next track
                setTimeout(() => playNextTrack(), 500);
            } else {
                trackStatus.textContent = 'Tamamlandı';
            }
        };

        utterance.onerror = (e) => {
            console.warn('Konuşma hatası:', e);
            isSpeaking = false;
            announcementIndicator.classList.remove('active');

            if (autoNext.checked) {
                playNextTrack();
            }
        };

        speechSynthesis.speak(utterance);
    }

    // ===========================
    // Next Track
    // ===========================
    function playNextTrack() {
        if (tracks.length === 0) return;

        const nextIndex = currentIndex + 1;

        if (nextIndex >= tracks.length) {
            trackStatus.textContent = 'Liste tamamlandı!';
            trackName.textContent = 'Tüm parçalar oynatıldı';
            trackName.classList.remove('hidden-name');
            trackName.classList.remove('revealed');
            return;
        }

        currentIndex = nextIndex;
        loadTrack(currentIndex);
        playTrack();
    }

    // ===========================
    // Cancel All Pending Operations
    // ===========================
    function cancelAllPending() {
        if (countdownInterval) {
            clearInterval(countdownInterval);
            countdownInterval = null;
        }
        countdownIndicator.classList.remove('active');

        if (isSpeaking) {
            speechSynthesis.cancel();
            isSpeaking = false;
        }
        announcementIndicator.classList.remove('active');
    }

    // ===========================
    // Audio Visualizer
    // ===========================
    function initAudioContext() {
        if (audioContext) return;

        try {
            audioContext = new (window.AudioContext || window.webkitAudioContext)();
            analyser = audioContext.createAnalyser();
            analyser.fftSize = 256;
            analyser.smoothingTimeConstant = 0.8;

            sourceNode = audioContext.createMediaElementSource(audioPlayer);
            sourceNode.connect(analyser);
            analyser.connect(audioContext.destination);
            isSourceConnected = true;
        } catch (e) {
            console.warn('AudioContext başlatılamadı:', e);
        }
    }

    function startVisualizer() {
        if (!analyser) return;
        if (audioContext.state === 'suspended') {
            audioContext.resume();
        }
        drawVisualizer();
    }

    function stopVisualizer() {
        if (animationFrame) {
            cancelAnimationFrame(animationFrame);
            animationFrame = null;
        }
        drawFlatLine();
    }

    function drawFlatLine() {
        const w = visualizerCanvas.width;
        const h = visualizerCanvas.height;
        visualizerCtx.clearRect(0, 0, w, h);
    }

    function drawVisualizer() {
        if (!analyser) return;

        const rect = visualizerCanvas.parentElement.getBoundingClientRect();
        visualizerCanvas.width = rect.width * window.devicePixelRatio;
        visualizerCanvas.height = rect.height * window.devicePixelRatio;
        visualizerCtx.scale(window.devicePixelRatio, window.devicePixelRatio);

        const w = rect.width;
        const h = rect.height;

        const bufferLength = analyser.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);
        analyser.getByteFrequencyData(dataArray);

        visualizerCtx.clearRect(0, 0, w, h);

        const barCount = 48;
        const gap = 2;
        const barWidth = (w - (barCount - 1) * gap) / barCount;

        for (let i = 0; i < barCount; i++) {
            const dataIndex = Math.floor((i / barCount) * bufferLength);
            const value = dataArray[dataIndex] / 255;
            const barHeight = Math.max(2, value * h * 0.9);

            const x = i * (barWidth + gap);
            const y = h - barHeight;

            // Warm gold/amber tones matching Risale-i Nur theme
            const hue = 35 + (i / barCount) * 15; // warm amber range
            const saturation = 50 + value * 40;
            const lightness = 30 + value * 35;

            visualizerCtx.fillStyle = `hsla(${hue}, ${saturation}%, ${lightness}%, ${0.4 + value * 0.6})`;
            visualizerCtx.beginPath();
            visualizerCtx.roundRect(x, y, barWidth, barHeight, 2);
            visualizerCtx.fill();
        }

        animationFrame = requestAnimationFrame(drawVisualizer);
    }

    // ===========================
    // Keyboard Shortcuts
    // ===========================
    document.addEventListener('keydown', (e) => {
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;

        switch (e.code) {
            case 'Space':
                e.preventDefault();
                playBtn.click();
                break;
            case 'ArrowRight':
                e.preventDefault();
                nextBtn.click();
                break;
            case 'ArrowLeft':
                e.preventDefault();
                prevBtn.click();
                break;
            case 'Escape':
                e.preventDefault();
                stopBtn.click();
                break;
        }
    });

    // ===========================
    // Shuffle Toggle
    // ===========================
    shuffleMode.addEventListener('change', () => {
        if (shuffleMode.checked && tracks.length > 1) {
            const currentTrack = tracks[currentIndex];
            shuffleArray(tracks);
            const newIndex = tracks.indexOf(currentTrack);
            if (newIndex !== -1) {
                currentIndex = newIndex;
            }
            renderPlaylist();
        }
    });

    // ===========================
    // Init: Open settings by default
    // ===========================
    settingsPanel.classList.add('open');

})();
