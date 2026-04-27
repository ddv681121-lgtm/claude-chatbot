const STORAGE_KEY = 'chatbot-settings-v2';
const HISTORY_KEY = 'chatbot-history-v1';

const PROVIDERS = {
    neuroapi: {
        label: 'Neuroapi (рекомендуется, рубли)',
        keyPlaceholder: 'sk-...',
        keyHelp: 'Российский прокси с оплатой в рублях. Получить ключ: <a href="https://neuroapi.host" target="_blank" rel="noopener">neuroapi.host</a>. Цены: <a href="https://neuroapi.host/price" target="_blank" rel="noopener">neuroapi.host/price</a>',
        defaultModel: 'gpt-4o-mini',
        models: [
            { id: 'gpt-4o-mini', label: 'GPT-4o mini (быстрая, дешёвая)' },
            { id: 'gpt-4o', label: 'GPT-4o' },
            { id: 'gpt-4.1', label: 'GPT-4.1' },
            { id: 'gpt-4.1-mini', label: 'GPT-4.1 mini' },
            { id: 'gpt-5', label: 'GPT-5' },
            { id: 'gpt-5-mini', label: 'GPT-5 mini' },
            { id: 'o1', label: 'o1 (рассуждающая)' },
            { id: 'o3-mini', label: 'o3-mini (рассуждающая)' },
            { id: 'claude-sonnet-4-5', label: 'Claude Sonnet 4.5' },
            { id: 'claude-opus-4-1', label: 'Claude Opus 4.1' },
            { id: 'claude-haiku-4-5', label: 'Claude Haiku 4.5' },
            { id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro' },
            { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash' },
            { id: 'deepseek-chat', label: 'DeepSeek Chat' },
            { id: 'deepseek-reasoner', label: 'DeepSeek Reasoner' },
            { id: '__custom__', label: '✏️ Другая модель (ввести вручную)' },
        ],
    },
    anthropic: {
        label: 'Anthropic (Claude)',
        keyPlaceholder: 'sk-ant-...',
        keyHelp: 'Получить на <a href="https://console.anthropic.com/settings/keys" target="_blank" rel="noopener">console.anthropic.com</a>. Нужен отдельный баланс (минимум $5), подписка Pro/Max не подходит.',
        defaultModel: 'claude-sonnet-4-6',
        models: [
            { id: 'claude-sonnet-4-6', label: 'Claude Sonnet 4.6 (быстрая, рекомендуется)' },
            { id: 'claude-opus-4-7', label: 'Claude Opus 4.7 (самая умная)' },
            { id: 'claude-haiku-4-5-20251001', label: 'Claude Haiku 4.5 (молниеносная)' },
        ],
    },
    openai: {
        label: 'OpenAI (ChatGPT)',
        keyPlaceholder: 'sk-...',
        keyHelp: 'Получить на <a href="https://platform.openai.com/api-keys" target="_blank" rel="noopener">platform.openai.com</a>. Нужен отдельный баланс, подписка ChatGPT Plus не подходит.',
        defaultModel: 'gpt-4o-mini',
        models: [
            { id: 'gpt-4o-mini', label: 'GPT-4o mini (быстрая, дешёвая)' },
            { id: 'gpt-4o', label: 'GPT-4o (умная)' },
            { id: 'gpt-4.1', label: 'GPT-4.1' },
            { id: 'o1-mini', label: 'o1-mini (рассуждающая)' },
        ],
    },
    openrouter: {
        label: 'OpenRouter (один ключ — много моделей)',
        keyPlaceholder: 'sk-or-...',
        keyHelp: 'Зарегистрируйся на <a href="https://openrouter.ai/keys" target="_blank" rel="noopener">openrouter.ai/keys</a>. Один ключ — все модели сразу, есть бесплатные.',
        defaultModel: 'meta-llama/llama-3.3-70b-instruct:free',
        models: [
            { id: 'meta-llama/llama-3.3-70b-instruct:free', label: '🆓 Llama 3.3 70B (бесплатно)' },
            { id: 'google/gemini-2.0-flash-exp:free', label: '🆓 Gemini 2.0 Flash (бесплатно)' },
            { id: 'deepseek/deepseek-chat:free', label: '🆓 DeepSeek Chat (бесплатно)' },
            { id: 'anthropic/claude-sonnet-4.5', label: 'Claude Sonnet 4.5 (платно)' },
            { id: 'openai/gpt-4o-mini', label: 'GPT-4o mini (платно)' },
            { id: 'openai/gpt-4o', label: 'GPT-4o (платно)' },
            { id: 'google/gemini-2.5-pro', label: 'Gemini 2.5 Pro (платно)' },
        ],
    },
};

const defaultSettings = {
    provider: 'neuroapi',
    apiKey: '',
    model: 'gpt-4o-mini',
    customModel: '',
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
    avatar.textContent = role === 'user' ? 'Я' : 'AI';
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
        <div class="message-avatar">AI</div>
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

async function callAnthropic(userMessage) {
    const body = {
        model: settings.model,
        max_tokens: 2048,
        messages: history,
    };
    if (settings.systemPrompt?.trim()) body.system = settings.systemPrompt.trim();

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

    if (!res.ok) {
        let detail = `HTTP ${res.status}`;
        try { const err = await res.json(); detail = err.error?.message || detail; } catch {}
        throw new Error(detail);
    }
    const data = await res.json();
    return data.content?.map(c => c.text || '').join('') || '(пустой ответ)';
}

async function callOpenAICompatible(userMessage, endpoint, extraHeaders = {}) {
    const messages = [];
    if (settings.systemPrompt?.trim()) {
        messages.push({ role: 'system', content: settings.systemPrompt.trim() });
    }
    messages.push(...history);

    const body = {
        model: settings.model,
        messages,
        max_tokens: 2048,
    };

    const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${settings.apiKey}`,
            ...extraHeaders,
        },
        body: JSON.stringify(body),
    });

    if (!res.ok) {
        let detail = `HTTP ${res.status}`;
        try { const err = await res.json(); detail = err.error?.message || err.error || detail; } catch {}
        throw new Error(typeof detail === 'string' ? detail : JSON.stringify(detail));
    }
    const data = await res.json();
    return data.choices?.[0]?.message?.content || '(пустой ответ)';
}

async function callAI(userMessage) {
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
        let text;
        if (settings.provider === 'anthropic') {
            text = await callAnthropic(userMessage);
        } else if (settings.provider === 'openai') {
            text = await callOpenAICompatible(userMessage, 'https://api.openai.com/v1/chat/completions');
        } else if (settings.provider === 'openrouter') {
            text = await callOpenAICompatible(userMessage, 'https://openrouter.ai/api/v1/chat/completions', {
                'HTTP-Referer': location.origin || 'https://github.com/ddv681121-lgtm/claude-chatbot',
                'X-Title': 'Мой чат-бот',
            });
        } else if (settings.provider === 'neuroapi') {
            text = await callOpenAICompatible(userMessage, 'https://neuroapi.host/v1/chat/completions');
        } else {
            throw new Error('Неизвестный провайдер');
        }

        removeTyping();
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
    location.reload();
}

function refreshProviderUI() {
    const p = PROVIDERS[settings.provider] || PROVIDERS.neuroapi;
    $('apiKey').placeholder = p.keyPlaceholder;
    $('apiKeyHelp').innerHTML = p.keyHelp;

    const modelSel = $('model');
    modelSel.innerHTML = '';
    for (const m of p.models) {
        const opt = document.createElement('option');
        opt.value = m.id;
        opt.textContent = m.label;
        modelSel.appendChild(opt);
    }

    const hasCustom = p.models.some(m => m.id === '__custom__');
    const isCustomModel = hasCustom && !p.models.some(m => m.id === settings.model);
    if (isCustomModel && settings.model) {
        modelSel.value = '__custom__';
    } else {
        const validModel = p.models.find(m => m.id === settings.model);
        modelSel.value = validModel ? settings.model : p.defaultModel;
    }
    toggleCustomModelInput();
}

function toggleCustomModelInput() {
    const showCustom = $('model').value === '__custom__';
    $('customModelField').style.display = showCustom ? 'flex' : 'none';
    if (showCustom) {
        $('customModel').value = settings.customModel || (PROVIDERS[settings.provider].models.some(m=>m.id===settings.model) ? '' : settings.model || '');
    }
}

function openSettings() {
    $('provider').value = settings.provider;
    refreshProviderUI();
    $('apiKey').value = settings.apiKey;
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
    callAI(text);
});

document.querySelectorAll('.suggestion').forEach((btn) => {
    btn.addEventListener('click', () => callAI(btn.dataset.prompt));
});

$('newChatBtn').addEventListener('click', newChat);
$('settingsBtn').addEventListener('click', openSettings);
$('closeSettings').addEventListener('click', closeSettings);
document.querySelector('.modal-backdrop').addEventListener('click', closeSettings);

$('provider').addEventListener('change', () => {
    const newProvider = $('provider').value;
    settings.provider = newProvider;
    settings.model = PROVIDERS[newProvider].defaultModel;
    refreshProviderUI();
});

$('model').addEventListener('change', toggleCustomModelInput);

$('saveSettings').addEventListener('click', () => {
    settings.provider = $('provider').value;
    settings.apiKey = $('apiKey').value.trim();
    const selected = $('model').value;
    if (selected === '__custom__') {
        const custom = $('customModel').value.trim();
        if (!custom) { alert('Введи название модели'); return; }
        settings.model = custom;
        settings.customModel = custom;
    } else {
        settings.model = selected;
    }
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
