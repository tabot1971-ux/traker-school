/* Трекер целей — интерактивный прототип. Без сборки и внешних зависимостей. */
(function () {
  'use strict';

  var STORAGE_KEY = 'tracker-proto-v1';
  var seed = window.DEMO_DATA;

  var roleLabels = {
    director: 'Директор',
    admin: 'Администратор',
    deputy: 'Заместитель',
    employee: 'Сотрудник',
    teacher: 'Педагог'
  };

  var statusLabels = {
    draft: 'Черновик',
    active: 'В работе',
    paused: 'Приостановлена',
    completed: 'Завершена',
    cancelled: 'Отменена',
    not_started: 'Не начата',
    in_progress: 'В работе',
    blocked: 'Заблокирована',
    review: 'На проверке',
    done: 'Завершена'
  };

  var riskLabels = {
    planned: 'Запланировано',
    on_track: 'В графике',
    at_risk: 'Под риском',
    overdue: 'Просрочено',
    none: '—'
  };

  var priorityLabels = {
    low: 'Низкий',
    normal: 'Обычный',
    high: 'Высокий',
    critical: 'Критический'
  };

  function deepClone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function loadData() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && parsed.version === seed.version && parsed.goals && parsed.users) {
          return parsed;
        }
      }
    } catch (error) {
      /* localStorage может быть недоступен в file:// */
    }
    return deepClone(seed);
  }

  var data = loadData();
  if (!data.session || !data.session.currentUserId) {
    data.session = { currentUserId: 'u-director' };
  }

  var state = {
    currentUserId: data.session.currentUserId,
    route: parseHash(),
    filters: { q: '', direction: 'all', status: 'all', risk: 'all' },
    dashboardDirection: 'all',
    goalsView: 'list',
    expandedStages: {},
    taskTab: 'assignee',
    openTaskId: null,
    notifOpen: false,
    profileOpen: false,
    modal: null,
    searchDraft: ''
  };

  function saveData() {
    data.session.currentUserId = state.currentUserId;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (error) {
      /* Прототип продолжает работать без сохранения. */
    }
  }

  function $(selector, root) {
    return (root || document).querySelector(selector);
  }

  function $all(selector, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(selector));
  }

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function uid(prefix) {
    return prefix + '-' + Math.random().toString(36).slice(2, 8);
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function round(value) {
    return Math.round(value || 0);
  }

  function sum(list, getter) {
    return list.reduce(function (total, item) { return total + getter(item); }, 0);
  }

  function plural(number, one, few, many) {
    var n = Math.abs(number) % 100;
    var n1 = n % 10;
    if (n > 10 && n < 20) return many;
    if (n1 > 1 && n1 < 5) return few;
    if (n1 === 1) return one;
    return many;
  }

  function parseDate(value) {
    if (!value) return null;
    if (value instanceof Date) return value;
    var parts = String(value).slice(0, 10).split('-').map(Number);
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }

  function today() {
    return parseDate(data.today);
  }

  function daysBetween(from, to) {
    if (!from || !to) return 0;
    return Math.round((to.getTime() - from.getTime()) / 86400000);
  }

  function formatDate(value, short) {
    var date = parseDate(value);
    if (!date) return '';
    var day = String(date.getDate()).padStart(2, '0');
    var month = String(date.getMonth() + 1).padStart(2, '0');
    if (short) return day + '.' + month;
    return day + '.' + month + '.' + date.getFullYear();
  }

  function formatDateTime(value) {
    if (!value) return '';
    var date = new Date(value);
    if (isNaN(date.getTime())) return '';
    var day = String(date.getDate()).padStart(2, '0');
    var month = String(date.getMonth() + 1).padStart(2, '0');
    var hours = String(date.getHours()).padStart(2, '0');
    var minutes = String(date.getMinutes()).padStart(2, '0');
    return day + '.' + month + ', ' + hours + ':' + minutes;
  }

  function nowISO() {
    return new Date().toISOString();
  }

  function currentUser() {
    return data.users.find(function (user) { return user.id === state.currentUserId; }) || data.users[0];
  }

  function userById(id) {
    return data.users.find(function (user) { return user.id === id; }) || null;
  }

  function goalById(id) {
    return data.goals.find(function (goal) { return goal.id === id; }) || null;
  }

  function stageById(goal, id) {
    return goal.stages.find(function (stage) { return stage.id === id; }) || null;
  }

  function findTask(taskId) {
    for (var i = 0; i < data.goals.length; i += 1) {
      var goal = data.goals[i];
      for (var j = 0; j < goal.stages.length; j += 1) {
        var stage = goal.stages[j];
        var task = stage.tasks.find(function (item) { return item.id === taskId; });
        if (task) return { goal: goal, stage: stage, task: task };
      }
    }
    return null;
  }

  function role() {
    return currentUser().role;
  }

  function isAdmin() {
    return role() === 'director' || role() === 'admin';
  }

  function canSeeDashboard() {
    return ['director', 'admin', 'deputy'].indexOf(role()) !== -1;
  }

  function canSeeReports() {
    return ['director', 'admin', 'deputy'].indexOf(role()) !== -1;
  }

  function canCreateGoal() {
    return ['director', 'admin', 'deputy'].indexOf(role()) !== -1;
  }

  function canManageGoal(goal) {
    return isAdmin() || goal.ownerId === state.currentUserId || goal.curatorId === state.currentUserId;
  }

  function canSeeGoal(goal) {
    if (!goal) return false;
    if (goal.visibility !== 'participants') return true;
    if (isAdmin()) return true;
    if (goal.ownerId === state.currentUserId || goal.curatorId === state.currentUserId) return true;
    return goal.stages.some(function (stage) {
      return stage.tasks.some(function (task) {
        return task.assigneeId === state.currentUserId || task.reviewerId === state.currentUserId;
      });
    });
  }

  function visibleGoals() {
    return data.goals.filter(canSeeGoal);
  }

  function canEditChecklist(task, goal) {
    if (task.status === 'review' && !isAdmin() && task.assigneeId !== state.currentUserId) return false;
    return isAdmin() || task.assigneeId === state.currentUserId || goal.ownerId === state.currentUserId || goal.curatorId === state.currentUserId;
  }

  function canSubmitTask(task, goal) {
    return ['not_started', 'in_progress', 'blocked'].indexOf(task.status) !== -1 &&
      (task.assigneeId === state.currentUserId || canManageGoal(goal));
  }

  function canReviewTask(task) {
    return task.status === 'review' && (task.reviewerId === state.currentUserId || isAdmin());
  }

  function canReopenTask(task, goal) {
    return task.status === 'done' && (isAdmin() || goal.curatorId === state.currentUserId);
  }

  function permissionError() {
    toast('Недостаточно прав для этого действия', 'error');
  }

  /* Расчёты */
  function taskProgress(task) {
    if (task.status === 'cancelled') return null;
    if (task.status === 'done') return 100;
    var items = task.checklist.filter(function (item) { return !item.deleted; });
    if (items.length) {
      var total = sum(items, function (item) { return item.weight || 1; });
      var done = sum(items.filter(function (item) { return item.done; }), function (item) { return item.weight || 1; });
      return total ? (done / total) * 100 : 0;
    }
    return task.manualProgress || 0;
  }

  function stageProgress(stage) {
    if (stage.status === 'done') return 100;
    if (stage.status === 'cancelled') return null;
    var tasks = stage.tasks.filter(function (task) { return task.status !== 'cancelled'; });
    if (!tasks.length) return stage.manualProgress || 0;
    var active = tasks.filter(function (task) { return taskProgress(task) !== null; });
    var total = sum(active, function (task) { return task.weight || 1; });
    var weighted = sum(active, function (task) { return taskProgress(task) * (task.weight || 1); });
    return total ? weighted / total : 0;
  }

  function goalProgress(goal) {
    if (goal.status === 'completed') return 100;
    if (goal.status === 'cancelled') return null;
    var stages = goal.stages.filter(function (stage) { return stage.status !== 'cancelled'; });
    if (stages.length) {
      var active = stages.filter(function (stage) { return stageProgress(stage) !== null; });
      var total = sum(active, function (stage) { return stage.weight || 1; });
      var weighted = sum(active, function (stage) { return stageProgress(stage) * (stage.weight || 1); });
      return total ? weighted / total : 0;
    }
    return 0;
  }

  function expectedProgress(startDate, dueDate) {
    var start = parseDate(startDate);
    var due = parseDate(dueDate);
    var now = today();
    if (!start || !due) return 0;
    if (now <= start) return 0;
    if (now >= due) return 100;
    var total = daysBetween(start, due);
    if (total <= 0) return 100;
    return clamp((daysBetween(start, now) / total) * 100, 0, 100);
  }

  function taskRisk(task) {
    if (task.status === 'done' || task.status === 'cancelled') return 'none';
    var now = today();
    if (now < parseDate(task.startDate)) return 'planned';
    if (now > parseDate(task.dueDate)) return 'overdue';
    if (task.status === 'blocked') return 'at_risk';
    var progress = taskProgress(task) || 0;
    var expected = expectedProgress(task.startDate, task.dueDate);
    if (progress < expected - 15) return 'at_risk';
    if (daysBetween(now, parseDate(task.dueDate)) <= 3 && progress < 80) return 'at_risk';
    return 'on_track';
  }

  function stageRisk(stage) {
    if (stage.status === 'done' || stage.status === 'cancelled') return 'none';
    var now = today();
    if (now > parseDate(stage.dueDate)) return 'overdue';
    var risks = stage.tasks.map(taskRisk);
    if (risks.indexOf('overdue') !== -1) return 'at_risk';
    if (risks.indexOf('at_risk') !== -1) return 'at_risk';
    if (now < parseDate(stage.startDate)) return 'planned';
    var progress = stageProgress(stage) || 0;
    var expected = expectedProgress(stage.startDate, stage.dueDate);
    if (progress < expected - 15) return 'at_risk';
    return 'on_track';
  }

  function goalRisk(goal) {
    if (goal.status === 'completed' || goal.status === 'cancelled') return 'none';
    var now = today();
    if (now > parseDate(goal.dueDate)) return 'overdue';
    var risks = goal.stages.map(stageRisk);
    if (risks.indexOf('overdue') !== -1) return 'at_risk';
    if (risks.indexOf('at_risk') !== -1) return 'at_risk';
    var progress = goalProgress(goal) || 0;
    var expected = expectedProgress(goal.startDate, goal.dueDate);
    if (progress < expected - 15) return 'at_risk';
    return 'on_track';
  }

  function goalStats(goal) {
    var stages = goal.stages.filter(function (stage) { return stage.status !== 'cancelled'; });
    var tasks = [];
    stages.forEach(function (stage) {
      tasks = tasks.concat(stage.tasks.filter(function (task) { return task.status !== 'cancelled'; }));
    });
    return {
      stagesTotal: stages.length,
      stagesDone: stages.filter(function (stage) { return stage.status === 'done'; }).length,
      tasksTotal: tasks.length,
      tasksDone: tasks.filter(function (task) { return task.status === 'done'; }).length,
      overdue: tasks.filter(function (task) { return taskRisk(task) === 'overdue'; }).length,
      review: tasks.filter(function (task) { return task.status === 'review'; }).length
    };
  }

  function taskChecklistStats(task) {
    var items = task.checklist.filter(function (item) { return !item.deleted; });
    return {
      total: items.length,
      done: items.filter(function (item) { return item.done; }).length
    };
  }

  function tasksForUser(mode) {
    var result = [];
    visibleGoals().forEach(function (goal) {
      goal.stages.forEach(function (stage) {
        stage.tasks.forEach(function (task) {
          if (task.status === 'cancelled') return;
          if (mode === 'assignee' && task.assigneeId === state.currentUserId) {
            result.push({ goal: goal, stage: stage, task: task });
          }
          if (mode === 'review' && task.status === 'review' && (task.reviewerId === state.currentUserId || isAdmin())) {
            result.push({ goal: goal, stage: stage, task: task });
          }
        });
      });
    });
    return result.sort(function (a, b) {
      var riskOrder = { overdue: 0, at_risk: 1, on_track: 2, planned: 3, none: 4 };
      var riskDiff = (riskOrder[taskRisk(a.task)] || 9) - (riskOrder[taskRisk(b.task)] || 9);
      if (riskDiff) return riskDiff;
      return parseDate(a.task.dueDate) - parseDate(b.task.dueDate);
    });
  }

  function taskBadgeCount() {
    var assignee = tasksForUser('assignee').filter(function (item) { return item.task.status !== 'done'; }).length;
    var review = tasksForUser('review').length;
    return assignee + review;
  }

  /* Иконки и общие элементы */
  function icon(name, className) {
    return '<svg class="icon ' + (className || '') + '" aria-hidden="true"><use href="#i-' + name + '"></use></svg>';
  }

  function avatar(user, size) {
    if (!user) return '<span class="avatar ' + (size || '') + '">?</span>';
    return '<span class="avatar ' + (size || '') + '" style="--av:' + esc(user.color) + '" title="' + esc(user.name) + '">' + esc(user.initials) + '</span>';
  }

  function statusChip(status) {
    var iconName = 'clock';
    if (status === 'done' || status === 'completed') iconName = 'check';
    if (status === 'review') iconName = 'info';
    if (status === 'blocked' || status === 'overdue') iconName = 'alert';
    if (status === 'cancelled') iconName = 'x';
    return '<span class="chip chip--' + esc(status) + '">' + icon(iconName) + esc(statusLabels[status] || status) + '</span>';
  }

  function riskBadge(risk, dueDate) {
    if (!risk || risk === 'none') return '<span class="chip chip--none">—</span>';
    var text = riskLabels[risk] || risk;
    if (risk === 'overdue' && dueDate) {
      var days = Math.max(0, daysBetween(parseDate(dueDate), today()));
      if (days > 0) text = 'Просрочено на ' + days + ' ' + plural(days, 'день', 'дня', 'дней');
    }
    var iconName = risk === 'overdue' ? 'alert' : risk === 'at_risk' ? 'alert' : risk === 'on_track' ? 'check' : 'clock';
    return '<span class="chip chip--' + esc(risk) + '">' + icon(iconName) + esc(text) + '</span>';
  }

  function priorityChip(priority) {
    if (!priority) return '';
    return '<span class="chip chip--' + esc(priority) + '">' + esc(priorityLabels[priority] || priority) + '</span>';
  }

  function roleChip(user) {
    var cls = user.role === 'director' || user.role === 'admin' ? 'chip--active' : 'chip--ghost';
    return '<span class="chip ' + cls + '">' + esc(roleLabels[user.role] || user.role) + '</span>';
  }

  function progressBar(value, className) {
    var safe = clamp(round(value), 0, 100);
    return '<div class="progress ' + (className || '') + '" role="progressbar" aria-label="Прогресс выполнения" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + safe + '"><span style="width:' + safe + '%"></span></div>';
  }

  function progressRow(value, className) {
    return '<div class="progress-row">' + progressBar(value, className || '') + '<b>' + round(value) + '%</b></div>';
  }

  function dueLabel(task) {
    if (task.status === 'done') return 'Завершена ' + formatDate(task.completedAt || task.dueDate, true);
    var days = daysBetween(today(), parseDate(task.dueDate));
    if (days < 0) return 'Просрочено на ' + Math.abs(days) + ' ' + plural(Math.abs(days), 'день', 'дня', 'дней');
    if (days === 0) return 'Сегодня';
    if (days === 1) return 'Завтра';
    return 'Через ' + days + ' ' + plural(days, 'день', 'дня', 'дней');
  }

  function ownerName(goal) {
    var user = userById(goal.ownerId);
    return user ? user.short : '—';
  }

  function emptyState(iconName, title, text, actionHtml) {
    return '<div class="empty"><div class="empty__icon">' + icon(iconName) + '</div><h3>' + esc(title) + '</h3><p>' + esc(text) + '</p>' + (actionHtml || '') + '</div>';
  }

  function pageHeader(title, subtitle, actions) {
    return '<div class="page-head"><div><h1>' + esc(title) + '</h1><p class="page-subtitle">' + esc(subtitle) + '</p></div><div class="page-actions">' + (actions || '') + '</div></div>';
  }

  function toast(message, type) {
    var root = $('#toastRoot');
    if (!root) return;
    var el = document.createElement('div');
    el.className = 'toast toast--' + (type || 'info');
    var iconName = type === 'error' ? 'alert' : type === 'success' ? 'check' : 'info';
    el.innerHTML = icon(iconName) + '<span>' + esc(message) + '</span>';
    root.appendChild(el);
    window.setTimeout(function () {
      el.style.opacity = '0';
      el.style.transform = 'translateY(6px)';
      window.setTimeout(function () { el.remove(); }, 180);
    }, 3600);
  }

  /* Роутинг */
  function parseHash() {
    var hash = window.location.hash.replace(/^#\/?/, '');
    if (!hash) return { name: 'dashboard' };
    var parts = hash.split('/').filter(Boolean);
    if (parts[0] === 'goal') return { name: 'goal', id: parts[1] };
    if (parts[0] === 'admin') {
      if (parts[1] === 'settings') return { name: 'settings' };
      return { name: 'adminUsers' };
    }
    if (parts[0] === 'tasks') return { name: 'tasks' };
    if (parts[0] === 'goals') return { name: 'goals' };
    if (parts[0] === 'reports') return { name: 'reports' };
    return { name: 'dashboard' };
  }

  function routePath(name, id) {
    if (name === 'goal') return '#/goal/' + id;
    if (name === 'adminUsers') return '#/admin/users';
    if (name === 'settings') return '#/admin/settings';
    if (name === 'dashboard') return '#/dashboard';
    if (name === 'goals') return '#/goals';
    if (name === 'tasks') return '#/tasks';
    if (name === 'reports') return '#/reports';
    return '#/dashboard';
  }

  function defaultPath() {
    return canSeeDashboard() ? '#/dashboard' : '#/tasks';
  }

  function routeAllowed(route) {
    if (route.name === 'dashboard') return canSeeDashboard();
    if (route.name === 'reports') return canSeeReports();
    if (route.name === 'adminUsers' || route.name === 'settings') return isAdmin();
    return true;
  }

  function go(path) {
    if (window.location.hash === path) {
      state.route = parseHash();
      refresh({ scrollTop: true });
      return;
    }
    window.location.hash = path;
  }

  function navigate(path) {
    closeOverlays();
    go(path);
  }

  function closeOverlays() {
    state.openTaskId = null;
    state.modal = null;
    state.notifOpen = false;
    state.profileOpen = false;
  }

  /* Shell */
  function renderSidebar() {
    var user = currentUser();
    var nav = [];
    if (canSeeDashboard()) {
      nav.push({ path: '#/dashboard', label: 'Дашборд', icon: 'home', active: state.route.name === 'dashboard' });
    }
    nav.push({ path: '#/goals', label: 'Цели', icon: 'target', active: state.route.name === 'goals' || state.route.name === 'goal' });
    nav.push({ path: '#/tasks', label: 'Мои задачи', icon: 'check-square', active: state.route.name === 'tasks', badge: taskBadgeCount() });
    if (canSeeReports()) {
      nav.push({ path: '#/reports', label: 'Отчёты', icon: 'chart', active: state.route.name === 'reports' });
    }
    if (isAdmin()) {
      nav.push({ path: '#/admin/users', label: 'Пользователи', icon: 'users', active: state.route.name === 'adminUsers' });
      nav.push({ path: '#/admin/settings', label: 'Настройки', icon: 'settings', active: state.route.name === 'settings' });
    }

    var navHtml = nav.map(function (item) {
      return '<a class="nav-item' + (item.active ? ' is-active' : '') + '" href="' + item.path + '" data-nav="' + item.path + '" title="' + esc(item.label) + '" aria-label="' + esc(item.label) + '">' +
        icon(item.icon) +
        '<span class="nav-label">' + esc(item.label) + '</span>' +
        (item.badge ? '<span class="nav-badge">' + item.badge + '</span>' : '') +
        '</a>';
    }).join('');

    $('#sidebar').innerHTML =
      '<div class="brand">' +
        '<img class="brand__logo" src="assets/logo.jpg" alt="Логотип МБОО СОШ №10">' +
        '<div class="brand__text"><strong>Трекер целей</strong><span>МБОО СОШ №10 · Лобня</span></div>' +
      '</div>' +
      '<nav class="nav" aria-label="Разделы">' +
        '<div class="nav-section">Работа</div>' + navHtml +
      '</nav>' +
      '<div class="sidebar-footer">' +
        avatar(user) +
        '<div class="sidebar-user"><strong>' + esc(user.short) + '</strong><span>' + esc(roleLabels[user.role]) + '</span></div>' +
        '<button class="sidebar-reset" type="button" data-action="reset-demo" title="Сбросить демо-данные" aria-label="Сбросить демо-данные">' + icon('rotate') + '</button>' +
      '</div>';
  }

  function pageTitleInfo() {
    var route = state.route;
    if (route.name === 'goal') {
      var goal = goalById(route.id);
      return { title: goal ? goal.title : 'Цель', subtitle: goal ? goal.direction : 'Цели' };
    }
    if (route.name === 'goals') return { title: 'Цели', subtitle: 'Портфель целей школы' };
    if (route.name === 'tasks') return { title: 'Мои задачи', subtitle: 'Личный фокус на сегодня' };
    if (route.name === 'reports') return { title: 'Отчёты', subtitle: 'Выгрузки и печать' };
    if (route.name === 'adminUsers') return { title: 'Пользователи', subtitle: 'Доступы и роли' };
    if (route.name === 'settings') return { title: 'Настройки', subtitle: 'Правила прогресса и почта' };
    return { title: 'Дашборд', subtitle: 'Демо-режим · ' + formatDate(data.today) };
  }

  function roleOptionsHtml(selectedId) {
    return data.users.filter(function (item) { return !item.status || item.status === 'active'; }).map(function (item) {
      return '<option value="' + esc(item.id) + '"' + (item.id === selectedId ? ' selected' : '') + '>' + esc(roleLabels[item.role]) + ' · ' + esc(item.short) + '</option>';
    }).join('');
  }

  function renderTopbar() {
    var user = currentUser();
    var unread = data.notifications.filter(function (item) { return item.userId === user.id && !item.read; }).length;
    var title = pageTitleInfo();
    var options = roleOptionsHtml(user.id);

    $('#topbar').innerHTML =
      '<div class="topbar-title"><strong>' + esc(title.title) + '</strong><span>' + esc(title.subtitle) + '</span></div>' +
      '<div class="topbar-search">' + icon('search') + '<input id="globalSearch" type="search" placeholder="Поиск целей и задач..." value="' + esc(state.filters.q) + '" aria-label="Глобальный поиск"></div>' +
      '<div class="topbar-actions">' +
        '<div class="demo-switch" title="Демо-режим: переключение роли"><span class="demo-switch__dot"></span><label>Демо</label><select id="roleSwitch" aria-label="Демо-роль">' + options + '</select></div>' +
        '<button class="icon-btn' + (state.notifOpen ? ' is-active' : '') + '" type="button" data-action="toggle-notif" aria-label="Уведомления' + (unread ? ', непрочитанных: ' + unread : '') + '">' + icon('bell') + (unread ? '<span class="badge-dot">' + unread + '</span>' : '') + '</button>' +
        '<button class="avatar-btn' + (state.profileOpen ? ' is-active' : '') + '" type="button" data-action="toggle-profile" aria-label="' + esc(user.initials) + ' — профиль"><span aria-hidden="true">' + avatar(user) + '</span></button>' +
      '</div>' +
      renderNotificationPanel() +
      renderProfilePanel();
  }

  function renderNotificationPanel() {
    if (!state.notifOpen) return '';
    var user = currentUser();
    var items = data.notifications.filter(function (item) { return item.userId === user.id; });
    var list = items.length ? items.map(function (item) {
      var iconName = item.type === 'risk' || item.type === 'overdue' ? 'alert' : item.type === 'review' ? 'info' : item.type === 'done' ? 'check' : 'bell';
      return '<button class="notif-item' + (!item.read ? ' is-unread' : '') + '" type="button" data-notification="' + esc(item.id) + '">' +
        '<span class="notif-item__icon">' + icon(iconName) + '</span>' +
        '<span class="notif-item__body"><span class="notif-item__title">' + esc(item.title) + '</span><span class="notif-item__text">' + esc(item.text) + '</span><span class="notif-item__time">' + formatDateTime(item.createdAt) + '</span></span>' +
        '</button>';
    }).join('') : '<div class="notif-empty">Новых уведомлений нет</div>';

    return '<div class="notif-panel" role="dialog" aria-label="Уведомления">' +
      '<div class="notif-panel__head"><strong>Уведомления</strong><button class="link-btn" type="button" data-action="mark-all-read">Прочитать все</button></div>' +
      list +
      '</div>';
  }

  function renderProfilePanel() {
    if (!state.profileOpen) return '';
    var user = currentUser();
    return '<div class="profile-panel" role="dialog" aria-label="Профиль">' +
      '<div class="profile-panel__head">' + avatar(user, 'avatar--lg') + '<div><strong>' + esc(user.name) + '</strong><span>' + esc(roleLabels[user.role]) + ' · ' + esc(user.email) + '</span></div></div>' +
      '<div class="profile-panel__actions">' +
        (isAdmin() ? '<button class="btn btn--ghost" type="button" data-nav="#/admin/users">' + icon('users') + 'Пользователи</button>' : '') +
        '<button class="btn btn--ghost" type="button" data-action="reset-demo">' + icon('rotate') + 'Сбросить демо-данные</button>' +
        '<button class="btn btn--ghost" type="button" data-action="about">' + icon('info') + 'О прототипе</button>' +
      '</div>' +
      '</div>';
  }

  function renderBottomNav() {
    var homePath = canSeeDashboard() ? '#/dashboard' : '#/tasks';
    var homeActive = canSeeDashboard() ? state.route.name === 'dashboard' : state.route.name === 'tasks';
    var html =
      '<a class="bottom-nav__item' + (homeActive ? ' is-active' : '') + '" href="' + homePath + '" data-nav="' + homePath + '">' + icon('home') + '<span>Главная</span></a>' +
      '<a class="bottom-nav__item' + (state.route.name === 'goals' || state.route.name === 'goal' ? ' is-active' : '') + '" href="#/goals" data-nav="#/goals">' + icon('target') + '<span>Цели</span></a>' +
      (canSeeDashboard() ? '<a class="bottom-nav__item' + (state.route.name === 'tasks' ? ' is-active' : '') + '" href="#/tasks" data-nav="#/tasks">' + icon('check-square') + '<span>Задачи</span></a>' : '') +
      '<button class="bottom-nav__item" type="button" data-action="open-more">' + icon('more') + '<span>Ещё</span></button>';
    $('#bottomNav').innerHTML = html;
  }

  /* Dashboard */
  function renderDashboard() {
    var direction = state.dashboardDirection;
    var goals = visibleGoals().filter(function (goal) { return direction === 'all' || goal.direction === direction; });
    var active = goals.filter(function (goal) { return goal.status === 'active'; });
    var completed = goals.filter(function (goal) { return goal.status === 'completed'; });
    var avg = active.length ? active.reduce(function (total, goal) { return total + goalProgress(goal); }, 0) / active.length : 0;
    var atRisk = active.filter(function (goal) { return goalRisk(goal) === 'at_risk'; }).length;
    var overdue = 0;
    var attention = [];
    active.forEach(function (goal) {
      goal.stages.forEach(function (stage) {
        stage.tasks.forEach(function (task) {
          if (taskRisk(task) === 'overdue') {
            overdue += 1;
            attention.push({ goal: goal, stage: stage, task: task, type: 'task' });
          }
        });
      });
      if (goalRisk(goal) === 'at_risk') attention.push({ goal: goal, type: 'goal' });
    });
    attention.sort(function (a, b) {
      var aDue = a.task ? parseDate(a.task.dueDate) : parseDate(a.goal.dueDate);
      var bDue = b.task ? parseDate(b.task.dueDate) : parseDate(b.goal.dueDate);
      return aDue - bDue;
    });
    attention = attention.slice(0, 5);

    var directionOptions = ['all'].concat(data.directions).map(function (item) {
      return '<option value="' + esc(item) + '"' + (direction === item ? ' selected' : '') + '>' + (item === 'all' ? 'Все направления' : esc(item)) + '</option>';
    }).join('');

    var kpi =
      '<div class="kpi-grid">' +
        kpiCard('Целей в работе', active.length, 'target', '') +
        kpiCard('Средний прогресс', round(avg) + '%', 'chart', '') +
        kpiCard('Под риском', atRisk, 'alert', atRisk ? 'kpi--warning' : '') +
        kpiCard('Просрочено задач', overdue, 'clock', overdue ? 'kpi--danger' : '') +
        kpiCard('Завершено за период', completed.length, 'check-square', 'kpi--success') +
      '</div>';

    var attentionHtml = attention.length ? attention.map(function (item) {
      if (item.type === 'task') {
        return '<button class="attention-item ' + (taskRisk(item.task) === 'overdue' ? 'attention-item--danger' : '') + '" type="button" data-task="' + esc(item.task.id) + '">' +
          '<span class="attention-item__icon">' + icon('alert') + '</span>' +
          '<span class="attention-item__body"><span class="attention-item__title">' + esc(item.task.title) + '</span><span class="attention-item__meta">' + esc(item.goal.title) + ' · ' + esc(dueLabel(item.task)) + '</span></span>' +
          '<span class="attention-item__arrow">' + icon('chevron-right') + '</span></button>';
      }
      return '<button class="attention-item attention-item--info" type="button" data-goal="' + esc(item.goal.id) + '">' +
        '<span class="attention-item__icon">' + icon('alert') + '</span>' +
        '<span class="attention-item__body"><span class="attention-item__title">' + esc(item.goal.title) + '</span><span class="attention-item__meta">Цель под риском · срок ' + formatDate(item.goal.dueDate) + '</span></span>' +
        '<span class="attention-item__arrow">' + icon('chevron-right') + '</span></button>';
    }).join('') : '<div class="empty" style="padding:22px"><div class="empty__icon">' + icon('check') + '</div><h3>Всё в графике</h3><p>Просрочек и рисков нет.</p></div>';

    var portfolio = goals.slice().sort(function (a, b) {
      var order = { overdue: 0, at_risk: 1, on_track: 2, planned: 3, none: 4 };
      var riskDiff = (order[goalRisk(a)] || 9) - (order[goalRisk(b)] || 9);
      if (riskDiff) return riskDiff;
      return parseDate(a.dueDate) - parseDate(b.dueDate);
    });

    var directionBars = data.directions.map(function (item) {
      var list = active.filter(function (goal) { return goal.direction === item; });
      if (!list.length) return '';
      var value = list.reduce(function (total, goal) { return total + goalProgress(goal); }, 0) / list.length;
      return '<div class="bar-item"><div class="bar-item__top"><span>' + esc(item) + '</span><b>' + round(value) + '%</b></div>' + progressBar(value) + '</div>';
    }).join('');

    var activity = [
      { user: userById('u-teacher-1'), text: 'собрала банк тренировочных заданий и отправила на проверку', time: '09.04, 15:20' },
      { user: userById('u-admin'), text: 'настроил резервное копирование и тестирует восстановление', time: '09.04, 10:15' },
      { user: userById('u-deputy-vr'), text: 'завершила цель «Школьный фестиваль „Семья и школа“»', time: '20.03, 18:30' }
    ].map(function (item) {
      return '<div class="activity-item">' + avatar(item.user, 'avatar--sm') + '<div class="activity-item__body">' + esc(item.user.short) + ' ' + esc(item.text) + '<div class="activity-item__time">' + esc(item.time) + '</div></div></div>';
    }).join('');

    return pageHeader('Дашборд', 'Демо-режим · ' + formatDate(data.today) + ' · учебный год 2026/2027',
      '<select class="select" id="dashboardDirection" style="width:auto;min-width:190px" aria-label="Направление">' + directionOptions + '</select>' +
      '<button class="btn btn--secondary" type="button" data-action="refresh">' + icon('refresh') + 'Обновить</button>' +
      (canCreateGoal() ? '<button class="btn btn--primary" type="button" data-action="create-goal">' + icon('plus') + 'Создать цель</button>' : '')
    ) + kpi +
    '<div class="dash-split">' +
      '<div>' +
        '<div class="card card--pad">' +
          '<div class="card-head"><h2>Требуют внимания</h2><span class="chip chip--ghost">' + attention.length + '</span></div>' +
          '<div class="attention-list">' + attentionHtml + '</div>' +
        '</div>' +
        '<div class="card card--pad section">' +
          '<div class="card-head"><h2>Портфель целей</h2><a class="link-btn" href="#/goals" data-nav="#/goals">Все цели →</a></div>' +
          '<div class="desktop-only">' + renderGoalsTable(portfolio, true) + '</div>' +
          '<div class="mobile-only mobile-cards">' + portfolio.map(renderGoalCard).join('') + '</div>' +
        '</div>' +
      '</div>' +
      '<div class="stack">' +
        '<div class="card card--pad">' +
          '<div class="card-head"><h3>Прогресс по направлениям</h3></div>' +
          '<div class="bar-list">' + (directionBars || '<p class="muted small">Нет активных целей</p>') + '</div>' +
        '</div>' +
        '<div class="card card--pad">' +
          '<div class="card-head"><h3>Последние события</h3></div>' +
          '<div class="activity-list">' + activity + '</div>' +
        '</div>' +
      '</div>' +
    '</div>';
  }

  function kpiCard(label, value, iconName, modifier) {
    return '<div class="kpi ' + (modifier || '') + '"><div class="kpi__top"><span class="kpi__label">' + esc(label) + '</span><span class="kpi__icon">' + icon(iconName) + '</span></div><div class="kpi__value">' + esc(value) + '</div></div>';
  }

  /* Goals list */
  function filteredGoals() {
    var q = state.filters.q.trim().toLowerCase();
    return visibleGoals().filter(function (goal) {
      if (state.filters.direction !== 'all' && goal.direction !== state.filters.direction) return false;
      if (state.filters.status !== 'all' && goal.status !== state.filters.status) return false;
      if (state.filters.risk !== 'all' && goalRisk(goal) !== state.filters.risk) return false;
      if (!q) return true;
      var haystack = [goal.title, goal.description, goal.direction, ownerName(goal)].join(' ').toLowerCase();
      var taskMatch = goal.stages.some(function (stage) {
        return stage.tasks.some(function (task) { return task.title.toLowerCase().indexOf(q) !== -1; });
      });
      return haystack.indexOf(q) !== -1 || taskMatch;
    });
  }

  function renderGoals() {
    var list = filteredGoals();
    var directionOptions = ['all'].concat(data.directions).map(function (item) {
      return '<option value="' + esc(item) + '"' + (state.filters.direction === item ? ' selected' : '') + '>' + (item === 'all' ? 'Все направления' : esc(item)) + '</option>';
    }).join('');
    var statusOptions = [['all', 'Все статусы'], ['active', 'В работе'], ['completed', 'Завершена'], ['paused', 'Приостановлена']].map(function (item) {
      return '<option value="' + item[0] + '"' + (state.filters.status === item[0] ? ' selected' : '') + '>' + item[1] + '</option>';
    }).join('');
    var riskOptions = [['all', 'Любой риск'], ['on_track', 'В графике'], ['at_risk', 'Под риском'], ['overdue', 'Просрочено']].map(function (item) {
      return '<option value="' + item[0] + '"' + (state.filters.risk === item[0] ? ' selected' : '') + '>' + item[1] + '</option>';
    }).join('');

    var viewToggle = '<div class="segmented" role="group" aria-label="Вид целей">' +
      '<button class="seg-btn' + (state.goalsView === 'list' ? ' is-active' : '') + '" type="button" data-action="goals-view" data-view="list">Список</button>' +
      '<button class="seg-btn' + (state.goalsView === 'board' ? ' is-active' : '') + '" type="button" data-action="goals-view" data-view="board">Доска</button>' +
      '</div>';
    return pageHeader('Цели', 'Портфель целей школы · ' + formatDate(data.today),
      viewToggle + (canCreateGoal() ? '<button class="btn btn--primary" type="button" data-action="create-goal">' + icon('plus') + 'Создать цель</button>' : '')
    ) +
    '<div class="card card--pad">' +
      '<div class="filters">' +
        '<div class="search-field"><span>' + icon('search') + '</span><input class="input" data-filter="q" value="' + esc(state.filters.q) + '" placeholder="Поиск по цели или задаче" aria-label="Поиск целей"></div>' +
        '<select class="select" data-filter="direction" aria-label="Направление">' + directionOptions + '</select>' +
        '<select class="select" data-filter="status" aria-label="Статус">' + statusOptions + '</select>' +
        '<select class="select" data-filter="risk" aria-label="Риск">' + riskOptions + '</select>' +
        '<button class="btn btn--ghost filter-clear" type="button" data-action="clear-filters">' + icon('x') + 'Сбросить</button>' +
      '</div>' +
      '<div id="goalsCount" class="muted small" style="margin-bottom:10px">' + list.length + ' ' + plural(list.length, 'цель', 'цели', 'целей') + '</div>' +
      '<div id="goalsList">' + renderGoalsList(list) + '</div>' +
    '</div>';
  }

  function renderGoalsList(list) {
    if (!list.length) {
      return emptyState('target', 'Целей не найдено', 'Измените фильтры или создайте новую цель.');
    }
    if (state.goalsView === 'board') return renderGoalsBoard(list);
    return '<div class="desktop-only">' + renderGoalsTable(list) + '</div><div class="mobile-only mobile-cards">' + list.map(renderGoalCard).join('') + '</div>';
  }

  function renderGoalsBoard(list) {
    var columns = [
      { key: 'active', label: 'В работе' },
      { key: 'paused', label: 'Приостановлена' },
      { key: 'completed', label: 'Завершена' }
    ];
    return '<div class="kanban" aria-label="Доска целей">' + columns.map(function (column) {
      var items = list.filter(function (goal) { return goal.status === column.key; });
      return '<section class="kanban-col" data-board-status="' + column.key + '">' +
        '<div class="kanban-col__head"><strong>' + column.label + '</strong><span class="count">' + items.length + '</span></div>' +
        '<div class="kanban-cards">' + (items.length ? items.map(renderKanbanCard).join('') : '<div class="kanban-empty">Нет целей</div>') + '</div>' +
        '</section>';
    }).join('') + '</div>';
  }

  function renderKanbanCard(goal) {
    var stats = goalStats(goal);
    return '<button class="kanban-card" type="button" draggable="true" data-board-goal="' + esc(goal.id) + '" data-goal="' + esc(goal.id) + '">' +
      '<div class="kanban-card__title">' + esc(goal.title) + '</div>' +
      '<div class="kanban-card__meta">' + esc(goal.direction) + ' · ' + esc(ownerName(goal)) + '</div>' +
      progressRow(goalProgress(goal), 'progress--sm') +
      '<div class="kanban-card__bottom"><span class="kanban-card__due">' + formatDate(goal.dueDate) + ' · ' + stats.tasksDone + '/' + stats.tasksTotal + '</span>' + riskBadge(goalRisk(goal), goal.dueDate) + '</div>' +
      '</button>';
  }

  function renderGoalsTable(list, compact) {
    if (compact) {
      var compactRows = list.map(function (goal) {
        return '<tr data-goal="' + esc(goal.id) + '">' +
          '<td><div class="goal-name">' + esc(goal.title) + '<span>' + esc(goal.direction) + '</span></div></td>' +
          '<td><div class="owner-cell">' + avatar(userById(goal.ownerId), 'avatar--sm') + '<span>' + esc(ownerName(goal)) + '</span></div></td>' +
          '<td style="min-width:120px">' + progressRow(goalProgress(goal)) + '</td>' +
          '<td class="nowrap">' + formatDate(goal.dueDate) + '</td>' +
          '<td>' + riskBadge(goalRisk(goal), goal.dueDate) + '</td>' +
          '<td class="actions-cell">' + icon('chevron-right') + '</td>' +
          '</tr>';
      }).join('');
      return '<table class="table portfolio-table"><thead><tr><th>Цель</th><th>Владелец</th><th>Прогресс</th><th>Срок</th><th>Риск</th><th><span class="sr-only">Действия</span></th></tr></thead><tbody>' + compactRows + '</tbody></table>';
    }
    var rows = list.map(function (goal) {
      var stats = goalStats(goal);
      return '<tr data-goal="' + esc(goal.id) + '">' +
        '<td><div class="goal-name">' + esc(goal.title) + '<span>' + esc(goal.direction) + '</span></div></td>' +
        '<td><div class="owner-cell">' + avatar(userById(goal.ownerId), 'avatar--sm') + '<span>' + esc(ownerName(goal)) + '</span></div></td>' +
        '<td style="min-width:130px">' + progressRow(goalProgress(goal)) + '</td>' +
        '<td class="nowrap">' + formatDate(goal.dueDate) + '</td>' +
        '<td>' + statusChip(goal.status) + '</td>' +
        '<td>' + riskBadge(goalRisk(goal), goal.dueDate) + '</td>' +
        '<td class="nowrap muted">' + stats.tasksDone + '/' + stats.tasksTotal + '</td>' +
        '<td class="actions-cell">' + icon('chevron-right') + '</td>' +
        '</tr>';
    }).join('');
    return '<table class="table goals-table"><thead><tr><th>Цель</th><th>Владелец</th><th>Прогресс</th><th>Срок</th><th>Статус</th><th>Риск</th><th>Задачи</th><th><span class="sr-only">Действия</span></th></tr></thead><tbody>' + rows + '</tbody></table>';
  }

  function renderGoalCard(goal) {
    var stats = goalStats(goal);
    return '<button class="mobile-goal-card" type="button" data-goal="' + esc(goal.id) + '">' +
      '<div class="mobile-goal-card__top"><span class="mobile-goal-card__title">' + esc(goal.title) + '</span>' + riskBadge(goalRisk(goal), goal.dueDate) + '</div>' +
      '<div class="mobile-goal-card__meta">' + esc(goal.direction) + ' · до ' + formatDate(goal.dueDate) + '</div>' +
      progressRow(goalProgress(goal)) +
      '<div class="mobile-goal-card__bottom"><span class="muted tiny">' + stats.tasksDone + ' из ' + stats.tasksTotal + ' задач</span>' + statusChip(goal.status) + '</div>' +
      '</button>';
  }

  /* Goal page */
  function stageOpen(goal, stage) {
    var expanded = state.expandedStages[goal.id];
    if (!expanded) {
      var first = goal.stages.find(function (item) { return item.status !== 'done' && item.status !== 'cancelled'; });
      expanded = first ? [first.id] : [goal.stages[0] && goal.stages[0].id];
      state.expandedStages[goal.id] = expanded;
    }
    return expanded.indexOf(stage.id) !== -1;
  }

  function renderGoal(goalId) {
    var goal = goalById(goalId);
    if (!goal || !canSeeGoal(goal)) {
      return pageHeader('Цель не найдена', 'Возможно, ссылка устарела', '<button class="btn btn--secondary" type="button" data-nav="#/goals">К целям</button>');
    }
    var progress = goalProgress(goal);
    var stats = goalStats(goal);
    var participants = [];
    var seen = {};
    function addParticipant(userId, participantRole) {
      if (!userId || seen[userId]) return;
      var user = userById(userId);
      if (!user) return;
      seen[userId] = true;
      participants.push({ user: user, role: participantRole });
    }
    addParticipant(goal.ownerId, 'Владелец');
    addParticipant(goal.curatorId, 'Куратор');
    goal.stages.forEach(function (stage) {
      addParticipant(stage.responsibleId, 'Ответственный этапа');
      stage.tasks.forEach(function (task) {
        addParticipant(task.assigneeId, 'Исполнитель');
        addParticipant(task.reviewerId, 'Проверяющий');
      });
    });

    var stageHtml = goal.stages.map(function (stage) {
      var open = stageOpen(goal, stage);
      var stageStats = {
        total: stage.tasks.length,
        done: stage.tasks.filter(function (task) { return task.status === 'done'; }).length
      };
      var tasks = stage.tasks.map(function (task) {
        var check = taskChecklistStats(task);
        var taskRiskValue = taskRisk(task);
        return '<button class="task-row" type="button" data-task="' + esc(task.id) + '">' +
          '<span class="task-dot task-dot--' + esc(taskRiskValue === 'overdue' ? 'overdue' : task.status) + '"></span>' +
          '<span class="task-title"><strong>' + esc(task.title) + '</strong><span>' + esc(userById(task.assigneeId) ? userById(task.assigneeId).short : '—') + ' · ' + esc(taskPriorityText(task.priority)) + '</span></span>' +
          '<span class="task-due' + (taskRiskValue === 'overdue' ? ' is-overdue' : '') + '">' + esc(dueLabel(task)) + '</span>' +
          '<span class="task-progress">' + progressRow(taskProgress(task), 'progress--sm') + '</span>' +
          '<span class="task-checklist">' + check.done + '/' + check.total + '</span>' +
          '</button>';
      }).join('');

      return '<section class="stage' + (open ? ' is-open' : '') + '">' +
        '<button class="stage-head" type="button" data-action="toggle-stage" data-goal-id="' + esc(goal.id) + '" data-stage-id="' + esc(stage.id) + '" aria-expanded="' + (open ? 'true' : 'false') + '">' +
          '<span class="stage-chevron">' + icon('chevron-right') + '</span>' +
          '<span class="stage-title"><strong>' + esc(stage.title) + '</strong><span>' + esc(stage.description) + '</span></span>' +
          '<span class="stage-meta">' + statusChip(stage.status) + riskBadge(stageRisk(stage), stage.dueDate) +
            '<span class="stage-meta__progress">' + progressRow(stageProgress(stage), 'progress--sm') + '</span>' +
            '<span class="muted tiny">' + stageStats.done + '/' + stageStats.total + '</span>' +
          '</span>' +
        '</button>' +
        '<div class="stage-body">' + (tasks || '<p class="muted small" style="padding:12px 0">В этапе пока нет задач</p>') +
          (canManageGoal(goal) ? '<button class="btn btn--ghost btn--sm stage-add" type="button" data-action="add-task" data-goal-id="' + esc(goal.id) + '" data-stage-id="' + esc(stage.id) + '">' + icon('plus') + 'Добавить задачу</button>' : '') +
        '</div>' +
      '</section>';
    }).join('');

    var nearest = [];
    goal.stages.forEach(function (stage) {
      stage.tasks.forEach(function (task) {
        if (task.status !== 'done' && task.status !== 'cancelled') nearest.push(task);
      });
    });
    nearest.sort(function (a, b) { return parseDate(a.dueDate) - parseDate(b.dueDate); });
    nearest = nearest.slice(0, 3);

    var files = [];
    goal.stages.forEach(function (stage) {
      stage.tasks.forEach(function (task) {
        task.attachments.forEach(function (file) { files.push({ file: file, task: task }); });
      });
    });

    return '<div class="breadcrumb"><a href="#/goals" data-nav="#/goals">Цели</a><span>/</span><span>' + esc(goal.title) + '</span></div>' +
      '<div class="goal-head">' +
        '<div><div class="eyebrow">' + esc(goal.direction) + ' · ' + esc(goal.period) + '</div><h1>' + esc(goal.title) + '</h1>' +
          '<div class="goal-meta">' + statusChip(goal.status) + riskBadge(goalRisk(goal), goal.dueDate) + priorityChip(goal.priority) +
            '<span class="dot"></span><span>Владелец: ' + esc(userById(goal.ownerId) ? userById(goal.ownerId).short : '—') + '</span><span class="dot"></span><span>до ' + formatDate(goal.dueDate) + '</span>' +
          '</div>' +
        '</div>' +
        '<div class="goal-actions">' +
          '<button class="btn btn--secondary" type="button" data-action="share-goal" data-goal-id="' + esc(goal.id) + '">' + icon('copy') + 'Поделиться</button>' +
          '<button class="btn btn--secondary" type="button" data-action="export-goal">' + icon('download') + 'Экспорт</button>' +
          (canManageGoal(goal) ? '<button class="btn btn--secondary" type="button" data-action="edit-goal">' + icon('edit') + 'Редактировать</button>' : '') +
        '</div>' +
      '</div>' +
      '<div class="progress-hero">' +
        '<div class="progress-hero__value">' + round(progress) + '<small>%</small></div>' +
        '<div class="progress-hero__main">' + progressBar(progress, 'progress--lg') +
          '<div class="progress-hero__caption"><span>Автоматический расчёт</span><span>Обновлено ' + formatDate(data.today) + '</span></div>' +
          (goal.manualProgress ? '<div class="manual-note">' + icon('info') + 'Ручной прогресс: ' + round(goal.manualProgress) + '%</div>' : '') +
        '</div>' +
        '<div class="progress-hero__stats">' +
          '<div class="hero-stat"><b>' + stats.stagesDone + '/' + stats.stagesTotal + '</b><span>этапов</span></div>' +
          '<div class="hero-stat"><b>' + stats.tasksDone + '/' + stats.tasksTotal + '</b><span>задач</span></div>' +
          '<div class="hero-stat"><b>' + stats.review + '</b><span>на проверке</span></div>' +
          '<div class="hero-stat"><b>' + stats.overdue + '</b><span>просрочено</span></div>' +
        '</div>' +
      '</div>' +
      '<div class="goal-layout">' +
        '<div class="goal-main">' +
          '<div class="section-head"><h2>Этапы и задачи</h2>' +
            (canManageGoal(goal) ? '<button class="btn btn--ghost btn--sm" type="button" data-action="add-stage" data-goal-id="' + esc(goal.id) + '">' + icon('plus') + 'Добавить этап</button>' : '') +
          '</div>' +
          (stageHtml || emptyState('target', 'Пока нет этапов', 'Разложите цель на этапы, чтобы видеть прогресс.')) +
        '</div>' +
        '<aside class="goal-side">' +
          '<div class="card side-card"><h3>Участники</h3>' + participants.slice(0, 8).map(function (item) {
            return '<div class="participant">' + avatar(item.user, 'avatar--sm') + '<div class="participant__body"><strong>' + esc(item.user.short) + '</strong><span>' + esc(item.role) + '</span></div></div>';
          }).join('') + '</div>' +
          '<div class="card side-card"><h3>Ближайшие сроки</h3>' + (nearest.length ? '<div class="side-list">' + nearest.map(function (task) {
            return '<button class="side-list__item" type="button" data-task="' + esc(task.id) + '" style="border:0;background:none;text-align:left;padding:0">' + icon('clock') + '<span><b>' + esc(task.title) + '</b><span>' + esc(dueLabel(task)) + '</span></span></button>';
          }).join('') + '</div>' : '<p class="muted small">Нет ближайших задач</p>') + '</div>' +
          '<div class="card side-card"><h3>Файлы</h3>' + (files.length ? files.slice(0, 4).map(function (item) {
            return '<div class="attachment-row">' + icon('file') + '<span class="attachment-row__name">' + esc(item.file.name) + '</span><small class="muted">' + esc(item.file.size) + '</small></div>';
          }).join('') : '<p class="muted small">Пока нет файлов</p>') + '</div>' +
        '</aside>' +
      '</div>';
  }

  function taskPriorityText(priority) {
    return priorityLabels[priority] || 'Обычный';
  }

  /* My tasks */
  function renderTasks() {
    var user = currentUser();
    var reviewCount = tasksForUser('review').length;
    var assigneeCount = tasksForUser('assignee').length;
    if (state.taskTab === 'review' && !canSeeDashboard()) state.taskTab = 'assignee';
    var list = tasksForUser(state.taskTab);
    var groups = { overdue: [], today: [], week: [], later: [], done: [] };
    list.forEach(function (item) {
      var task = item.task;
      if (task.status === 'done') {
        groups.done.push(item);
        return;
      }
      var days = daysBetween(today(), parseDate(task.dueDate));
      if (days < 0) groups.overdue.push(item);
      else if (days === 0) groups.today.push(item);
      else if (days <= 7) groups.week.push(item);
      else groups.later.push(item);
    });

    function group(title, key, danger) {
      if (!groups[key].length) return '';
      return '<div class="task-group"><div class="task-group__title' + (danger ? ' task-group__title--danger' : '') + '">' + esc(title) + '<span class="chip chip--ghost">' + groups[key].length + '</span></div>' +
        groups[key].map(function (item) { return renderTaskCard(item, state.taskTab === 'review'); }).join('') + '</div>';
    }

    return pageHeader('Мои задачи', 'Демо-режим · ' + formatDate(data.today),
      '<span class="chip chip--ghost">' + esc(user.short) + '</span>'
    ) +
    '<div class="tabs">' +
      '<button class="tab' + (state.taskTab === 'assignee' ? ' is-active' : '') + '" type="button" data-action="task-tab" data-tab="assignee">Я исполнитель<span class="count">' + assigneeCount + '</span></button>' +
      (canSeeDashboard() ? '<button class="tab' + (state.taskTab === 'review' ? ' is-active' : '') + '" type="button" data-action="task-tab" data-tab="review">Я проверяю<span class="count">' + reviewCount + '</span></button>' : '') +
    '</div>' +
    (list.length ? group('Просрочено', 'overdue', true) + group('Сегодня', 'today') + group('На этой неделе', 'week') + group('Позже', 'later') + group('Завершённые', 'done') :
      emptyState('check-square', 'Задач нет', state.taskTab === 'review' ? 'На проверке ничего нет.' : 'Все задачи выполнены или ещё не назначены.'));
  }

  function renderTaskCard(item, showAssignee) {
    var task = item.task;
    var goal = item.goal;
    var stage = item.stage;
    var check = taskChecklistStats(task);
    var riskValue = taskRisk(task);
    return '<button class="task-card" type="button" data-task="' + esc(task.id) + '">' +
      '<span class="task-dot task-dot--' + esc(riskValue === 'overdue' ? 'overdue' : task.status) + '"></span>' +
      '<span class="task-card__body">' +
        '<span class="task-card__title">' + esc(task.title) + '</span>' +
        '<span class="task-card__meta"><span>' + esc(goal.title) + '</span><span class="dot"></span><span>' + esc(stage.title) + '</span>' +
          (showAssignee ? '<span class="dot"></span><span>Исполнитель: ' + esc(userById(task.assigneeId) ? userById(task.assigneeId).short : '—') + '</span>' : '') +
        '</span>' +
      '</span>' +
      '<span class="task-card__right"><span class="task-card__due' + (riskValue === 'overdue' ? ' is-overdue' : '') + '">' + esc(dueLabel(task)) + '</span>' + statusChip(task.status) + '</span>' +
      '<span class="task-card__progress">' + progressRow(taskProgress(task), 'progress--sm') + '<span class="muted tiny">' + check.done + ' из ' + check.total + ' пунктов</span></span>' +
      '</button>';
  }

  /* Reports */
  function reportGoals() {
    var goals = visibleGoals();
    if (role() === 'deputy') {
      goals = goals.filter(function (goal) { return goal.direction === currentUser().direction || goal.ownerId === state.currentUserId || goal.curatorId === state.currentUserId; });
    }
    return goals;
  }

  function renderReports() {
    var list = reportGoals();
    var overdue = [];
    list.forEach(function (goal) {
      goal.stages.forEach(function (stage) {
        stage.tasks.forEach(function (task) {
          if (taskRisk(task) === 'overdue') overdue.push({ goal: goal, stage: stage, task: task });
        });
      });
    });

    var preview = list.map(function (goal) {
      return '<tr data-goal="' + esc(goal.id) + '"><td>' + esc(goal.title) + '</td><td>' + esc(goal.direction) + '</td><td>' + esc(ownerName(goal)) + '</td><td>' + progressRow(goalProgress(goal)) + '</td><td>' + statusChip(goal.status) + '</td><td>' + riskBadge(goalRisk(goal), goal.dueDate) + '</td></tr>';
    }).join('');

    return pageHeader('Отчёты', 'Выгрузки учитывают роль и направление',
      '<button class="btn btn--secondary" type="button" data-action="print-report">' + icon('printer') + 'Печать</button>'
    ) +
    '<div class="report-grid">' +
      reportCard('chart', 'Статус целей', 'Все цели с прогрессом, статусом, риском и сроком.', '<button class="btn btn--primary btn--sm" type="button" data-action="download-report" data-report="goals">' + icon('download') + 'CSV</button><button class="btn btn--secondary btn--sm" type="button" data-action="print-report">Печать</button>') +
      reportCard('alert', 'Просроченные задачи', 'Список задач с истёкшим сроком и ответственными.', '<button class="btn btn--primary btn--sm" type="button" data-action="download-report" data-report="overdue">' + icon('download') + 'CSV</button>') +
      reportCard('users', 'Загрузка сотрудников', 'Активные задачи и просрочки по людям.', '<button class="btn btn--primary btn--sm" type="button" data-action="download-report" data-report="workload">' + icon('download') + 'CSV</button>') +
    '</div>' +
    '<div class="card card--pad section"><div class="card-head"><h2>Статус целей — предпросмотр</h2><span class="muted small">' + list.length + ' целей</span></div>' +
      '<div class="desktop-only"><table class="table"><thead><tr><th>Цель</th><th>Направление</th><th>Владелец</th><th>Прогресс</th><th>Статус</th><th>Риск</th></tr></thead><tbody>' + preview + '</tbody></table></div>' +
      '<div class="mobile-only mobile-cards">' + list.map(renderGoalCard).join('') + '</div>' +
    '</div>' +
    '<div class="note mt-16">' + icon('info') + ' В прототипе доступны CSV и печать. XLSX/PDF с фирменной шапкой — в полной версии.</div>';
  }

  function reportCard(iconName, title, text, actions) {
    return '<div class="card report-card"><span class="report-card__icon">' + icon(iconName) + '</span><h3>' + esc(title) + '</h3><p>' + esc(text) + '</p><div class="report-card__actions">' + actions + '</div></div>';
  }

  /* Admin */
  function renderAdminUsers() {
    var rows = data.users.map(function (user) {
      var activeTasks = [];
      data.goals.forEach(function (goal) {
        goal.stages.forEach(function (stage) {
          stage.tasks.forEach(function (task) {
            if (task.assigneeId === user.id && task.status !== 'done' && task.status !== 'cancelled') activeTasks.push(task);
          });
        });
      });
      return '<tr><td><div class="owner-cell">' + avatar(user, 'avatar--sm') + '<div><div class="strong">' + esc(user.short) + '</div><div class="muted tiny">' + esc(user.email) + '</div></div></div></td>' +
        '<td>' + roleChip(user) + '</td><td>' + esc(user.direction) + '</td><td>' + esc(user.position) + '</td><td>' + activeTasks.length + '</td>' +
        '<td>' + (user.status === 'invited' ? '<span class="chip chip--paused">Приглашён</span>' : '<span class="chip chip--completed">Активен</span>') + '</td></tr>';
    }).join('');

    var mobile = data.users.map(function (user) {
      return '<div class="mobile-goal-card"><div class="mobile-goal-card__top"><span class="mobile-goal-card__title">' + esc(user.short) + '</span>' + roleChip(user) + '</div><div class="mobile-goal-card__meta">' + esc(user.position) + ' · ' + esc(user.direction) + '</div><div class="muted tiny">' + esc(user.email) + '</div></div>';
    }).join('');

    return pageHeader('Пользователи', 'Полный доступ у директора и администратора',
      '<button class="btn btn--primary" type="button" data-action="invite-user">' + icon('plus') + 'Пригласить</button>'
    ) +
    '<div class="tabs"><a class="tab is-active" href="#/admin/users" data-nav="#/admin/users">Пользователи</a><a class="tab" href="#/admin/settings" data-nav="#/admin/settings">Настройки</a></div>' +
    '<div class="card card--pad"><div class="card-head"><h2>Учётные записи</h2><span class="muted small">' + data.users.length + ' человек</span></div>' +
      '<div class="note" style="margin-bottom:14px">' + icon('shield') + ' Администратор имеет полный доступ: цели, пользователи, настройки, аудит. SMTP и поддержка — на нём.</div>' +
      '<div class="desktop-only"><table class="table"><thead><tr><th>Сотрудник</th><th>Роль</th><th>Направление</th><th>Должность</th><th>Активных задач</th><th>Статус</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<div class="mobile-only mobile-cards">' + mobile + '</div>' +
    '</div>';
  }

  function renderSettings() {
    return pageHeader('Настройки', 'Школа, прогресс, риск и почта',
      '<button class="btn btn--secondary" type="button" data-action="test-smtp">' + icon('refresh') + 'Проверить SMTP</button>'
    ) +
    '<div class="tabs"><a class="tab" href="#/admin/users" data-nav="#/admin/users">Пользователи</a><a class="tab is-active" href="#/admin/settings" data-nav="#/admin/settings">Настройки</a></div>' +
    '<form data-form="settings"><div class="settings-grid">' +
      '<div class="card settings-card"><h2 style="margin-bottom:14px">Школа и правила</h2>' +
        '<div class="form-grid">' +
          '<div class="form-field form-field--full"><label for="schoolName">Название школы</label><input class="input" id="schoolName" name="schoolName" value="' + esc(data.settings.schoolName) + '"></div>' +
          '<div class="form-field"><label for="deviation">Отклонение прогресса, п.п.</label><input class="input" id="deviation" name="deviation" type="number" min="0" max="50" value="' + esc(data.settings.deviation) + '"><span class="hint">Порог для статуса «Под риском»</span></div>' +
          '<div class="form-field"><label for="nearDays">Дней до срока</label><input class="input" id="nearDays" name="nearDays" type="number" min="1" max="14" value="' + esc(data.settings.nearDays) + '"><span class="hint">Когда включать риск по дедлайну</span></div>' +
          '<div class="form-field"><label for="nearProgress">Прогресс у дедлайна, %</label><input class="input" id="nearProgress" name="nearProgress" type="number" min="1" max="100" value="' + esc(data.settings.nearProgress) + '"><span class="hint">Ниже этого — «Под риском»</span></div>' +
        '</div>' +
      '</div>' +
      '<div class="card settings-card"><h2 style="margin-bottom:14px">Почта и доступ</h2>' +
        '<div class="settings-row"><div><div class="settings-row__label">SMTP</div><div class="settings-row__hint">Яндекс 360 · tracker@school10.ru</div></div><span class="smtp-status">' + esc(data.settings.smtp) + '</span></div>' +
        '<div class="settings-row"><div><div class="settings-row__label">Администратор</div><div class="settings-row__hint">Полный доступ в приложении</div></div><span class="settings-value">Козлов А.В.</span></div>' +
        '<div class="settings-row"><div><div class="settings-row__label">Проверка задач</div><div class="settings-row__hint">Обязательна для всех задач</div></div><span class="chip chip--completed">Включена</span></div>' +
        '<div class="settings-row"><div><div class="settings-row__label">Учебный год</div><div class="settings-row__hint">01.09.2026–31.05.2027</div></div><span class="settings-value">2026/2027</span></div>' +
      '</div>' +
    '</div><div class="inline mt-16"><button class="btn btn--primary" type="submit">Сохранить настройки</button><span class="muted small">Изменения применяются к демо-данным</span></div></form>';
  }

  /* Drawer */
  function renderDrawer() {
    var root = $('#drawerRoot');
    if (!state.openTaskId) {
      root.innerHTML = '';
      document.body.classList.remove('drawer-open');
      return;
    }
    var found = findTask(state.openTaskId);
    if (!found) {
      state.openTaskId = null;
      root.innerHTML = '';
      document.body.classList.remove('drawer-open');
      return;
    }
    var goal = found.goal;
    var stage = found.stage;
    var task = found.task;
    var progress = taskProgress(task);
    var check = taskChecklistStats(task);
    var items = task.checklist.filter(function (item) { return !item.deleted; });
    var canCheck = canEditChecklist(task, goal);
    var canReview = canReviewTask(task);
    var canSubmit = canSubmitTask(task, goal);
    var canReopen = canReopenTask(task, goal);
    var allDone = items.length > 0 && items.every(function (item) { return item.done; });

    var checklistHtml = items.length ? items.map(function (item) {
      return '<button class="check-item' + (item.done ? ' is-done' : '') + '" type="button" data-action="toggle-check" data-task-id="' + esc(task.id) + '" data-item-id="' + esc(item.id) + '"' + (!canCheck ? ' disabled' : '') + '>' +
        '<span class="check-box">' + (item.done ? icon('check') : '') + '</span>' +
        '<span class="check-title">' + esc(item.title) + '</span>' +
        '<span class="check-weight">×' + (item.weight || 1) + '</span>' +
        '</button>';
    }).join('') : '<p class="muted small">Чек-лист пока пуст. Добавьте первый пункт.</p>';

    var comments = (task.comments || []).map(function (comment) {
      var author = userById(comment.userId);
      return '<div class="comment">' + avatar(author, 'avatar--sm') + '<div class="comment__body"><div class="comment__head"><strong>' + esc(author ? author.short : 'Система') + '</strong><span>' + esc(formatDateTime(comment.createdAt)) + '</span></div><div class="comment__text">' + esc(comment.text) + '</div></div></div>';
    }).join('');

    var footer = '';
    if (canReview) {
      footer = '<button class="btn btn--success" type="button" data-action="approve-task">' + icon('check') + 'Подтвердить</button>' +
        '<button class="btn btn--secondary" type="button" data-action="return-task">' + icon('rotate') + 'Вернуть</button>';
    } else if (canSubmit) {
      footer = '<button class="btn btn--primary" type="button" data-action="submit-task" ' + (!allDone && items.length ? 'disabled' : '') + '>' + icon('check') + 'На проверку</button>';
    } else if (canReopen) {
      footer = '<button class="btn btn--secondary" type="button" data-action="reopen-task">' + icon('rotate') + 'Переоткрыть</button>';
    } else if (task.status === 'review') {
      footer = '<span class="muted small">Ожидает проверки: ' + esc(userById(task.reviewerId) ? userById(task.reviewerId).short : '—') + '</span>';
    } else if (task.status === 'done') {
      footer = '<span class="muted small">Задача завершена и подтверждена</span>';
    } else {
      footer = '<span class="muted small">Нет доступных действий</span>';
    }

    root.innerHTML = '<div class="drawer-overlay is-open" data-action="close-drawer">' +
      '<aside class="drawer" role="dialog" aria-modal="true" aria-labelledby="drawerTitle">' +
        '<header class="drawer-head">' +
          '<div><div class="drawer-head__meta">' + statusChip(task.status) + priorityChip(task.priority) + riskBadge(taskRisk(task), task.dueDate) + '</div><h2 id="drawerTitle">' + esc(task.title) + '</h2><div class="muted small">' + esc(goal.title) + ' · ' + esc(stage.title) + '</div></div>' +
          '<button class="icon-btn" type="button" data-action="close-drawer" aria-label="Закрыть задачу">' + icon('x') + '</button>' +
        '</header>' +
        '<div class="drawer-body">' +
          '<div class="task-meta-grid">' +
            '<div class="meta-item"><div class="meta-item__label">Исполнитель</div><div class="meta-item__value">' + avatar(userById(task.assigneeId), 'avatar--sm') + '<strong>' + esc(userById(task.assigneeId) ? userById(task.assigneeId).short : '—') + '</strong></div></div>' +
            '<div class="meta-item"><div class="meta-item__label">Проверяющий</div><div class="meta-item__value">' + avatar(userById(task.reviewerId), 'avatar--sm') + '<strong>' + esc(userById(task.reviewerId) ? userById(task.reviewerId).short : '—') + '</strong></div></div>' +
            '<div class="meta-item"><div class="meta-item__label">Срок</div><div class="meta-item__value">' + icon('calendar') + '<strong>' + formatDate(task.dueDate) + '</strong><span class="muted tiny">' + esc(dueLabel(task)) + '</span></div></div>' +
            '<div class="meta-item"><div class="meta-item__label">Вес</div><div class="meta-item__value"><strong>' + (task.weight || 1) + '</strong></div></div>' +
          '</div>' +
          '<div class="progress-row">' + progressBar(progress) + '<b>' + round(progress) + '%</b></div>' +
          (task.description ? '<p class="mt-12">' + esc(task.description) + '</p>' : '') +
          '<section class="drawer-section">' +
            '<div class="checklist-head"><h3>Чек-лист</h3><span class="muted small">' + check.done + ' из ' + check.total + '</span></div>' +
            '<div class="checklist-progress"><div class="checklist-progress__top"><span>Выполнено</span><span>' + round(check.total ? (check.done / check.total) * 100 : 0) + '%</span></div>' + progressBar(check.total ? (check.done / check.total) * 100 : 0, 'progress--sm') + '</div>' +
            checklistHtml +
            (canCheck ? '<form class="check-add" data-form="add-check" data-task-id="' + esc(task.id) + '"><input class="input" name="title" placeholder="Новый пункт" maxlength="300" aria-label="Новый пункт чек-листа"><button class="btn btn--secondary" type="submit" aria-label="Добавить пункт">' + icon('plus') + '</button></form>' +
              (items.length ? '<div class="check-actions"><button class="link-btn" type="button" data-action="toggle-all-checks">Отметить все</button><span class="muted tiny">Изменения сохраняются сразу</span></div>' : '') : '<div class="task-readonly-note">' + icon('info') + 'Редактировать чек-лист может исполнитель, куратор или администратор.</div>') +
          '</section>' +
          '<section class="drawer-section">' +
            '<div class="checklist-head"><h3>Вложения</h3><button class="link-btn" type="button" data-action="attach-file">Прикрепить</button></div>' +
            ((task.attachments || []).length ? task.attachments.map(function (file) {
              return '<div class="attachment-row">' + icon('file') + '<span class="attachment-row__name">' + esc(file.name) + '</span><small class="muted">' + esc(file.size) + '</small></div>';
            }).join('') : '<p class="muted small">Файлов пока нет</p>') +
          '</section>' +
          '<section class="drawer-section">' +
            '<div class="checklist-head"><h3>Комментарии</h3><span class="muted small">' + (task.comments || []).length + '</span></div>' +
            (comments || '<p class="muted small">Комментариев пока нет</p>') +
            '<form class="comment-form" data-form="add-comment" data-task-id="' + esc(task.id) + '"><textarea class="textarea" name="text" placeholder="Написать комментарий..." aria-label="Комментарий"></textarea><button class="btn btn--primary" type="submit">' + icon('message') + '</button></form>' +
          '</section>' +
          (task.reviewComment ? '<section class="drawer-section"><h3>Комментарий проверки</h3><div class="note note--warning">' + esc(task.reviewComment) + '</div></section>' : '') +
        '</div>' +
        '<footer class="drawer-foot">' + footer + '</footer>' +
      '</aside>' +
    '</div>';
    document.body.classList.add('drawer-open');
  }

  /* Modals */
  function renderModal() {
    var root = $('#modalRoot');
    if (!state.modal) {
      root.innerHTML = '';
      document.body.classList.remove('modal-open');
      return;
    }
    var content = '';
    if (state.modal.type === 'goal') content = goalModalHtml();
    if (state.modal.type === 'stage') content = stageModalHtml(state.modal.goalId);
    if (state.modal.type === 'task') content = taskModalHtml(state.modal.goalId, state.modal.stageId);
    if (state.modal.type === 'invite') content = inviteModalHtml();
    if (state.modal.type === 'return') content = returnModalHtml(state.modal.taskId);
    if (state.modal.type === 'more') content = moreModalHtml();
    root.innerHTML = '<div class="modal-overlay is-open" data-action="close-modal">' + content + '</div>';
    document.body.classList.add('modal-open');
  }

  function goalModalHtml() {
    var ownerOptions = data.users.filter(function (user) { return ['director', 'admin', 'deputy'].indexOf(user.role) !== -1; }).map(function (user) {
      return '<option value="' + esc(user.id) + '"' + (user.id === state.currentUserId ? ' selected' : '') + '>' + esc(user.short) + ' — ' + esc(roleLabels[user.role]) + '</option>';
    }).join('');
    var directionOptions = data.directions.map(function (direction) { return '<option>' + esc(direction) + '</option>'; }).join('');
    return '<div class="modal"><header class="modal-head"><div><h2>Новая цель</h2><p>Создайте черновик и добавьте этапы в карточке цели.</p></div><button class="icon-btn" type="button" data-action="close-modal" aria-label="Закрыть">' + icon('x') + '</button></header>' +
      '<form data-form="create-goal"><div class="modal-body"><div id="goalFormError"></div><div class="form-grid">' +
        '<div class="form-field form-field--full"><label for="goalTitle">Название</label><input class="input" id="goalTitle" name="title" required minlength="3" maxlength="200" placeholder="Например, Подготовка к летней кампании"></div>' +
        '<div class="form-field"><label for="goalDirection">Направление</label><select class="select" id="goalDirection" name="direction">' + directionOptions + '</select></div>' +
        '<div class="form-field"><label for="goalOwner">Владелец</label><select class="select" id="goalOwner" name="ownerId">' + ownerOptions + '</select></div>' +
        '<div class="form-field"><label for="goalStart">Дата начала</label><input class="input" id="goalStart" name="startDate" type="date" value="' + esc(data.today) + '"></div>' +
        '<div class="form-field"><label for="goalDue">Срок</label><input class="input" id="goalDue" name="dueDate" type="date" value="2027-05-31"></div>' +
        '<div class="form-field"><label for="goalPriority">Приоритет</label><select class="select" id="goalPriority" name="priority"><option value="normal">Обычный</option><option value="high">Высокий</option><option value="critical">Критический</option><option value="low">Низкий</option></select></div>' +
        '<div class="form-field"><label for="goalVisibility">Видимость</label><select class="select" id="goalVisibility" name="visibility"><option value="public">Публичная</option><option value="participants">Только участники</option></select></div>' +
        '<div class="form-field form-field--full"><label for="goalDescription">Описание</label><textarea class="textarea" id="goalDescription" name="description" placeholder="Что должно измениться и как измерим результат"></textarea></div>' +
      '</div></div><div class="modal-foot"><button class="btn btn--secondary" type="button" data-action="close-modal">Отмена</button><button class="btn btn--primary" type="submit">Создать цель</button></div></form></div>';
  }

  function stageModalHtml(goalId) {
    var goal = goalById(goalId);
    var responsibleOptions = data.users.filter(function (user) { return ['deputy', 'admin', 'director', 'employee', 'teacher'].indexOf(user.role) !== -1; }).map(function (user) {
      return '<option value="' + esc(user.id) + '"' + (goal && user.id === goal.curatorId ? ' selected' : '') + '>' + esc(user.short) + ' — ' + esc(roleLabels[user.role]) + '</option>';
    }).join('');
    return '<div class="modal"><header class="modal-head"><div><h2>Новый этап</h2><p>' + esc(goal ? goal.title : '') + '</p></div><button class="icon-btn" type="button" data-action="close-modal" aria-label="Закрыть">' + icon('x') + '</button></header>' +
      '<form data-form="create-stage" data-goal-id="' + esc(goalId) + '"><div class="modal-body"><div id="stageFormError"></div><div class="form-grid">' +
        '<div class="form-field form-field--full"><label for="stageTitle">Название</label><input class="input" id="stageTitle" name="title" required minlength="3" maxlength="200" placeholder="Например, Подготовка документов"></div>' +
        '<div class="form-field form-field--full"><label for="stageResponsible">Ответственный</label><select class="select" id="stageResponsible" name="responsibleId">' + responsibleOptions + '</select></div>' +
        '<div class="form-field"><label for="stageStart">Начало</label><input class="input" id="stageStart" name="startDate" type="date" value="' + esc(data.today) + '"></div>' +
        '<div class="form-field"><label for="stageDue">Срок</label><input class="input" id="stageDue" name="dueDate" type="date" value="2027-05-31"></div>' +
        '<div class="form-field"><label for="stageWeight">Вес</label><input class="input" id="stageWeight" name="weight" type="number" min="1" max="10" value="1"><span class="hint">От 1 до 10</span></div>' +
        '<div class="form-field form-field--full"><label for="stageDescription">Описание</label><textarea class="textarea" id="stageDescription" name="description" placeholder="Что входит в этап"></textarea></div>' +
      '</div></div><div class="modal-foot"><button class="btn btn--secondary" type="button" data-action="close-modal">Отмена</button><button class="btn btn--primary" type="submit">Добавить этап</button></div></form></div>';
  }

  function taskModalHtml(goalId, stageId) {
    var goal = goalById(goalId);
    var stage = goal ? stageById(goal, stageId) : null;
    var assigneeOptions = data.users.map(function (user) {
      return '<option value="' + esc(user.id) + '">' + esc(user.short) + ' — ' + esc(roleLabels[user.role]) + '</option>';
    }).join('');
    var reviewerOptions = data.users.filter(function (user) { return ['deputy', 'admin', 'director'].indexOf(user.role) !== -1; }).map(function (user) {
      return '<option value="' + esc(user.id) + '"' + (goal && user.id === goal.curatorId ? ' selected' : '') + '>' + esc(user.short) + ' — ' + esc(roleLabels[user.role]) + '</option>';
    }).join('');
    return '<div class="modal"><header class="modal-head"><div><h2>Новая задача</h2><p>' + esc(goal ? goal.title + ' · ' + stage.title : '') + '</p></div><button class="icon-btn" type="button" data-action="close-modal" aria-label="Закрыть">' + icon('x') + '</button></header>' +
      '<form data-form="create-task" data-goal-id="' + esc(goalId) + '" data-stage-id="' + esc(stageId) + '"><div class="modal-body"><div id="taskFormError"></div><div class="form-grid">' +
        '<div class="form-field form-field--full"><label for="taskTitle">Название</label><input class="input" id="taskTitle" name="title" required minlength="3" maxlength="200" placeholder="Что нужно сделать"></div>' +
        '<div class="form-field"><label for="taskAssignee">Исполнитель</label><select class="select" id="taskAssignee" name="assigneeId">' + assigneeOptions + '</select></div>' +
        '<div class="form-field"><label for="taskReviewer">Проверяющий</label><select class="select" id="taskReviewer" name="reviewerId">' + reviewerOptions + '</select></div>' +
        '<div class="form-field"><label for="taskStart">Начало</label><input class="input" id="taskStart" name="startDate" type="date" value="' + esc(data.today) + '"></div>' +
        '<div class="form-field"><label for="taskDue">Срок</label><input class="input" id="taskDue" name="dueDate" type="date" value="2027-04-30"></div>' +
        '<div class="form-field"><label for="taskPriority">Приоритет</label><select class="select" id="taskPriority" name="priority"><option value="normal">Обычный</option><option value="high">Высокий</option><option value="critical">Критический</option><option value="low">Низкий</option></select></div>' +
        '<div class="form-field form-field--full"><label for="taskDescription">Описание</label><textarea class="textarea" id="taskDescription" name="description" placeholder="Коротко, что и зачем"></textarea></div>' +
      '</div></div><div class="modal-foot"><button class="btn btn--secondary" type="button" data-action="close-modal">Отмена</button><button class="btn btn--primary" type="submit">Добавить задачу</button></div></form></div>';
  }

  function inviteModalHtml() {
    var directionOptions = data.directions.map(function (direction) { return '<option>' + esc(direction) + '</option>'; }).join('');
    return '<div class="modal"><header class="modal-head"><div><h2>Пригласить сотрудника</h2><p>Аккаунт будет создан со статусом «Приглашён».</p></div><button class="icon-btn" type="button" data-action="close-modal" aria-label="Закрыть">' + icon('x') + '</button></header>' +
      '<form data-form="invite-user"><div class="modal-body"><div id="inviteFormError"></div><div class="form-grid">' +
        '<div class="form-field form-field--full"><label for="inviteName">ФИО</label><input class="input" id="inviteName" name="name" required minlength="2"></div>' +
        '<div class="form-field"><label for="inviteEmail">Email</label><input class="input" id="inviteEmail" name="email" type="email" required></div>' +
        '<div class="form-field"><label for="inviteRole">Роль</label><select class="select" id="inviteRole" name="role"><option value="teacher">Педагог</option><option value="employee">Сотрудник</option><option value="deputy">Заместитель</option></select></div>' +
        '<div class="form-field"><label for="inviteDirection">Направление</label><select class="select" id="inviteDirection" name="direction">' + directionOptions + '</select></div>' +
        '<div class="form-field"><label for="invitePosition">Должность</label><input class="input" id="invitePosition" name="position" placeholder="Учитель, методист..."></div>' +
      '</div></div><div class="modal-foot"><button class="btn btn--secondary" type="button" data-action="close-modal">Отмена</button><button class="btn btn--primary" type="submit">Пригласить</button></div></form></div>';
  }

  function returnModalHtml(taskId) {
    var found = findTask(taskId);
    return '<div class="modal"><header class="modal-head"><div><h2>Вернуть на доработку</h2><p>' + esc(found ? found.task.title : '') + '</p></div><button class="icon-btn" type="button" data-action="close-modal" aria-label="Закрыть">' + icon('x') + '</button></header>' +
      '<form data-form="return-task" data-task-id="' + esc(taskId) + '"><div class="modal-body"><div id="returnFormError"></div><div class="form-field"><label for="returnComment">Комментарий для исполнителя</label><textarea class="textarea" id="returnComment" name="comment" minlength="5" maxlength="2000" required placeholder="Что нужно исправить"></textarea><span class="hint">Комментарий обязателен и будет отправлен исполнителю.</span></div></div><div class="modal-foot"><button class="btn btn--secondary" type="button" data-action="close-modal">Отмена</button><button class="btn btn--danger" type="submit">Вернуть на доработку</button></div></form></div>';
  }

  function moreModalHtml() {
    var items = [];
    if (canSeeReports()) items.push('<button class="btn btn--ghost" type="button" data-nav="#/reports">' + icon('chart') + 'Отчёты</button>');
    if (isAdmin()) items.push('<button class="btn btn--ghost" type="button" data-nav="#/admin/users">' + icon('users') + 'Пользователи</button>');
    if (isAdmin()) items.push('<button class="btn btn--ghost" type="button" data-nav="#/admin/settings">' + icon('settings') + 'Настройки</button>');
    items.push('<button class="btn btn--ghost" type="button" data-action="about">' + icon('info') + 'О прототипе</button>');
    items.push('<button class="btn btn--ghost" type="button" data-action="reset-demo">' + icon('rotate') + 'Сбросить демо-данные</button>');
    return '<div class="modal"><header class="modal-head"><div><h2>Ещё</h2><p>Демо-режим · ' + formatDate(data.today) + '</p></div><button class="icon-btn" type="button" data-action="close-modal" aria-label="Закрыть">' + icon('x') + '</button></header><div class="modal-body"><div class="form-field" style="margin-bottom:12px"><label for="mobileRoleSwitch">Демо-роль</label><select class="select" id="mobileRoleSwitch">' + roleOptionsHtml(state.currentUserId) + '</select></div><div class="stack">' + items.join('') + '</div></div></div>';
  }

  /* Actions */
  function refresh(options) {
    var opts = options || {};
    var pageScroll = window.scrollY;
    var drawerScroll = 0;
    var drawerBody = $('.drawer-body');
    if (drawerBody) drawerScroll = drawerBody.scrollTop;
    renderSidebar();
    renderTopbar();
    renderBottomNav();
    renderPage();
    renderDrawer();
    renderModal();
    if (opts.scrollTop) window.scrollTo(0, 0);
    else window.scrollTo(0, pageScroll);
    var newDrawerBody = $('.drawer-body');
    if (newDrawerBody) newDrawerBody.scrollTop = drawerScroll;
  }

  function renderPage() {
    var route = state.route;
    if (!routeAllowed(route)) {
      go(defaultPath());
      return;
    }
    if (route.name === 'dashboard') $('#page').innerHTML = renderDashboard();
    else if (route.name === 'goals') $('#page').innerHTML = renderGoals();
    else if (route.name === 'goal') $('#page').innerHTML = renderGoal(route.id);
    else if (route.name === 'tasks') $('#page').innerHTML = renderTasks();
    else if (route.name === 'reports') $('#page').innerHTML = renderReports();
    else if (route.name === 'adminUsers') $('#page').innerHTML = renderAdminUsers();
    else if (route.name === 'settings') $('#page').innerHTML = renderSettings();
    else $('#page').innerHTML = renderDashboard();
  }

  function toggleStage(goalId, stageId) {
    var list = state.expandedStages[goalId] || [];
    if (list.indexOf(stageId) === -1) list.push(stageId);
    else list = list.filter(function (id) { return id !== stageId; });
    state.expandedStages[goalId] = list;
    refresh();
  }

  function openTask(taskId) {
    if (!findTask(taskId)) return;
    state.openTaskId = taskId;
    state.notifOpen = false;
    state.profileOpen = false;
    refresh();
  }

  function closeDrawer() {
    state.openTaskId = null;
    refresh();
  }

  function openModal(modal) {
    state.modal = modal;
    state.notifOpen = false;
    state.profileOpen = false;
    refresh();
  }

  function closeModal() {
    state.modal = null;
    refresh();
  }

  function toggleChecklistItem(taskId, itemId) {
    var found = findTask(taskId);
    if (!found) return;
    if (!canEditChecklist(found.task, found.goal)) return permissionError();
    var item = found.task.checklist.find(function (entry) { return entry.id === itemId; });
    if (!item) return;
    item.done = !item.done;
    var items = found.task.checklist.filter(function (entry) { return !entry.deleted; });
    var allDone = items.length > 0 && items.every(function (entry) { return entry.done; });
    if (allDone && found.task.status !== 'done') {
      found.task.status = 'review';
      found.task.reviewStatus = 'pending';
      found.task.reviewRequestedAt = nowISO();
      addNotification(found.task.reviewerId, 'review', 'Задача ждёт проверки', found.task.title, found.goal.id, found.task.id);
      toast('Все пункты выполнены. Задача отправлена на проверку', 'success');
    } else if (!allDone && (found.task.status === 'review' || found.task.status === 'done')) {
      found.task.status = 'in_progress';
      found.task.reviewStatus = 'none';
      found.task.completedAt = null;
      toast('Задача возвращена в работу', 'info');
    } else if (found.task.status === 'not_started') {
      found.task.status = 'in_progress';
    }
    saveData();
    refresh();
  }

  function addNotification(userId, type, title, text, goalId, taskId) {
    if (!userId) return;
    data.notifications.unshift({
      id: uid('n'),
      userId: userId,
      type: type,
      title: title,
      text: text,
      goalId: goalId || null,
      taskId: taskId || null,
      read: false,
      createdAt: nowISO()
    });
  }

  function submitTask(taskId) {
    var found = findTask(taskId);
    if (!found) return;
    if (!canSubmitTask(found.task, found.goal)) return permissionError();
    var items = found.task.checklist.filter(function (item) { return !item.deleted; });
    var remaining = items.filter(function (item) { return !item.done; }).length;
    if (remaining) {
      toast('Осталось ' + remaining + ' ' + plural(remaining, 'пункт', 'пункта', 'пунктов') + ' чек-листа', 'error');
      return;
    }
    found.task.status = 'review';
    found.task.reviewStatus = 'pending';
    found.task.reviewRequestedAt = nowISO();
    addNotification(found.task.reviewerId, 'review', 'Задача ждёт проверки', found.task.title, found.goal.id, found.task.id);
    saveData();
    toast('Задача отправлена на проверку', 'success');
    refresh();
  }

  function approveTask(taskId) {
    var found = findTask(taskId);
    if (!found) return;
    if (!canReviewTask(found.task)) return permissionError();
    found.task.status = 'done';
    found.task.reviewStatus = 'approved';
    found.task.reviewedAt = nowISO();
    found.task.reviewedBy = state.currentUserId;
    found.task.completedAt = found.task.dueDate;
    found.task.comments.push({
      id: uid('c'),
      userId: state.currentUserId,
      text: 'Выполнение подтверждено.',
      createdAt: nowISO()
    });
    addNotification(found.task.assigneeId, 'done', 'Задача подтверждена', found.task.title, found.goal.id, found.task.id);
    saveData();
    toast('Задача подтверждена. Прогресс обновлён', 'success');
    refresh();
  }

  function openReturnModal(taskId) {
    var found = findTask(taskId);
    if (!found) return;
    if (!canReviewTask(found.task)) return permissionError();
    openModal({ type: 'return', taskId: taskId });
  }

  function returnTask(taskId, comment) {
    var found = findTask(taskId);
    if (!found) return;
    found.task.status = 'in_progress';
    found.task.reviewStatus = 'returned';
    found.task.reviewComment = comment;
    found.task.reviewedAt = nowISO();
    found.task.reviewedBy = state.currentUserId;
    found.task.completedAt = null;
    found.task.comments.push({
      id: uid('c'),
      userId: state.currentUserId,
      text: 'Возвращено на доработку: ' + comment,
      createdAt: nowISO()
    });
    addNotification(found.task.assigneeId, 'return', 'Задача возвращена на доработку', found.task.title, found.goal.id, found.task.id);
    saveData();
    closeModal();
    toast('Задача возвращена на доработку', 'info');
    refresh();
  }

  function reopenTask(taskId) {
    var found = findTask(taskId);
    if (!found) return;
    if (!canReopenTask(found.task, found.goal)) return permissionError();
    found.task.status = 'in_progress';
    found.task.reviewStatus = 'none';
    found.task.completedAt = null;
    saveData();
    toast('Задача переоткрыта', 'info');
    refresh();
  }

  function toggleAllChecks(taskId) {
    var found = findTask(taskId);
    if (!found) return;
    if (!canEditChecklist(found.task, found.goal)) return permissionError();
    var items = found.task.checklist.filter(function (item) { return !item.deleted; });
    var allDone = items.every(function (item) { return item.done; });
    items.forEach(function (item) { item.done = !allDone; });
    if (!allDone) {
      found.task.status = 'review';
      found.task.reviewStatus = 'pending';
      found.task.reviewRequestedAt = nowISO();
      addNotification(found.task.reviewerId, 'review', 'Задача ждёт проверки', found.task.title, found.goal.id, found.task.id);
    } else {
      found.task.status = 'in_progress';
      found.task.reviewStatus = 'none';
    }
    saveData();
    toast(allDone ? 'Пункты сняты' : 'Все пункты отмечены', 'success');
    refresh();
  }

  function addCheckItem(taskId, title) {
    var found = findTask(taskId);
    if (!found || !title.trim()) return;
    if (!canEditChecklist(found.task, found.goal)) return permissionError();
    found.task.checklist.push({
      id: uid('ci'),
      title: title.trim(),
      weight: 1,
      done: false
    });
    saveData();
    refresh();
  }

  function addComment(taskId, text) {
    var found = findTask(taskId);
    if (!found || !text.trim()) return;
    found.task.comments.push({
      id: uid('c'),
      userId: state.currentUserId,
      text: text.trim(),
      createdAt: nowISO()
    });
    saveData();
    refresh();
    toast('Комментарий добавлен', 'success');
  }

  function switchRole(userId) {
    if (!userById(userId) || userId === state.currentUserId) return;
    state.currentUserId = userId;
    data.session.currentUserId = userId;
    saveData();
    closeOverlays();
    if (!routeAllowed(state.route)) {
      go(defaultPath());
      toast('Роль: ' + roleLabels[role()], 'info');
      return;
    }
    refresh();
    toast('Роль: ' + roleLabels[role()], 'info');
  }

  function resetDemo() {
    if (!window.confirm('Сбросить демо-данные и вернуть исходное состояние?')) return;
    try { localStorage.removeItem(STORAGE_KEY); } catch (error) { /* ignore */ }
    window.location.hash = '';
    window.location.reload();
  }

  function createGoal(form) {
    var formData = new FormData(form);
    var title = String(formData.get('title') || '').trim();
    var startDate = String(formData.get('startDate'));
    var dueDate = String(formData.get('dueDate'));
    var error = $('#goalFormError');
    if (title.length < 3) { error.innerHTML = '<div class="form-error">Название должно быть не короче 3 символов</div>'; return; }
    if (!startDate || !dueDate || parseDate(dueDate) < parseDate(startDate)) { error.innerHTML = '<div class="form-error">Срок не может быть раньше даты начала</div>'; return; }
    var goal = {
      id: uid('g'),
      title: title,
      description: String(formData.get('description') || ''),
      direction: String(formData.get('direction')),
      ownerId: String(formData.get('ownerId')),
      curatorId: String(formData.get('ownerId')),
      period: '2026/2027',
      startDate: startDate,
      dueDate: dueDate,
      priority: String(formData.get('priority')),
      status: 'active',
      visibility: String(formData.get('visibility')),
      stages: []
    };
    data.goals.push(goal);
    saveData();
    state.modal = null;
    go('#/goal/' + goal.id);
    toast('Цель создана. Добавьте этапы и задачи', 'success');
  }

  function createTask(form, goalId, stageId) {
    var goal = goalById(goalId);
    var stage = goal ? stageById(goal, stageId) : null;
    if (!goal || !stage) return;
    var formData = new FormData(form);
    var title = String(formData.get('title') || '').trim();
    var assigneeId = String(formData.get('assigneeId'));
    var reviewerId = String(formData.get('reviewerId'));
    var startDate = String(formData.get('startDate'));
    var dueDate = String(formData.get('dueDate'));
    var error = $('#taskFormError');
    if (title.length < 3) { error.innerHTML = '<div class="form-error">Название должно быть не короче 3 символов</div>'; return; }
    if (assigneeId === reviewerId) { error.innerHTML = '<div class="form-error">Проверяющий не может совпадать с исполнителем</div>'; return; }
    if (parseDate(dueDate) < parseDate(startDate)) { error.innerHTML = '<div class="form-error">Срок не может быть раньше даты начала</div>'; return; }
    stage.tasks.push({
      id: uid('t'),
      title: title,
      description: String(formData.get('description') || ''),
      assigneeId: assigneeId,
      reviewerId: reviewerId,
      startDate: startDate,
      dueDate: dueDate,
      priority: String(formData.get('priority')),
      status: 'not_started',
      weight: 1,
      checklist: [],
      reviewStatus: 'none',
      reviewComment: '',
      reviewRequestedAt: null,
      reviewedAt: null,
      reviewedBy: null,
      completedAt: null,
      comments: [],
      attachments: []
    });
    saveData();
    state.modal = null;
    refresh();
    toast('Задача добавлена', 'success');
  }

  function createStage(form, goalId) {
    var goal = goalById(goalId);
    if (!goal) return;
    var formData = new FormData(form);
    var title = String(formData.get('title') || '').trim();
    var startDate = String(formData.get('startDate'));
    var dueDate = String(formData.get('dueDate'));
    var weight = Number(formData.get('weight')) || 1;
    var error = $('#stageFormError');
    if (title.length < 3) { error.innerHTML = '<div class="form-error">Название должно быть не короче 3 символов</div>'; return; }
    if (parseDate(dueDate) < parseDate(startDate)) { error.innerHTML = '<div class="form-error">Срок не может быть раньше даты начала</div>'; return; }
    goal.stages.push({
      id: uid('s'),
      title: title,
      description: String(formData.get('description') || ''),
      responsibleId: String(formData.get('responsibleId')),
      startDate: startDate,
      dueDate: dueDate,
      weight: weight,
      status: 'not_started',
      tasks: []
    });
    state.expandedStages[goal.id] = [goal.stages[goal.stages.length - 1].id];
    saveData();
    state.modal = null;
    refresh();
    toast('Этап добавлен', 'success');
  }

  function inviteUser(form) {
    var formData = new FormData(form);
    var name = String(formData.get('name') || '').trim();
    var email = String(formData.get('email') || '').trim();
    var error = $('#inviteFormError');
    if (name.length < 2) { error.innerHTML = '<div class="form-error">Укажите ФИО</div>'; return; }
    if (!email || data.users.some(function (user) { return user.email.toLowerCase() === email.toLowerCase(); })) {
      error.innerHTML = '<div class="form-error">Такой email уже есть или указан неверно</div>';
      return;
    }
    var parts = name.split(/\s+/);
    var initials = (parts[0] ? parts[0][0] : '') + (parts[1] ? parts[1][0] : '');
    var colors = ['#2563eb', '#0891b2', '#7c3aed', '#db2777', '#059669', '#b45309'];
    data.users.push({
      id: uid('u'),
      name: name,
      short: parts.slice(0, 2).join(' '),
      role: String(formData.get('role')),
      position: String(formData.get('position') || 'Сотрудник'),
      direction: String(formData.get('direction')),
      email: email,
      initials: initials.toUpperCase(),
      color: colors[data.users.length % colors.length],
      status: 'invited'
    });
    saveData();
    state.modal = null;
    refresh();
    toast('Приглашение создано', 'success');
  }

  function downloadReport(type) {
    var rows = [];
    var goals = reportGoals();
    if (type === 'goals') {
      rows.push(['Цель', 'Направление', 'Владелец', 'Старт', 'Срок', 'Статус', 'Риск', 'Прогресс %', 'Задач', 'Завершено']);
      goals.forEach(function (goal) {
        var stats = goalStats(goal);
        rows.push([goal.title, goal.direction, ownerName(goal), formatDate(goal.startDate), formatDate(goal.dueDate), statusLabels[goal.status], riskLabels[goalRisk(goal)], round(goalProgress(goal)), stats.tasksTotal, stats.tasksDone]);
      });
      downloadCSV('Статус_целей_' + data.today + '.csv', rows);
    } else if (type === 'overdue') {
      rows.push(['Задача', 'Цель', 'Этап', 'Исполнитель', 'Срок', 'Просрочено дней', 'Статус']);
      goals.forEach(function (goal) {
        goal.stages.forEach(function (stage) {
          stage.tasks.forEach(function (task) {
            if (taskRisk(task) === 'overdue') {
              rows.push([task.title, goal.title, stage.title, userById(task.assigneeId) ? userById(task.assigneeId).short : '', formatDate(task.dueDate), Math.abs(daysBetween(today(), parseDate(task.dueDate))), statusLabels[task.status]]);
            }
          });
        });
      });
      downloadCSV('Просроченные_задачи_' + data.today + '.csv', rows);
    } else {
      rows.push(['Сотрудник', 'Роль', 'Направление', 'Активных задач', 'Просрочено']);
      data.users.forEach(function (user) {
        var active = 0;
        var overdue = 0;
        goals.forEach(function (goal) {
          goal.stages.forEach(function (stage) {
            stage.tasks.forEach(function (task) {
              if (task.assigneeId === user.id && task.status !== 'done' && task.status !== 'cancelled') {
                active += 1;
                if (taskRisk(task) === 'overdue') overdue += 1;
              }
            });
          });
        });
        rows.push([user.short, roleLabels[user.role], user.direction, active, overdue]);
      });
      downloadCSV('Загрузка_сотрудников_' + data.today + '.csv', rows);
    }
    toast('Файл сформирован', 'success');
  }

  function downloadCSV(filename, rows) {
    var csv = rows.map(function (row) {
      return row.map(function (cell) {
        var text = String(cell == null ? '' : cell);
        if (/[;"\n\r]/.test(text)) text = '"' + text.replace(/"/g, '""') + '"';
        return text;
      }).join(';');
    }).join('\r\n');
    var blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
    var url = URL.createObjectURL(blob);
    var link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function shareGoal(goalId) {
    var url = window.location.href.split('#')[0] + '#/goal/' + goalId;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(function () { toast('Ссылка скопирована', 'success'); }).catch(function () { toast(url, 'info'); });
    } else {
      toast(url, 'info');
    }
  }

  function applyFilter(field, value) {
    state.filters[field] = value;
    if (state.route.name === 'goals') {
      if (field === 'q') {
        var list = filteredGoals();
        var container = $('#goalsList');
        if (container) container.innerHTML = renderGoalsList(list);
        var count = $('#goalsCount');
        if (count) count.textContent = list.length + ' ' + plural(list.length, 'цель', 'цели', 'целей');
      } else {
        refresh();
      }
    }
  }

  function clearFilters() {
    state.filters = { q: '', direction: 'all', status: 'all', risk: 'all' };
    refresh();
  }

  /* Events */
  document.addEventListener('click', function (event) {
    var nav = event.target.closest('[data-nav]');
    if (nav) {
      event.preventDefault();
      navigate(nav.getAttribute('data-nav'));
      return;
    }
    var taskEl = event.target.closest('[data-task]');
    if (taskEl) {
      event.preventDefault();
      openTask(taskEl.getAttribute('data-task'));
      return;
    }
    var goalEl = event.target.closest('[data-goal]');
    if (goalEl) {
      event.preventDefault();
      closeOverlays();
      go('#/goal/' + goalEl.getAttribute('data-goal'));
      return;
    }
    var notifEl = event.target.closest('[data-notification]');
    if (notifEl) {
      event.preventDefault();
      var notification = data.notifications.find(function (item) { return item.id === notifEl.getAttribute('data-notification'); });
      if (notification) {
        notification.read = true;
        saveData();
        state.notifOpen = false;
        if (notification.taskId) openTask(notification.taskId);
        else if (notification.goalId) {
          closeOverlays();
          go('#/goal/' + notification.goalId);
        } else {
          refresh();
        }
      }
      return;
    }

    var actionEl = event.target.closest('[data-action]');
    if (!actionEl) {
      if (!event.target.closest('.notif-panel') && !event.target.closest('[data-action="toggle-notif"]') &&
          !event.target.closest('.profile-panel') && !event.target.closest('[data-action="toggle-profile"]')) {
        if (state.notifOpen || state.profileOpen) {
          state.notifOpen = false;
          state.profileOpen = false;
          refresh();
        }
      }
      return;
    }
    var action = actionEl.getAttribute('data-action');
    if (action === 'close-drawer') {
      if (actionEl.classList.contains('drawer-overlay') && event.target.closest('.drawer')) return;
      closeDrawer();
      return;
    }
    if (action === 'close-modal') {
      if (actionEl.classList.contains('modal-overlay') && event.target.closest('.modal')) return;
      closeModal();
      return;
    }
    if (action === 'toggle-notif') {
      state.notifOpen = !state.notifOpen;
      state.profileOpen = false;
      refresh();
      return;
    }
    if (action === 'toggle-profile') {
      state.profileOpen = !state.profileOpen;
      state.notifOpen = false;
      refresh();
      return;
    }
    if (action === 'mark-all-read') {
      data.notifications.forEach(function (item) { if (item.userId === state.currentUserId) item.read = true; });
      saveData();
      refresh();
      return;
    }
    if (action === 'refresh') {
      refresh();
      toast('Данные обновлены', 'success');
      return;
    }
    if (action === 'toggle-stage') {
      toggleStage(actionEl.getAttribute('data-goal-id'), actionEl.getAttribute('data-stage-id'));
      return;
    }
    if (action === 'goals-view') {
      state.goalsView = actionEl.getAttribute('data-view') === 'board' ? 'board' : 'list';
      refresh();
      return;
    }
    if (action === 'task-tab') {
      state.taskTab = actionEl.getAttribute('data-tab');
      refresh();
      return;
    }
    if (action === 'create-goal') { openModal({ type: 'goal' }); return; }
    if (action === 'invite-user') { openModal({ type: 'invite' }); return; }
    if (action === 'add-task') { openModal({ type: 'task', goalId: actionEl.getAttribute('data-goal-id'), stageId: actionEl.getAttribute('data-stage-id') }); return; }
    if (action === 'add-stage') { openModal({ type: 'stage', goalId: actionEl.getAttribute('data-goal-id') }); return; }
    if (action === 'open-more') { openModal({ type: 'more' }); return; }
    if (action === 'reset-demo') { resetDemo(); return; }
    if (action === 'about') { toast('Прототип трекера целей · демо-данные · 2026/2027', 'info'); return; }
    if (action === 'clear-filters') { clearFilters(); return; }
    if (action === 'share-goal') { shareGoal(actionEl.getAttribute('data-goal-id')); return; }
    if (action === 'export-goal') { toast('Демо: выгрузка цели доступна в полной версии', 'info'); return; }
    if (action === 'edit-goal') { toast('Демо: редактирование цели доступно в полной версии', 'info'); return; }
    if (action === 'download-report') { downloadReport(actionEl.getAttribute('data-report')); return; }
    if (action === 'print-report') { window.print(); return; }
    if (action === 'test-smtp') { toast('SMTP доступен, тестовое письмо отправлено', 'success'); return; }
    if (action === 'attach-file') { toast('Демо: загрузка файлов доступна в полной версии', 'info'); return; }
    if (action === 'toggle-check') {
      toggleChecklistItem(actionEl.getAttribute('data-task-id'), actionEl.getAttribute('data-item-id'));
      return;
    }
    if (action === 'toggle-all-checks') { toggleAllChecks(actionEl.getAttribute('data-task-id') || (findTask(state.openTaskId) ? state.openTaskId : '')); return; }
    if (action === 'submit-task') { submitTask(state.openTaskId); return; }
    if (action === 'approve-task') { approveTask(state.openTaskId); return; }
    if (action === 'return-task') { openReturnModal(state.openTaskId); return; }
    if (action === 'reopen-task') { reopenTask(state.openTaskId); return; }
  });

  document.addEventListener('change', function (event) {
    if (event.target.id === 'roleSwitch') {
      switchRole(event.target.value);
      return;
    }
    if (event.target.id === 'mobileRoleSwitch') {
      switchRole(event.target.value);
      return;
    }
    if (event.target.id === 'dashboardDirection') {
      state.dashboardDirection = event.target.value;
      refresh();
      return;
    }
    var filter = event.target.getAttribute('data-filter');
    if (filter) applyFilter(filter, event.target.value);
  });

  document.addEventListener('input', function (event) {
    var filter = event.target.getAttribute('data-filter');
    if (filter === 'q') applyFilter('q', event.target.value);
  });

  document.addEventListener('submit', function (event) {
    var form = event.target.closest('[data-form]');
    if (!form) return;
    event.preventDefault();
    var type = form.getAttribute('data-form');
    if (type === 'create-goal') { createGoal(form); return; }
    if (type === 'create-stage') { createStage(form, form.getAttribute('data-goal-id')); return; }
    if (type === 'create-task') { createTask(form, form.getAttribute('data-goal-id'), form.getAttribute('data-stage-id')); return; }
    if (type === 'invite-user') { inviteUser(form); return; }
    if (type === 'add-check') { addCheckItem(form.getAttribute('data-task-id'), new FormData(form).get('title')); form.reset(); return; }
    if (type === 'add-comment') { addComment(form.getAttribute('data-task-id'), new FormData(form).get('text')); form.reset(); return; }
    if (type === 'return-task') {
      var comment = String(new FormData(form).get('comment') || '').trim();
      var error = $('#returnFormError');
      if (comment.length < 5) {
        error.innerHTML = '<div class="form-error">Комментарий должен быть не короче 5 символов</div>';
        return;
      }
      returnTask(form.getAttribute('data-task-id'), comment);
      return;
    }
    if (type === 'settings') {
      var formData = new FormData(form);
      data.settings.schoolName = String(formData.get('schoolName') || '');
      data.settings.deviation = Number(formData.get('deviation')) || 15;
      data.settings.nearDays = Number(formData.get('nearDays')) || 3;
      data.settings.nearProgress = Number(formData.get('nearProgress')) || 80;
      saveData();
      toast('Настройки сохранены', 'success');
      refresh();
    }
  });

  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') {
      if (state.modal) { closeModal(); return; }
      if (state.openTaskId) { closeDrawer(); return; }
      if (state.notifOpen || state.profileOpen) {
        state.notifOpen = false;
        state.profileOpen = false;
        refresh();
      }
    }
    if (event.target.id === 'globalSearch' && event.key === 'Enter') {
      event.preventDefault();
      state.filters.q = event.target.value;
      state.searchDraft = event.target.value;
      closeOverlays();
      go('#/goals');
    }
  });

  function moveGoalToStatus(goal, status) {
    if (!goal || goal.status === status || !canManageGoal(goal)) {
      if (goal && !canManageGoal(goal)) toast('Недостаточно прав для изменения статуса цели', 'error');
      return;
    }
    if (status === 'completed') {
      var activeStages = goal.stages.filter(function (stage) { return stage.status !== 'done' && stage.status !== 'cancelled'; });
      if (!goal.stages.length || activeStages.length) {
        toast('Нельзя завершить цель: остались незавершённые этапы', 'error');
        refresh();
        return;
      }
      goal.status = 'completed';
      goal.completedAt = data.today;
      toast('Цель завершена. Прогресс обновлён', 'success');
    } else if (status === 'paused') {
      goal.status = 'paused';
      goal.statusReason = 'Приостановлено на доске';
      toast('Цель приостановлена', 'info');
    } else {
      goal.status = 'active';
      goal.completedAt = null;
      toast('Цель возвращена в работу', 'success');
    }
    saveData();
    refresh();
  }

  document.addEventListener('dragstart', function (event) {
    var card = event.target.closest('[data-board-goal]');
    if (!card) return;
    state.dragGoalId = card.getAttribute('data-board-goal');
    card.classList.add('is-dragging');
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', state.dragGoalId);
    }
  });

  document.addEventListener('dragover', function (event) {
    var column = event.target.closest('[data-board-status]');
    if (!column) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
    column.classList.add('is-dragover');
  });

  document.addEventListener('dragleave', function (event) {
    var column = event.target.closest('[data-board-status]');
    if (column) column.classList.remove('is-dragover');
  });

  document.addEventListener('drop', function (event) {
    var column = event.target.closest('[data-board-status]');
    if (!column) return;
    event.preventDefault();
    column.classList.remove('is-dragover');
    var goal = goalById(state.dragGoalId);
    moveGoalToStatus(goal, column.getAttribute('data-board-status'));
    state.dragGoalId = null;
  });

  document.addEventListener('dragend', function () {
    state.dragGoalId = null;
    $all('.is-dragging').forEach(function (el) { el.classList.remove('is-dragging'); });
    $all('.is-dragover').forEach(function (el) { el.classList.remove('is-dragover'); });
  });

  window.addEventListener('hashchange', function () {
    state.route = parseHash();
    state.openTaskId = null;
    state.notifOpen = false;
    state.profileOpen = false;
    refresh({ scrollTop: true });
  });

  /* Init */
  if (!window.location.hash) {
    window.location.replace('#' + defaultPath().replace(/^#/, ''));
  }
  state.route = parseHash();
  saveData();
  refresh();
})();
