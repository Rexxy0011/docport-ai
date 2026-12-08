import { afterEach, vi } from "vitest";
import {
  createMockFirebase,
  MockFieldValue,
  MockTimestamp,
} from "./mockFirebase.js";

const mockFirebase = createMockFirebase();

globalThis.__MOCK_FIREBASE__ = mockFirebase;

vi.mock("../config/firebaseAdmin.js", () => ({
  initFirebaseAdmin: vi.fn(),
  getDb: () => mockFirebase.db,
  getAuth: () => mockFirebase.auth,
  FieldValue: MockFieldValue,
  Timestamp: MockTimestamp,
}));

afterEach(() => {
  mockFirebase.reset();
});
