import '@testing-library/jest-dom/vitest';
import { vi } from 'vitest';

// No network in unit tests; each test stubs fetch with what it needs.
vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('Network disabled in unit tests'))));
