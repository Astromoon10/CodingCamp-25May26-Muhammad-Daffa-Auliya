/**
 * Unit tests for StorageAPI, Validator, and AppState modules.
 * Runs in jsdom environment so localStorage is available.
 */

const { StorageAPI, Validator, AppState } = require('../js/app.js');

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Build a minimal valid transaction object. */
function makeTransaction(overrides = {}) {
  return Object.assign(
    {
      id: 'test-id-' + Math.random().toString(36).slice(2),
      name: 'Test Item',
      amount: 10.00,
      category: 'Food',
      timestamp: Date.now(),
    },
    overrides
  );
}

// Reset AppState and localStorage before each test to avoid cross-test pollution.
beforeEach(() => {
  localStorage.clear();
  AppState.transactions = [];
});

// ===========================================================================
// StorageAPI
// ===========================================================================

describe('StorageAPI.isAvailable', () => {
  test('returns true when localStorage is accessible', () => {
    expect(StorageAPI.isAvailable()).toBe(true);
  });

  test('leaves no test key behind after the availability check', () => {
    StorageAPI.isAvailable();
    expect(localStorage.getItem('__ebv_test__')).toBeNull();
  });
});

describe('StorageAPI.load', () => {
  test('returns an empty array when the key is absent', () => {
    expect(StorageAPI.load()).toEqual([]);
  });

  test('returns the stored array when valid JSON is present', () => {
    const transactions = [makeTransaction({ id: 'a' }), makeTransaction({ id: 'b' })];
    localStorage.setItem(StorageAPI.STORAGE_KEY, JSON.stringify(transactions));
    expect(StorageAPI.load()).toEqual(transactions);
  });

  test('throws SyntaxError when the stored value is malformed JSON', () => {
    localStorage.setItem(StorageAPI.STORAGE_KEY, '{bad json}');
    expect(() => StorageAPI.load()).toThrow(SyntaxError);
  });
});

describe('StorageAPI.save', () => {
  test('persists the transaction array to localStorage', () => {
    const transactions = [makeTransaction({ id: 'x' })];
    StorageAPI.save(transactions);
    const raw = localStorage.getItem(StorageAPI.STORAGE_KEY);
    expect(JSON.parse(raw)).toEqual(transactions);
  });

  test('overwrites a previously saved array', () => {
    const first = [makeTransaction({ id: '1' })];
    const second = [makeTransaction({ id: '2' }), makeTransaction({ id: '3' })];
    StorageAPI.save(first);
    StorageAPI.save(second);
    expect(StorageAPI.load()).toEqual(second);
  });

  test('saves an empty array correctly', () => {
    StorageAPI.save([]);
    expect(StorageAPI.load()).toEqual([]);
  });
});

// ===========================================================================
// Validator.validateName
// ===========================================================================

describe('Validator.validateName', () => {
  test('returns null for a valid name', () => {
    expect(Validator.validateName('Lunch')).toBeNull();
  });

  test('returns an error for an empty string', () => {
    expect(Validator.validateName('')).not.toBeNull();
  });

  test('returns an error for a whitespace-only string', () => {
    expect(Validator.validateName('   ')).not.toBeNull();
  });

  test('returns null for a name of exactly 100 characters', () => {
    expect(Validator.validateName('a'.repeat(100))).toBeNull();
  });

  test('returns an error for a name of 101 characters', () => {
    expect(Validator.validateName('a'.repeat(101))).not.toBeNull();
  });

  test('returns an error for a non-string value', () => {
    expect(Validator.validateName(null)).not.toBeNull();
    expect(Validator.validateName(undefined)).not.toBeNull();
    expect(Validator.validateName(42)).not.toBeNull();
  });
});

// ===========================================================================
// Validator.validateAmount
// ===========================================================================

describe('Validator.validateAmount', () => {
  test('returns null for a valid amount', () => {
    expect(Validator.validateAmount('10.00')).toBeNull();
  });

  test('returns null for the minimum valid amount (0.01)', () => {
    expect(Validator.validateAmount('0.01')).toBeNull();
  });

  test('returns null for the maximum valid amount (999999999.99)', () => {
    expect(Validator.validateAmount('999999999.99')).toBeNull();
  });

  test('returns an error for an empty string', () => {
    expect(Validator.validateAmount('')).not.toBeNull();
  });

  test('returns an error for a whitespace-only string', () => {
    expect(Validator.validateAmount('   ')).not.toBeNull();
  });

  test('returns an error for a non-numeric string', () => {
    expect(Validator.validateAmount('abc')).not.toBeNull();
  });

  test('returns an error for zero', () => {
    expect(Validator.validateAmount('0')).not.toBeNull();
  });

  test('returns an error for a negative value', () => {
    expect(Validator.validateAmount('-1')).not.toBeNull();
  });

  test('returns an error for a value above the maximum', () => {
    expect(Validator.validateAmount('1000000000')).not.toBeNull();
  });

  test('returns an error for more than 2 decimal places', () => {
    expect(Validator.validateAmount('1.001')).not.toBeNull();
  });

  test('returns null for exactly 2 decimal places', () => {
    expect(Validator.validateAmount('1.99')).toBeNull();
  });

  test('returns null for an integer amount', () => {
    expect(Validator.validateAmount('5')).toBeNull();
  });
});

// ===========================================================================
// Validator.validateCategory
// ===========================================================================

describe('Validator.validateCategory', () => {
  test('returns null for "Food"', () => {
    expect(Validator.validateCategory('Food')).toBeNull();
  });

  test('returns null for "Transport"', () => {
    expect(Validator.validateCategory('Transport')).toBeNull();
  });

  test('returns null for "Fun"', () => {
    expect(Validator.validateCategory('Fun')).toBeNull();
  });

  test('returns an error for an invalid category', () => {
    expect(Validator.validateCategory('Other')).not.toBeNull();
  });

  test('returns an error for an empty string', () => {
    expect(Validator.validateCategory('')).not.toBeNull();
  });

  test('returns an error for a case-variant (e.g. "food")', () => {
    expect(Validator.validateCategory('food')).not.toBeNull();
  });
});

// ===========================================================================
// Validator.validateForm
// ===========================================================================

describe('Validator.validateForm', () => {
  test('returns an empty object when all fields are valid', () => {
    expect(Validator.validateForm('Lunch', '10.00', 'Food')).toEqual({});
  });

  test('returns errors for all three fields when all are invalid', () => {
    const errors = Validator.validateForm('', '0', 'Other');
    expect(errors).toHaveProperty('name');
    expect(errors).toHaveProperty('amount');
    expect(errors).toHaveProperty('category');
  });

  test('returns only the name error when only name is invalid', () => {
    const errors = Validator.validateForm('', '5.00', 'Food');
    expect(errors).toHaveProperty('name');
    expect(errors).not.toHaveProperty('amount');
    expect(errors).not.toHaveProperty('category');
  });

  test('returns only the amount error when only amount is invalid', () => {
    const errors = Validator.validateForm('Lunch', '-1', 'Food');
    expect(errors).not.toHaveProperty('name');
    expect(errors).toHaveProperty('amount');
    expect(errors).not.toHaveProperty('category');
  });

  test('returns only the category error when only category is invalid', () => {
    const errors = Validator.validateForm('Lunch', '5.00', 'Groceries');
    expect(errors).not.toHaveProperty('name');
    expect(errors).not.toHaveProperty('amount');
    expect(errors).toHaveProperty('category');
  });
});

// ===========================================================================
// AppState.add
// ===========================================================================

describe('AppState.add', () => {
  test('adds a transaction to an empty list', () => {
    const t = makeTransaction({ id: '1' });
    AppState.add(t);
    expect(AppState.transactions).toHaveLength(1);
    expect(AppState.transactions[0]).toEqual(t);
  });

  test('prepends so the newest transaction is at index 0', () => {
    const first = makeTransaction({ id: 'first' });
    const second = makeTransaction({ id: 'second' });
    AppState.add(first);
    AppState.add(second);
    expect(AppState.transactions[0]).toEqual(second);
    expect(AppState.transactions[1]).toEqual(first);
  });

  test('does not mutate the original transactions array reference', () => {
    const original = AppState.transactions;
    AppState.add(makeTransaction());
    // add() replaces the array, so the reference should differ
    expect(AppState.transactions).not.toBe(original);
  });
});

// ===========================================================================
// AppState.remove
// ===========================================================================

describe('AppState.remove', () => {
  test('removes the transaction with the matching id', () => {
    const t1 = makeTransaction({ id: 'keep' });
    const t2 = makeTransaction({ id: 'delete' });
    AppState.add(t1);
    AppState.add(t2);
    AppState.remove('delete');
    expect(AppState.transactions.find(t => t.id === 'delete')).toBeUndefined();
    expect(AppState.transactions.find(t => t.id === 'keep')).toBeDefined();
  });

  test('leaves the list unchanged when the id does not exist', () => {
    const t = makeTransaction({ id: 'existing' });
    AppState.add(t);
    AppState.remove('nonexistent');
    expect(AppState.transactions).toHaveLength(1);
  });

  test('results in an empty list when the only transaction is removed', () => {
    const t = makeTransaction({ id: 'only' });
    AppState.add(t);
    AppState.remove('only');
    expect(AppState.transactions).toHaveLength(0);
  });

  test('preserves all other transactions unchanged', () => {
    const t1 = makeTransaction({ id: 'a', amount: 5 });
    const t2 = makeTransaction({ id: 'b', amount: 10 });
    const t3 = makeTransaction({ id: 'c', amount: 15 });
    AppState.add(t1);
    AppState.add(t2);
    AppState.add(t3);
    AppState.remove('b');
    expect(AppState.transactions).toHaveLength(2);
    expect(AppState.transactions.map(t => t.id)).toEqual(['c', 'a']);
  });
});

// ===========================================================================
// AppState.getBalance
// ===========================================================================

describe('AppState.getBalance', () => {
  test('returns 0 for an empty list', () => {
    expect(AppState.getBalance()).toBe(0);
  });

  test('returns the amount of a single transaction', () => {
    AppState.add(makeTransaction({ amount: 42.50 }));
    expect(AppState.getBalance()).toBe(42.50);
  });

  test('returns the sum of multiple transaction amounts', () => {
    AppState.add(makeTransaction({ amount: 10.00 }));
    AppState.add(makeTransaction({ amount: 5.50 }));
    AppState.add(makeTransaction({ amount: 3.25 }));
    expect(AppState.getBalance()).toBeCloseTo(18.75, 5);
  });

  test('updates correctly after a transaction is removed', () => {
    const t1 = makeTransaction({ id: 'a', amount: 20.00 });
    const t2 = makeTransaction({ id: 'b', amount: 5.00 });
    AppState.add(t1);
    AppState.add(t2);
    AppState.remove('b');
    expect(AppState.getBalance()).toBe(20.00);
  });
});

// ===========================================================================
// AppState.getCategoryTotals
// ===========================================================================

describe('AppState.getCategoryTotals', () => {
  test('returns all categories at 0 for an empty list', () => {
    expect(AppState.getCategoryTotals()).toEqual({ Food: 0, Transport: 0, Fun: 0 });
  });

  test('accumulates amounts per category', () => {
    AppState.add(makeTransaction({ amount: 10, category: 'Food' }));
    AppState.add(makeTransaction({ amount: 5, category: 'Food' }));
    AppState.add(makeTransaction({ amount: 20, category: 'Transport' }));
    AppState.add(makeTransaction({ amount: 8, category: 'Fun' }));
    const totals = AppState.getCategoryTotals();
    expect(totals.Food).toBeCloseTo(15, 5);
    expect(totals.Transport).toBeCloseTo(20, 5);
    expect(totals.Fun).toBeCloseTo(8, 5);
  });

  test('always includes all three category keys even when some have no transactions', () => {
    AppState.add(makeTransaction({ amount: 7, category: 'Fun' }));
    const totals = AppState.getCategoryTotals();
    expect(totals).toHaveProperty('Food', 0);
    expect(totals).toHaveProperty('Transport', 0);
    expect(totals).toHaveProperty('Fun', 7);
  });

  test('sum of category totals equals getBalance()', () => {
    AppState.add(makeTransaction({ amount: 12.50, category: 'Food' }));
    AppState.add(makeTransaction({ amount: 7.25, category: 'Transport' }));
    AppState.add(makeTransaction({ amount: 3.00, category: 'Fun' }));
    const totals = AppState.getCategoryTotals();
    const categorySum = Object.values(totals).reduce((s, v) => s + v, 0);
    expect(categorySum).toBeCloseTo(AppState.getBalance(), 5);
  });
});
