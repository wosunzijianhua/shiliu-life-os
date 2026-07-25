/* ===== 石榴 ' S Life OS - 核心逻辑 ===== */

// ===== 数据存储键 =====
const STORAGE_KEYS = {
    COLLECTIONS: 'shiliu_collections',
    PLANS: 'shiliu_plans',
    DIARIES: 'shiliu_diaries',
    CATEGORIES: 'shiliu_categories',
    REMINDERS: 'shiliu_reminders',
    APPEARANCE: 'shiliu_appearance',
    LAST_USE: 'shiliu_last_use',
    STREAK: 'shiliu_streak'
};

// ===== 全局状态 =====
let currentPlanPeriod = 'day';
let planViewMode = 'timeline';
let activeLayers = { day: false, week: false, month: false, year: false };
let collectTags = [];
let planTags = [];
let collectFiles = [];
let diaryFiles = [];
let currentEditorMode = 'plain';
let selectedMood = '😊';
let selectedWeather = '☀️';
let selectedRating = 0;
let editingCollectId = null;
let editingPlanId = null;
let editingDiaryId = null;

// ===== 工具函数 =====
function getData(key) {
    const data = localStorage.getItem(key);
    return data ? JSON.parse(data) : [];
}

function setData(key, data) {
    localStorage.setItem(key, JSON.stringify(data));
}

function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
}

function formatDate(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

function formatDateTime(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    const h = String(date.getHours()).padStart(2, '0');
    const min = String(date.getMinutes()).padStart(2, '0');
    return `${y}-${m}-${d}T${h}:${min}`;
}

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function getWeekday(dateStr) {
    const days = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
    return days[new Date(dateStr).getDay()];
}

// ===== 初始化 =====
function init() {
    updateTodayDate();
    checkStreak();
    bindNavEvents();
    bindEmojiPickers();
    bindRatingPicker();
    initDefaultCategories();
    initAppearance();
    renderAll();
    loadReminderSettings();
    setupScheduleDate();
    requestNotificationPermission();
    setInterval(checkReminders, 60000);
}

function updateTodayDate() {
    const now = new Date();
    const options = { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' };
    document.getElementById('todayDate').textContent = now.toLocaleDateString('zh-CN', options);
}

function checkStreak() {
    const today = formatDate(new Date());
    const lastUse = localStorage.getItem(STORAGE_KEYS.LAST_USE);
    let streak = parseInt(localStorage.getItem(STORAGE_KEYS.STREAK) || '0');

    if (lastUse) {
        const diffDays = Math.floor((new Date(today) - new Date(lastUse)) / (1000 * 60 * 60 * 24));
        if (diffDays === 1) streak++;
        else if (diffDays > 1) streak = 1;
    } else {
        streak = 1;
    }
    localStorage.setItem(STORAGE_KEYS.LAST_USE, today);
    localStorage.setItem(STORAGE_KEYS.STREAK, streak.toString());
}

function initDefaultCategories() {
    let categories = getData(STORAGE_KEYS.CATEGORIES);
    if (categories.length === 0) {
        categories = ['学习', '生活', '研究', '感悟'];
        setData(STORAGE_KEYS.CATEGORIES, categories);
    }
}

function setupScheduleDate() {
    const scheduleDate = document.getElementById('scheduleDate');
    if (scheduleDate) {
        scheduleDate.value = formatDate(new Date());
        scheduleDate.addEventListener('change', renderSchedule);
    }
}

// ===== 导航切换 =====
function bindNavEvents() {
    document.querySelectorAll('.nav-item').forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const view = item.dataset.view;
            switchView(view);
        });
    });
}

function switchView(viewName) {
    document.querySelectorAll('.nav-item').forEach(item => {
        item.classList.toggle('active', item.dataset.view === viewName);
    });
    document.querySelectorAll('.view').forEach(view => {
        view.classList.toggle('active', view.id === 'view-' + viewName);
    });
    if (viewName === 'dashboard') renderDashboard();
    if (viewName === 'collect') renderCollect();
    if (viewName === 'plan') renderPlan();
    if (viewName === 'diary') renderDiary();
    if (viewName === 'settings') renderSettings();
}

function goToPlan(priority) {
    switchView('plan');
    document.getElementById('planPriorityFilter').value = priority;
    renderPlan();
}

// ===== 首页渲染 =====
function renderAll() {
    renderDashboard();
}

function renderDashboard() {
    const plans = getData(STORAGE_KEYS.PLANS);
    const today = formatDate(new Date());

    // 统计卡片
    const todayPlans = plans.filter(p => p.period === 'day' && p.date === today && !p.completed);
    const weekStart = getWeekStart(new Date());
    const weekEnd = getWeekEnd(new Date());
    const weekPlans = plans.filter(p => {
        if (p.period !== 'week') return false;
        const pDate = new Date(p.date);
        return pDate >= weekStart && pDate <= weekEnd;
    });
    const monthPlans = plans.filter(p => p.period === 'month');
    const streak = parseInt(localStorage.getItem(STORAGE_KEYS.STREAK) || '0');

    document.getElementById('statTodayTodo').textContent = todayPlans.length;
    document.getElementById('statWeekTask').textContent = weekPlans.length;
    document.getElementById('statMonthGoal').textContent = monthPlans.length;
    document.getElementById('statStreak').textContent = streak;

    // 优先级概览
    ['Q1', 'Q2', 'Q3', 'Q4'].forEach(q => {
        const count = plans.filter(p => p.priority === q && !p.completed).length;
        document.getElementById(q.toLowerCase() + 'Count').textContent = count;
    });

    // 今日任务
    renderTodayTasks();
    // 今日日程
    renderSchedule();
}

function getWeekStart(date) {
    const d = new Date(date);
    const day = d.getDay() || 7;
    d.setDate(d.getDate() - day + 1);
    d.setHours(0, 0, 0, 0);
    return d;
}

function getWeekEnd(date) {
    const d = getWeekStart(date);
    d.setDate(d.getDate() + 6);
    d.setHours(23, 59, 59, 999);
    return d;
}

function renderTodayTasks() {
    const plans = getData(STORAGE_KEYS.PLANS);
    const today = formatDate(new Date());
    const todayPlans = plans.filter(p => p.period === 'day' && p.date === today);
    const listEl = document.getElementById('todayTaskList');

    if (todayPlans.length === 0) {
        listEl.innerHTML = '<div class="empty-state"><p>暂无今日任务</p></div>';
        return;
    }

    const priorityOrder = { Q1: 1, Q2: 2, Q3: 3, Q4: 4 };
    todayPlans.sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]);

    listEl.innerHTML = todayPlans.map(plan => `
        <div class="task-item ${plan.completed ? 'completed' : ''}">
            <div class="task-checkbox ${plan.completed ? 'checked' : ''}" onclick="togglePlan('${plan.id}')">${plan.completed ? '✓' : ''}</div>
            <span class="task-text">${escapeHtml(plan.name)}</span>
            <span class="task-priority ${plan.priority}">${plan.priority}</span>
        </div>
    `).join('');
}

function renderSchedule() {
    const plans = getData(STORAGE_KEYS.PLANS);
    const dateInput = document.getElementById('scheduleDate');
    const selectedDate = dateInput ? dateInput.value : formatDate(new Date());
    const dayPlans = plans.filter(p => p.period === 'day' && p.date === selectedDate && p.startTime);

    const timelineEl = document.getElementById('scheduleTimeline');
    if (dayPlans.length === 0) {
        timelineEl.innerHTML = '<div class="empty-state"><p>当日暂无日程</p></div>';
        return;
    }

    dayPlans.sort((a, b) => (a.startTime || '').localeCompare(b.startTime || ''));
    timelineEl.innerHTML = dayPlans.map(plan => {
        const time = plan.startTime ? plan.startTime.substring(11, 16) : '';
        return `
            <div class="schedule-item">
                <span class="schedule-time">${time}</span>
                <span class="schedule-content">${escapeHtml(plan.name)}</span>
            </div>
        `;
    }).join('');
}

// ===== 信息收集 =====
function openCollectModal(id) {
    editingCollectId = id || null;
    collectTags = [];
    collectFiles = [];

    document.getElementById('collectForm').reset();
    document.getElementById('collectId').value = '';
    document.getElementById('collectFilePreview').innerHTML = '';
    document.getElementById('collectTagsDisplay').innerHTML = '';
    document.getElementById('collectTime').value = formatDateTime(new Date());

    if (id) {
        const collections = getData(STORAGE_KEYS.COLLECTIONS);
        const item = collections.find(c => c.id === id);
        if (item) {
            document.getElementById('collectModalTitle').textContent = '编辑收集';
            document.getElementById('collectId').value = item.id;
            document.getElementById('collectTitle').value = item.title || '';
            document.getElementById('collectContent').value = item.content || '';
            document.getElementById('collectLocation').value = item.location || '';
            if (item.time) document.getElementById('collectTime').value = item.time;
            collectTags = item.tags || [];
            collectFiles = item.files || [];
            renderCollectTags();
            renderCollectFilePreview();
        }
    } else {
        document.getElementById('collectModalTitle').textContent = '新增收集';
    }

    openModal('collectModal');
}

function handleCollectFiles(event) {
    const files = Array.from(event.target.files);
    files.forEach(file => {
        const reader = new FileReader();
        reader.onload = (e) => {
            collectFiles.push({
                name: file.name,
                type: file.type,
                data: e.target.result
            });
            renderCollectFilePreview();
        };
        reader.readAsDataURL(file);
    });
}

function renderCollectFilePreview() {
    const preview = document.getElementById('collectFilePreview');
    preview.innerHTML = collectFiles.map((file, index) => {
        if (file.type.startsWith('image/')) {
            return `<img src="${file.data}" onclick="removeCollectFile(${index})">`;
        } else if (file.type.startsWith('video/')) {
            return `<video src="${file.data}" onclick="removeCollectFile(${index})"></video>`;
        }
        return '';
    }).join('');
}

function removeCollectFile(index) {
    collectFiles.splice(index, 1);
    renderCollectFilePreview();
}

function saveCollect(event) {
    event.preventDefault();
    const collections = getData(STORAGE_KEYS.COLLECTIONS);
    const id = document.getElementById('collectId').value || generateId();

    const item = {
        id: id,
        title: document.getElementById('collectTitle').value,
        content: document.getElementById('collectContent').value,
        files: collectFiles,
        tags: collectTags,
        time: document.getElementById('collectTime').value,
        location: document.getElementById('collectLocation').value,
        createdAt: new Date().toISOString()
    };

    const existingIndex = collections.findIndex(c => c.id === id);
    if (existingIndex >= 0) {
        collections[existingIndex] = item;
    } else {
        collections.unshift(item);
    }

    setData(STORAGE_KEYS.COLLECTIONS, collections);
    closeModal('collectModal');
    renderCollect();
    updateCollectTagFilter();
}

function renderCollect() {
    const collections = getData(STORAGE_KEYS.COLLECTIONS);
    const search = document.getElementById('collectSearch').value.toLowerCase();
    const tagFilter = document.getElementById('collectTagFilter').value;
    const timeFilter = document.getElementById('collectTimeFilter').value;

    let filtered = collections;

    if (search) {
        filtered = filtered.filter(c =>
            (c.title && c.title.toLowerCase().includes(search)) ||
            (c.content && c.content.toLowerCase().includes(search)) ||
            (c.tags && c.tags.some(t => t.toLowerCase().includes(search)))
        );
    }

    if (tagFilter !== 'all') {
        filtered = filtered.filter(c => c.tags && c.tags.includes(tagFilter));
    }

    if (timeFilter !== 'all') {
        const now = new Date();
        let startDate = new Date(now);
        if (timeFilter === 'today') startDate.setHours(0, 0, 0, 0);
        else if (timeFilter === 'week') startDate = getWeekStart(now);
        else if (timeFilter === 'month') { startDate.setDate(1); startDate.setHours(0, 0, 0, 0); }
        filtered = filtered.filter(c => {
            const cDate = new Date(c.time || c.createdAt);
            return cDate >= startDate;
        });
    }

    updateCollectTagFilter(collections);

    const timelineEl = document.getElementById('collectTimeline');
    if (filtered.length === 0) {
        timelineEl.innerHTML = '<div class="empty-state"><div class="empty-state-icon">📦</div><p>还没有收集内容，点击右上角新增吧</p></div>';
        return;
    }

    // 按日期分组
    const grouped = {};
    filtered.forEach(item => {
        const dateStr = (item.time || item.createdAt).substring(0, 10);
        if (!grouped[dateStr]) grouped[dateStr] = [];
        grouped[dateStr].push(item);
    });

    const sortedDates = Object.keys(grouped).sort((a, b) => b.localeCompare(a));

    timelineEl.innerHTML = sortedDates.map(dateStr => {
        const date = new Date(dateStr);
        const dateLabel = `${date.getMonth() + 1}月${date.getDate()}日 ${getWeekday(dateStr)}`;
        const items = grouped[dateStr].sort((a, b) => (b.time || '').localeCompare(a.time || ''));

        return `
            <div class="timeline-date-group">
                <div class="timeline-date-label">${dateLabel}</div>
                ${items.map(item => renderCollectCard(item)).join('')}
            </div>
        `;
    }).join('');
}

function renderCollectCard(item) {
    const time = item.time ? item.time.substring(11, 16) : '';
    let mediaHtml = '';
    if (item.files && item.files.length > 0) {
        mediaHtml = '<div class="collect-card-media">' + item.files.map(file => {
            if (file.type.startsWith('image/')) return `<img src="${file.data}" alt="">`;
            if (file.type.startsWith('video/')) return `<video src="${file.data}" controls></video>`;
            return '';
        }).join('') + '</div>';
    }

    let contentHtml = '';
    if (item.content) {
        contentHtml = `<div class="collect-card-content">${escapeHtml(item.content)}</div>`;
    }

    let tagsHtml = '';
    if (item.tags && item.tags.length > 0) {
        tagsHtml = '<div class="collect-card-tags">' + item.tags.map(tag =>
            `<span class="collect-tag">#${escapeHtml(tag)}</span>`
        ).join('') + '</div>';
    }

    return `
        <div class="timeline-item">
            <div class="timeline-time">⏰ ${time}</div>
            <div class="collect-card">
                <div class="collect-card-title">${escapeHtml(item.title)}</div>
                ${tagsHtml}
                ${mediaHtml}
                ${contentHtml}
                <div class="collect-card-footer">
                    <span>${item.location ? '📍 ' + escapeHtml(item.location) : ''}</span>
                    <div class="actions">
                        <button onclick="openCollectModal('${item.id}')">编辑</button>
                        <button onclick="deleteCollect('${item.id}')">删除</button>
                    </div>
                </div>
            </div>
        </div>
    `;
}

function deleteCollect(id) {
    if (!confirm('确定要删除这条收集吗？')) return;
    let collections = getData(STORAGE_KEYS.COLLECTIONS);
    collections = collections.filter(c => c.id !== id);
    setData(STORAGE_KEYS.COLLECTIONS, collections);
    renderCollect();
    renderDashboard();
}

function updateCollectTagFilter(collections) {
    const data = collections || getData(STORAGE_KEYS.COLLECTIONS);
    const allTags = [...new Set(data.flatMap(c => c.tags || []))];
    const select = document.getElementById('collectTagFilter');
    const currentValue = select.value;
    select.innerHTML = '<option value="all">全部标签</option>' +
        allTags.map(tag => `<option value="${escapeHtml(tag)}">${escapeHtml(tag)}</option>`).join('');
    select.value = currentValue;
}

// ===== 标签输入 =====
function handleTagInput(event, type) {
    if (event.key === 'Enter') {
        event.preventDefault();
        const input = event.target;
        const value = input.value.trim();
        if (value) {
            if (type === 'collect') {
                if (!collectTags.includes(value)) {
                    collectTags.push(value);
                    renderCollectTags();
                }
            } else if (type === 'plan') {
                if (!planTags.includes(value)) {
                    planTags.push(value);
                    renderPlanTags();
                }
            }
            input.value = '';
        }
    }
}

function renderCollectTags() {
    const display = document.getElementById('collectTagsDisplay');
    display.innerHTML = collectTags.map((tag, index) =>
        `<span class="tag-chip">${escapeHtml(tag)}<span class="remove-tag" onclick="removeCollectTag(${index})">×</span></span>`
    ).join('');
}

function removeCollectTag(index) {
    collectTags.splice(index, 1);
    renderCollectTags();
}

function renderPlanTags() {
    const display = document.getElementById('planTagsDisplay');
    display.innerHTML = planTags.map((tag, index) =>
        `<span class="tag-chip">${escapeHtml(tag)}<span class="remove-tag" onclick="removePlanTag(${index})">×</span></span>`
    ).join('');
}

function removePlanTag(index) {
    planTags.splice(index, 1);
    renderPlanTags();
}

// ===== 计划管理 =====
function switchPlanPeriod(period) {
    currentPlanPeriod = period;
    document.querySelectorAll('.period-tab').forEach(tab => {
        tab.classList.toggle('active', tab.dataset.period === period);
    });
    activeLayers = { day: false, week: false, month: false, year: false };
    activeLayers[period] = true;
    updateLayerToggle();
    renderPlan();
}

function switchPlanViewMode(mode) {
    planViewMode = mode;
    document.querySelectorAll('.view-mode-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.mode === mode);
    });
    document.getElementById('layerToggle').style.display = mode === 'timeline' ? 'flex' : 'none';
    renderPlan();
}

function toggleLayer(layer) {
    activeLayers[layer] = !activeLayers[layer];
    const activeCount = Object.values(activeLayers).filter(v => v).length;
    if (activeCount === 0) {
        activeLayers[layer] = true;
    }
    updateLayerToggle();
    renderPlan();
}

function updateLayerToggle() {
    document.querySelectorAll('.layer-btn').forEach(btn => {
        btn.classList.toggle('active', activeLayers[btn.dataset.layer]);
    });
}

function setPlanPeriod(period) {
    document.getElementById('planPeriodSelect').value = period;
}

function openModal(modalId) {
    if (modalId === 'planModal') {
        planTags = [];
        document.getElementById('planForm').reset();
        document.getElementById('planId').value = '';
        document.getElementById('planStartTime').value = formatDateTime(new Date());
        document.getElementById('planTagsDisplay').innerHTML = '';
        document.getElementById('planPeriodSelect').value = currentPlanPeriod;
    }
    document.getElementById(modalId).classList.add('show');
}

function closeModal(modalId) {
    document.getElementById(modalId).classList.remove('show');
}

function savePlan(event) {
    event.preventDefault();
    const plans = getData(STORAGE_KEYS.PLANS);
    const id = document.getElementById('planId').value || generateId();
    const startTime = document.getElementById('planStartTime').value;

    const plan = {
        id: id,
        period: document.getElementById('planPeriodSelect').value,
        name: document.getElementById('planName').value,
        description: document.getElementById('planDescription').value,
        startTime: startTime,
        endTime: document.getElementById('planEndTime').value,
        priority: document.getElementById('planPriority').value,
        tags: planTags,
        completed: false,
        date: startTime ? startTime.substring(0, 10) : formatDate(new Date()),
        createdAt: new Date().toISOString()
    };

    const existingIndex = plans.findIndex(p => p.id === id);
    if (existingIndex >= 0) {
        plan.completed = plans[existingIndex].completed;
        plans[existingIndex] = plan;
    } else {
        plans.unshift(plan);
    }

    setData(STORAGE_KEYS.PLANS, plans);
    closeModal('planModal');
    renderPlan();
    renderDashboard();
}

function togglePlan(id) {
    const plans = getData(STORAGE_KEYS.PLANS);
    const plan = plans.find(p => p.id === id);
    if (plan) {
        plan.completed = !plan.completed;
        setData(STORAGE_KEYS.PLANS, plans);
        renderPlan();
        renderDashboard();
    }
}

function deletePlan(id) {
    if (!confirm('确定要删除这个计划吗？')) return;
    let plans = getData(STORAGE_KEYS.PLANS);
    plans = plans.filter(p => p.id !== id);
    setData(STORAGE_KEYS.PLANS, plans);
    renderPlan();
    renderDashboard();
}

function renderPlan() {
    if (planViewMode === 'timeline') {
        renderPlanTimeline();
    } else {
        renderPlanList();
    }
}

function renderPlanTimeline() {
    document.getElementById('planTimelineView').style.display = 'block';
    document.getElementById('planListView').style.display = 'none';

    const plans = getData(STORAGE_KEYS.PLANS);
    const priorityFilter = document.getElementById('planPriorityFilter').value;
    const statusFilter = document.getElementById('planStatusFilter').value;

    const layerNames = { day: '日计划', week: '周计划', month: '月计划', year: '年计划' };
    const layerColors = { day: '#2563EB', week: '#06B6D4', month: '#F59E0B', year: '#10B981' };

    let html = '';
    let hasContent = false;

    ['day', 'week', 'month', 'year'].forEach(layer => {
        if (!activeLayers[layer]) return;
        let layerPlans = plans.filter(p => p.period === layer);
        if (priorityFilter !== 'all') layerPlans = layerPlans.filter(p => p.priority === priorityFilter);
        if (statusFilter === 'pending') layerPlans = layerPlans.filter(p => !p.completed);
        if (statusFilter === 'completed') layerPlans = layerPlans.filter(p => p.completed);

        if (layerPlans.length === 0) return;
        hasContent = true;

        layerPlans.sort((a, b) => (a.startTime || '').localeCompare(b.startTime || ''));

        const minTime = layerPlans[0].startTime ? new Date(layerPlans[0].startTime) : new Date();
        const maxTime = layerPlans[layerPlans.length - 1].startTime ? new Date(layerPlans[layerPlans.length - 1].startTime) : new Date();
        const timeRange = maxTime - minTime || 1;

        html += `
            <div class="timeline-layer">
                <div class="timeline-layer-title">
                    <span class="layer-color-dot" style="background:${layerColors[layer]}"></span>
                    ${layerNames[layer]}（${layerPlans.length}）
                </div>
                <div class="timeline-track">
                    <div class="timeline-track-line"></div>
                    ${layerPlans.map(plan => {
                        const planTime = plan.startTime ? new Date(plan.startTime) : new Date();
                        const position = timeRange > 0 ? ((planTime - minTime) / timeRange) * 100 : 50;
                        const dateStr = plan.startTime ? plan.startTime.substring(5, 10) : '';
                        return `
                            <div class="timeline-node ${plan.completed ? 'completed' : ''}" style="left:${position}%">
                                <div class="timeline-node-dot" style="background:${layerColors[layer]}" onclick="togglePlan('${plan.id}')" title="${escapeHtml(plan.name)}"></div>
                                <div class="timeline-node-label">${escapeHtml(plan.name.substring(0, 10))}</div>
                                <div class="timeline-node-date">${dateStr}</div>
                            </div>
                        `;
                    }).join('')}
                </div>
            </div>
        `;
    });

    if (!hasContent) {
        html = '<div class="empty-state"><div class="empty-state-icon">📋</div><p>暂无计划，点击右上角新增吧</p></div>';
    }

    document.getElementById('planTimelineView').innerHTML = html;
}

function renderPlanList() {
    document.getElementById('planTimelineView').style.display = 'none';
    document.getElementById('planListView').style.display = 'flex';

    const plans = getData(STORAGE_KEYS.PLANS);
    const priorityFilter = document.getElementById('planPriorityFilter').value;
    const statusFilter = document.getElementById('planStatusFilter').value;

    let filtered = plans.filter(p => p.period === currentPlanPeriod);
    if (priorityFilter !== 'all') filtered = filtered.filter(p => p.priority === priorityFilter);
    if (statusFilter === 'pending') filtered = filtered.filter(p => !p.completed);
    if (statusFilter === 'completed') filtered = filtered.filter(p => p.completed);

    filtered.sort((a, b) => (a.startTime || '').localeCompare(b.startTime || ''));

    const listEl = document.getElementById('planListView');
    if (filtered.length === 0) {
        listEl.innerHTML = '<div class="empty-state"><div class="empty-state-icon">📋</div><p>暂无计划</p></div>';
        return;
    }

    listEl.innerHTML = filtered.map(plan => `
        <div class="plan-list-item ${plan.completed ? 'completed' : ''}">
            <div class="task-checkbox ${plan.completed ? 'checked' : ''}" onclick="togglePlan('${plan.id}')">${plan.completed ? '✓' : ''}</div>
            <span class="plan-name">${escapeHtml(plan.name)}</span>
            <span class="task-priority ${plan.priority}">${plan.priority}</span>
            <span class="plan-date">${plan.startTime ? plan.startTime.substring(5, 16) : ''}</span>
            <div class="actions">
                <button onclick="deletePlan('${plan.id}')">删除</button>
            </div>
        </div>
    `).join('');
}

// ===== 日记 =====
function bindEmojiPickers() {
    document.querySelectorAll('#moodPicker .emoji-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('#moodPicker .emoji-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            selectedMood = btn.dataset.mood;
        });
    });
    document.querySelectorAll('#weatherPicker .emoji-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('#weatherPicker .emoji-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            selectedWeather = btn.dataset.weather;
        });
    });
}

function bindRatingPicker() {
    document.querySelectorAll('#ratingPicker .star-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            selectedRating = parseInt(btn.dataset.rating);
            updateRatingDisplay();
        });
        btn.addEventListener('mouseenter', () => {
            const rating = parseInt(btn.dataset.rating);
            document.querySelectorAll('#ratingPicker .star-btn').forEach((b, i) => {
                b.classList.toggle('active', i < rating);
            });
        });
    });
    document.getElementById('ratingPicker').addEventListener('mouseleave', updateRatingDisplay);
}

function updateRatingDisplay() {
    document.querySelectorAll('#ratingPicker .star-btn').forEach((btn, i) => {
        btn.classList.toggle('active', i < selectedRating);
    });
}

function switchEditorMode(mode) {
    currentEditorMode = mode;
    document.querySelectorAll('.editor-mode-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.mode === mode);
    });

    const plainEditor = document.getElementById('diaryContentPlain');
    const richEditor = document.getElementById('diaryContentRich');
    const richToolbar = document.getElementById('richToolbar');

    if (mode === 'rich') {
        richEditor.style.display = 'block';
        richEditor.contentEditable = 'true';
        richToolbar.style.display = 'flex';
        plainEditor.style.display = 'none';
        if (plainEditor.value) richEditor.innerHTML = plainEditor.value;
    } else {
        richEditor.style.display = 'none';
        richEditor.contentEditable = 'false';
        richToolbar.style.display = 'none';
        plainEditor.style.display = 'block';
        if (mode === 'plain' && richEditor.innerHTML) {
            plainEditor.value = richEditor.innerText;
        }
    }
}

function openDiaryModal(id) {
    editingDiaryId = id || null;
    diaryFiles = [];
    selectedMood = '😊';
    selectedWeather = '☀️';
    selectedRating = 0;
    currentEditorMode = 'plain';

    document.getElementById('diaryForm').reset();
    document.getElementById('diaryId').value = '';
    document.getElementById('diaryFilePreview').innerHTML = '';
    document.getElementById('diaryDate').value = formatDate(new Date());
    const now = new Date();
    document.getElementById('diaryTime').value = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');

    // 重置选择器
    document.querySelectorAll('#moodPicker .emoji-btn').forEach((b, i) => b.classList.toggle('active', i === 0));
    document.querySelectorAll('#weatherPicker .emoji-btn').forEach((b, i) => b.classList.toggle('active', i === 0));
    updateRatingDisplay();
    switchEditorMode('plain');

    updateDiaryCategoryList();

    if (id) {
        const diaries = getData(STORAGE_KEYS.DIARIES);
        const item = diaries.find(d => d.id === id);
        if (item) {
            document.getElementById('diaryId').value = item.id;
            document.getElementById('diaryDate').value = item.date;
            document.getElementById('diaryTime').value = item.time;
            document.getElementById('diaryCategory').value = item.category || '';
            document.getElementById('diaryTitle').value = item.title || '';
            document.getElementById('diaryLocation').value = item.location || '';
            document.getElementById('diaryContentPlain').value = item.content || '';
            selectedMood = item.mood || '😊';
            selectedWeather = item.weather || '☀️';
            selectedRating = item.rating || 0;
            diaryFiles = item.files || [];
            document.querySelectorAll('#moodPicker .emoji-btn').forEach(b => b.classList.toggle('active', b.dataset.mood === selectedMood));
            document.querySelectorAll('#weatherPicker .emoji-btn').forEach(b => b.classList.toggle('active', b.dataset.weather === selectedWeather));
            updateRatingDisplay();
            renderDiaryFilePreview();
        }
    }

    openModal('diaryModal');
}

function handleDiaryFiles(event) {
    const files = Array.from(event.target.files);
    files.forEach(file => {
        const reader = new FileReader();
        reader.onload = (e) => {
            diaryFiles.push({
                name: file.name,
                type: file.type,
                data: e.target.result
            });
            renderDiaryFilePreview();
        };
        reader.readAsDataURL(file);
    });
}

function renderDiaryFilePreview() {
    const preview = document.getElementById('diaryFilePreview');
    preview.innerHTML = diaryFiles.map((file, index) => {
        if (file.type.startsWith('image/')) {
            return `<img src="${file.data}" onclick="removeDiaryFile(${index})">`;
        } else if (file.type.startsWith('video/')) {
            return `<video src="${file.data}" onclick="removeDiaryFile(${index})"></video>`;
        }
        return '';
    }).join('');
}

function removeDiaryFile(index) {
    diaryFiles.splice(index, 1);
    renderDiaryFilePreview();
}

function saveDiary(event) {
    event.preventDefault();
    const diaries = getData(STORAGE_KEYS.DIARIES);
    const id = document.getElementById('diaryId').value || generateId();

    let content = '';
    if (currentEditorMode === 'rich') {
        content = document.getElementById('diaryContentRich').innerHTML;
    } else {
        content = document.getElementById('diaryContentPlain').value;
    }

    const diary = {
        id: id,
        date: document.getElementById('diaryDate').value,
        time: document.getElementById('diaryTime').value,
        category: document.getElementById('diaryCategory').value,
        mood: selectedMood,
        weather: selectedWeather,
        rating: selectedRating,
        title: document.getElementById('diaryTitle').value,
        content: content,
        contentFormat: currentEditorMode,
        location: document.getElementById('diaryLocation').value,
        files: diaryFiles,
        createdAt: new Date().toISOString()
    };

    const existingIndex = diaries.findIndex(d => d.id === id);
    if (existingIndex >= 0) {
        diaries[existingIndex] = diary;
    } else {
        diaries.unshift(diary);
    }

    setData(STORAGE_KEYS.DIARIES, diaries);
    closeModal('diaryModal');
    renderDiary();
    renderDashboard();
}

function renderDiary() {
    const diaries = getData(STORAGE_KEYS.DIARIES);
    const categoryFilter = document.getElementById('diaryCategoryFilter').value;
    const monthFilter = document.getElementById('diaryMonthFilter').value;
    const search = document.getElementById('diarySearch').value.toLowerCase();

    updateDiaryCategoryFilter();

    let filtered = diaries;
    if (categoryFilter !== 'all') filtered = filtered.filter(d => d.category === categoryFilter);
    if (monthFilter) filtered = filtered.filter(d => d.date.startsWith(monthFilter));
    if (search) {
        filtered = filtered.filter(d =>
            (d.title && d.title.toLowerCase().includes(search)) ||
            (d.content && d.content.toLowerCase().includes(search))
        );
    }

    filtered.sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));

    const layoutEl = document.getElementById('diaryLayout');
    if (filtered.length === 0) {
        layoutEl.innerHTML = '<div class="empty-state"><div class="empty-state-icon">📖</div><p>还没有日记，记录今天的故事吧</p></div>';
        return;
    }

    layoutEl.innerHTML = filtered.map(diary => {
        const date = new Date(diary.date);
        const dateStr = `${date.getMonth() + 1}/${date.getDate()}`;
        const weekday = getWeekday(diary.date);
        let ratingHtml = '';
        if (diary.rating) {
            ratingHtml = '<span class="diary-rating">' + '⭐'.repeat(diary.rating) + '</span>';
        }

        let mediaHtml = '';
        if (diary.files && diary.files.length > 0) {
            mediaHtml = '<div class="diary-card-media">' + diary.files.map(file => {
                if (file.type.startsWith('image/')) return `<img src="${file.data}" alt="">`;
                if (file.type.startsWith('video/')) return `<video src="${file.data}" controls></video>`;
                return '';
            }).join('') + '</div>';
        }

        let contentHtml = '';
        if (diary.content) {
            if (diary.contentFormat === 'rich' || diary.contentFormat === 'markdown') {
                contentHtml = `<div class="diary-card-body">${diary.content}</div>`;
            } else {
                contentHtml = `<div class="diary-card-body">${escapeHtml(diary.content).replace(/\n/g, '<br>')}</div>`;
            }
        }

        return `
            <div class="diary-entry-wrapper">
                <div class="diary-entry-time">
                    <div class="diary-time-date">${dateStr}</div>
                    <div class="diary-time-weekday">${weekday}</div>
                    <div class="diary-time-detail">${diary.time || ''}</div>
                    <div class="diary-time-weather">${diary.weather || ''}</div>
                </div>
                <div class="diary-entry-content">
                    <div class="diary-card">
                        <div class="diary-card-header">
                            ${diary.category ? `<span class="diary-category">${escapeHtml(diary.category)}</span>` : ''}
                            ${ratingHtml}
                            <span class="diary-mood">${diary.mood || ''}</span>
                        </div>
                        <div class="diary-card-title">${escapeHtml(diary.title)}</div>
                        ${contentHtml}
                        ${mediaHtml}
                        <div class="diary-card-footer">
                            <span>${diary.location ? '📍 ' + escapeHtml(diary.location) : ''}</span>
                            <div class="actions">
                                <button onclick="openDiaryModal('${diary.id}')">编辑</button>
                                <button onclick="deleteDiary('${diary.id}')">删除</button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

function deleteDiary(id) {
    if (!confirm('确定要删除这篇日记吗？')) return;
    let diaries = getData(STORAGE_KEYS.DIARIES);
    diaries = diaries.filter(d => d.id !== id);
    setData(STORAGE_KEYS.DIARIES, diaries);
    renderDiary();
    renderDashboard();
}

function updateDiaryCategoryList() {
    const categories = getData(STORAGE_KEYS.CATEGORIES);
    const datalist = document.getElementById('diaryCategoryList');
    datalist.innerHTML = categories.map(cat => `<option value="${escapeHtml(cat)}">`).join('');
}

function updateDiaryCategoryFilter() {
    const categories = getData(STORAGE_KEYS.CATEGORIES);
    const select = document.getElementById('diaryCategoryFilter');
    const currentValue = select.value;
    select.innerHTML = '<option value="all">全部分类</option>' +
        categories.map(cat => `<option value="${escapeHtml(cat)}">${escapeHtml(cat)}</option>`).join('');
    select.value = currentValue;
}

// ===== 设置 =====
function renderSettings() {
    renderCategoryList();
    loadReminderSettings();
}

function renderCategoryList() {
    const categories = getData(STORAGE_KEYS.CATEGORIES);
    const listEl = document.getElementById('categoryList');
    listEl.innerHTML = categories.map((cat, index) => `
        <div class="category-item">
            <span>${escapeHtml(cat)}</span>
            <div class="actions">
                <button onclick="deleteCategory(${index})">删除</button>
            </div>
        </div>
    `).join('');
}

function addCategory() {
    const input = document.getElementById('newCategoryInput');
    const value = input.value.trim();
    if (!value) return;
    const categories = getData(STORAGE_KEYS.CATEGORIES);
    if (!categories.includes(value)) {
        categories.push(value);
        setData(STORAGE_KEYS.CATEGORIES, categories);
    }
    input.value = '';
    renderCategoryList();
}

function deleteCategory(index) {
    const categories = getData(STORAGE_KEYS.CATEGORIES);
    categories.splice(index, 1);
    setData(STORAGE_KEYS.CATEGORIES, categories);
    renderCategoryList();
}

function saveReminderSettings() {
    const settings = {
        morning: document.getElementById('morningPush').checked,
        morningTime: document.getElementById('morningTime').value,
        evening: document.getElementById('eveningPush').checked,
        eveningTime: document.getElementById('eveningTime').value,
        task: document.getElementById('taskPush').checked,
        advance: document.getElementById('reminderAdvance').value
    };
    setData(STORAGE_KEYS.REMINDERS, [settings]);
}

function loadReminderSettings() {
    const settings = getData(STORAGE_KEYS.REMINDERS);
    if (settings.length > 0) {
        const s = settings[0];
        document.getElementById('morningPush').checked = s.morning || false;
        document.getElementById('morningTime').value = s.morningTime || '08:00';
        document.getElementById('eveningPush').checked = s.evening || false;
        document.getElementById('eveningTime').value = s.eveningTime || '21:00';
        document.getElementById('taskPush').checked = s.task || false;
        document.getElementById('reminderAdvance').value = s.advance || '15';
    }
}

// ===== 数据导入导出 =====
function exportData() {
    const data = {};
    Object.keys(STORAGE_KEYS).forEach(key => {
        data[key] = localStorage.getItem(STORAGE_KEYS[key]);
    });
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `shiliu_backup_${formatDate(new Date())}.json`;
    a.click();
    URL.revokeObjectURL(url);
}

function importData(event) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            const data = JSON.parse(e.target.result);
            Object.keys(STORAGE_KEYS).forEach(key => {
                if (data[key]) localStorage.setItem(STORAGE_KEYS[key], data[key]);
            });
            alert('导入成功！');
            renderAll();
            renderSettings();
        } catch (err) {
            alert('导入失败，请检查文件格式');
        }
    };
    reader.readAsText(file);
}

function clearAllData() {
    if (!confirm('确定要清空所有数据吗？此操作不可恢复！')) return;
    if (!confirm('再次确认：真的要清空全部数据吗？')) return;
    Object.keys(STORAGE_KEYS).forEach(key => {
        localStorage.removeItem(STORAGE_KEYS[key]);
    });
    initDefaultCategories();
    renderAll();
    renderSettings();
    alert('数据已清空');
}

// ===== 提醒 =====
function requestNotificationPermission() {
    if ('Notification' in window && Notification.permission === 'default') {
        setTimeout(() => Notification.requestPermission(), 5000);
    }
}

function checkReminders() {
    const settings = getData(STORAGE_KEYS.REMINDERS);
    if (settings.length === 0) return;
    const s = settings[0];
    const now = new Date();
    const today = formatDate(now);
    const currentTime = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');

    if (s.morning && s.morningTime === currentTime) {
        if (localStorage.getItem('last_morning') !== today) {
            sendNotification('☀️ 早安提醒', '新的一天开始了，查看今日计划吧');
            localStorage.setItem('last_morning', today);
        }
    }
    if (s.evening && s.eveningTime === currentTime) {
        if (localStorage.getItem('last_evening') !== today) {
            sendNotification('🌙 晚间提醒', '今天过得怎么样？写篇日记记录吧');
            localStorage.setItem('last_evening', today);
        }
    }
}

function sendNotification(title, body) {
    if ('Notification' in window && Notification.permission === 'granted') {
        try {
            new Notification(title, { body: body });
        } catch (e) {}
    }
}

// ===== 外观与背景 =====
function initAppearance() {
    const saved = localStorage.getItem(STORAGE_KEYS.APPEARANCE);
    const appearance = saved ? JSON.parse(saved) : {
        style: 'gradient',
        bgImage: null,
        overlayOpacity: 55,
        blur: 14
    };

    applyAppearance(appearance);

    const bgSelect = document.getElementById('bgStyleSelect');
    if (bgSelect) bgSelect.value = appearance.style;
    const overlayRange = document.getElementById('bgOverlayRange');
    if (overlayRange) overlayRange.value = appearance.overlayOpacity;
    const blurRange = document.getElementById('bgBlurRange');
    if (blurRange) blurRange.value = appearance.blur;
}

function applyAppearance(appearance) {
    const body = document.body;
    body.classList.remove('bg-custom');

    if (appearance.style === 'custom' && appearance.bgImage) {
        body.style.setProperty('--custom-bg-image', `url(${appearance.bgImage})`);
        body.classList.add('bg-custom');
        const preview = document.getElementById('bgPreview');
        if (preview) {
            preview.style.display = 'block';
            preview.style.backgroundImage = `url(${appearance.bgImage})`;
        }
    } else {
        body.style.removeProperty('--custom-bg-image');
        const preview = document.getElementById('bgPreview');
        if (preview) preview.style.display = 'none';
    }

    const overlay = document.querySelector('.overlay-tint') || createOverlay();
    if (overlay) {
        overlay.style.background = `rgba(248, 250, 252, ${appearance.overlayOpacity / 100})`;
    }

    document.documentElement.style.setProperty('--backdrop-blur', `saturate(180%) blur(${appearance.blur}px)`);
}

function createOverlay() {
    const div = document.createElement('div');
    div.className = 'overlay-tint';
    document.body.appendChild(div);
    return div;
}

function saveAppearance() {
    const appearance = {
        style: document.getElementById('bgStyleSelect').value,
        bgImage: localStorage.getItem(STORAGE_KEYS.APPEARANCE) ? JSON.parse(localStorage.getItem(STORAGE_KEYS.APPEARANCE)).bgImage : null,
        overlayOpacity: parseInt(document.getElementById('bgOverlayRange').value),
        blur: parseInt(document.getElementById('bgBlurRange').value)
    };

    const saved = localStorage.getItem(STORAGE_KEYS.APPEARANCE);
    if (saved) {
        const old = JSON.parse(saved);
        appearance.bgImage = old.bgImage || null;
    }

    localStorage.setItem(STORAGE_KEYS.APPEARANCE, JSON.stringify(appearance));
    applyAppearance(appearance);
}

function changeBgStyle() {
    const style = document.getElementById('bgStyleSelect').value;
    document.getElementById('customBgRow').style.display = style === 'custom' ? 'flex' : 'none';

    const saved = localStorage.getItem(STORAGE_KEYS.APPEARANCE);
    let appearance = saved ? JSON.parse(saved) : {};
    appearance.style = style;
    localStorage.setItem(STORAGE_KEYS.APPEARANCE, JSON.stringify(appearance));
    applyAppearance(appearance);
}

function handleBgUpload(event) {
    const file = event.target.files[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
        alert('图片不能超过 5MB');
        return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
        const saved = localStorage.getItem(STORAGE_KEYS.APPEARANCE);
        let appearance = saved ? JSON.parse(saved) : {};
        appearance.bgImage = e.target.result;
        appearance.style = 'custom';
        localStorage.setItem(STORAGE_KEYS.APPEARANCE, JSON.stringify(appearance));

        const bgSelect = document.getElementById('bgStyleSelect');
        if (bgSelect) bgSelect.value = 'custom';
        document.getElementById('customBgRow').style.display = 'flex';
        applyAppearance(appearance);
    };
    reader.readAsDataURL(file);
}

function resetBg() {
    const appearance = {
        style: 'gradient',
        bgImage: null,
        overlayOpacity: 55,
        blur: 14
    };
    localStorage.setItem(STORAGE_KEYS.APPEARANCE, JSON.stringify(appearance));

    document.getElementById('bgStyleSelect').value = 'gradient';
    document.getElementById('bgOverlayRange').value = 55;
    document.getElementById('bgBlurRange').value = 14;
    document.getElementById('customBgRow').style.display = 'none';
    document.getElementById('bgImageInput').value = '';

    applyAppearance(appearance);
}

function changeBgOverlay(value) {
    const saved = localStorage.getItem(STORAGE_KEYS.APPEARANCE);
    let appearance = saved ? JSON.parse(saved) : {};
    appearance.overlayOpacity = parseInt(value);
    localStorage.setItem(STORAGE_KEYS.APPEARANCE, JSON.stringify(appearance));
    applyAppearance(appearance);
}

function changeBlur(value) {
    const saved = localStorage.getItem(STORAGE_KEYS.APPEARANCE);
    let appearance = saved ? JSON.parse(saved) : {};
    appearance.blur = parseInt(value);
    localStorage.setItem(STORAGE_KEYS.APPEARANCE, JSON.stringify(appearance));
    applyAppearance(appearance);
}

// ===== 启动 =====
document.addEventListener('DOMContentLoaded', init);

// 弹窗遮罩点击关闭
document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('.modal-overlay').forEach(overlay => {
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) overlay.classList.remove('show');
        });
    });
});
