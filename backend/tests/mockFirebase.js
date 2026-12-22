import crypto from "crypto";

const DELETE_SENTINEL = Symbol("FieldValue.delete");

export class MockTimestamp {
  constructor(ms) {
    this._ms = ms;
  }
  toMillis() {
    return this._ms;
  }
  toDate() {
    return new Date(this._ms);
  }
  static now() {
    return new MockTimestamp(Date.now());
  }
  static fromMillis(ms) {
    return new MockTimestamp(ms);
  }
  static fromDate(date) {
    return new MockTimestamp(date.getTime());
  }
}

export const MockFieldValue = {
  delete: () => DELETE_SENTINEL,
};

const cloneValue = (val) => {
  if (val === null || val === undefined) return val;
  if (val instanceof MockTimestamp) return new MockTimestamp(val.toMillis());
  if (val instanceof Date) return new Date(val.getTime());
  if (Array.isArray(val)) return val.map(cloneValue);
  if (typeof val === "object") {
    const out = {};
    for (const [k, v] of Object.entries(val)) {
      out[k] = cloneValue(v);
    }
    return out;
  }
  return val;
};

const comparable = (val) => {
  if (val instanceof MockTimestamp) return val.toMillis();
  if (val instanceof Date) return val.getTime();
  return val;
};

const applyPatch = (target, patch) => {
  const next = cloneValue(target);
  for (const [k, v] of Object.entries(patch)) {
    if (v === DELETE_SENTINEL) {
      delete next[k];
    } else {
      next[k] = cloneValue(v);
    }
  }
  return next;
};

export const createMockFirebase = () => {
  const store = new Map(); // collectionName -> Map(docId -> data)
  const users = new Map(); // uid -> { uid, email, password, displayName, customClaims }
  let txQueue = Promise.resolve();

  const getColMap = (name) => {
    if (!store.has(name)) store.set(name, new Map());
    return store.get(name);
  };

  const makeSnap = (colName, id, data) => ({
    id,
    exists: data !== undefined,
    data: () => (data === undefined ? undefined : cloneValue(data)),
  });

  const makeDocRef = (colName, id) => ({
    id,
    _colName: colName,
    async get() {
      const data = getColMap(colName).get(id);
      return makeSnap(colName, id, data);
    },
    async set(data, options = {}) {
      const col = getColMap(colName);
      if (options.merge && col.has(id)) {
        col.set(id, applyPatch(col.get(id), data));
      } else {
        col.set(id, applyPatch({}, data));
      }
    },
    async update(data) {
      const col = getColMap(colName);
      if (!col.has(id)) {
        const err = new Error(`Document ${colName}/${id} not found`);
        err.code = 5;
        throw err;
      }
      col.set(id, applyPatch(col.get(id), data));
    },
    async delete() {
      getColMap(colName).delete(id);
    },
  });

  const makeQuery = (colName, filters = [], orders = [], limitCount = null) => ({
    where(field, op, value) {
      return makeQuery(colName, [...filters, { field, op, value }], orders, limitCount);
    },
    orderBy(field, direction = "asc") {
      return makeQuery(colName, filters, [...orders, { field, direction }], limitCount);
    },
    limit(n) {
      return makeQuery(colName, filters, orders, n);
    },
    count() {
      return {
        get: async () => {
          const snap = await makeQuery(colName, filters, orders, limitCount).get();
          return { data: () => ({ count: snap.docs.length }) };
        },
      };
    },
    async get() {
      const col = getColMap(colName);
      let entries = [...col.entries()].filter(([, doc]) =>
        filters.every(({ field, op, value }) => {
          const lhs = comparable(doc[field]);
          const rhs = comparable(value);
          if (op === "==") return lhs === rhs;
          if (op === "<") return lhs !== undefined && lhs !== null && lhs < rhs;
          if (op === "<=") return lhs !== undefined && lhs !== null && lhs <= rhs;
          if (op === ">") return lhs !== undefined && lhs !== null && lhs > rhs;
          if (op === ">=") return lhs !== undefined && lhs !== null && lhs >= rhs;
          return false;
        })
      );

      if (orders.length > 0) {
        entries.sort(([, a], [, b]) => {
          for (const { field, direction } of orders) {
            const av = comparable(a[field]);
            const bv = comparable(b[field]);
            if (av === bv) continue;
            const cmp = av < bv ? -1 : 1;
            return direction === "desc" ? -cmp : cmp;
          }
          return 0;
        });
      }

      if (limitCount !== null) {
        entries = entries.slice(0, limitCount);
      }

      const docs = entries.map(([id, data]) => makeSnap(colName, id, data));
      return { docs, empty: docs.length === 0, size: docs.length };
    },
  });

  const db = {
    collection(colName) {
      return {
        ...makeQuery(colName),
        doc(id) {
          const resolvedId = id || crypto.randomBytes(10).toString("hex");
          return makeDocRef(colName, resolvedId);
        },
      };
    },
    async runTransaction(fn) {
      // Serialize transaction execution to mirror Firestore's atomic isolation
      // on contended lock documents.
      const execute = async () => {
        const pendingOps = [];
        const tx = {
          async get(ref) {
            return ref.get();
          },
          create(ref, data) {
            pendingOps.push({ type: "create", ref, data });
          },
          set(ref, data, options = {}) {
            pendingOps.push({ type: "set", ref, data, options });
          },
          update(ref, data) {
            pendingOps.push({ type: "update", ref, data });
          },
          delete(ref) {
            pendingOps.push({ type: "delete", ref });
          },
        };

        const result = await fn(tx);

        // Validate create preconditions atomically before committing.
        for (const op of pendingOps) {
          if (op.type === "create") {
            const col = getColMap(op.ref._colName);
            if (col.has(op.ref.id)) {
              const err = new Error("Document already exists");
              err.code = 6;
              throw err;
            }
          }
        }

        for (const op of pendingOps) {
          if (op.type === "create") {
            getColMap(op.ref._colName).set(op.ref.id, applyPatch({}, op.data));
          } else if (op.type === "set") {
            await op.ref.set(op.data, op.options);
          } else if (op.type === "update") {
            await op.ref.update(op.data);
          } else if (op.type === "delete") {
            await op.ref.delete();
          }
        }

        return result;
      };

      const next = txQueue.then(execute, execute);
      txQueue = next.catch(() => {});
      return next;
    },
  };

  const auth = {
    async createUser({ uid, email, password, displayName }) {
      const normalized = email.trim().toLowerCase();
      for (const u of users.values()) {
        if (u.email === normalized) {
          const err = new Error("Email already exists");
          err.code = "auth/email-already-exists";
          throw err;
        }
      }
      const newUid = uid || `uid_${crypto.randomBytes(6).toString("hex")}`;
      const record = {
        uid: newUid,
        email: normalized,
        password: password || "",
        displayName: displayName || "",
        customClaims: {},
      };
      users.set(newUid, record);
      return { ...record };
    },
    async getUser(uid) {
      const record = users.get(uid);
      if (!record) {
        const err = new Error("User not found");
        err.code = "auth/user-not-found";
        throw err;
      }
      return { ...record, customClaims: { ...record.customClaims } };
    },
    async getUserByEmail(email) {
      const normalized = email.trim().toLowerCase();
      for (const u of users.values()) {
        if (u.email === normalized) {
          return { ...u, customClaims: { ...u.customClaims } };
        }
      }
      const err = new Error("User not found");
      err.code = "auth/user-not-found";
      throw err;
    },
    async setCustomUserClaims(uid, claims) {
      const record = users.get(uid);
      if (!record) {
        const err = new Error("User not found");
        err.code = "auth/user-not-found";
        throw err;
      }
      record.customClaims = { ...(claims || {}) };
    },
    async deleteUser(uid) {
      users.delete(uid);
    },
    async createCustomToken(uid, developerClaims = {}) {
      const record = users.get(uid);
      const claims = {
        uid,
        email: record?.email || "",
        name: record?.displayName || "",
        ...(record?.customClaims || {}),
        ...(developerClaims || {}),
        auth_time: Math.floor(Date.now() / 1000),
      };
      return `mock:${Buffer.from(JSON.stringify(claims), "utf8").toString("base64")}`;
    },
    async verifyIdToken(token) {
      // Tokens in tests are JSON encoded as `mock:<base64>`
      if (!token || !token.startsWith("mock:")) {
        const err = new Error("Invalid ID token");
        err.code = "auth/argument-error";
        throw err;
      }
      const payload = JSON.parse(
        Buffer.from(token.slice(5), "base64").toString("utf8")
      );
      return payload;
    },
  };

  const reset = () => {
    store.clear();
    users.clear();
  };

  const mintToken = (payload) =>
    `mock:${Buffer.from(JSON.stringify(payload), "utf8").toString("base64")}`;

  return { db, auth, reset, mintToken };
};
