// --- State Management ---
const state = {
    currentView: 'home',
    vocabulary: [...window.vocabularyData],
    masteredIds: JSON.parse(localStorage.getItem('masteredIds')) || [],
    filters: {
        category: 'Alla'
    },
    quiz: {
        currentIndex: 0,
        score: 0,
        questions: [],
        mistakes: [],
        startTime: null
    },
    matching: {
        selectedTerm: null,
        selectedDef: null,
        matches: [],
        currentSet: [],
        startTime: null,
        timerInterval: null,
        seconds: 0
    }
};

// --- Utils ---
function triggerConfetti() {
    confetti({
        particleCount: 150,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#8b5cf6', '#6d28d9', '#10b981']
    });
}

function formatTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
}

// --- AI / Fuzzy Matching Logic ---
function getSimilarity(s1, s2) {
    let longer = s1.toLowerCase().trim();
    let shorter = s2.toLowerCase().trim();
    if (longer.length < shorter.length) {
        let tmp = longer;
        longer = shorter;
        shorter = tmp;
    }
    let longerLength = longer.length;
    if (longerLength === 0) return 1.0;
    
    return (longerLength - editDistance(longer, shorter)) / parseFloat(longerLength);
}

function editDistance(s1, s2) {
    let costs = new Array();
    for (let i = 0; i <= s1.length; i++) {
        let lastValue = i;
        for (let j = 0; j <= s2.length; j++) {
            if (i == 0) costs[j] = j;
            else {
                if (j > 0) {
                    let newValue = costs[j - 1];
                    if (s1.charAt(i - 1) != s2.charAt(j - 1))
                        newValue = Math.min(Math.min(newValue, lastValue), costs[j]) + 1;
                    costs[j - 1] = lastValue;
                    lastValue = newValue;
                }
            }
        }
        if (i > 0) costs[s2.length] = lastValue;
    }
    return costs[s2.length];
}

// --- DOM Elements ---
const appContainer = document.getElementById('app-container');
const navLinks = document.querySelectorAll('.nav-link');
const themeToggle = document.getElementById('theme-toggle');
const sunIcon = document.getElementById('sun-icon');
const moonIcon = document.getElementById('moon-icon');
const masteredCountEl = document.getElementById('mastered-count');
const progressBarEl = document.getElementById('progress-bar');

// --- Initialization ---
function init() {
    setupEventListeners();
    updateProgress();
    renderView('home');
    
    // Check for saved theme
    if (localStorage.getItem('theme') === 'light') {
        document.documentElement.classList.remove('dark');
        sunIcon.classList.remove('hidden');
        moonIcon.classList.add('hidden');
    }
}

// --- Event Listeners ---
function setupEventListeners() {
    // Navigation
    document.getElementById('nav-home').addEventListener('click', () => renderView('home'));
    document.getElementById('nav-flashcards').addEventListener('click', () => renderView('flashcards'));
    document.getElementById('nav-quiz').addEventListener('click', () => renderView('quiz'));
    document.getElementById('nav-write').addEventListener('click', () => renderView('write'));
    document.getElementById('nav-match').addEventListener('click', () => renderView('match'));
    document.getElementById('nav-dictionary').addEventListener('click', () => renderView('dictionary'));

    // Theme Toggle
    themeToggle.addEventListener('click', () => {
        document.documentElement.classList.toggle('dark');
        const isDark = document.documentElement.classList.contains('dark');
        sunIcon.classList.toggle('hidden', isDark);
        moonIcon.classList.toggle('hidden', !isDark);
        localStorage.setItem('theme', isDark ? 'dark' : 'light');
    });

    // Keyboard Shortcuts
    window.addEventListener('keydown', (e) => {
        if (state.currentView === 'flashcards') {
            if (e.key === 'ArrowLeft') document.getElementById('prev-card')?.click();
            if (e.key === 'ArrowRight') document.getElementById('next-card')?.click();
            if (e.key === ' ') { e.preventDefault(); document.getElementById('flashcard')?.click(); }
            if (e.key === 'm') document.getElementById('mastered-btn')?.click();
        } else if (state.currentView === 'quiz') {
            const index = parseInt(e.key) - 1;
            if (index >= 0 && index < 4) {
                const options = document.querySelectorAll('.quiz-option');
                if (options[index]) options[index].click();
            }
        }
    });
}

// --- Core Logic ---
function updateProgress() {
    if (!masteredCountEl || !progressBarEl) return;
    masteredCountEl.textContent = state.masteredIds.length;
    const percentage = (state.masteredIds.length / window.vocabularyData.length) * 100;
    progressBarEl.style.width = `${percentage}%`;
    progressBarEl.classList.toggle('shimmer', percentage > 0);
    localStorage.setItem('masteredIds', JSON.stringify(state.masteredIds));
}

function getFilteredVocabulary() {
    if (state.filters.category === 'Alla') return state.vocabulary;
    return state.vocabulary.filter(item => item.category === state.filters.category);
}

// --- View Rendering ---
function renderView(view) {
    state.currentView = view;
    
    // Cleanup timers
    if (state.matching.timerInterval) {
        clearInterval(state.matching.timerInterval);
        state.matching.timerInterval = null;
    }
    navLinks.forEach(link => {
        const id = link.id.replace('nav-', '');
        if (id === view) {
            link.classList.add('text-primary-600', 'dark:text-primary-400', 'bg-slate-200', 'dark:bg-slate-800');
        } else {
            link.classList.remove('text-primary-600', 'dark:text-primary-400', 'bg-slate-200', 'dark:bg-slate-800');
        }
    });

    appContainer.innerHTML = '';
    
    switch (view) {
        case 'home': renderHome(); break;
        case 'flashcards': renderFlashcards(); break;
        case 'quiz': renderQuiz(); break;
        case 'write': renderWrite(); break;
        case 'match': renderMatch(); break;
        case 'dictionary': renderDictionary(); break;
    }
}

// --- Home View ---
function renderHome() {
    const categories = ['Alla', ...new Set(window.vocabularyData.map(item => item.category))];
    
    appContainer.innerHTML = `
        <div class="animate-in space-y-8 pb-12">
            <div class="text-center space-y-4">
                <h1 class="text-4xl md:text-5xl font-black tracking-tight text-slate-900 dark:text-white">
                    Välkommen till <span class="text-primary-600">Veckans Ord</span>
                </h1>
                <p class="text-lg text-slate-600 dark:text-slate-400 max-w-2xl mx-auto">
                    Förbättra ditt svenska ordförråd med interaktiva verktyg designade för högsta inlärningseffektivitet.
                </p>
            </div>

            <div class="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
                <h2 class="text-sm font-bold uppercase tracking-widest text-slate-400 mb-4">Välj kategori för att börja</h2>
                <div class="flex flex-wrap gap-2">
                    ${categories.map(cat => `
                        <button class="home-cat-pill px-4 py-2 rounded-full text-sm font-medium transition-all ${state.filters.category === cat ? 'bg-primary-600 text-white shadow-lg shadow-primary-500/30' : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700'}" data-cat="${cat}">
                            ${cat}
                        </button>
                    `).join('')}
                </div>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-6 pt-4">
                ${renderModeCard('Studiekort', 'Öva med 3D-flashcards.', 'flashcards', 'bg-gradient-to-br from-indigo-500 to-blue-600')}
                ${renderModeCard('Quiz', 'Flervalsfrågor.', 'quiz', 'bg-gradient-to-br from-violet-500 to-purple-600')}
                ${renderModeCard('Skrivläge', 'Skriv ordet (Smart AI-kontroll).', 'write', 'bg-gradient-to-br from-rose-500 to-pink-600')}
                ${renderModeCard('Matchning', 'Koppla ihop ord och betydelse.', 'match', 'bg-gradient-to-br from-emerald-500 to-teal-600')}
                ${renderModeCard('Ordbok', 'Bläddra bland alla 59 termer.', 'dictionary', 'bg-gradient-to-br from-slate-500 to-slate-600')}
            </div>

            <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div class="md:col-span-2 bg-white dark:bg-slate-900 p-8 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800">
                    <h2 class="text-xl font-bold mb-4 flex items-center">
                        <svg class="w-5 h-5 mr-2 text-primary-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"></path></svg>
                        Dina framsteg
                    </h2>
                    <div class="flex items-center space-x-4">
                        <div class="flex-1 h-6 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden p-1">
                            <div class="h-full bg-primary-500 rounded-full transition-all duration-1000 shimmer" style="width: ${(state.masteredIds.length / window.vocabularyData.length) * 100}%"></div>
                        </div>
                        <span class="font-mono font-bold text-2xl">${Math.round((state.masteredIds.length / window.vocabularyData.length) * 100)}%</span>
                    </div>
                    <p class="mt-4 text-slate-500">Du har bemästrat <span class="text-primary-600 dark:text-primary-400 font-bold">${state.masteredIds.length}</span> av <span class="font-bold text-slate-700 dark:text-slate-300">${window.vocabularyData.length}</span> ord i din samling.</p>
                </div>

                <div class="bg-primary-600 p-8 rounded-2xl text-white shadow-xl shadow-primary-500/20 flex flex-col justify-center relative overflow-hidden">
                    <div class="relative z-10">
                        <h3 class="text-lg font-bold opacity-80">Dagens Tips</h3>
                        <p class="mt-2 text-xl font-medium">"Repetition är kunskapens moder."</p>
                        <p class="mt-4 text-sm opacity-70">Använd tangentbordsgenvägar (pilarna) i Studiekort för snabbare inlärning.</p>
                    </div>
                    <svg class="absolute -right-4 -bottom-4 w-32 h-32 opacity-10" fill="currentColor" viewBox="0 0 20 20"><path d="M10.394 2.827a1 1 0 00-.788 0l-7 3a1 1 0 000 1.846l7 3a1 1 0 00.788 0l7-3a1 1 0 000-1.846l-7-3zM6.73 17.242a1 1 0 01-.803.116l-4-1A1 1 0 011 15.384V10.94a1 1 0 011.273-.958L5 10.824v4.7a1 1 0 01-.27.678l1 1zm8.54-1.116a1 1 0 01-.803-.116l-4-1V10.824l2.727-.842a1 1 0 011.273.958v4.444a1 1 0 01-.27.678l1 1z"></path></svg>
                </div>
            </div>
        </div>
    `;

    // Category selection
    document.querySelectorAll('.home-cat-pill').forEach(pill => {
        pill.addEventListener('click', () => {
            state.filters.category = pill.dataset.cat;
            renderHome();
        });
    });

    // Add event listeners to cards
    document.querySelectorAll('.mode-card').forEach(card => {
        card.addEventListener('click', () => {
            const mode = card.dataset.mode;
            const filtered = getFilteredVocabulary();
            
            if (filtered.length < 4 && (mode === 'quiz' || mode === 'match')) {
                alert(`Kategorin "${state.filters.category}" har för få ord (${filtered.length}) för detta läge. Välj en annan kategori eller "Alla".`);
                return;
            }
            
            renderView(mode);
        });
    });
}

function renderModeCard(title, desc, mode, color) {
    return `
        <button data-mode="${mode}" class="mode-card group text-left p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300">
            <div class="w-12 h-12 ${color} rounded-xl mb-4 flex items-center justify-center text-white shadow-lg">
                ${getModeIcon(mode)}
            </div>
            <h3 class="text-xl font-bold group-hover:text-primary-600 transition-colors">${title}</h3>
            <p class="text-sm text-slate-500 dark:text-slate-400 mt-2">${desc}</p>
        </button>
    `;
}

function getModeIcon(mode) {
    switch (mode) {
        case 'flashcards': return '<svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"></path></svg>';
        case 'quiz': return '<svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>';
        case 'write': return '<svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path></svg>';
        case 'match': return '<svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 16V4m0 0L3 8m4-4l4 4m6 0v12m0 0l4-4m-4 4l-4-4"></path></svg>';
        case 'dictionary': return '<svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.246 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"></path></svg>';
    }
}

// --- Mode 1: Flashcards ---
function renderFlashcards() {
    let currentIdx = 0;
    const filtered = getFilteredVocabulary();
    
    function renderCard() {
        if (filtered.length === 0) {
            appContainer.innerHTML = '<div class="text-center p-12"><p class="text-xl">Inga ord matchar filtret.</p></div>';
            return;
        }

        const item = filtered[currentIdx];
        const isMastered = state.masteredIds.includes(item.id);

        appContainer.innerHTML = `
            <div class="animate-in flex flex-col items-center space-y-8 max-w-2xl mx-auto">
                <div class="flex justify-between items-center w-full">
                    <h2 class="text-2xl font-bold">Studiekort</h2>
                    <div class="text-sm font-medium px-3 py-1 bg-slate-200 dark:bg-slate-800 rounded-full">
                        ${currentIdx + 1} / ${filtered.length}
                    </div>
                </div>

                <div id="flashcard" class="flip-card w-full aspect-[4/3] cursor-pointer">
                    <div class="flip-card-inner">
                        <div class="flip-card-front bg-white dark:bg-slate-900 shadow-xl border-2 border-slate-200 dark:border-slate-800">
                            <span class="absolute top-6 left-6 text-xs font-bold tracking-widest uppercase text-primary-500">${item.category}</span>
                            <h3 class="text-3xl md:text-4xl font-black text-center">${item.term}</h3>
                            <p class="mt-8 text-slate-400 animate-pulse text-sm">Klicka för att vända</p>
                        </div>
                        <div class="flip-card-back bg-primary-600 text-white shadow-xl">
                            <p class="text-xl md:text-2xl font-medium leading-relaxed">${item.definition}</p>
                        </div>
                    </div>
                </div>

                <div class="flex space-x-4 w-full">
                    <button id="prev-card" class="flex-1 py-4 px-6 rounded-xl bg-slate-200 dark:bg-slate-800 font-bold hover:bg-slate-300 dark:hover:bg-slate-700 transition-colors">Föregående</button>
                    <button id="mastered-btn" class="flex-1 py-4 px-6 rounded-xl ${isMastered ? 'bg-emerald-500 text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-500'} font-bold transition-all">
                        ${isMastered ? '✓ Bemästrat' : 'Markera som lärd'}
                    </button>
                    <button id="next-card" class="flex-1 py-4 px-6 rounded-xl bg-slate-200 dark:bg-slate-800 font-bold hover:bg-slate-300 dark:hover:bg-slate-700 transition-colors">Nästa</button>
                </div>
            </div>
        `;

        // Card Flip
        const card = document.getElementById('flashcard');
        card.addEventListener('click', () => card.classList.toggle('flipped'));

        // Navigation
        document.getElementById('prev-card').addEventListener('click', () => {
            currentIdx = (currentIdx - 1 + filtered.length) % filtered.length;
            renderCard();
        });
        document.getElementById('next-card').addEventListener('click', () => {
            currentIdx = (currentIdx + 1) % filtered.length;
            renderCard();
        });

        // Mastered Button
        document.getElementById('mastered-btn').addEventListener('click', () => {
            const id = item.id;
            if (state.masteredIds.includes(id)) {
                state.masteredIds = state.masteredIds.filter(mid => mid !== id);
            } else {
                state.masteredIds.push(id);
            }
            updateProgress();
            renderCard();
        });
    }

    renderCard();
}

// --- Mode 2: Quiz ---
function renderQuiz(customList = null) {
    state.quiz.currentIndex = 0;
    state.quiz.score = 0;
    state.quiz.mistakes = [];
    let currentIdx = 0;
    let score = 0;
    const mistakes = [];
    const filtered = customList || [...getFilteredVocabulary()].sort(() => Math.random() - 0.5);
    const startTime = Date.now();
    
    function renderQuestion() {
        if (currentIdx >= filtered.length) {
            const timeTaken = Math.floor((Date.now() - startTime) / 1000);
            renderQuizResults(score, filtered.length, mistakes, timeTaken);
            return;
        }

        const correctItem = filtered[currentIdx];
        const options = [correctItem.definition];
        const others = window.vocabularyData
            .filter(item => item.id !== correctItem.id)
            .sort(() => Math.random() - 0.5)
            .slice(0, 3)
            .map(item => item.definition);
        
        const allOptions = [...options, ...others].sort(() => Math.random() - 0.5);

        appContainer.innerHTML = `
            <div class="animate-in max-w-3xl mx-auto space-y-8">
                <div class="flex justify-between items-center">
                    <div>
                        <h2 class="text-2xl font-bold">Quiz Mode</h2>
                        <p class="text-slate-500">Poäng: <span class="text-primary-600 font-bold">${score}</span> / ${currentIdx}</p>
                    </div>
                    <div class="text-right">
                        <div class="text-sm font-medium px-3 py-1 bg-slate-200 dark:bg-slate-800 rounded-full mb-1">
                            Fråga ${currentIdx + 1} / ${filtered.length}
                        </div>
                        <div id="quiz-timer" class="text-xs font-mono text-slate-400">00:00</div>
                    </div>
                </div>

                <div class="bg-white dark:bg-slate-900 p-8 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm relative overflow-hidden">
                    <div class="absolute top-0 left-0 h-1 bg-primary-500 transition-all duration-300" style="width: ${((currentIdx) / filtered.length) * 100}%"></div>
                    
                    <span class="text-xs font-bold tracking-widest uppercase text-primary-500">${correctItem.category}</span>
                    <h3 class="text-3xl font-black mt-2 mb-8">${correctItem.term}</h3>
                    
                    <div class="grid grid-cols-1 gap-4" id="options-container">
                        ${allOptions.map((opt, i) => `
                            <button class="quiz-option group text-left p-5 rounded-2xl border-2 border-slate-100 dark:border-slate-800 hover:border-primary-500 hover:bg-primary-50 dark:hover:bg-primary-900/10 transition-all duration-200 flex items-center space-x-4" data-opt="${opt}">
                                <span class="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center font-bold text-slate-500 group-hover:text-primary-600 group-hover:bg-white dark:group-hover:bg-slate-900 transition-all">${i + 1}</span>
                                <span class="flex-1 font-medium">${opt}</span>
                            </button>
                        `).join('')}
                    </div>
                </div>
                <p class="text-center text-xs text-slate-400">Använd siffrorna 1-4 på tangentbordet för att svara snabbt.</p>
            </div>
        `;

        // Update timer
        const timerEl = document.getElementById('quiz-timer');
        const timerInt = setInterval(() => {
            if (!document.getElementById('quiz-timer')) {
                clearInterval(timerInt);
                return;
            }
            const elapsed = Math.floor((Date.now() - startTime) / 1000);
            timerEl.textContent = formatTime(elapsed);
        }, 1000);

        const optionsContainer = document.getElementById('options-container');
        optionsContainer.querySelectorAll('.quiz-option').forEach(btn => {
            btn.addEventListener('click', () => {
                if (optionsContainer.classList.contains('answered')) return;
                
                optionsContainer.classList.add('answered');
                const selected = btn.dataset.opt;
                const isCorrect = selected === correctItem.definition;
                
                if (isCorrect) {
                    score++;
                    btn.classList.add('bg-emerald-50', 'dark:bg-emerald-900/20', 'border-emerald-500', 'text-emerald-700', 'dark:text-emerald-400');
                    if (score === filtered.length && filtered.length > 5) triggerConfetti();
                } else {
                    mistakes.push(correctItem);
                    btn.classList.add('bg-rose-50', 'dark:bg-rose-900/20', 'border-rose-500', 'text-rose-700', 'dark:text-rose-400');
                    // Show correct answer
                    optionsContainer.querySelectorAll('.quiz-option').forEach(b => {
                        if (b.dataset.opt === correctItem.definition) {
                            b.classList.add('bg-emerald-50', 'dark:bg-emerald-900/20', 'border-emerald-500', 'text-emerald-700', 'dark:text-emerald-400');
                        }
                    });
                }

                clearInterval(timerInt);
                setTimeout(() => {
                    currentIdx++;
                    renderQuestion();
                }, 1200);
            });
        });
    }

    function renderQuizResults(finalScore, total, mistakeList, timeTaken) {
        const isPerfect = finalScore === total;
        if (isPerfect) triggerConfetti();

        appContainer.innerHTML = `
            <div class="animate-in max-w-2xl mx-auto text-center py-8 space-y-8">
                <div class="space-y-4">
                    <div class="inline-flex items-center justify-center w-24 h-24 rounded-full ${isPerfect ? 'bg-emerald-500' : 'bg-primary-600'} text-white text-3xl font-black shadow-xl">
                        ${Math.round((finalScore / total) * 100)}%
                    </div>
                    <h2 class="text-4xl font-black">${isPerfect ? 'Fantastiskt!' : 'Bra jobbat!'}</h2>
                    <p class="text-xl text-slate-500">Du fick ${finalScore} av ${total} rätt på ${formatTime(timeTaken)}.</p>
                </div>

                ${mistakeList.length > 0 ? `
                    <div class="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 text-left">
                        <h3 class="font-bold text-rose-500 mb-4 flex items-center">
                            <svg class="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path></svg>
                            Ord att öva mer på:
                        </h3>
                        <div class="space-y-3">
                            ${mistakeList.map(m => `
                                <div class="flex justify-between items-center p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50">
                                    <span class="font-bold">${m.term}</span>
                                    <button class="text-xs text-primary-500 hover:underline mastered-toggle-btn" data-id="${m.id}">
                                        ${state.masteredIds.includes(m.id) ? '✓ Bemästrat' : 'Markera som lärd'}
                                    </button>
                                </div>
                            `).join('')}
                        </div>
                    </div>
                ` : ''}

                <div class="flex flex-col sm:flex-row gap-4 justify-center">
                    <button id="restart-quiz" class="btn-primary px-8 py-4 rounded-2xl font-bold flex-1">Försök igen</button>
                    ${mistakeList.length > 0 ? `
                        <button id="practice-mistakes" class="btn-secondary px-8 py-4 rounded-2xl font-bold flex-1">Öva på felen</button>
                    ` : ''}
                    <button id="go-home" class="btn-secondary px-8 py-4 rounded-2xl font-bold flex-1">Tillbaka hem</button>
                </div>
            </div>
        `;

        document.getElementById('restart-quiz').addEventListener('click', () => renderQuiz());
        document.getElementById('go-home').addEventListener('click', () => renderView('home'));
        if (document.getElementById('practice-mistakes')) {
            document.getElementById('practice-mistakes').addEventListener('click', () => renderQuiz(mistakeList));
        }

        // Add mastered toggle for mistake list
        document.querySelectorAll('.mastered-toggle-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const id = parseInt(btn.dataset.id);
                if (state.masteredIds.includes(id)) {
                    state.masteredIds = state.masteredIds.filter(mid => mid !== id);
                    btn.textContent = 'Markera som lärd';
                } else {
                    state.masteredIds.push(id);
                    btn.textContent = '✓ Bemästrat';
                }
                updateProgress();
            });
        });
    }

    renderQuestion();
}

// --- Mode 3: Matchning ---
function renderMatch() {
    const filtered = [...getFilteredVocabulary()].sort(() => Math.random() - 0.5).slice(0, 5);
    const terms = filtered.map(i => ({ id: i.id, text: i.term })).sort(() => Math.random() - 0.5);
    const definitions = filtered.map(i => ({ id: i.id, text: i.definition })).sort(() => Math.random() - 0.5);
    
    let selectedTermId = null;
    let selectedDefId = null;
    let matchesCount = 0;
    let seconds = 0;
    let timerInterval = null;

    function startTimer() {
        timerInterval = setInterval(() => {
            seconds++;
            const timerEl = document.getElementById('match-timer');
            if (timerEl) timerEl.textContent = formatTime(seconds);
        }, 1000);
    }

    function renderMatchGrid() {
        appContainer.innerHTML = `
            <div class="animate-in max-w-5xl mx-auto space-y-8">
                <div class="flex justify-between items-end">
                    <div class="text-left">
                        <h2 class="text-2xl font-bold">Matchning</h2>
                        <p class="text-slate-500 text-sm">Koppla ihop rätt term med rätt definition.</p>
                    </div>
                    <div class="bg-white dark:bg-slate-900 px-6 py-2 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
                        <span id="match-timer" class="text-2xl font-mono font-bold text-primary-500">0:00</span>
                    </div>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div class="space-y-3" id="terms-column">
                        <h3 class="font-bold uppercase text-[10px] tracking-[0.2em] text-slate-400 mb-4">Termer</h3>
                        ${terms.map(t => `
                            <button class="match-btn w-full text-left p-5 rounded-2xl bg-white dark:bg-slate-900 border-2 border-slate-100 dark:border-slate-800 hover:border-primary-500 transition-all card-hover font-bold" data-type="term" data-id="${t.id}" id="term-${t.id}">
                                ${t.text}
                            </button>
                        `).join('')}
                    </div>
                    <div class="space-y-3" id="defs-column">
                        <h3 class="font-bold uppercase text-[10px] tracking-[0.2em] text-slate-400 mb-4">Definitioner</h3>
                        ${definitions.map(d => `
                            <button class="match-btn w-full text-left p-5 rounded-2xl bg-white dark:bg-slate-900 border-2 border-slate-100 dark:border-slate-800 hover:border-primary-500 transition-all card-hover text-sm leading-relaxed" data-type="def" data-id="${d.id}" id="def-${d.id}">
                                ${d.text}
                            </button>
                        `).join('')}
                    </div>
                </div>
            </div>
        `;

        startTimer();

        const buttons = document.querySelectorAll('.match-btn');
        buttons.forEach(btn => {
            btn.addEventListener('click', () => {
                const type = btn.dataset.type;
                const id = parseInt(btn.dataset.id);

                if (type === 'term') {
                    if (selectedTermId === id) {
                        selectedTermId = null;
                        btn.classList.remove('border-primary-500', 'bg-primary-50', 'dark:bg-primary-900/10');
                    } else {
                        if (selectedTermId) {
                            document.getElementById(`term-${selectedTermId}`).classList.remove('border-primary-500', 'bg-primary-50', 'dark:bg-primary-900/10');
                        }
                        selectedTermId = id;
                        btn.classList.add('border-primary-500', 'bg-primary-50', 'dark:bg-primary-900/10');
                    }
                } else {
                    if (selectedDefId === id) {
                        selectedDefId = null;
                        btn.classList.remove('border-primary-500', 'bg-primary-50', 'dark:bg-primary-900/10');
                    } else {
                        if (selectedDefId) {
                            document.getElementById(`def-${selectedDefId}`).classList.remove('border-primary-500', 'bg-primary-50', 'dark:bg-primary-900/10');
                        }
                        selectedDefId = id;
                        btn.classList.add('border-primary-500', 'bg-primary-50', 'dark:bg-primary-900/10');
                    }
                }

                checkMatch();
            });
        });
    }

    function checkMatch() {
        if (selectedTermId && selectedDefId) {
            const termBtn = document.getElementById(`term-${selectedTermId}`);
            const defBtn = document.getElementById(`def-${selectedDefId}`);

            if (selectedTermId === selectedDefId) {
                // Correct Match
                termBtn.classList.replace('border-primary-500', 'border-emerald-500');
                termBtn.classList.replace('bg-primary-50', 'bg-emerald-50');
                termBtn.classList.add('dark:bg-emerald-900/20', 'text-emerald-600');
                
                defBtn.classList.replace('border-primary-500', 'border-emerald-500');
                defBtn.classList.replace('bg-primary-50', 'bg-emerald-50');
                defBtn.classList.add('dark:bg-emerald-900/20', 'text-emerald-600');
                
                setTimeout(() => {
                    termBtn.style.opacity = '0';
                    termBtn.style.pointerEvents = 'none';
                    defBtn.style.opacity = '0';
                    defBtn.style.pointerEvents = 'none';
                    matchesCount++;
                    if (matchesCount === 5) {
                        clearInterval(timerInterval);
                        renderMatchSuccess(seconds);
                    }
                }, 400);
            } else {
                // Wrong Match
                termBtn.classList.replace('border-primary-500', 'border-rose-500');
                termBtn.classList.add('animate-shake');
                defBtn.classList.replace('border-primary-500', 'border-rose-500');
                defBtn.classList.add('animate-shake');
                
                setTimeout(() => {
                    termBtn.classList.remove('border-rose-500', 'bg-primary-50', 'dark:bg-primary-900/10', 'animate-shake');
                    defBtn.classList.remove('border-rose-500', 'bg-primary-50', 'dark:bg-primary-900/10', 'animate-shake');
                }, 500);
            }
            selectedTermId = null;
            selectedDefId = null;
        }
    }

    function renderMatchSuccess(finalSeconds) {
        triggerConfetti();
        appContainer.innerHTML = `
            <div class="animate-in text-center py-12 space-y-8 max-w-md mx-auto">
                <div class="relative inline-block">
                    <div class="w-24 h-24 bg-emerald-500 rounded-3xl rotate-12 absolute inset-0 opacity-20 animate-pulse"></div>
                    <div class="w-24 h-24 bg-emerald-500 rounded-3xl flex items-center justify-center text-white relative z-10 shadow-xl">
                        <svg class="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M5 13l4 4L19 7"></path></svg>
                    </div>
                </div>
                
                <div class="space-y-2">
                    <h2 class="text-4xl font-black">Snyggt jobbat!</h2>
                    <p class="text-slate-500 text-lg">Du matchade alla ord på <span class="text-primary-600 font-bold">${formatTime(finalSeconds)}</span>.</p>
                </div>

                <div class="flex flex-col gap-3">
                    <button id="restart-match" class="btn-primary w-full py-4 rounded-2xl font-bold">Spela igen</button>
                    <button id="match-home" class="btn-secondary w-full py-4 rounded-2xl font-bold">Tillbaka till menyn</button>
                </div>
            </div>
        `;
        document.getElementById('restart-match').addEventListener('click', renderMatch);
        document.getElementById('match-home').addEventListener('click', () => renderView('home'));
    }

    renderMatchGrid();
}

// --- Mode 5: Skrivläge ---
function renderWrite(customList = null) {
    let currentIdx = 0;
    let score = 0;
    const mistakes = [];
    const filtered = customList || [...getFilteredVocabulary()].sort(() => Math.random() - 0.5);
    const startTime = Date.now();

    function renderStep() {
        if (currentIdx >= filtered.length) {
            renderWriteResults(score, filtered.length, mistakes);
            return;
        }

        const item = filtered[currentIdx];
        appContainer.innerHTML = `
            <div class="animate-in max-w-3xl mx-auto space-y-8 pb-20">
                <div class="flex justify-between items-center">
                    <div>
                        <h2 class="text-2xl font-bold">Skrivläge</h2>
                        <p class="text-slate-500">Skriv ordet eller uttrycket som beskrivs.</p>
                    </div>
                    <div class="text-sm font-medium px-3 py-1 bg-slate-200 dark:bg-slate-800 rounded-full">
                        ${currentIdx + 1} / ${filtered.length}
                    </div>
                </div>

                <div class="bg-white dark:bg-slate-900 p-8 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-6">
                    <div class="space-y-2">
                        <span class="text-xs font-bold tracking-widest uppercase text-primary-500">${item.category}</span>
                        <p class="text-2xl font-medium leading-relaxed">${item.definition}</p>
                    </div>

                    <div class="space-y-4">
                        <div class="relative">
                            <input type="text" id="write-input" autocomplete="off" autofocus
                                   placeholder="Skriv ditt svar här..."
                                   class="w-full p-5 text-xl font-bold rounded-2xl bg-slate-50 dark:bg-slate-800 border-2 border-slate-100 dark:border-slate-700 focus:border-primary-500 outline-none transition-all">
                            <div id="feedback-icon" class="absolute right-5 top-5 hidden"></div>
                        </div>
                        
                        <div id="ai-feedback" class="hidden p-4 rounded-xl text-sm font-medium animate-in"></div>

                        <button id="submit-answer" class="btn-primary w-full py-5 rounded-2xl font-bold text-lg">
                            Kontrollera svar
                        </button>
                    </div>
                </div>
            </div>
        `;

        const input = document.getElementById('write-input');
        const submitBtn = document.getElementById('submit-answer');
        const aiFeedback = document.getElementById('ai-feedback');
        const feedbackIcon = document.getElementById('feedback-icon');

        input.focus();

        function check() {
            if (submitBtn.disabled) return;
            
            const userVal = input.value.trim();
            if (!userVal) return;

            submitBtn.disabled = true;
            input.disabled = true;

            const similarity = getSimilarity(userVal, item.term);
            const isPerfect = similarity === 1.0;
            const isClose = similarity >= 0.8; // AI Threshold: 80% similarity

            if (isPerfect || isClose) {
                score++;
                input.classList.replace('border-slate-100', 'border-emerald-500');
                input.classList.replace('dark:border-slate-700', 'border-emerald-500');
                
                if (isPerfect) {
                    aiFeedback.innerHTML = '<span class="text-emerald-600 dark:text-emerald-400">✨ Perfekt! Helt rätt.</span>';
                } else {
                    aiFeedback.innerHTML = `<span class="text-emerald-600 dark:text-emerald-400">🤖 AI-kontroll: Rätt förstått! (Du skrev: "${userVal}", Rätt svar: "${item.term}")</span>`;
                }
                aiFeedback.classList.remove('hidden', 'bg-rose-50', 'dark:bg-rose-900/20');
                aiFeedback.classList.add('bg-emerald-50', 'dark:bg-emerald-900/20');
                
                if (score === filtered.length && filtered.length > 3) triggerConfetti();
            } else {
                mistakes.push(item);
                input.classList.replace('border-slate-100', 'border-rose-500');
                input.classList.replace('dark:border-slate-700', 'border-rose-500');
                
                aiFeedback.innerHTML = `<span class="text-rose-600 dark:text-rose-400">Tyvärr inte rätt. Rätt svar är: <strong class="text-lg block mt-1">${item.term}</strong></span>`;
                aiFeedback.classList.remove('hidden', 'bg-emerald-50', 'dark:bg-emerald-900/20');
                aiFeedback.classList.add('bg-rose-50', 'dark:bg-rose-900/20');
            }

            setTimeout(() => {
                currentIdx++;
                renderStep();
            }, isPerfect ? 1000 : 2500);
        }

        submitBtn.addEventListener('click', check);
        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') check();
        });
    }

    function renderWriteResults(finalScore, total, mistakeList) {
        const isPerfect = finalScore === total;
        if (isPerfect) triggerConfetti();

        appContainer.innerHTML = `
            <div class="animate-in max-w-2xl mx-auto text-center py-8 space-y-8">
                <div class="space-y-4">
                    <div class="inline-flex items-center justify-center w-24 h-24 rounded-full ${isPerfect ? 'bg-emerald-500' : 'bg-primary-600'} text-white text-3xl font-black shadow-xl">
                        ${Math.round((finalScore / total) * 100)}%
                    </div>
                    <h2 class="text-4xl font-black">Skrivläge klart!</h2>
                    <p class="text-xl text-slate-500">Du klarade ${finalScore} av ${total} ord.</p>
                </div>

                ${mistakeList.length > 0 ? `
                    <div class="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 text-left">
                        <h3 class="font-bold text-rose-500 mb-4 flex items-center">
                            <svg class="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path></svg>
                            Ord att öva mer på:
                        </h3>
                        <div class="space-y-3">
                            ${mistakeList.map(m => `
                                <div class="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 flex justify-between items-center">
                                    <span class="font-bold">${m.term}</span>
                                    <span class="text-xs text-slate-400">Svara med exakt text nästa gång</span>
                                </div>
                            `).join('')}
                        </div>
                    </div>
                ` : ''}

                <div class="flex flex-col sm:flex-row gap-4 justify-center">
                    <button id="restart-write" class="btn-primary px-8 py-4 rounded-2xl font-bold flex-1">Försök igen</button>
                    ${mistakeList.length > 0 ? `
                        <button id="practice-write-mistakes" class="btn-secondary px-8 py-4 rounded-2xl font-bold flex-1">Öva på felen</button>
                    ` : ''}
                    <button id="write-home" class="btn-secondary px-8 py-4 rounded-2xl font-bold flex-1">Tillbaka hem</button>
                </div>
            </div>
        `;

        document.getElementById('restart-write').addEventListener('click', () => renderWrite());
        document.getElementById('write-home').addEventListener('click', () => renderView('home'));
        if (document.getElementById('practice-write-mistakes')) {
            document.getElementById('practice-write-mistakes').addEventListener('click', () => renderWrite(mistakeList));
        }
    }

    renderStep();
}

// --- Mode 4: Ordbok ---
function renderDictionary() {
    let searchTerm = '';
    let currentCat = 'Alla';
    const categories = ['Alla', ...new Set(window.vocabularyData.map(item => item.category))];

    function renderList() {
        const filtered = window.vocabularyData.filter(item => {
            const matchesSearch = item.term.toLowerCase().includes(searchTerm.toLowerCase()) || 
                                 item.definition.toLowerCase().includes(searchTerm.toLowerCase());
            const matchesCat = currentCat === 'Alla' || item.category === currentCat;
            return matchesSearch && matchesCat;
        });

        appContainer.innerHTML = `
            <div class="animate-in space-y-8">
                <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <h2 class="text-2xl font-bold">Ordboken</h2>
                    <div class="relative w-full md:w-96">
                        <input type="text" id="search-input" placeholder="Sök på ord eller betydelse..." 
                               value="${searchTerm}"
                               class="w-full pl-10 pr-4 py-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 focus:ring-2 focus:ring-primary-500 outline-none transition-all">
                        <svg class="w-5 h-5 absolute left-3 top-3.5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path></svg>
                    </div>
                </div>

                <div class="flex flex-wrap gap-2">
                    ${categories.map(cat => `
                        <button class="cat-pill px-4 py-2 rounded-full text-sm font-medium transition-all ${currentCat === cat ? 'bg-primary-600 text-white shadow-lg shadow-primary-500/30' : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700'}" data-cat="${cat}">
                            ${cat}
                        </button>
                    `).join('')}
                </div>

                <div class="grid grid-cols-1 gap-4">
                    ${filtered.map(item => `
                        <div class="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-primary-500/50 transition-all group">
                            <div class="flex justify-between items-start mb-2">
                                <h3 class="text-xl font-bold group-hover:text-primary-600 transition-colors">${item.term}</h3>
                                <span class="text-[10px] font-black tracking-widest uppercase px-2 py-1 bg-slate-100 dark:bg-slate-800 rounded-md text-slate-500">${item.category}</span>
                            </div>
                            <p class="text-slate-600 dark:text-slate-400 leading-relaxed">${item.definition}</p>
                        </div>
                    `).join('')}
                    ${filtered.length === 0 ? '<div class="text-center py-12 text-slate-500">Inga ord hittades.</div>' : ''}
                </div>
            </div>
        `;

        // Event Listeners
        document.getElementById('search-input').addEventListener('input', (e) => {
            searchTerm = e.target.value;
            renderList();
            document.getElementById('search-input').focus();
        });

        document.querySelectorAll('.cat-pill').forEach(pill => {
            pill.addEventListener('click', () => {
                currentCat = pill.dataset.cat;
                renderList();
            });
        });
    }

    renderList();
}

// --- Start App ---
init();
