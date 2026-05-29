// Expense & Budget Visualizer — Application Logic
// Architecture: MVC-lite (StorageAPI → Validator → AppState → Controller → Renderer)

// === StorageAPI ===

const StorageAPI = {
  STORAGE_KEY: 'ebv_transactions',
  CATEGORIES_KEY: 'ebv_categories',

  /**
   * Returns true if localStorage is available and writable.
   * @returns {boolean}
   */
  isAvailable() {
    try {
      const testKey = '__ebv_test__';
      localStorage.setItem(testKey, '1');
      localStorage.getItem(testKey);
      localStorage.removeItem(testKey);
      return true;
    } catch (e) {
      return false;
    }
  },

  /**
   * Reads and parses the transaction array from localStorage.
   * @returns {Transaction[]}
   */
  load() {
    const raw = localStorage.getItem(this.STORAGE_KEY);
    if (raw === null) return [];
    return JSON.parse(raw);
  },

  /**
   * Serializes and writes the transaction array to localStorage.
   * @param {Transaction[]} transactions
   */
  save(transactions) {
    localStorage.setItem(this.STORAGE_KEY, JSON.stringify(transactions));
  },

  /**
   * Reads the persisted custom category array from localStorage.
   * Returns an empty array if absent.
   * @returns {string[]}
   */
  loadCategories() {
    try {
      const raw = localStorage.getItem(this.CATEGORIES_KEY);
      if (raw === null) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  },

  /**
   * Persists the custom category array to localStorage.
   * @param {string[]} categories
   */
  saveCategories(categories) {
    localStorage.setItem(this.CATEGORIES_KEY, JSON.stringify(categories));
  },
};

// === SortState ===

/**
 * Tracks the active sort key and direction for the transaction list.
 * Persists the preference to localStorage so it survives page reloads.
 *
 * key:       'date' | 'amount' | 'category'
 * direction: 'asc'  | 'desc'
 */
const SortState = {
  STORAGE_KEY: 'ebv_sort',

  /** @type {'date'|'amount'|'category'} */
  key: 'date',

  /** @type {'asc'|'desc'} */
  direction: 'desc', // newest-first by default

  /**
   * Loads persisted sort preference from localStorage.
   * Falls back to defaults if absent or invalid.
   */
  init() {
    try {
      const raw = localStorage.getItem(this.STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const validKeys = ['date', 'amount', 'category'];
        const validDirs = ['asc', 'desc'];
        if (validKeys.includes(parsed.key))       this.key       = parsed.key;
        if (validDirs.includes(parsed.direction)) this.direction = parsed.direction;
      }
    } catch (e) { /* ignore */ }
  },

  /**
   * Sets a new sort key. If the same key is clicked again, toggles direction.
   * Persists the new state.
   * @param {'date'|'amount'|'category'} newKey
   */
  set(newKey) {
    if (this.key === newKey) {
      this.direction = this.direction === 'asc' ? 'desc' : 'asc';
    } else {
      this.key = newKey;
      // Sensible defaults per key
      this.direction = newKey === 'amount' ? 'desc' : 'asc';
    }
    try {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify({ key: this.key, direction: this.direction }));
    } catch (e) { /* ignore */ }
  },
};

// === CategoryManager ===

/**
 * Owns the full category list (built-ins + user-defined custom ones).
 * Persists custom categories to localStorage under 'ebv_categories'.
 * Generates deterministic chart colors for every category.
 */
const CategoryManager = {
  /** Built-in categories that cannot be deleted. */
  BUILTIN: ['Food', 'Transport', 'Fun'],

  /**
   * Palette of distinct colors cycled for custom categories.
   * Built-ins use their own fixed colors defined in BUILTIN_COLORS.
   */
  CUSTOM_PALETTE: [
    '#A78BFA', '#F472B6', '#34D399', '#FB923C',
    '#60A5FA', '#FBBF24', '#F87171', '#4ADE80',
    '#E879F9', '#38BDF8',
  ],

  /** Fixed colors for the three built-in categories. */
  BUILTIN_COLORS: {
    Food:      '#FF6384',
    Transport: '#36A2EB',
    Fun:       '#FFCE56',
  },

  /** @type {string[]} User-added category names, persisted. */
  custom: [],

  /**
   * Loads custom categories from localStorage and merges with built-ins.
   */
  init() {
    this.custom = StorageAPI.loadCategories();
  },

  /**
   * Returns the full ordered list: built-ins first, then custom.
   * @returns {string[]}
   */
  getAll() {
    return this.BUILTIN.concat(this.custom);
  },

  /**
   * Returns true if the given name is a valid (known) category.
   * @param {string} name
   * @returns {boolean}
   */
  isValid(name) {
    return this.getAll().includes(name);
  },

  /**
   * Returns true if the given name is a built-in category.
   * @param {string} name
   * @returns {boolean}
   */
  isBuiltin(name) {
    return this.BUILTIN.includes(name);
  },

  /**
   * Adds a new custom category.
   * Returns null on success, or an error string if invalid/duplicate.
   * @param {string} rawName
   * @returns {string|null}
   */
  add(rawName) {
    const name = rawName.trim();
    if (name.length === 0) return 'Category name cannot be empty.';
    if (name.length > 30)  return 'Category name must be 30 characters or fewer.';
    if (!/^[A-Za-z0-9 _\-&]+$/.test(name)) {
      return 'Category name may only contain letters, numbers, spaces, and - _ &';
    }
    const lower = name.toLowerCase();
    if (this.getAll().some(c => c.toLowerCase() === lower)) {
      return 'A category with that name already exists.';
    }
    this.custom.push(name);
    StorageAPI.saveCategories(this.custom);
    return null;
  },

  /**
   * Removes a custom category by name.
   * Built-in categories cannot be removed.
   * Returns null on success, or an error string on failure.
   * @param {string} name
   * @returns {string|null}
   */
  remove(name) {
    if (this.isBuiltin(name)) return 'Built-in categories cannot be deleted.';
    const idx = this.custom.indexOf(name);
    if (idx === -1) return 'Category not found.';
    this.custom.splice(idx, 1);
    StorageAPI.saveCategories(this.custom);
    return null;
  },

  /**
   * Returns the chart color for a given category name.
   * Built-ins use their fixed color; custom categories cycle through CUSTOM_PALETTE.
   * @param {string} name
   * @returns {string}
   */
  colorFor(name) {
    if (Object.prototype.hasOwnProperty.call(this.BUILTIN_COLORS, name)) {
      return this.BUILTIN_COLORS[name];
    }
    const idx = this.custom.indexOf(name);
    return this.CUSTOM_PALETTE[idx % this.CUSTOM_PALETTE.length];
  },
};

// === Validator ===

const Validator = {
  /**
   * Validates the transaction name field.
   * Returns null if valid, or an error message string if invalid.
   * Rules: non-empty after trim, max 100 characters.
   * @param {string} value
   * @returns {string|null}
   */
  validateName(value) {
    if (typeof value !== 'string' || value.trim().length === 0) {
      return 'Item name is required.';
    }
    if (value.trim().length > 100) {
      return 'Item name must be 100 characters or fewer.';
    }
    return null;
  },

  /**
   * Validates the transaction amount field.
   * Returns null if valid, or an error message string if invalid.
   * Rules: parseable as a number, in range [0.01, 999999999.99], at most 2 decimal places.
   * @param {string} value
   * @returns {string|null}
   */
  validateAmount(value) {
    // Must be parseable as a number (reject empty string, whitespace-only, non-numeric)
    if (typeof value !== 'string' || value.trim() === '') {
      return 'Amount is required.';
    }
    const num = Number(value);
    if (isNaN(num)) {
      return 'Amount must be a valid number.';
    }
    // Range check
    if (num < 0.01 || num > 999999999.99) {
      return 'Amount must be between 0.01 and 999,999,999.99.';
    }
    // At most 2 decimal places — check the string representation
    const decimalMatch = value.trim().match(/\.(\d+)$/);
    if (decimalMatch && decimalMatch[1].length > 2) {
      return 'Amount must have at most 2 decimal places.';
    }
    return null;
  },

  /**
   * Validates the transaction category field.
   * Returns null if valid, or an error message string if invalid.
   * Rules: must be a known category (built-in or custom).
   * @param {string} value
   * @returns {string|null}
   */
  validateCategory(value) {
    if (!CategoryManager.isValid(value)) {
      return 'Please select a valid category.';
    }
    return null;
  },

  /**
   * Validates all three form fields together.
   * Returns a Record<string, string> mapping field names to error messages.
   * An empty object means all fields are valid.
   * @param {string} name
   * @param {string} amount
   * @param {string} category
   * @returns {Object}
   */
  validateForm(name, amount, category) {
    const errors = {};
    const nameError = this.validateName(name);
    if (nameError !== null) {
      errors.name = nameError;
    }
    const amountError = this.validateAmount(amount);
    if (amountError !== null) {
      errors.amount = amountError;
    }
    const categoryError = this.validateCategory(category);
    if (categoryError !== null) {
      errors.category = categoryError;
    }
    return errors;
  },
};

// === AppState ===

/**
 * Holds the single source of truth for the in-memory transaction list.
 * Transactions are kept in newest-first order (index 0 = most recent).
 *
 * @type {{
 *   transactions: Transaction[],
 *   add(transaction: Transaction): void,
 *   remove(id: string): void,
 *   getBalance(): number,
 *   getCategoryTotals(): Record<string, number>
 * }}
 */
const AppState = {
  /** @type {Transaction[]} Ordered newest-first. */
  transactions: [],

  /**
   * Prepends a transaction to the list so the newest entry is always at index 0.
   * Satisfies Requirements 2.3 (newest-first display) and 4.2 (balance update on add).
   * @param {Transaction} transaction
   */
  add(transaction) {
    this.transactions = [transaction, ...this.transactions];
  },

  /**
   * Removes the transaction with the given id from the list.
   * All other transactions are preserved unchanged.
   * Satisfies Requirements 3.2, 3.4.
   * @param {string} id
   */
  remove(id) {
    this.transactions = this.transactions.filter(function (t) {
      return t.id !== id;
    });
  },

  /**
   * Returns the arithmetic sum of all transaction amounts.
   * Returns 0 when the list is empty.
   * Satisfies Requirements 4.1, 4.2, 4.3, 4.4.
   * @returns {number}
   */
  getBalance() {
    return this.transactions.reduce(function (sum, t) {
      return sum + t.amount;
    }, 0);
  },

  /**
   * Reduces the transaction list into per-category totals.
   * Covers all known categories (built-in + custom), defaulting to 0.
   * @returns {Record<string, number>}
   */
  getCategoryTotals() {
    var totals = {};
    CategoryManager.getAll().forEach(function (cat) { totals[cat] = 0; });
    this.transactions.forEach(function (t) {
      if (Object.prototype.hasOwnProperty.call(totals, t.category)) {
        totals[t.category] += t.amount;
      } else {
        // Orphaned category (custom category was deleted after transactions were added)
        totals[t.category] = (totals[t.category] || 0) + t.amount;
      }
    });
    return totals;
  },

  /**
   * Returns a sorted copy of the transaction list according to SortState.
   * The source array (this.transactions) is never mutated.
   * @returns {Transaction[]}
   */
  getSorted() {
    var copy = this.transactions.slice();
    var key  = SortState.key;
    var dir  = SortState.direction;

    copy.sort(function (a, b) {
      var valA, valB;
      if (key === 'amount') {
        valA = a.amount;
        valB = b.amount;
      } else if (key === 'category') {
        valA = a.category.toLowerCase();
        valB = b.category.toLowerCase();
      } else {
        // 'date' — sort by timestamp
        valA = a.timestamp;
        valB = b.timestamp;
      }

      if (valA < valB) return dir === 'asc' ? -1 :  1;
      if (valA > valB) return dir === 'asc' ?  1 : -1;
      return 0;
    });

    return copy;
  },
};

// === Utilities ===

/**
 * Formats a numeric amount as a currency string with a dollar sign and exactly
 * two decimal places. Negative values get a leading minus sign before the $.
 *
 * Examples:
 *   12.5   → "$12.50"
 *   -5     → "-$5.00"
 *   0      → "$0.00"
 *   1000   → "$1000.00"
 *
 * Satisfies Requirements 4.1, 4.4, 4.5.
 *
 * @param {number} amount
 * @returns {string}
 */
function formatBalance(amount) {
  const abs = Math.abs(amount);
  const formatted = '$' + abs.toFixed(2);
  return amount < 0 ? '-' + formatted : formatted;
}

// === Chart ===

/** @type {Chart|null} Single Chart.js instance, mutated on every update. */
var chartInstance = null;

/**
 * Creates the Chart.js pie chart on the <canvas> element.
 * Uses CategoryManager for labels and colors so custom categories are included.
 */
function initChart() {
  var canvas = document.getElementById('spending-chart');
  var unavailableMsg = document.getElementById('chart-unavailable');

  if (typeof window === 'undefined' || typeof window.Chart === 'undefined') {
    if (canvas) canvas.classList.add('hidden');
    if (unavailableMsg) unavailableMsg.classList.remove('hidden');
    return;
  }

  var categories = CategoryManager.getAll();
  chartInstance = new window.Chart(canvas, {
    type: 'pie',
    data: {
      labels: categories,
      datasets: [{
        data: categories.map(function () { return 0; }),
        backgroundColor: categories.map(function (c) { return CategoryManager.colorFor(c); }),
        borderWidth: 1,
      }],
    },
    options: {
      responsive: true,
      plugins: {
        legend: { display: true, position: 'bottom' },
      },
    },
  });
}

/**
 * Rebuilds the chart in-place whenever the category list or totals change.
 * Destroys and recreates the Chart.js instance to handle label/color changes.
 * @param {Record<string, number>} categoryTotals
 */
function updateChart(categoryTotals) {
  var canvas = document.getElementById('spending-chart');
  if (!canvas || typeof window === 'undefined' || typeof window.Chart === 'undefined') return;

  var categories = CategoryManager.getAll();
  // Include any orphaned categories present in totals but not in the known list
  Object.keys(categoryTotals).forEach(function (cat) {
    if (!categories.includes(cat)) categories.push(cat);
  });

  var data   = categories.map(function (c) { return categoryTotals[c] || 0; });
  var colors = categories.map(function (c) { return CategoryManager.colorFor(c); });

  if (chartInstance) {
    // Update in-place when only data changes (same category set)
    chartInstance.data.labels                    = categories;
    chartInstance.data.datasets[0].data          = data;
    chartInstance.data.datasets[0].backgroundColor = colors;
    chartInstance.update();
  }
}

// === Renderer ===

const Renderer = {
  /**
   * Clears and re-renders the full transaction list from scratch.
   * Each list item shows the transaction name, amount formatted as $X.XX,
   * category label, and a delete button carrying the transaction id in
   * a data-id attribute (used by the Controller for event delegation).
   *
   * Satisfies Requirements 2.1, 2.2, 3.1.
   *
   * @param {Transaction[]} transactions
   */
  renderList(transactions) {
    const list = document.getElementById('transaction-list');
    if (!list) return;

    // Clear existing items
    list.innerHTML = '';

    transactions.forEach(function (t) {
      const li = document.createElement('li');
      li.className = 'transaction-item';
      li.setAttribute('data-id', t.id);

      // Name
      const nameSpan = document.createElement('span');
      nameSpan.className = 'transaction-name';
      nameSpan.textContent = t.name;

      // Amount
      const amountSpan = document.createElement('span');
      amountSpan.className = 'transaction-amount';
      amountSpan.textContent = '$' + t.amount.toFixed(2);

      // Category
      const categorySpan = document.createElement('span');
      categorySpan.className = 'transaction-category';
      categorySpan.textContent = t.category;

      // Delete button
      const deleteBtn = document.createElement('button');
      deleteBtn.className = 'btn-delete';
      deleteBtn.setAttribute('data-id', t.id);
      deleteBtn.setAttribute('aria-label', 'Delete ' + t.name);
      deleteBtn.textContent = 'Delete';

      li.appendChild(nameSpan);
      li.appendChild(amountSpan);
      li.appendChild(categorySpan);
      li.appendChild(deleteBtn);

      list.appendChild(li);
    });

    // Keep empty-state in sync after re-render
    Renderer.renderEmptyState(transactions.length === 0);
  },

  /**
   * Shows the empty-state placeholder when the list has no transactions,
   * and hides it when at least one transaction exists.
   *
   * Satisfies Requirements 2.4.
   *
   * @param {boolean} isEmpty
   */
  renderEmptyState(isEmpty) {
    const emptyState = document.getElementById('empty-state');
    if (!emptyState) return;
    if (isEmpty) {
      emptyState.classList.remove('hidden');
    } else {
      emptyState.classList.add('hidden');
    }
  },

  /**
   * Updates the balance display element with the formatted currency string.
   * Satisfies Requirements 4.1, 4.4, 4.5.
   *
   * @param {number} balance
   */
  renderBalance(balance) {
    const el = document.getElementById('balance-display');
    if (!el) return;
    el.textContent = formatBalance(balance);
  },

  /**
   * Updates the pie chart and toggles the chart empty-state message.
   * Satisfies Requirements 5.1, 5.2, 5.3, 5.4, 5.5.
   *
   * @param {Record<string, number>} categoryTotals
   */
  renderChart(categoryTotals) {
    const allZero = Object.values(categoryTotals).every(function (v) { return v === 0; });
    const chartEmptyState = document.getElementById('chart-empty-state');
    const canvas = document.getElementById('spending-chart');

    if (chartEmptyState) {
      if (allZero) {
        chartEmptyState.classList.remove('hidden');
      } else {
        chartEmptyState.classList.add('hidden');
      }
    }

    if (canvas) {
      if (allZero) {
        canvas.classList.add('hidden');
      } else {
        canvas.classList.remove('hidden');
      }
    }

    updateChart(categoryTotals);
  },

  /**
   * Rebuilds the <select> options to match the current category list.
   * Preserves the currently selected value when possible.
   */
  renderCategorySelect() {
    const select = document.getElementById('field-category');
    if (!select) return;
    const current = select.value;
    select.innerHTML = '';
    CategoryManager.getAll().forEach(function (cat) {
      const opt = document.createElement('option');
      opt.value = cat;
      opt.textContent = cat;
      select.appendChild(opt);
    });
    // Restore selection if still valid
    if (CategoryManager.isValid(current)) {
      select.value = current;
    }
  },

  /**
   * Renders delete chips for each custom category below the select.
   * Built-in categories are not shown here (they can't be deleted).
   */
  renderCategoryChips() {
    // Find or create the chips container
    let chips = document.getElementById('category-chips');
    if (!chips) {
      chips = document.createElement('div');
      chips.id = 'category-chips';
      chips.className = 'category-chips';
      chips.setAttribute('aria-label', 'Custom categories');
      // Insert after the add-category row's error span
      const errorSpan = document.getElementById('error-new-category');
      if (errorSpan && errorSpan.parentNode) {
        errorSpan.parentNode.insertBefore(chips, errorSpan.nextSibling);
      }
    }
    chips.innerHTML = '';
    CategoryManager.custom.forEach(function (cat) {
      const chip = document.createElement('span');
      chip.className = 'category-chip';
      chip.textContent = cat;

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn-chip-delete';
      delBtn.setAttribute('data-category', cat);
      delBtn.setAttribute('aria-label', 'Delete category ' + cat);
      delBtn.textContent = '×';

      chip.appendChild(delBtn);
      chips.appendChild(chip);
    });
  },

  /**
   * Updates the sort bar buttons to reflect the current SortState.
   * Sets .active class and the ↑/↓ arrow on the active button.
   */
  renderSortBar() {
    var buttons = document.querySelectorAll('.btn-sort');
    buttons.forEach(function (btn) {
      var btnKey = btn.getAttribute('data-sort');
      var arrow  = btn.querySelector('.sort-arrow');
      var isActive = btnKey === SortState.key;

      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');

      if (arrow) {
        arrow.textContent = isActive
          ? (SortState.direction === 'asc' ? '↑' : '↓')
          : '';
      }
    });
  },

  /**
   * Displays an inline error message adjacent to the named form field.
   * Targets the element with id "error-{fieldName}".
   * Satisfies Requirements 1.3, 1.4.
   *
   * @param {string} fieldName  - 'name' | 'amount' | 'category'
   * @param {string} message
   */
  showFieldError(fieldName, message) {
    const el = document.getElementById('error-' + fieldName);
    if (!el) return;
    el.textContent = message;
    el.classList.add('visible');
  },

  /**
   * Removes all inline field error messages from the form.
   * Satisfies Requirements 1.3, 1.4.
   */
  clearFieldErrors() {
    var errorEls = document.querySelectorAll('.field-error');
    errorEls.forEach(function (el) {
      el.textContent = '';
      el.classList.remove('visible');
    });
  },

  /**
   * Shows the non-blocking banner with the given message and type.
   * type 'error'   → red styling  (localStorage write failure)
   * type 'warning' → yellow styling (localStorage unavailable / parse error)
   * The banner does not block further interaction.
   * Satisfies Requirements 6.2, 6.4, 6.6, 7.3.
   *
   * @param {string} message
   * @param {string} [type='error']  - 'error' | 'warning'
   */
  showBanner(message, type) {
    const banner = document.getElementById('banner');
    if (!banner) return;
    banner.textContent = message;
    banner.className = 'banner banner-' + (type || 'error');
    banner.classList.remove('hidden');
  },

  /**
   * Hides and clears the banner.
   */
  clearBanner() {
    const banner = document.getElementById('banner');
    if (!banner) return;
    banner.textContent = '';
    banner.className = 'banner hidden';
  },
};

// === Controller ===

const Controller = {
  /**
   * Initialises the app on DOMContentLoaded.
   */
  init() {
    // 0. Load custom categories first (needed by Validator + select render)
    CategoryManager.init();
    SortState.init();

    // 1. localStorage availability check
    if (!StorageAPI.isAvailable()) {
      Renderer.showBanner(
        'Your browser does not support localStorage. Data will not be saved.',
        'warning'
      );
    } else {
      // 2. Load persisted transactions
      try {
        var loaded = StorageAPI.load();
        AppState.transactions = loaded;
      } catch (e) {
        AppState.transactions = [];
        Renderer.showBanner(
          'Saved data could not be loaded. Starting with an empty list.',
          'warning'
        );
      }
    }

    // 3 & 4. Render restored state
    Renderer.renderCategorySelect();
    Renderer.renderCategoryChips();
    initChart();
    Renderer.renderSortBar();
    Renderer.renderList(AppState.getSorted());
    Renderer.renderBalance(AppState.getBalance());
    Renderer.renderChart(AppState.getCategoryTotals());

    // 5. Attach event listeners
    var form = document.getElementById('Input_Form');
    if (form) {
      form.addEventListener('submit', function (event) {
        Controller.handleAddTransaction(event);
      });
    }

    var listContainer = document.getElementById('transaction-list-container');
    if (listContainer) {
      listContainer.addEventListener('click', function (event) {
        Controller.handleDeleteTransaction(event);
      });
    }

    // Add-category button
    var addCatBtn = document.getElementById('btn-add-category');
    if (addCatBtn) {
      addCatBtn.addEventListener('click', function () {
        Controller.handleAddCategory();
      });
    }

    // Allow pressing Enter in the new-category input
    var newCatInput = document.getElementById('new-category-input');
    if (newCatInput) {
      newCatInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          e.preventDefault();
          Controller.handleAddCategory();
        }
      });
    }

    // Delete-category chip delegation (chips container may not exist yet if no custom cats)
    document.addEventListener('click', function (event) {
      if (event.target.classList.contains('btn-chip-delete')) {
        Controller.handleDeleteCategory(event);
      }
    });

    // Sort button delegation
    var sortBar = document.querySelector('.sort-bar');
    if (sortBar) {
      sortBar.addEventListener('click', function (event) {
        var btn = event.target.closest('.btn-sort');
        if (!btn) return;
        var sortKey = btn.getAttribute('data-sort');
        if (sortKey) Controller.handleSort(sortKey);
      });
    }
  },

  /**
   * Handles Input_Form submit.
   * Validates fields, saves to localStorage (write-before-UI), then updates state and DOM.
   * Satisfies Requirements 1.1–1.5, 4.2, 5.2, 6.1, 6.2.
   *
   * @param {Event} event
   */
  handleAddTransaction(event) {
    event.preventDefault();
    Renderer.clearFieldErrors();
    Renderer.clearBanner();

    var nameVal     = document.getElementById('field-name').value;
    var amountVal   = document.getElementById('field-amount').value;
    var categoryVal = document.getElementById('field-category').value;

    // Validate
    var errors = Validator.validateForm(nameVal, amountVal, categoryVal);
    if (Object.keys(errors).length > 0) {
      Object.keys(errors).forEach(function (field) {
        Renderer.showFieldError(field, errors[field]);
      });
      return;
    }

    // Build transaction object
    var id = (typeof crypto !== 'undefined' && crypto.randomUUID)
      ? crypto.randomUUID()
      : 'id-' + Date.now() + '-' + Math.random().toString(36).slice(2);

    var transaction = {
      id:        id,
      name:      nameVal.trim(),
      amount:    parseFloat(parseFloat(amountVal).toFixed(2)),
      category:  categoryVal,
      timestamp: Date.now(),
    };

    // Write-before-UI-update (Requirement 6.1)
    var newList = [transaction].concat(AppState.transactions);
    try {
      StorageAPI.save(newList);
    } catch (e) {
      Renderer.showBanner('Could not save transaction. Storage may be full.', 'error');
      return; // Do NOT mutate AppState or update DOM
    }

    // Persist succeeded — update state and DOM
    AppState.add(transaction);
    Renderer.renderList(AppState.getSorted());
    Renderer.renderBalance(AppState.getBalance());
    Renderer.renderChart(AppState.getCategoryTotals());
    Renderer.clearFieldErrors();

    // Reset form (Requirement 1.5)
    document.getElementById('Input_Form').reset();
  },

  /**
   * Handles delete button clicks via event delegation on the list container.
   * Reads data-id from the clicked element, saves updated list to localStorage
   * (write-before-UI), then removes from AppState and re-renders.
   * Satisfies Requirements 3.1–3.4, 4.3, 5.3, 6.3, 6.4.
   *
   * @param {Event} event
   */
  handleDeleteTransaction(event) {
    var id = event.target.getAttribute('data-id');
    if (!id || !event.target.classList.contains('btn-delete')) return;

    Renderer.clearBanner();

    // Build updated list without the deleted transaction
    var newList = AppState.transactions.filter(function (t) { return t.id !== id; });

    // Write-before-UI-update (Requirement 6.3)
    try {
      StorageAPI.save(newList);
    } catch (e) {
      Renderer.showBanner('Could not delete transaction. Storage error.', 'error');
      return; // Do NOT mutate AppState or update DOM
    }

    // Persist succeeded — update state and DOM
    AppState.remove(id);
    Renderer.renderList(AppState.getSorted());
    Renderer.renderBalance(AppState.getBalance());
    Renderer.renderChart(AppState.getCategoryTotals());
  },

  /**
   * Handles a sort button click.
   * Updates SortState, re-renders the sort bar and the list.
   * @param {'date'|'amount'|'category'} key
   */
  handleSort(key) {
    SortState.set(key);
    Renderer.renderSortBar();
    Renderer.renderList(AppState.getSorted());
  },

  /**
   * Handles the "Add category" button / Enter key.
   * Validates the new name via CategoryManager, then re-renders the select and chips.
   */
  handleAddCategory() {
    const input = document.getElementById('new-category-input');
    const errorEl = document.getElementById('error-new-category');
    if (!input) return;

    // Clear previous error
    if (errorEl) { errorEl.textContent = ''; }

    const err = CategoryManager.add(input.value);
    if (err) {
      if (errorEl) { errorEl.textContent = err; }
      input.focus();
      return;
    }

    // Success — update select, chips, chart
    input.value = '';
    Renderer.renderCategorySelect();
    Renderer.renderCategoryChips();
    // Select the newly added category for convenience
    const select = document.getElementById('field-category');
    if (select) {
      const newCat = CategoryManager.custom[CategoryManager.custom.length - 1];
      select.value = newCat;
    }
    // Rebuild chart with new category included
    updateChart(AppState.getCategoryTotals());
  },

  /**
   * Handles delete-chip clicks for custom categories.
   * Warns if any existing transactions use the category being deleted.
   * @param {Event} event
   */
  handleDeleteCategory(event) {
    const cat = event.target.getAttribute('data-category');
    if (!cat) return;

    // Warn if transactions exist under this category
    const inUse = AppState.transactions.some(function (t) { return t.category === cat; });
    if (inUse) {
      const confirmed = window.confirm(
        'Some transactions use the "' + cat + '" category. ' +
        'Deleting it will keep those transactions but remove the category from the list. Continue?'
      );
      if (!confirmed) return;
    }

    const err = CategoryManager.remove(cat);
    if (err) {
      Renderer.showBanner(err, 'error');
      return;
    }

    Renderer.renderCategorySelect();
    Renderer.renderCategoryChips();
    // Rebuild chart — orphaned transactions still show up via getCategoryTotals
    updateChart(AppState.getCategoryTotals());
  },
};

// === Theme Toggle ===

const ThemeToggle = {
  STORAGE_KEY: 'ebv_theme',

  /**
   * Returns the currently active theme: 'dark' or 'light'.
   * @returns {'dark'|'light'}
   */
  getCurrent() {
    return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
  },

  /**
   * Applies the given theme to the document and updates the toggle button UI.
   * @param {'dark'|'light'} theme
   */
  apply(theme) {
    const html = document.documentElement;
    const btn  = document.getElementById('theme-toggle');

    if (theme === 'dark') {
      html.classList.add('dark');
      if (btn) {
        btn.setAttribute('aria-label', 'Switch to light mode');
        btn.querySelector('.theme-icon').textContent  = '☀️';
        btn.querySelector('.theme-label').textContent = 'Light Mode';
      }
    } else {
      html.classList.remove('dark');
      if (btn) {
        btn.setAttribute('aria-label', 'Switch to dark mode');
        btn.querySelector('.theme-icon').textContent  = '🌙';
        btn.querySelector('.theme-label').textContent = 'Dark Mode';
      }
    }
  },

  /**
   * Initialises the theme from localStorage (or system preference as fallback),
   * then attaches the toggle button click handler.
   */
  init() {
    // 1. Determine initial theme
    let saved = null;
    try { saved = localStorage.getItem(this.STORAGE_KEY); } catch (e) { /* ignore */ }

    let initial;
    if (saved === 'dark' || saved === 'light') {
      initial = saved;
    } else {
      // Respect OS preference when no saved preference exists
      initial = (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches)
        ? 'dark'
        : 'light';
    }

    this.apply(initial);

    // 2. Wire up the button
    const btn = document.getElementById('theme-toggle');
    if (btn) {
      btn.addEventListener('click', () => {
        const next = this.getCurrent() === 'dark' ? 'light' : 'dark';
        this.apply(next);
        try { localStorage.setItem(this.STORAGE_KEY, next); } catch (e) { /* ignore */ }
      });
    }
  },
};

// === Init ===

document.addEventListener('DOMContentLoaded', function () {
  ThemeToggle.init();
  Controller.init();
});

// Conditional export for Node.js / Jest test environment
if (typeof module !== 'undefined') {
  module.exports = { StorageAPI, SortState, CategoryManager, Validator, AppState, formatBalance, Renderer, Controller, ThemeToggle };
}
