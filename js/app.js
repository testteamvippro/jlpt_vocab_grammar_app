import { vocabData, grammarData, kanjiData } from '../data/data.js';

const levels = ['n5', 'n4', 'n3', 'n2', 'n1'];
const progressStorageKey = 'jlptMasteryProgress.v1';
const statsStorageKey = 'jlptMasteryStats.v1';
const dailyGoalTarget = 20;
const reviewIntervals = {
    hard: 12 * 60 * 60 * 1000,
    learned: 36 * 60 * 60 * 1000
};

let currentMode = 'vocab';
let currentLevel = 'n5';
let currentView = 'cards';
let currentRoute = 'study';
let currentData = [];
let currentFiltered = [];
let activeStudySet = null;
let currentCardIndex = 0;
let isCardFlipped = false;
let progressState = loadJson(progressStorageKey, {});
let statsState = loadJson(statsStorageKey, { xp: 0, streak: 0, today: todayKey(), dailyCount: 0 });
let currentExam = null;
let reviewFilter = 'all';
let aiMessages = [];

const els = {
    navStudy: byId('navStudy'),
    navDecks: byId('navDecks'),
    navReview: byId('navReview'),
    navExam: byId('navExam'),
    navKanji: byId('navKanji'),
    navAi: byId('navAi'),
    coursePanel: byId('coursePanel'),
    btnVocab: byId('btnVocab'),
    btnGrammar: byId('btnGrammar'),
    btnFlashcards: byId('btnFlashcards'),
    btnListView: byId('btnListView'),
    btnDailyMix: byId('btnDailyMix'),
    cardViewBtn: byId('cardViewBtn'),
    tableViewBtn: byId('tableViewBtn'),
    levelChips: byId('levelChips'),
    searchInput: byId('searchInput'),
    searchClear: byId('searchClear'),
    itemCount: byId('itemCount'),
    dailyGoal: byId('dailyGoal'),
    streakCount: byId('streakCount'),
    xpCount: byId('xpCount'),
    dueCount: byId('dueCount'),
    learnedCount: byId('learnedCount'),
    resultMeta: byId('resultMeta'),
    activeLevelLabel: byId('activeLevelLabel'),
    courseTitle: byId('courseTitle'),
    levelHint: byId('levelHint'),
    progressFill: byId('progressFill'),
    previewTerm: byId('previewTerm'),
    previewReading: byId('previewReading'),
    surfaceTitle: byId('surfaceTitle'),
    deckPanel: byId('deckPanel'),
    studyCard: byId('studyCard'),
    cardCounter: byId('cardCounter'),
    cardTerm: byId('cardTerm'),
    cardReading: byId('cardReading'),
    cardMeaning: byId('cardMeaning'),
    cardExample: byId('cardExample'),
    prevCard: byId('prevCard'),
    nextCard: byId('nextCard'),
    flipCard: byId('flipCard'),
    markHard: byId('markHard'),
    shuffleDeck: byId('shuffleDeck'),
    speakCard: byId('speakCard'),
    markKnown: byId('markKnown'),
    cardLearned: byId('cardLearned'),
    cardNote: byId('cardNote'),
    tableWrapper: byId('tableWrapper'),
    tableHeader: byId('tableHeader'),
    appBody: byId('appBody'),
    emptyState: byId('emptyState'),
    reviewPanel: byId('reviewPanel'),
    reviewList: byId('reviewList'),
    examPanel: byId('examPanel'),
    examTitle: byId('examTitle'),
    examIntro: byId('examIntro'),
    startExam: byId('startExam'),
    examBody: byId('examBody'),
    kanjiPanel: byId('kanjiPanel'),
    kanjiGrid: byId('kanjiGrid'),
    aiPanel: byId('aiPanel'),
    aiMessages: byId('aiMessages'),
    aiQuickPrompts: byId('aiQuickPrompts'),
    aiForm: byId('aiForm'),
    aiInput: byId('aiInput')
};

els.navStudy.addEventListener('click', () => showStudyRoute());
els.navDecks.addEventListener('click', () => {
    showStudyRoute();
    setView('table');
    setActiveNav('navDecks');
});
els.navReview.addEventListener('click', showReviewRoute);
els.navExam.addEventListener('click', showExamRoute);
els.navKanji.addEventListener('click', showKanjiRoute);
els.navAi.addEventListener('click', showAiRoute);
els.btnVocab.addEventListener('click', () => switchMode('vocab'));
els.btnGrammar.addEventListener('click', () => switchMode('grammar'));
els.btnFlashcards.addEventListener('click', () => setView('cards'));
els.btnListView.addEventListener('click', () => setView('table'));
els.btnDailyMix.addEventListener('click', startDailyMix);
els.cardViewBtn.addEventListener('click', () => setView('cards'));
els.tableViewBtn.addEventListener('click', () => setView('table'));
els.prevCard.addEventListener('click', () => moveCard(-1));
els.nextCard.addEventListener('click', () => moveCard(1));
els.flipCard.addEventListener('click', flipCurrentCard);
els.markHard.addEventListener('click', () => markCurrentCard('hard'));
els.shuffleDeck.addEventListener('click', shuffleCurrentDeck);
els.speakCard.addEventListener('click', speakCurrentCard);
els.markKnown.addEventListener('click', () => markCurrentCard('known'));
els.cardLearned.addEventListener('change', () => updateCurrentProgress({ learned: els.cardLearned.checked, reviewedAt: Date.now() }, { countXp: els.cardLearned.checked }));
els.cardNote.addEventListener('input', () => updateCurrentProgress({ note: els.cardNote.value }));
els.startExam.addEventListener('click', startExam);

els.levelChips.addEventListener('click', (event) => {
    const button = event.target.closest('[data-level]');
    if (!button) return;
    currentLevel = button.dataset.level;
    renderLevelChips();
    if (currentRoute === 'review') renderReviewPage();
    else if (currentRoute === 'exam') renderExamSetup();
    else if (currentRoute === 'kanji') renderKanjiPage();
    else if (currentRoute === 'ai') renderAiPanel(false);
    else loadLevel();
});

els.searchInput.addEventListener('input', () => {
    els.searchClear.hidden = !els.searchInput.value;
    filterAndRender();
});

els.searchClear.addEventListener('click', () => {
    els.searchInput.value = '';
    els.searchClear.hidden = true;
    activeStudySet = null;
    filterAndRender();
    els.searchInput.focus();
});

els.appBody.addEventListener('change', (event) => {
    const checkbox = event.target.closest('[data-learned]');
    if (!checkbox) return;
    const wasLearned = Boolean(getProgress(checkbox.dataset.key).learned);
    setProgress(checkbox.dataset.key, { learned: checkbox.checked, reviewedAt: Date.now() });
    if (checkbox.checked && !wasLearned) bumpStats();
    renderStats();
    renderMeta();
    renderCard();
});

els.reviewPanel.addEventListener('click', (event) => {
    const filter = event.target.closest('[data-filter]');
    if (filter) {
        reviewFilter = filter.dataset.filter;
        renderReviewPage();
        return;
    }
    const action = event.target.closest('[data-review-action]');
    if (!action) return;
    const progress = getProgress(action.dataset.key);
    if (action.dataset.reviewAction === 'hard') {
        setProgress(action.dataset.key, { learned: true, hard: true, reviewedAt: Date.now(), wrong: (progress.wrong || 0) + 1 });
    }
    if (action.dataset.reviewAction === 'reviewed') {
        setProgress(action.dataset.key, { learned: true, hard: false, reviewedAt: Date.now(), correct: (progress.correct || 0) + 1 });
        bumpStats(5);
    }
    renderReviewPage();
    renderStats();
});

els.examBody.addEventListener('click', (event) => {
    const option = event.target.closest('[data-exam-option]');
    if (option) return answerExamQuestion(Number(option.dataset.examOption));
    const action = event.target.closest('[data-exam-action]');
    if (!action) return;
    if (action.dataset.examAction === 'next') moveExam();
    if (action.dataset.examAction === 'restart') startExam();
});

els.aiQuickPrompts.addEventListener('click', (event) => {
    const button = event.target.closest('[data-prompt]');
    if (button) submitAiMessage(button.dataset.prompt);
});

els.aiForm.addEventListener('submit', (event) => {
    event.preventDefault();
    submitAiMessage(els.aiInput.value);
});

document.addEventListener('keydown', (event) => {
    if (currentRoute !== 'study' || currentView !== 'cards' || isTyping(event.target)) return;
    if (event.key === 'ArrowLeft') moveCard(-1);
    if (event.key === 'ArrowRight') moveCard(1);
    if (event.key === ' ') {
        event.preventDefault();
        flipCurrentCard();
    }
    if (event.key.toLowerCase() === 'k') markCurrentCard('known');
    if (event.key.toLowerCase() === 'h') markCurrentCard('hard');
});

function switchMode(mode) {
    currentMode = mode;
    activeStudySet = null;
    els.btnVocab.classList.toggle('active', mode === 'vocab');
    els.btnGrammar.classList.toggle('active', mode === 'grammar');
    showStudyRoute(false);
    loadLevel();
}

function showStudyRoute(updateNav = true) {
    currentRoute = 'study';
    document.body.dataset.route = 'study';
    if (updateNav) setActiveNav('navStudy');
    if (currentData !== getData(currentMode, currentLevel)) {
        loadLevel();
    }
    showOnly();
    els.coursePanel.hidden = false;
    setView(currentView);
}

function showReviewRoute() {
    currentRoute = 'review';
    document.body.dataset.route = 'review';
    setActiveNav('navReview');
    showOnly('reviewPanel');
    els.coursePanel.hidden = false;
    renderReviewPage();
}

function showExamRoute() {
    currentRoute = 'exam';
    document.body.dataset.route = 'exam';
    setActiveNav('navExam');
    showOnly('examPanel');
    els.coursePanel.hidden = false;
    renderExamSetup();
}

function showKanjiRoute() {
    currentRoute = 'kanji';
    document.body.dataset.route = 'kanji';
    setActiveNav('navKanji');
    showOnly('kanjiPanel');
    els.coursePanel.hidden = false;
    renderKanjiPage();
}

function showAiRoute() {
    currentRoute = 'ai';
    document.body.dataset.route = 'ai';
    setActiveNav('navAi');
    showOnly('aiPanel');
    els.coursePanel.hidden = false;
    renderAiPanel();
}

function showOnly(panelName) {
    ['deckPanel', 'reviewPanel', 'examPanel', 'kanjiPanel', 'aiPanel', 'tableWrapper', 'emptyState'].forEach((name) => {
        els[name].hidden = name !== panelName;
    });
}

function setActiveNav(activeName) {
    ['navStudy', 'navDecks', 'navReview', 'navExam', 'navKanji', 'navAi'].forEach((name) => {
        els[name].classList.toggle('active', name === activeName);
    });
}

function setView(view) {
    currentView = view;
    els.cardViewBtn.classList.toggle('active', view === 'cards');
    els.tableViewBtn.classList.toggle('active', view === 'table');
    showOnly(view === 'cards' ? 'deckPanel' : 'tableWrapper');
    els.surfaceTitle.textContent = view === 'cards' ? 'Flashcard' : 'Danh sách tra cứu';
    renderEmptyState();
}

function loadLevel() {
    currentData = getData(currentMode, currentLevel);
    activeStudySet = null;
    currentCardIndex = 0;
    filterAndRender();
    renderLevelChips();
    renderHero();
    renderStats();
}

function filterAndRender() {
    const query = normalize(els.searchInput.value);
    const source = activeStudySet || currentData;
    currentFiltered = source.filter((item) => normalize(getSearchText(item)).includes(query));
    currentCardIndex = Math.min(currentCardIndex, Math.max(currentFiltered.length - 1, 0));
    renderTable();
    renderCard();
    renderMeta();
    renderEmptyState();
}

function renderLevelChips() {
    els.levelChips.innerHTML = levels.map((level) => {
        const total = vocabData[level].length + grammarData[level].length + kanjiData[level].length;
        return `
            <button class="level-chip${level === currentLevel ? ' active' : ''}" type="button" data-level="${level}">
                <strong>${formatLevel(level)}</strong>
                <span>${total} mục</span>
            </button>
        `;
    }).join('');
}

function renderHero() {
    const sample = currentFiltered[0] || currentData[0];
    const levelName = formatLevel(currentLevel);
    els.activeLevelLabel.textContent = levelName;
    els.courseTitle.textContent = `${currentMode === 'vocab' ? 'Flashcard' : 'Ngữ pháp'} ${levelName}`;
    els.levelHint.textContent = currentMode === 'vocab'
        ? `Học ${currentData.length} từ vựng, ${grammarData[currentLevel].length} mẫu ngữ pháp và ${kanjiData[currentLevel].length} kanji.`
        : `Ôn ${currentData.length} mẫu ngữ pháp quan trọng cho ${levelName}.`;
    els.previewTerm.textContent = sample ? getFront(sample) : '日本語';
    els.previewReading.textContent = sample ? getReading(sample) : 'にほんご';
}

function renderMeta() {
    const learned = currentData.filter((item) => getProgress(getItemKey(item)).learned).length;
    const due = getDueEntries().filter((entry) => entry.mode === currentMode && entry.level === currentLevel).length;
    const percent = currentData.length ? Math.round((learned / currentData.length) * 100) : 0;
    els.itemCount.textContent = `${currentFiltered.length} ${currentMode === 'vocab' ? 'từ' : 'mẫu'}`;
    els.resultMeta.textContent = `${formatLevel(currentLevel)} có ${currentData.length} mục. Đã học ${learned}/${currentData.length}. Cần ôn ${due}.`;
    els.progressFill.style.width = `${percent}%`;
}

function renderCard() {
    const item = currentFiltered[currentCardIndex] || currentFiltered[0];
    if (!item) {
        els.cardCounter.textContent = '0 / 0';
        els.cardTerm.textContent = 'Không có dữ liệu';
        els.cardReading.textContent = '';
        els.cardMeaning.textContent = 'Thử đổi từ khóa hoặc cấp JLPT.';
        els.cardExample.textContent = '';
        return;
    }
    currentCardIndex = Math.min(currentCardIndex, currentFiltered.length - 1);
    const key = getItemKey(item);
    const progress = getProgress(key);
    els.studyCard.classList.toggle('is-flipped', isCardFlipped);
    els.studyCard.classList.toggle('is-hard', Boolean(progress.hard));
    els.cardCounter.textContent = `${currentCardIndex + 1} / ${currentFiltered.length}`;
    els.cardTerm.textContent = getFront(item);
    els.cardReading.textContent = getReading(item);
    els.cardMeaning.textContent = getMeaning(item);
    els.cardExample.textContent = getExample(item);
    els.cardLearned.checked = Boolean(progress.learned);
    els.cardNote.value = progress.note || '';
    els.markHard.classList.toggle('active', Boolean(progress.hard));
}

function renderTable() {
    const columns = currentMode === 'vocab'
        ? ['#', 'Từ', 'Cách đọc', 'Nghĩa / English', 'English', 'Đã học']
        : ['#', 'Cấu trúc', 'Cách dùng', 'Ví dụ', 'Đã học'];
    els.tableHeader.innerHTML = `<tr>${columns.map((column) => `<th>${column}</th>`).join('')}</tr>`;
    els.appBody.innerHTML = currentFiltered.map((item, index) => {
        const key = getItemKey(item);
        const checked = getProgress(key).learned ? 'checked' : '';
        if (currentMode === 'vocab') {
            return `
                <tr>
                    <td data-label="#">${index + 1}</td>
                    <td data-label="Từ" class="cell-term">${escapeHtml(item.term)}</td>
                    <td data-label="Cách đọc"><span class="cell-reading">${escapeHtml(item.reading)}</span><small>${escapeHtml(item.romaji)}</small></td>
                    <td data-label="Nghĩa / English" class="cell-strong">${escapeHtml(item.vi)}</td>
                    <td data-label="English">${escapeHtml(item.en)}</td>
                    <td data-label="Đã học"><input type="checkbox" data-learned data-key="${escapeHtml(key)}" ${checked}></td>
                </tr>
            `;
        }
        return `
            <tr>
                <td data-label="#">${index + 1}</td>
                <td data-label="Cấu trúc" class="cell-strong">${escapeHtml(item.structure)}</td>
                <td data-label="Cách dùng">${escapeHtml(item.usage)}<small>${escapeHtml(item.vi)}</small></td>
                <td data-label="Ví dụ"><span class="cell-jp">${escapeHtml(item.example)}</span><small>${escapeHtml(item.translation)}</small></td>
                <td data-label="Đã học"><input type="checkbox" data-learned data-key="${escapeHtml(key)}" ${checked}></td>
            </tr>
        `;
    }).join('');
}

function renderEmptyState() {
    const isStudyTable = currentRoute === 'study' && currentView === 'table';
    const isEmpty = isStudyTable && currentFiltered.length === 0;
    els.tableWrapper.hidden = !isStudyTable || isEmpty;
    els.emptyState.hidden = !isEmpty;
}

function moveCard(direction) {
    if (!currentFiltered.length) return;
    currentCardIndex = (currentCardIndex + direction + currentFiltered.length) % currentFiltered.length;
    isCardFlipped = false;
    renderCard();
}

function flipCurrentCard() {
    isCardFlipped = !isCardFlipped;
    els.studyCard.classList.toggle('is-flipped', isCardFlipped);
}

function updateCurrentProgress(value, options = {}) {
    const item = currentFiltered[currentCardIndex];
    if (!item) return;
    const key = getItemKey(item);
    const wasLearned = Boolean(getProgress(key).learned);
    setProgress(key, value);
    if (options.countXp && value.learned && !wasLearned) bumpStats();
    renderTable();
    renderMeta();
    renderStats();
    renderCard();
}

function markCurrentCard(type) {
    const item = currentFiltered[currentCardIndex];
    if (!item) return;
    const key = getItemKey(item);
    const progress = getProgress(key);
    if (type === 'hard') {
        updateCurrentProgress({
            learned: true,
            hard: !progress.hard,
            reviewedAt: Date.now(),
            wrong: (progress.wrong || 0) + (progress.hard ? 0 : 1)
        }, { countXp: !progress.learned });
        return;
    }
    updateCurrentProgress({
        learned: true,
        hard: false,
        reviewedAt: Date.now(),
        correct: (progress.correct || 0) + 1
    }, { countXp: true });
    moveCard(1);
}

function shuffleCurrentDeck() {
    activeStudySet = shuffle(currentFiltered.length ? currentFiltered : currentData);
    currentCardIndex = 0;
    isCardFlipped = false;
    filterAndRender();
}

function startDailyMix() {
    showStudyRoute();
    setView('cards');
    const due = getDueEntries()
        .filter((entry) => entry.level === currentLevel && entry.mode === currentMode)
        .map((entry) => entry.item);
    const fresh = currentData.filter((item) => !getProgress(getItemKey(item)).learned);
    activeStudySet = dedupeItems([...due, ...fresh, ...currentData]).slice(0, dailyGoalTarget);
    currentCardIndex = 0;
    isCardFlipped = false;
    filterAndRender();
    els.resultMeta.textContent = `Phiên luyện ${activeStudySet.length} mục cho ${formatLevel(currentLevel)}.`;
}

function speakCurrentCard() {
    const item = currentFiltered[currentCardIndex];
    if (!item || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(`${getFront(item)}。${getReading(item)}`);
    utterance.lang = 'ja-JP';
    utterance.rate = 0.82;
    window.speechSynthesis.speak(utterance);
}

function renderReviewPage() {
    const items = collectReviewItems().filter((item) => {
        if (reviewFilter === 'all') return true;
        if (reviewFilter === 'due') return isDue(item.progress);
        if (reviewFilter === 'hard') return item.progress.hard;
        return item.mode === reviewFilter;
    });
    document.querySelectorAll('.review-filter').forEach((button) => button.classList.toggle('active', button.dataset.filter === reviewFilter));
    els.surfaceTitle.textContent = 'Ôn tập';
    els.itemCount.textContent = `${items.length} mục`;
    els.courseTitle.textContent = `${formatLevel(currentLevel)} Review`;
    els.levelHint.textContent = 'Xem lại mục đã học, mục khó và mục đến hạn trong cấp đang chọn.';
    els.progressFill.style.width = items.length ? '100%' : '0%';
    els.reviewList.innerHTML = items.length ? items.map((entry) => `
        <article class="review-item">
            <div>
                <span class="review-tag">${entry.mode === 'vocab' ? 'Từ vựng' : 'Ngữ pháp'} · ${formatLevel(entry.level)}</span>
                <h4>${escapeHtml(getFront(entry.item))}</h4>
                <p>${escapeHtml(getReading(entry.item))}</p>
                <span>${escapeHtml(getMeaning(entry.item))}</span>
                <small>${entry.progress.hard ? 'Đang đánh dấu khó' : isDue(entry.progress) ? 'Đến hạn ôn lại' : 'Đã ổn'}</small>
            </div>
            <div class="review-actions">
                <button class="soft-action" type="button" data-review-action="hard" data-key="${escapeHtml(entry.key)}">Khó</button>
                <button class="reviewed-action" type="button" data-review-action="reviewed" data-key="${escapeHtml(entry.key)}">Đã ôn</button>
            </div>
        </article>
    `).join('') : '<div class="review-empty"><strong>Chưa có mục ôn tập</strong><span>Đánh dấu đã học ở flashcard hoặc bảng để đưa vào đây.</span></div>';
}

function collectReviewItems() {
    return [currentLevel].flatMap((level) => ['vocab', 'grammar'].flatMap((mode) => {
        return getData(mode, level).map((item) => {
            const key = getItemKey(item, mode, level);
            return { item, key, mode, level, progress: getProgress(key) };
        }).filter((entry) => entry.progress.learned);
    }));
}

function renderExamSetup() {
    currentExam = null;
    els.surfaceTitle.textContent = 'Thi thử';
    els.examTitle.textContent = `${formatLevel(currentLevel)} Practice Exam`;
    els.examIntro.textContent = 'Bài thi nhanh gồm câu hỏi nghĩa từ, cách đọc và ngữ pháp.';
    els.examBody.innerHTML = '';
    els.courseTitle.textContent = `${formatLevel(currentLevel)} Practice`;
    els.levelHint.textContent = 'Làm 10 câu ngắn để kiểm tra phản xạ.';
    els.itemCount.textContent = '10 câu';
    els.progressFill.style.width = '0%';
}

function startExam() {
    const vocab = shuffle(vocabData[currentLevel]).slice(0, 6);
    const grammar = shuffle(grammarData[currentLevel]).slice(0, 4);
    const questions = [
        ...vocab.map((item) => buildQuestion(`Nghĩa của "${item.term}" là gì?`, item.reading, item.vi, vocabData[currentLevel].map((entry) => entry.vi))),
        ...grammar.map((item) => buildQuestion(`Mẫu nào phù hợp với ví dụ: ${item.example}`, item.translation, item.structure, grammarData[currentLevel].map((entry) => entry.structure)))
    ].slice(0, 10);
    currentExam = { index: 0, answers: Array(questions.length).fill(null), questions };
    renderExamQuestion();
}

function buildQuestion(prompt, helper, correct, candidates) {
    const options = shuffle([correct, ...shuffle([...new Set(candidates.filter((item) => item !== correct))]).slice(0, 3)]);
    return { prompt, helper, options, answer: options.indexOf(correct) };
}

function renderExamQuestion() {
    const question = currentExam.questions[currentExam.index];
    const selected = currentExam.answers[currentExam.index];
    const answered = selected !== null;
    els.progressFill.style.width = `${Math.round((currentExam.index / currentExam.questions.length) * 100)}%`;
    els.examBody.innerHTML = `
        <article class="exam-question">
            <div class="exam-progress-line">
                <span>Câu ${currentExam.index + 1}/${currentExam.questions.length}</span>
                <strong>${getExamScore()}/${currentExam.questions.length}</strong>
            </div>
            <h4>${escapeHtml(question.prompt)}</h4>
            <p>${escapeHtml(question.helper)}</p>
            <div class="exam-options">
                ${question.options.map((option, index) => `
                    <button class="exam-option${answered && index === question.answer ? ' is-correct' : ''}${answered && index === selected && index !== question.answer ? ' is-wrong' : ''}" type="button" data-exam-option="${index}" ${answered ? 'disabled' : ''}>${escapeHtml(option)}</button>
                `).join('')}
            </div>
            <div class="exam-footer">
                <span>${answered ? (selected === question.answer ? '+10 XP' : `Đáp án đúng: ${escapeHtml(question.options[question.answer])}`) : 'Chọn một đáp án.'}</span>
                <button class="primary-action" type="button" data-exam-action="next" ${answered ? '' : 'disabled'}>${currentExam.index === currentExam.questions.length - 1 ? 'Xem kết quả' : 'Câu tiếp'}</button>
            </div>
        </article>
    `;
}

function answerExamQuestion(optionIndex) {
    currentExam.answers[currentExam.index] = optionIndex;
    renderExamQuestion();
}

function moveExam() {
    if (currentExam.index < currentExam.questions.length - 1) {
        currentExam.index += 1;
        renderExamQuestion();
        return;
    }
    const score = getExamScore();
    statsState.xp += score * 10;
    saveJson(statsStorageKey, statsState);
    renderStats();
    els.progressFill.style.width = '100%';
    els.examBody.innerHTML = `
        <div class="exam-result">
            <span class="review-tag">Kết quả</span>
            <strong>${score}/${currentExam.questions.length}</strong>
            <p>${score >= 8 ? 'Rất ổn. Cấp này đang chắc dần.' : score >= 6 ? 'Khá tốt. Ôn lại vài mục sai là lên nhanh.' : 'Chưa sao. Kết quả này cho bạn biết nên ôn phần nào trước.'}</p>
            <button class="primary-action" type="button" data-exam-action="restart">Làm lại đề khác</button>
        </div>
    `;
}

function getExamScore() {
    return currentExam.answers.reduce((sum, answer, index) => sum + (answer === currentExam.questions[index].answer ? 1 : 0), 0);
}

function renderKanjiPage() {
    const items = kanjiData[currentLevel] || [];
    els.surfaceTitle.textContent = 'Kanji';
    els.courseTitle.textContent = `${formatLevel(currentLevel)} Kanji`;
    els.levelHint.textContent = `${items.length} kanji nền tảng với âm đọc và ví dụ.`;
    els.itemCount.textContent = `${items.length} chữ`;
    els.progressFill.style.width = items.length ? '100%' : '0%';
    els.kanjiGrid.innerHTML = items.map((item) => `
        <article class="kanji-card">
            <strong>${escapeHtml(item.kanji)}</strong>
            <div>
                <span>On: ${escapeHtml(item.onyomi || '-')}</span>
                <span>Kun: ${escapeHtml(item.kunyomi || '-')}</span>
                <p>${escapeHtml(item.vi)}</p>
                <em>${escapeHtml(item.words)}</em>
            </div>
        </article>
    `).join('');
}

function renderAiPanel(keep = true) {
    els.surfaceTitle.textContent = 'AI Tutor';
    els.courseTitle.textContent = `${formatLevel(currentLevel)} AI Tutor`;
    els.levelHint.textContent = 'Tutor trả lời bằng dữ liệu nội bộ của app.';
    els.itemCount.textContent = `${vocabData[currentLevel].length + grammarData[currentLevel].length} mục`;
    els.progressFill.style.width = '100%';
    if (!keep) aiMessages = [];
    if (!aiMessages.length) aiMessages.push({ role: 'assistant', text: `Mình đang ở ngữ cảnh ${formatLevel(currentLevel)}. Bạn có thể hỏi nghĩa từ, quiz nhanh hoặc xin kế hoạch ôn.` });
    renderAiMessages();
}

function submitAiMessage(rawPrompt) {
    const prompt = String(rawPrompt || '').trim();
    if (!prompt) return;
    aiMessages.push({ role: 'user', text: prompt });
    aiMessages.push({ role: 'assistant', text: generateAiReply(prompt) });
    els.aiInput.value = '';
    renderAiMessages();
}

function generateAiReply(prompt) {
    const normalized = normalize(prompt);
    const vocabMatch = levels.flatMap((level) => vocabData[level]).find((item) => normalize(`${item.term} ${item.reading} ${item.romaji} ${item.vi} ${item.en}`).includes(normalized));
    if (vocabMatch && normalized.length > 1) return `${vocabMatch.term} (${vocabMatch.reading}, ${vocabMatch.romaji}) nghĩa là "${vocabMatch.vi}". Ví dụ: ${vocabMatch.example}`;
    if (normalized.includes('quiz')) return shuffle(vocabData[currentLevel]).slice(0, 3).map((item, index) => `${index + 1}. ${item.term} (${item.reading}) nghĩa là gì?`).join('\n');
    if (normalized.includes('ngữ pháp') || normalized.includes('grammar') || normalized.includes('giải thích')) {
        const item = shuffle(grammarData[currentLevel])[0];
        return `${item.structure}: ${item.usage} Nghĩa: ${item.vi}. Ví dụ: ${item.example} - ${item.translation}`;
    }
    return `Kế hoạch 10 phút cho ${formatLevel(currentLevel)}:\n1. Học 8 flashcard mới.\n2. Lật thẻ và đọc to ví dụ.\n3. Đánh dấu mục đã nhớ.\n4. Làm quiz 3 câu.\n5. Xem Kanji để nối mặt chữ với từ vựng.`;
}

function renderAiMessages() {
    els.aiMessages.innerHTML = aiMessages.map((message) => `
        <article class="ai-message ${message.role}">
            <span>${message.role === 'user' ? 'Bạn' : 'AI Tutor'}</span>
            <p>${escapeHtml(message.text)}</p>
        </article>
    `).join('');
    els.aiMessages.scrollTop = els.aiMessages.scrollHeight;
}

function getData(mode, level) {
    return mode === 'vocab' ? vocabData[level] : grammarData[level];
}

function getItemKey(item, mode = currentMode, level = currentLevel) {
    return `${mode}.${level}.${getFront(item)}`;
}

function getProgress(key) {
    return progressState[key] || {};
}

function setProgress(key, value) {
    progressState[key] = { ...getProgress(key), ...value };
    saveJson(progressStorageKey, progressState);
}

function bumpStats(points = 10) {
    if (statsState.today !== todayKey()) {
        statsState.today = todayKey();
        statsState.dailyCount = 0;
        statsState.streak += 1;
    }
    statsState.dailyCount = Math.min(dailyGoalTarget, statsState.dailyCount + 1);
    statsState.xp += points;
    saveJson(statsStorageKey, statsState);
}

function renderStats() {
    const learnedTotal = Object.values(progressState).filter((item) => item.learned).length;
    const dueTotal = getDueEntries().length;
    els.dailyGoal.textContent = `${statsState.dailyCount || 0}/${dailyGoalTarget}`;
    els.streakCount.textContent = statsState.streak || 0;
    els.xpCount.textContent = statsState.xp || 0;
    els.dueCount.textContent = dueTotal;
    els.learnedCount.textContent = learnedTotal;
}

function getDueEntries() {
    return levels.flatMap((level) => ['vocab', 'grammar'].flatMap((mode) => {
        return getData(mode, level).map((item) => {
            const key = getItemKey(item, mode, level);
            const progress = getProgress(key);
            return { item, key, mode, level, progress };
        }).filter((entry) => entry.progress.learned && isDue(entry.progress));
    }));
}

function isDue(progress) {
    if (!progress.learned || !progress.reviewedAt) return false;
    const interval = progress.hard ? reviewIntervals.hard : reviewIntervals.learned;
    return Date.now() - progress.reviewedAt >= interval;
}

function isTyping(target) {
    return ['INPUT', 'TEXTAREA', 'SELECT'].includes(target?.tagName);
}

function getFront(item) {
    return item.term || item.structure;
}

function getReading(item) {
    return item.reading || item.usage || '';
}

function getMeaning(item) {
    return item.vi || item.translation || '';
}

function getExample(item) {
    return item.example ? `${item.example}${item.translation ? ` - ${item.translation}` : ''}` : 'Nhấn lật thẻ để kiểm tra nghĩa.';
}

function getSearchText(item) {
    return Object.values(item).join(' ');
}

function formatLevel(level) {
    return `JLPT ${level.toUpperCase()}`;
}

function byId(id) {
    return document.getElementById(id);
}

function normalize(value) {
    return String(value || '').toLowerCase().normalize('NFKC').trim();
}

function escapeHtml(value) {
    return String(value ?? '')
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#039;');
}

function shuffle(items) {
    return [...items].sort(() => Math.random() - 0.5);
}

function dedupeItems(items) {
    const seen = new Set();
    return shuffle(items).filter((item) => {
        const key = getItemKey(item);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
    });
}

function todayKey() {
    return new Date().toISOString().slice(0, 10);
}

function loadJson(key, fallback) {
    try {
        return JSON.parse(localStorage.getItem(key)) || fallback;
    } catch {
        return fallback;
    }
}

function saveJson(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
}

loadLevel();
