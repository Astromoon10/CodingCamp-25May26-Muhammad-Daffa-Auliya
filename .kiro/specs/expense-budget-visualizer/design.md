# Design Document: Expense & Budget Visualizer

## Overview

The Expense & Budget Visualizer is a fully client-side single-page application (SPA) built with plain HTML5, CSS3, and vanilla JavaScript (ES8 or earlier). It requires no build step, no server, and no framework — the user opens `index.html` directly in a browser via the `file://` protocol.

The application lets users record expense transactions (name, amount, category), view them in a sorted list, delete individual entries, track a running balance, and see a live pie chart of spending by category. All data is persisted exclusively through the browser's `localStorage` API.

**Key design principles:**
- Write-before-UI-update: every mutation to `localStorage` happens before the DOM is changed, so the UI never shows state that isn't persisted.
- Graceful degradation: `localStorage` failures surface as non-blocking banners; the UI stays usable.
- Zero dependencies beyond Chart.js (loaded via CDN), which is the only external library.

---

## Architecture

The application follows a simple **MVC-lite** pattern within a single JavaScript file:

```
index.html          ← structure and CDN script tag for Chart.js
css/style.css       ← all presentation rules
js/app.js           ← all application logic (model + view + controller)
```

### Module Responsibilities (logical sections inside `js/app.js`)

```
┌─────────────────────────────────────────────────────────┐
│                        js/app.js                        │
│                                                         │
│  ┌──────────────┐   ┌──────────────┐  ┌─────────────┐  │
│  │  StorageAPI  │   │  AppState    │  │  Validator  │  │
│  │  (read/write │   │  (in-memory  │  │  (form      │  │
│  │   localStorage)  │   transactions│  │   rules)    │  │
│  └──────┬───────┘   └──────┬───────┘  └──────┬──────┘  │
│         │                  │                  │         │
│         └──────────────────▼──────────────────┘         │
│                     ┌──────────────┐                    │
│                     │  Controller  │                    │
│                     │  (event      │                    │
│                     │   handlers)  │                    │
│                     └──────┬───────┘                    │
│                            │                            │
│                     ┌──────▼───────┐                    │
│                     │  Renderer    │                    │
│                     │  (DOM + Chart│                    │
│                     │   updates)   │                    │
│                     └──────────────┘                    │
└─────────────────────────────────────────────────────────┘
```

### Data Flow

```
User Action
    │
    ▼
Controller (validate input)
    │
    ├─ Validation fails → Renderer.showError()
    │
    └─ Validation passes
           │
           ▼
       StorageAPI.write()
           │
           ├─ Write fails → Renderer.showBanner(error)
           │
           └─ Write succeeds
                  │
                  ▼
              AppState.update()
                  │
                  ▼
              Renderer.update()
              (list + balance + chart)
```

---

## Components and Interfaces

### 1. StorageAPI

Wraps all `localStorage` interactions. Throws on failure so callers can handle errors uniformly.

```javascript
const StorageAPI = {
  STORAGE_KEY: 'ebv_transactions',

  // Returns parsed array of transactions, or throws on failure
  load(): Transaction[],

  // Serializes and writes transactions array; throws on QuotaExceededError or other DOMException
  save(transactions: Transaction[]): void,

  // Returns true if localStorage is available and writable
  isAvailable(): boolean,
};
```

### 2. Validator

Pure functions that validate form field values. Return `null` on success or an error string on failure.

```javascript
const Validator = {
  // Returns null or error message string
  validateName(value: string): string | null,
  validateAmount(value: string): string | null,
  validateCategory(value: string): string | null,

  // Validates all fields; returns map of fieldName → errorMessage (empty map = valid)
  validateForm(name: string, amount: string, category: string): Record<string, string>,
};
```

**Validation rules:**
- `name`: non-empty after trim, max 100 characters
- `amount`: parseable as a number, in range [0.01, 999999999.99], at most 2 decimal places
- `category`: one of `['Food', 'Transport', 'Fun']`

### 3. AppState

Holds the single source of truth for the in-memory transaction list.

```javascript
const AppState = {
  transactions: Transaction[],  // ordered newest-first

  // Prepends a transaction (newest-first order)
  add(transaction: Transaction): void,

  // Removes transaction by id
  remove(id: string): void,

  // Returns sum of all amounts
  getBalance(): number,

  // Returns totals per category: { Food: number, Transport: number, Fun: number }
  getCategoryTotals(): Record<string, number>,
};
```

### 4. Renderer

All DOM manipulation lives here. Receives data, never reads from `AppState` directly.

```javascript
const Renderer = {
  // Renders the full transaction list from scratch
  renderList(transactions: Transaction[]): void,

  // Updates the balance display
  renderBalance(balance: number): void,

  // Updates the Chart.js pie chart
  renderChart(categoryTotals: Record<string, number>): void,

  // Shows/clears inline field errors on the form
  showFieldError(fieldName: string, message: string): void,
  clearFieldErrors(): void,

  // Shows a non-blocking banner (type: 'error' | 'warning')
  showBanner(message: string, type: string): void,
  clearBanner(): void,

  // Shows/hides the empty-state placeholder for the list
  renderEmptyState(isEmpty: boolean): void,
};
```

### 5. Controller

Wires DOM events to the StorageAPI → AppState → Renderer pipeline.

```javascript
const Controller = {
  // Called on DOMContentLoaded; initializes app from localStorage
  init(): void,

  // Handles Input_Form submit event
  handleAddTransaction(event: Event): void,

  // Handles delete button click (event delegation on list container)
  handleDeleteTransaction(event: Event): void,
};
```

### 6. Chart Instance

A single `Chart.js` instance is created on init and mutated (not recreated) on every update to avoid canvas flicker.

```javascript
let chartInstance = null;  // Chart.js Chart object

function initChart(canvas: HTMLCanvasElement): void;
function updateChart(categoryTotals: Record<string, number>): void;
```

---

## Data Models

### Transaction

```javascript
/**
 * @typedef {Object} Transaction
 * @property {string} id        - UUID v4 generated at creation time (crypto.randomUUID or fallback)
 * @property {string} name      - Item name, 1–100 characters
 * @property {number} amount    - Positive number, max 2 decimal places, range [0.01, 999999999.99]
 * @property {string} category  - One of: 'Food' | 'Transport' | 'Fun'
 * @property {number} timestamp - Unix timestamp (ms) at creation, used for newest-first sort
 */
```

### LocalStorage Schema

```
Key:   "ebv_transactions"
Value: JSON.stringify(Transaction[])
```

Example stored value:
```json
[
  {
    "id": "a1b2c3d4-...",
    "name": "Lunch",
    "amount": 12.50,
    "category": "Food",
    "timestamp": 1700000000000
  }
]
```

The array is stored in newest-first order (index 0 = most recent). On load, the array is used as-is for display.

### Category Color Map

Fixed at design time; not stored in `localStorage`.

```javascript
const CATEGORY_COLORS = {
  Food:      '#FF6384',
  Transport: '#36A2EB',
  Fun:       '#FFCE56',
};
```

### Balance Formatting

```javascript
// Formats a number as currency string
// Examples: 12.5 → "$12.50", -5 → "-$5.00", 0 → "$0.00"
function formatBalance(amount: number): string;
```

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Transaction persistence round-trip

*For any* array of valid transactions, serializing the array to JSON (as done by `StorageAPI.save`) and then deserializing it back (as done by `StorageAPI.load`) SHALL produce an array that is deeply equal to the original — preserving all fields (`id`, `name`, `amount`, `category`, `timestamp`) for every transaction.

**Validates: Requirements 1.2, 6.1, 6.3, 6.5**

---

### Property 2: Balance equals sum of transaction amounts

*For any* list of transactions with valid amounts, `AppState.getBalance()` SHALL return a value equal to the arithmetic sum of all transaction amounts. This must hold for lists of any length including zero (where the balance is 0).

**Validates: Requirements 4.1, 4.2, 4.3, 4.4**

---

### Property 3: Whitespace and empty names are rejected by the Validator

*For any* string composed entirely of whitespace characters (spaces, tabs, newlines) or the empty string, `Validator.validateName()` SHALL return a non-null error message, and the transaction list SHALL remain unchanged after a submission attempt.

**Validates: Requirements 1.3**

---

### Property 4: Invalid amounts are rejected by the Validator

*For any* value that is below 0.01, above 999,999,999.99, has more than two decimal places, or is non-numeric, `Validator.validateAmount()` SHALL return a non-null error message, and the transaction list SHALL remain unchanged after a submission attempt.

**Validates: Requirements 1.4**

---

### Property 5: Delete removes exactly the targeted transaction

*For any* transaction list containing at least one entry, and for any transaction ID present in that list, calling `AppState.remove(id)` SHALL produce a list that (a) does not contain the transaction with that ID, and (b) contains all other transactions with their data unchanged.

**Validates: Requirements 3.2, 3.4**

---

### Property 6: Category totals sum equals total balance

*For any* transaction list, the sum of all values in the object returned by `AppState.getCategoryTotals()` SHALL equal the value returned by `AppState.getBalance()`. This ensures the chart data is always consistent with the displayed balance.

**Validates: Requirements 5.1, 3.4**

---

### Property 7: Balance format is always a valid currency string

*For any* numeric value (positive, negative, or zero), `formatBalance()` SHALL return a string that matches the regular expression `^-?\$\d+\.\d{2}$` — meaning it always has a dollar sign, exactly two decimal places, and a leading minus sign if and only if the value is negative.

**Validates: Requirements 4.1, 4.4, 4.5**

---

### Property 8: Rendered transaction entries contain all required fields and controls

*For any* non-empty array of transactions passed to `Renderer.renderList()`, every rendered list item SHALL contain the transaction's item name, the amount formatted as `$X.XX`, the category label, and a delete control element.

**Validates: Requirements 2.1, 3.1**

---

### Property 9: Transactions loaded from storage are ordered newest-first

*For any* array of transactions with distinct timestamps stored in `localStorage`, after `Controller.init()` runs, the transaction list displayed in the DOM SHALL be ordered so that the transaction with the highest timestamp appears first and the transaction with the lowest timestamp appears last.

**Validates: Requirements 2.3**

---

## Error Handling

### localStorage Write Failure

- **Trigger**: `QuotaExceededError`, `SecurityError`, or any `DOMException` thrown by `localStorage.setItem`.
- **Behavior**: The write is attempted inside a `try/catch`. On failure, `Renderer.showBanner()` is called with an error message. `AppState` is NOT mutated. The DOM is NOT updated.
- **Recovery**: The banner is dismissible. The user can retry the operation.

### localStorage Read Failure on Init

- **Trigger**: `localStorage` is unavailable (throws on access), or `JSON.parse` throws a `SyntaxError`.
- **Behavior**: `AppState.transactions` is initialized to `[]`. `Renderer.showBanner()` is called with a warning. The app is fully functional for the current session; data just won't be pre-populated.

### localStorage Unavailable (unsupported browser)

- **Trigger**: `StorageAPI.isAvailable()` returns `false` (detected by attempting a test write/read/delete in a `try/catch`).
- **Behavior**: A permanent, visible warning message is shown. The app still renders but all persistence operations are no-ops.

### Form Validation Errors

- **Trigger**: User submits the form with missing or invalid fields.
- **Behavior**: `Renderer.showFieldError()` places inline error text adjacent to each invalid field. The form is not submitted. No transaction is created.

### Chart.js Unavailable

- **Trigger**: CDN fails to load Chart.js (network error, offline use).
- **Behavior**: The `<canvas>` element is hidden and a fallback text message ("Chart unavailable") is shown in its place. All other features remain functional.

---

## Testing Strategy

### Unit Tests

Unit tests cover pure logic functions with specific examples and edge cases. Recommended framework: **Jest** (or any ES-module-compatible runner).

Targets:
- `Validator.validateName`: empty string, whitespace-only, exactly 100 chars, 101 chars, normal string
- `Validator.validateAmount`: `0`, `0.01`, `999999999.99`, `1000000000`, `1.123`, `"abc"`, negative values
- `Validator.validateCategory`: valid categories, invalid string, empty string
- `AppState.getBalance`: empty list, single item, multiple items, floating-point accumulation
- `AppState.getCategoryTotals`: mixed categories, single category, empty list
- `formatBalance`: positive, negative, zero, large number
- `StorageAPI.load`: valid JSON, malformed JSON, missing key (returns `[]`)

### Property-Based Tests

Property-based tests use **fast-check** (JavaScript PBT library) with a minimum of **100 iterations** per property.

Each test is tagged with a comment in the format:
`// Feature: expense-budget-visualizer, Property N: <property_text>`

| Property | Test Description | Generator Strategy |
|---|---|---|
| P1: Persistence round-trip | Serialize then deserialize transaction list | `fc.array(arbitraryTransaction())` |
| P2: Balance equals sum | Sum of amounts equals `getBalance()` | `fc.array(arbitraryTransaction())` |
| P3: Whitespace names rejected | Whitespace-only names always fail validation | `fc.stringOf(fc.constantFrom(' ', '\t', '\n'))` |
| P4: Invalid amounts rejected | Out-of-range/malformed amounts always fail | `fc.oneof(fc.float({ max: 0 }), fc.float({ min: 1e9 }), fc.string())` |
| P5: Delete removes target | Deleting by ID removes exactly one entry | `fc.array(arbitraryTransaction(), { minLength: 1 })` |
| P6: Category totals sum equals balance | Sum of category totals equals total balance | `fc.array(arbitraryTransaction())` |
| P7: Balance format | `formatBalance` always returns valid currency string | `fc.float({ min: -1e9, max: 1e9 })` |
| P8: Rendered entries contain all fields | Every rendered entry has name, amount, category, delete control | `fc.array(arbitraryTransaction(), { minLength: 1 })` |
| P9: Newest-first ordering | Transactions loaded from storage are ordered newest-first | `fc.array(arbitraryTransaction(), { minLength: 2 })` |

### Integration / Smoke Tests

- **Init from localStorage**: Populate `localStorage` with a known JSON payload, reload the app, verify the list, balance, and chart reflect the stored data.
- **localStorage unavailable**: Mock `localStorage` to throw on access; verify the warning banner appears and the app initializes to empty state.
- **Chart.js CDN failure**: Remove the Chart.js script tag; verify the fallback message appears.

### Manual / Cross-Browser Tests

- Verify layout and functionality in Chrome, Firefox, Edge, and Safari (latest stable).
- Verify `file://` launch with no server.
- Verify initial render time under the specified network/hardware conditions.
- Verify add/delete response time is within 300ms.
