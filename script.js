'use strict';

function formatMoney(value) {
    return '$ ' + value.toLocaleString('es-CL', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

function toast(msg, classes = 'blue darken-3') {
    M.toast({ html: msg, classes: classes, displayLength: 2800 });
}


const LoanSimulator = (() => {

    let chartInstance = null;

    function validateInputs(P, r, t) {
        if (isNaN(P) || P <= 0) {
            return 'El capital inicial (P) debe ser un número mayor que cero.';
        }
        if (isNaN(r) || r <= 0 || r > 100) {
            return 'La tasa de interés anual debe estar entre 0.01 % y 100 %.';
        }
        if (isNaN(t) || t < 1 || t > 30 || !Number.isInteger(t)) {
            return 'El tiempo debe ser un número entero entre 1 y 30 años.';
        }
        return null;
    }

    function showError(msg) {
        const box = document.getElementById('sim-error');
        document.getElementById('sim-error-msg').textContent = msg;
        box.style.display = 'inline-flex';
    }

    function hideError() {
        document.getElementById('sim-error').style.display = 'none';
    }

    function computeAmortization(P, r, n, t) {
        const rows = [];
        let prevAmount = P;

        for (let year = 1; year <= t; year++) {
            const A              = P * Math.pow(1 + r / n, n * year);
            const accInterest    = A - P;
            const periodInterest = A - prevAmount;
            const yieldPct       = (accInterest / P) * 100;

            rows.push({ year, capital: P, amount: A, accInterest, periodInterest, yieldPct });
            prevAmount = A;
        }

        return rows;
    }

    function calculate() {
        const P = parseFloat(document.getElementById('capital').value);
        const r = parseFloat(document.getElementById('tasa').value) / 100;
        const n = parseInt(document.getElementById('periodos').value, 10);
        const t = parseInt(document.getElementById('tiempo').value, 10);

        const error = validateInputs(P, r * 100, t);
        if (error) { showError(error); return; }
        hideError();

        const data = computeAmortization(P, r, n, t);

        renderSummaryCards(P, data);
        renderDualChart(data);
        renderTable(data);

        const results = document.getElementById('sim-results');
        results.style.display = 'block';
        results.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    function renderSummaryCards(P, data) {
        const last = data[data.length - 1];
        document.getElementById('res-capital').textContent = formatMoney(P);
        document.getElementById('res-interes').textContent = formatMoney(last.accInterest);
        document.getElementById('res-total').textContent   = formatMoney(last.amount);
    }

    function renderDualChart(data) {
        const ctx    = document.getElementById('loanChart').getContext('2d');
        const labels = data.map(d => `Año ${d.year}`);

        if (chartInstance) {
            chartInstance.destroy();
            chartInstance = null;
        }

        chartInstance = new Chart(ctx, {
            data: {
                labels,
                datasets: [
                    {
                        type: 'bar',
                        label: 'Capital Original (P)',
                        data: data.map(d => parseFloat(d.capital.toFixed(2))),
                        backgroundColor: 'rgba(21, 101, 192, 0.82)',
                        borderColor:     'rgba(21, 101, 192, 1)',
                        borderWidth: 1,
                        order: 2
                    },
                    {
                        type: 'bar',
                        label: 'Interés Acumulado (A − P)',
                        data: data.map(d => parseFloat(d.accInterest.toFixed(2))),
                        backgroundColor: 'rgba(230, 81, 0, 0.82)',
                        borderColor:     'rgba(230, 81, 0, 1)',
                        borderWidth: 1,
                        order: 2
                    },
                    {
                        type: 'line',
                        label: 'Monto Total (A)',
                        data: data.map(d => parseFloat(d.amount.toFixed(2))),
                        borderColor:          'rgba(46, 125, 50, 1)',
                        backgroundColor:      'rgba(46, 125, 50, 0.10)',
                        pointBackgroundColor: '#2e7d32',
                        borderWidth: 2.5,
                        pointRadius: 4,
                        pointHoverRadius: 6,
                        tension: 0.35,
                        fill: false,
                        order: 1
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: { mode: 'index', intersect: false },
                plugins: {
                    legend: { position: 'top', labels: { font: { size: 13 } } },
                    tooltip: {
                        callbacks: {
                            label: ctx => ` ${ctx.dataset.label}: ${formatMoney(ctx.parsed.y)}`
                        }
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            callback: val => {
                                if (val >= 1_000_000) return `$${(val / 1_000_000).toFixed(1)}M`;
                                if (val >= 1_000)     return `$${(val / 1_000).toFixed(0)}K`;
                                return `$${val}`;
                            }
                        }
                    }
                }
            }
        });
    }

    function renderTable(data) {
        const tbody = document.getElementById('loan-table-body');
        tbody.innerHTML = data.map(row => {
            const yieldClass = row.yieldPct >= 50 ? 'green-text text-darken-2'
                             : row.yieldPct >= 20 ? 'orange-text text-darken-2'
                             : 'blue-text text-darken-2';
            return `
            <tr>
                <td><strong>${row.year}</strong></td>
                <td>${formatMoney(row.capital)}</td>
                <td class="green-text text-darken-2"><strong>${formatMoney(row.amount)}</strong></td>
                <td class="orange-text text-darken-2">${formatMoney(row.accInterest)}</td>
                <td>${formatMoney(row.periodInterest)}</td>
                <td><span class="chip ${yieldClass}" style="font-weight:600;">${row.yieldPct.toFixed(2)} %</span></td>
            </tr>`;
        }).join('');
    }

    function reset() {
        ['capital', 'tasa', 'tiempo'].forEach(id => {
            document.getElementById(id).value = '';
        });
        hideError();
        document.getElementById('sim-results').style.display = 'none';

        if (chartInstance) {
            chartInstance.destroy();
            chartInstance = null;
        }
    }

    return { calculate, reset };

})();


const TaskManager = (() => {

    const STORAGE_KEY = 'saludconecta_qa_tasks_v1';
    let tasks = [];
    let currentFilter = 'all';

    const PRIORITY_LABELS = { alta: 'Alta', media: 'Media', baja: 'Baja' };
    const CATEGORY_LABELS = {
        seguridad: 'Seguridad',
        pruebas:   'Pruebas',
        auditoria: 'Auditoría',
        incidente: 'Incidente',
        mejora:    'Mejora'
    };

    function loadFromStorage() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) { tasks = []; return; }

            const parsed = JSON.parse(raw);
            tasks = Array.isArray(parsed)
                ? parsed.filter(t =>
                    t !== null &&
                    typeof t === 'object' &&
                    typeof t.id        === 'string' &&
                    typeof t.text      === 'string' &&
                    typeof t.priority  === 'string' &&
                    typeof t.category  === 'string' &&
                    typeof t.completed === 'boolean'
                )
                : [];
        } catch {
            tasks = [];
            localStorage.removeItem(STORAGE_KEY);
        }
    }

    function saveToStorage() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
        } catch {
            toast('Advertencia: almacenamiento local no disponible.', 'orange darken-3');
        }
    }

    function sanitize(str) {
        const div = document.createElement('div');
        div.textContent = String(str).trim();
        return div.innerHTML;
    }

    function generateId() {
        return `task_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    }

    function showFieldError(msg) {
        const box = document.getElementById('task-error');
        document.getElementById('task-error-msg').textContent = msg;
        box.style.display = 'inline-flex';
    }

    function hideFieldError() {
        document.getElementById('task-error').style.display = 'none';
    }

    function add() {
        const input   = document.getElementById('task-input');
        const rawText = input.value.trim();

        if (!rawText) {
            showFieldError('La descripción no puede estar vacía.');
            input.focus();
            return;
        }
        if (rawText.length < 3) {
            showFieldError('La descripción debe tener al menos 3 caracteres.');
            input.focus();
            return;
        }

        hideFieldError();

        tasks.unshift({
            id:          generateId(),
            text:        rawText,
            priority:    document.getElementById('task-priority').value,
            category:    document.getElementById('task-category').value,
            completed:   false,
            createdAt:   new Date().toISOString(),
            completedAt: null
        });

        saveToStorage();
        render();

        input.value = '';
        input.focus();
        toast('Tarea agregada correctamente.', 'blue darken-3');
    }

    function remove(id) {
        const prevLen = tasks.length;
        tasks = tasks.filter(t => t.id !== id);
        if (tasks.length < prevLen) {
            saveToStorage();
            render();
            toast('Tarea eliminada.', 'grey darken-2');
        }
    }

    function toggle(id) {
        const task = tasks.find(t => t.id === id);
        if (!task) return;

        task.completed   = !task.completed;
        task.completedAt = task.completed ? new Date().toISOString() : null;

        saveToStorage();
        render();
    }

    function setFilter(filter) {
        currentFilter = filter;
        document.querySelectorAll('.filter-chip').forEach(chip => {
            chip.classList.toggle('active-filter', chip.dataset.filter === filter);
        });
        render();
    }

    function render() {
        const listEl  = document.getElementById('task-list');
        const emptyEl = document.getElementById('task-empty');

        const filtered = tasks.filter(t => {
            if (currentFilter === 'pending')   return !t.completed;
            if (currentFilter === 'completed') return  t.completed;
            return true;
        });

        updateStats();

        if (filtered.length === 0) {
            listEl.innerHTML = '';
            emptyEl.style.display = 'block';
            return;
        }

        emptyEl.style.display = 'none';
        listEl.innerHTML = filtered.map(buildTaskCard).join('');
        M.Tooltip.init(document.querySelectorAll('.tooltipped'));
    }

    function buildTaskCard(task) {
        const createdDate = new Date(task.createdAt).toLocaleString('es-CL', {
            day: '2-digit', month: '2-digit', year: 'numeric',
            hour: '2-digit', minute: '2-digit'
        });

        const priorityLabel  = PRIORITY_LABELS[task.priority] || task.priority;
        const categoryLabel  = CATEGORY_LABELS[task.category] || task.category;
        const safeText       = sanitize(task.text);
        const completedClass = task.completed ? 'completed' : '';
        const textClass      = task.completed ? 'done'      : '';
        const checkAttr      = task.completed ? 'checked'   : '';

        return `
        <div class="card z-depth-1 task-card ${completedClass} priority-${task.priority}">
            <div class="card-content" style="padding: 14px 18px;">
                <div class="row valign-wrapper" style="margin: 0;">
                    <div class="col s1" style="padding: 0; min-width: 36px;">
                        <label>
                            <input type="checkbox" ${checkAttr}
                                   onchange="TaskManager.toggle('${task.id}')"
                                   aria-label="Marcar tarea como completada">
                            <span></span>
                        </label>
                    </div>
                    <div class="col s9" style="padding-left: 10px;">
                        <p class="task-text ${textClass}">${safeText}</p>
                        <p class="task-meta">
                            <span class="priority-badge badge-${task.priority}">${priorityLabel}</span>
                            <span class="cat-badge">${categoryLabel}</span>
                            <span>&nbsp;·&nbsp; Creada: ${createdDate}</span>
                        </p>
                    </div>
                    <div class="col s2 right-align" style="padding: 0;">
                        <a class="btn-flat waves-effect red-text tooltipped"
                           data-position="left"
                           data-tooltip="Eliminar tarea"
                           onclick="TaskManager.remove('${task.id}')"
                           role="button"
                           aria-label="Eliminar tarea">
                            <i class="material-icons">delete_outline</i>
                        </a>
                    </div>
                </div>
            </div>
        </div>`;
    }

    function updateStats() {
        const total   = tasks.length;
        const done    = tasks.filter(t => t.completed).length;
        const pending = total - done;

        document.getElementById('task-stats').innerHTML =
            `<i class="material-icons tiny" style="vertical-align:middle;">info_outline</i> ` +
            `Total: <strong>${total}</strong> &nbsp;|&nbsp; ` +
            `<span class="orange-text text-darken-2"><strong>${pending}</strong> pendiente${pending !== 1 ? 's' : ''}</span>` +
            ` &nbsp;|&nbsp; ` +
            `<span class="green-text text-darken-2"><strong>${done}</strong> completada${done !== 1 ? 's' : ''}</span>`;
    }

    function init() {
        loadFromStorage();
        render();
    }

    return { add, remove, toggle, setFilter, init };

})();


document.addEventListener('DOMContentLoaded', () => {
    M.Tabs.init(document.querySelectorAll('.tabs'));
    M.FormSelect.init(document.querySelectorAll('select'));
    M.Tooltip.init(document.querySelectorAll('.tooltipped'));

    document.getElementById('task-input').addEventListener('keydown', e => {
        if (e.key === 'Enter') TaskManager.add();
    });

    TaskManager.init();
});
