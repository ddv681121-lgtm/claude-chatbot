const STORAGE_KEY = 'chatbot-settings-v1';
const HISTORY_KEY = 'chatbot-history-v1';

const defaultSettings = {
    apiKey: '',
    model: 'claude-sonnet-4-6',
    systemPrompt: 'Ты дружелюбный помощник предпринимателя. Отвечай кратко, ясно и по делу. Используй русский язык по умолчанию.'
};

let settings = loadSettings();
let history = [];
let isStreaming = false;

const $ = (id) => document.getElementById(id);
const messagesEl = $('messages');
const inputEl = $('input');
const sendBtn = $('sendBtn');
const composerEl = $('composer');

function loadSettings() {
    try {
        const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
        return { ...defaultSettings, ...stored };
    } catch {
        return { ...defaultSettings };
    }
}

function saveSettings() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
}

function autosize() {
    inputEl.style.height = 'auto';
    inputEl.style.height = Math.min(inputEl.scrollHeight, 200) + 'px';
    sendBtn.disabled = !inputEl.value.trim() || isStreaming;
}

function escapeHtml(s) {
    return s.replace(/[&<>"']/g, (c) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[c]);
}

function renderMarkdown(text) {
    let html = escapeHtml(text);
    html = html.replace(/```(\w*)\n([\s\S]*?)```/g, (_, lang, code) =>
        `<pre><code>${code.trim()}</code></pre>`);
    html = html.replace(/`([^`\n]+)`/g, '<code>$1</code>');
    html = html.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
        '<a href="$2" target="_blank" rel="noopener">$1</a>');

    const lines = html.split('\n');
    let out = '';
    let inList = null;
    for (const line of lines) {
        const ulMatch = line.match(/^[-*]\s+(.+)$/);
        const olMatch = line.match(/^\d+\.\s+(.+)$/);
        if (ulMatch) {
            if (inList !== 'ul') { if (inList) out += `</${inList}>`; out += '<ul>'; inList = 'ul'; }
            out += `<li>${ulMatch[1]}</li>`;
        } else if (olMatch) {
            if (inList !== 'ol') { if (inList) out += `</${inList}>`; out += '<ol>'; inList = 'ol'; }
            out += `<li>${olMatch[1]}</li>`;
        } else {
            if (inList) { out += `</${inList}>`; inList = null; }
            if (line.trim()) out += `<p>${line}</p>`;
        }
    }
    if (inList) out += `</${inList}>`;
    return out;
}

function clearWelcome() {
    const w = messagesEl.querySelector('.welcome');
    if (w) w.remove();
}

function addMessage(role, content) {
    clearWelcome();
    const wrap = document.createElement('div');
    wrap.className = `message ${role}`;
    const avatar = document.createElement('div');
    avatar.className = 'message-avatar';
    avatar.textContent = role === 'user' ? 'Я' : 'C';
    const bubble = document.createElement('div');
    bubble.className = 'message-bubble';
    bubble.innerHTML = renderMarkdown(content);
    wrap.appendChild(avatar);
    wrap.appendChild(bubble);
    messagesEl.appendChild(wrap);
    messagesEl.scrollTop = messagesEl.scrollHeight;
    return bubble;
}

function addTyping() {
    clearWelcome();
    const wrap = document.createElement('div');
    wrap.className = 'message bot';
    wrap.id = 'typing-indicator';
    wrap.innerHTML = `
        <div class="message-avatar">C</div>
        <div class="message-bubble">
            <div class="typing"><span></span><span></span><span></span></div>
        </div>
    `;
    messagesEl.appendChild(wrap);
    messagesEl.scrollTop = messagesEl.scrollHeight;
}

function removeTyping() {
    const t = $('typing-indicator');
    if (t) t.remove();
}

function showError(text) {
    clearWelcome();
    const div = document.createElement('div');
    div.className = 'error';
    div.textContent = text;
    messagesEl.appendChild(div);
    messagesEl.scrollTop = messagesEl.scrollHeight;
}

async function callClaude(userMessage) {
    if (!settings.apiKey) {
        openSettings();
        showError('Сначала введи API-ключ в настройках (значок шестерёнки наверху).');
        return;
    }

    history.push({ role: 'user', content: userMessage });
    addMessage('user', userMessage);
    inputEl.value = '';
    autosize();
    addTyping();
    isStreaming = true;
    sendBtn.disabled = true;

    try {
        const body = {
            model: settings.model,
            max_tokens: 2048,
            messages: history,
        };
        if (settings.systemPrompt && settings.systemPrompt.trim()) {
            body.system = settings.systemPrompt.trim();
        }

        const res = await fetch('https://api.anthropic.com/v1/messages', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'x-api-key': settings.apiKey,
                'anthropic-version': '2023-06-01',
                'anthropic-dangerous-direct-browser-access': 'true',
            },
            body: JSON.stringify(body),
        });

        removeTyping();

        if (!res.ok) {
            let detail = `HTTP ${res.status}`;
            try {
                const err = await res.json();
                detail = err.error?.message || detail;
            } catch {}
            throw new Error(detail);
        }

        const data = await res.json();
        const text = data.content?.map(c => c.text || '').join('') || '(пустой ответ)';
        history.push({ role: 'assistant', content: text });
        addMessage('bot', text);
        saveHistory();
    } catch (err) {
        removeTyping();
        showError('Ошибка: ' + err.message);
        history.pop();
    } finally {
        isStreaming = false;
        autosize();
        inputEl.focus();
    }
}

function saveHistory() {
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(history)); } catch {}
}

function loadHistory() {
    try {
        const stored = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
        if (Array.isArray(stored) && stored.length > 0) {
            history = stored;
            for (const m of history) {
                addMessage(m.role === 'assistant' ? 'bot' : 'user', m.content);
            }
        }
    } catch {}
}

function newChat() {
    if (history.length > 0 && !confirm('Начать новый чат? История будет очищена.')) return;
    history = [];
    saveHistory();
    messagesEl.innerHTML = '';
    location.reload();
}

function openSettings() {
    $('apiKey').value = settings.apiKey;
    $('model').value = settings.model;
    $('systemPrompt').value = settings.systemPrompt;
    $('settingsModal').classList.remove('hidden');
}

function closeSettings() {
    $('settingsModal').classList.add('hidden');
}

inputEl.addEventListener('input', autosize);
inputEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        if (!sendBtn.disabled) composerEl.requestSubmit();
    }
});

composerEl.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = inputEl.value.trim();
    if (!text || isStreaming) return;
    callClaude(text);
});

document.querySelectorAll('.suggestion').forEach((btn) => {
    btn.addEventListener('click', () => {
        const prompt = btn.dataset.prompt;
        callClaude(prompt);
    });
});

$('newChatBtn').addEventListener('click', newChat);
$('settingsBtn').addEventListener('click', openSettings);
$('closeSettings').addEventListener('click', closeSettings);
document.querySelector('.modal-backdrop').addEventListener('click', closeSettings);

$('saveSettings').addEventListener('click', () => {
    settings.apiKey = $('apiKey').value.trim();
    settings.model = $('model').value;
    settings.systemPrompt = $('systemPrompt').value;
    saveSettings();
    closeSettings();
});

loadHistory();
autosize();
inputEl.focus();

if (!settings.apiKey) {
    setTimeout(openSettings, 500);
}
