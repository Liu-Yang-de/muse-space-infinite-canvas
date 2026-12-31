// @bun
// ../node_modules/zod/v4/core/core.js
var _a;
function $constructor(name, initializer, params) {
  function init(inst, def) {
    if (!inst._zod) {
      Object.defineProperty(inst, "_zod", {
        value: {
          def,
          constr: _,
          traits: new Set
        },
        enumerable: false
      });
    }
    if (inst._zod.traits.has(name)) {
      return;
    }
    inst._zod.traits.add(name);
    initializer(inst, def);
    const proto = _.prototype;
    const keys = Object.keys(proto);
    for (let i = 0;i < keys.length; i++) {
      const k = keys[i];
      if (!(k in inst)) {
        inst[k] = proto[k].bind(inst);
      }
    }
  }
  const Parent = params?.Parent ?? Object;

  class Definition extends Parent {
  }
  Object.defineProperty(Definition, "name", { value: name });
  function _(def) {
    var _a;
    const inst = params?.Parent ? new Definition : this;
    init(inst, def);
    (_a = inst._zod).deferred ?? (_a.deferred = []);
    for (const fn of inst._zod.deferred) {
      fn();
    }
    return inst;
  }
  Object.defineProperty(_, "init", { value: init });
  Object.defineProperty(_, Symbol.hasInstance, {
    value: (inst) => {
      if (params?.Parent && inst instanceof params.Parent)
        return true;
      return inst?._zod?.traits?.has(name);
    }
  });
  Object.defineProperty(_, "name", { value: name });
  return _;
}
var $brand = Symbol("zod_brand");

class $ZodAsyncError extends Error {
  constructor() {
    super(`Encountered Promise during synchronous parse. Use .parseAsync() instead.`);
  }
}

class $ZodEncodeError extends Error {
  constructor(name) {
    super(`Encountered unidirectional transform during encode: ${name}`);
    this.name = "ZodEncodeError";
  }
}
(_a = globalThis).__zod_globalConfig ?? (_a.__zod_globalConfig = {});
var globalConfig = globalThis.__zod_globalConfig;
function config(newConfig) {
  if (newConfig)
    Object.assign(globalConfig, newConfig);
  return globalConfig;
}
// ../node_modules/zod/v4/core/util.js
function getEnumValues(entries) {
  const numericValues = Object.values(entries).filter((v) => typeof v === "number");
  const values = Object.entries(entries).filter(([k, _]) => numericValues.indexOf(+k) === -1).map(([_, v]) => v);
  return values;
}
function jsonStringifyReplacer(_, value) {
  if (typeof value === "bigint")
    return value.toString();
  return value;
}
function cached(getter) {
  const set = false;
  return {
    get value() {
      if (!set) {
        const value = getter();
        Object.defineProperty(this, "value", { value });
        return value;
      }
      throw new Error("cached value already set");
    }
  };
}
function nullish(input) {
  return input === null || input === undefined;
}
function cleanRegex(source) {
  const start = source.startsWith("^") ? 1 : 0;
  const end = source.endsWith("$") ? source.length - 1 : source.length;
  return source.slice(start, end);
}
function floatSafeRemainder(val, step) {
  const ratio = val / step;
  const roundedRatio = Math.round(ratio);
  const tolerance = Number.EPSILON * Math.max(Math.abs(ratio), 1);
  if (Math.abs(ratio - roundedRatio) < tolerance)
    return 0;
  return ratio - roundedRatio;
}
var EVALUATING = /* @__PURE__ */ Symbol("evaluating");
function defineLazy(object, key, getter) {
  let value = undefined;
  Object.defineProperty(object, key, {
    get() {
      if (value === EVALUATING) {
        return;
      }
      if (value === undefined) {
        value = EVALUATING;
        value = getter();
      }
      return value;
    },
    set(v) {
      Object.defineProperty(object, key, {
        value: v
      });
    },
    configurable: true
  });
}
function assignProp(target, prop, value) {
  Object.defineProperty(target, prop, {
    value,
    writable: true,
    enumerable: true,
    configurable: true
  });
}
function mergeDefs(...defs) {
  const mergedDescriptors = {};
  for (const def of defs) {
    const descriptors = Object.getOwnPropertyDescriptors(def);
    Object.assign(mergedDescriptors, descriptors);
  }
  return Object.defineProperties({}, mergedDescriptors);
}
function esc(str) {
  return JSON.stringify(str);
}
function slugify(input) {
  return input.toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/[\s_-]+/g, "-").replace(/^-+|-+$/g, "");
}
var captureStackTrace = "captureStackTrace" in Error ? Error.captureStackTrace : (..._args) => {};
function isObject(data) {
  return typeof data === "object" && data !== null && !Array.isArray(data);
}
var allowsEval = /* @__PURE__ */ cached(() => {
  if (globalConfig.jitless) {
    return false;
  }
  if (typeof navigator !== "undefined" && navigator?.userAgent?.includes("Cloudflare")) {
    return false;
  }
  try {
    const F = Function;
    new F("");
    return true;
  } catch (_) {
    return false;
  }
});
function isPlainObject(o) {
  if (isObject(o) === false)
    return false;
  const ctor = o.constructor;
  if (ctor === undefined)
    return true;
  if (typeof ctor !== "function")
    return true;
  const prot = ctor.prototype;
  if (isObject(prot) === false)
    return false;
  if (Object.prototype.hasOwnProperty.call(prot, "isPrototypeOf") === false) {
    return false;
  }
  return true;
}
function shallowClone(o) {
  if (isPlainObject(o))
    return { ...o };
  if (Array.isArray(o))
    return [...o];
  if (o instanceof Map)
    return new Map(o);
  if (o instanceof Set)
    return new Set(o);
  return o;
}
var propertyKeyTypes = /* @__PURE__ */ new Set(["string", "number", "symbol"]);
function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function clone(inst, def, params) {
  const cl = new inst._zod.constr(def ?? inst._zod.def);
  if (!def || params?.parent)
    cl._zod.parent = inst;
  return cl;
}
function normalizeParams(_params) {
  const params = _params;
  if (!params)
    return {};
  if (typeof params === "string")
    return { error: () => params };
  if (params?.message !== undefined) {
    if (params?.error !== undefined)
      throw new Error("Cannot specify both `message` and `error` params");
    params.error = params.message;
  }
  delete params.message;
  if (typeof params.error === "string")
    return { ...params, error: () => params.error };
  return params;
}
function optionalKeys(shape) {
  return Object.keys(shape).filter((k) => {
    return shape[k]._zod.optin === "optional" && shape[k]._zod.optout === "optional";
  });
}
var NUMBER_FORMAT_RANGES = {
  safeint: [Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER],
  int32: [-2147483648, 2147483647],
  uint32: [0, 4294967295],
  float32: [-340282346638528860000000000000000000000, 340282346638528860000000000000000000000],
  float64: [-Number.MAX_VALUE, Number.MAX_VALUE]
};
function pick(schema, mask) {
  const currDef = schema._zod.def;
  const checks = currDef.checks;
  const hasChecks = checks && checks.length > 0;
  if (hasChecks) {
    throw new Error(".pick() cannot be used on object schemas containing refinements");
  }
  const def = mergeDefs(schema._zod.def, {
    get shape() {
      const newShape = {};
      for (const key in mask) {
        if (!(key in currDef.shape)) {
          throw new Error(`Unrecognized key: "${key}"`);
        }
        if (!mask[key])
          continue;
        newShape[key] = currDef.shape[key];
      }
      assignProp(this, "shape", newShape);
      return newShape;
    },
    checks: []
  });
  return clone(schema, def);
}
function omit(schema, mask) {
  const currDef = schema._zod.def;
  const checks = currDef.checks;
  const hasChecks = checks && checks.length > 0;
  if (hasChecks) {
    throw new Error(".omit() cannot be used on object schemas containing refinements");
  }
  const def = mergeDefs(schema._zod.def, {
    get shape() {
      const newShape = { ...schema._zod.def.shape };
      for (const key in mask) {
        if (!(key in currDef.shape)) {
          throw new Error(`Unrecognized key: "${key}"`);
        }
        if (!mask[key])
          continue;
        delete newShape[key];
      }
      assignProp(this, "shape", newShape);
      return newShape;
    },
    checks: []
  });
  return clone(schema, def);
}
function extend(schema, shape) {
  if (!isPlainObject(shape)) {
    throw new Error("Invalid input to extend: expected a plain object");
  }
  const checks = schema._zod.def.checks;
  const hasChecks = checks && checks.length > 0;
  if (hasChecks) {
    const existingShape = schema._zod.def.shape;
    for (const key in shape) {
      if (Object.getOwnPropertyDescriptor(existingShape, key) !== undefined) {
        throw new Error("Cannot overwrite keys on object schemas containing refinements. Use `.safeExtend()` instead.");
      }
    }
  }
  const def = mergeDefs(schema._zod.def, {
    get shape() {
      const _shape = { ...schema._zod.def.shape, ...shape };
      assignProp(this, "shape", _shape);
      return _shape;
    }
  });
  return clone(schema, def);
}
function safeExtend(schema, shape) {
  if (!isPlainObject(shape)) {
    throw new Error("Invalid input to safeExtend: expected a plain object");
  }
  const def = mergeDefs(schema._zod.def, {
    get shape() {
      const _shape = { ...schema._zod.def.shape, ...shape };
      assignProp(this, "shape", _shape);
      return _shape;
    }
  });
  return clone(schema, def);
}
function merge(a, b) {
  if (a._zod.def.checks?.length) {
    throw new Error(".merge() cannot be used on object schemas containing refinements. Use .safeExtend() instead.");
  }
  const def = mergeDefs(a._zod.def, {
    get shape() {
      const _shape = { ...a._zod.def.shape, ...b._zod.def.shape };
      assignProp(this, "shape", _shape);
      return _shape;
    },
    get catchall() {
      return b._zod.def.catchall;
    },
    checks: b._zod.def.checks ?? []
  });
  return clone(a, def);
}
function partial(Class, schema, mask) {
  const currDef = schema._zod.def;
  const checks = currDef.checks;
  const hasChecks = checks && checks.length > 0;
  if (hasChecks) {
    throw new Error(".partial() cannot be used on object schemas containing refinements");
  }
  const def = mergeDefs(schema._zod.def, {
    get shape() {
      const oldShape = schema._zod.def.shape;
      const shape = { ...oldShape };
      if (mask) {
        for (const key in mask) {
          if (!(key in oldShape)) {
            throw new Error(`Unrecognized key: "${key}"`);
          }
          if (!mask[key])
            continue;
          shape[key] = Class ? new Class({
            type: "optional",
            innerType: oldShape[key]
          }) : oldShape[key];
        }
      } else {
        for (const key in oldShape) {
          shape[key] = Class ? new Class({
            type: "optional",
            innerType: oldShape[key]
          }) : oldShape[key];
        }
      }
      assignProp(this, "shape", shape);
      return shape;
    },
    checks: []
  });
  return clone(schema, def);
}
function required(Class, schema, mask) {
  const def = mergeDefs(schema._zod.def, {
    get shape() {
      const oldShape = schema._zod.def.shape;
      const shape = { ...oldShape };
      if (mask) {
        for (const key in mask) {
          if (!(key in shape)) {
            throw new Error(`Unrecognized key: "${key}"`);
          }
          if (!mask[key])
            continue;
          shape[key] = new Class({
            type: "nonoptional",
            innerType: oldShape[key]
          });
        }
      } else {
        for (const key in oldShape) {
          shape[key] = new Class({
            type: "nonoptional",
            innerType: oldShape[key]
          });
        }
      }
      assignProp(this, "shape", shape);
      return shape;
    }
  });
  return clone(schema, def);
}
function aborted(x, startIndex = 0) {
  if (x.aborted === true)
    return true;
  for (let i = startIndex;i < x.issues.length; i++) {
    if (x.issues[i]?.continue !== true) {
      return true;
    }
  }
  return false;
}
function explicitlyAborted(x, startIndex = 0) {
  if (x.aborted === true)
    return true;
  for (let i = startIndex;i < x.issues.length; i++) {
    if (x.issues[i]?.continue === false) {
      return true;
    }
  }
  return false;
}
function prefixIssues(path, issues) {
  return issues.map((iss) => {
    var _a;
    (_a = iss).path ?? (_a.path = []);
    iss.path.unshift(path);
    return iss;
  });
}
function unwrapMessage(message) {
  return typeof message === "string" ? message : message?.message;
}
function finalizeIssue(iss, ctx, config) {
  const message = iss.message ? iss.message : unwrapMessage(iss.inst?._zod.def?.error?.(iss)) ?? unwrapMessage(ctx?.error?.(iss)) ?? unwrapMessage(config.customError?.(iss)) ?? unwrapMessage(config.localeError?.(iss)) ?? "Invalid input";
  const { inst: _inst, continue: _continue, input: _input, ...rest } = iss;
  rest.path ?? (rest.path = []);
  rest.message = message;
  if (ctx?.reportInput) {
    rest.input = _input;
  }
  return rest;
}
function getLengthableOrigin(input) {
  if (Array.isArray(input))
    return "array";
  if (typeof input === "string")
    return "string";
  return "unknown";
}
function issue(...args) {
  const [iss, input, inst] = args;
  if (typeof iss === "string") {
    return {
      message: iss,
      code: "custom",
      input,
      inst
    };
  }
  return { ...iss };
}

// ../node_modules/zod/v4/core/errors.js
var initializer = (inst, def) => {
  inst.name = "$ZodError";
  Object.defineProperty(inst, "_zod", {
    value: inst._zod,
    enumerable: false
  });
  Object.defineProperty(inst, "issues", {
    value: def,
    enumerable: false
  });
  inst.message = JSON.stringify(def, jsonStringifyReplacer, 2);
  Object.defineProperty(inst, "toString", {
    value: () => inst.message,
    enumerable: false
  });
};
var $ZodError = $constructor("$ZodError", initializer);
var $ZodRealError = $constructor("$ZodError", initializer, { Parent: Error });
function flattenError(error, mapper = (issue) => issue.message) {
  const fieldErrors = {};
  const formErrors = [];
  for (const sub of error.issues) {
    if (sub.path.length > 0) {
      fieldErrors[sub.path[0]] = fieldErrors[sub.path[0]] || [];
      fieldErrors[sub.path[0]].push(mapper(sub));
    } else {
      formErrors.push(mapper(sub));
    }
  }
  return { formErrors, fieldErrors };
}
function formatError(error, mapper = (issue) => issue.message) {
  const fieldErrors = { _errors: [] };
  const processError = (error, path = []) => {
    for (const issue of error.issues) {
      if (issue.code === "invalid_union" && issue.errors.length) {
        issue.errors.map((issues) => processError({ issues }, [...path, ...issue.path]));
      } else if (issue.code === "invalid_key") {
        processError({ issues: issue.issues }, [...path, ...issue.path]);
      } else if (issue.code === "invalid_element") {
        processError({ issues: issue.issues }, [...path, ...issue.path]);
      } else {
        const fullpath = [...path, ...issue.path];
        if (fullpath.length === 0) {
          fieldErrors._errors.push(mapper(issue));
        } else {
          let curr = fieldErrors;
          let i = 0;
          while (i < fullpath.length) {
            const el = fullpath[i];
            const terminal = i === fullpath.length - 1;
            if (!terminal) {
              curr[el] = curr[el] || { _errors: [] };
            } else {
              curr[el] = curr[el] || { _errors: [] };
              curr[el]._errors.push(mapper(issue));
            }
            curr = curr[el];
            i++;
          }
        }
      }
    }
  };
  processError(error);
  return fieldErrors;
}

// ../node_modules/zod/v4/core/parse.js
var _parse = (_Err) => (schema, value, _ctx, _params) => {
  const ctx = _ctx ? { ..._ctx, async: false } : { async: false };
  const result = schema._zod.run({ value, issues: [] }, ctx);
  if (result instanceof Promise) {
    throw new $ZodAsyncError;
  }
  if (result.issues.length) {
    const e = new (_params?.Err ?? _Err)(result.issues.map((iss) => finalizeIssue(iss, ctx, config())));
    captureStackTrace(e, _params?.callee);
    throw e;
  }
  return result.value;
};
var _parseAsync = (_Err) => async (schema, value, _ctx, params) => {
  const ctx = _ctx ? { ..._ctx, async: true } : { async: true };
  let result = schema._zod.run({ value, issues: [] }, ctx);
  if (result instanceof Promise)
    result = await result;
  if (result.issues.length) {
    const e = new (params?.Err ?? _Err)(result.issues.map((iss) => finalizeIssue(iss, ctx, config())));
    captureStackTrace(e, params?.callee);
    throw e;
  }
  return result.value;
};
var _safeParse = (_Err) => (schema, value, _ctx) => {
  const ctx = _ctx ? { ..._ctx, async: false } : { async: false };
  const result = schema._zod.run({ value, issues: [] }, ctx);
  if (result instanceof Promise) {
    throw new $ZodAsyncError;
  }
  return result.issues.length ? {
    success: false,
    error: new (_Err ?? $ZodError)(result.issues.map((iss) => finalizeIssue(iss, ctx, config())))
  } : { success: true, data: result.value };
};
var safeParse = /* @__PURE__ */ _safeParse($ZodRealError);
var _safeParseAsync = (_Err) => async (schema, value, _ctx) => {
  const ctx = _ctx ? { ..._ctx, async: true } : { async: true };
  let result = schema._zod.run({ value, issues: [] }, ctx);
  if (result instanceof Promise)
    result = await result;
  return result.issues.length ? {
    success: false,
    error: new _Err(result.issues.map((iss) => finalizeIssue(iss, ctx, config())))
  } : { success: true, data: result.value };
};
var safeParseAsync = /* @__PURE__ */ _safeParseAsync($ZodRealError);
var _encode = (_Err) => (schema, value, _ctx) => {
  const ctx = _ctx ? { ..._ctx, direction: "backward" } : { direction: "backward" };
  return _parse(_Err)(schema, value, ctx);
};
var _decode = (_Err) => (schema, value, _ctx) => {
  return _parse(_Err)(schema, value, _ctx);
};
var _encodeAsync = (_Err) => async (schema, value, _ctx) => {
  const ctx = _ctx ? { ..._ctx, direction: "backward" } : { direction: "backward" };
  return _parseAsync(_Err)(schema, value, ctx);
};
var _decodeAsync = (_Err) => async (schema, value, _ctx) => {
  return _parseAsync(_Err)(schema, value, _ctx);
};
var _safeEncode = (_Err) => (schema, value, _ctx) => {
  const ctx = _ctx ? { ..._ctx, direction: "backward" } : { direction: "backward" };
  return _safeParse(_Err)(schema, value, ctx);
};
var _safeDecode = (_Err) => (schema, value, _ctx) => {
  return _safeParse(_Err)(schema, value, _ctx);
};
var _safeEncodeAsync = (_Err) => async (schema, value, _ctx) => {
  const ctx = _ctx ? { ..._ctx, direction: "backward" } : { direction: "backward" };
  return _safeParseAsync(_Err)(schema, value, ctx);
};
var _safeDecodeAsync = (_Err) => async (schema, value, _ctx) => {
  return _safeParseAsync(_Err)(schema, value, _ctx);
};
// ../node_modules/zod/v4/core/regexes.js
var cuid = /^[cC][0-9a-z]{6,}$/;
var cuid2 = /^[0-9a-z]+$/;
var ulid = /^[0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{26}$/;
var xid = /^[0-9a-vA-V]{20}$/;
var ksuid = /^[A-Za-z0-9]{27}$/;
var nanoid = /^[a-zA-Z0-9_-]{21}$/;
var duration = /^P(?:(\d+W)|(?!.*W)(?=\d|T\d)(\d+Y)?(\d+M)?(\d+D)?(T(?=\d)(\d+H)?(\d+M)?(\d+([.,]\d+)?S)?)?)$/;
var guid = /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/;
var uuid = (version) => {
  if (!version)
    return /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/;
  return new RegExp(`^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-${version}[0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12})$`);
};
var email = /^(?!\.)(?!.*\.\.)([A-Za-z0-9_'+\-\.]*)[A-Za-z0-9_+-]@([A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/;
var _emoji = `^(\\p{Extended_Pictographic}|\\p{Emoji_Component})+$`;
function emoji() {
  return new RegExp(_emoji, "u");
}
var ipv4 = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/;
var ipv6 = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))$/;
var cidrv4 = /^((25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\/([0-9]|[1-2][0-9]|3[0-2])$/;
var cidrv6 = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|::|([0-9a-fA-F]{1,4})?::([0-9a-fA-F]{1,4}:?){0,6})\/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$/;
var base64 = /^$|^(?:[0-9a-zA-Z+/]{4})*(?:(?:[0-9a-zA-Z+/]{2}==)|(?:[0-9a-zA-Z+/]{3}=))?$/;
var base64url = /^[A-Za-z0-9_-]*$/;
var httpProtocol = /^https?$/;
var e164 = /^\+[1-9]\d{6,14}$/;
var dateSource = `(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))`;
var date = /* @__PURE__ */ new RegExp(`^${dateSource}$`);
function timeSource(args) {
  const hhmm = `(?:[01]\\d|2[0-3]):[0-5]\\d`;
  const regex = typeof args.precision === "number" ? args.precision === -1 ? `${hhmm}` : args.precision === 0 ? `${hhmm}:[0-5]\\d` : `${hhmm}:[0-5]\\d\\.\\d{${args.precision}}` : `${hhmm}(?::[0-5]\\d(?:\\.\\d+)?)?`;
  return regex;
}
function time(args) {
  return new RegExp(`^${timeSource(args)}$`);
}
function datetime(args) {
  const time = timeSource({ precision: args.precision });
  const opts = ["Z"];
  if (args.local)
    opts.push("");
  if (args.offset)
    opts.push(`([+-](?:[01]\\d|2[0-3]):[0-5]\\d)`);
  const timeRegex = `${time}(?:${opts.join("|")})`;
  return new RegExp(`^${dateSource}T(?:${timeRegex})$`);
}
var string = (params) => {
  const regex = params ? `[\\s\\S]{${params?.minimum ?? 0},${params?.maximum ?? ""}}` : `[\\s\\S]*`;
  return new RegExp(`^${regex}$`);
};
var integer = /^-?\d+$/;
var number = /^-?\d+(?:\.\d+)?$/;
var boolean = /^(?:true|false)$/i;
var _null = /^null$/i;
var lowercase = /^[^A-Z]*$/;
var uppercase = /^[^a-z]*$/;

// ../node_modules/zod/v4/core/checks.js
var $ZodCheck = /* @__PURE__ */ $constructor("$ZodCheck", (inst, def) => {
  var _a;
  inst._zod ?? (inst._zod = {});
  inst._zod.def = def;
  (_a = inst._zod).onattach ?? (_a.onattach = []);
});
var numericOriginMap = {
  number: "number",
  bigint: "bigint",
  object: "date"
};
var $ZodCheckLessThan = /* @__PURE__ */ $constructor("$ZodCheckLessThan", (inst, def) => {
  $ZodCheck.init(inst, def);
  const origin = numericOriginMap[typeof def.value];
  inst._zod.onattach.push((inst) => {
    const bag = inst._zod.bag;
    const curr = (def.inclusive ? bag.maximum : bag.exclusiveMaximum) ?? Number.POSITIVE_INFINITY;
    if (def.value < curr) {
      if (def.inclusive)
        bag.maximum = def.value;
      else
        bag.exclusiveMaximum = def.value;
    }
  });
  inst._zod.check = (payload) => {
    if (def.inclusive ? payload.value <= def.value : payload.value < def.value) {
      return;
    }
    payload.issues.push({
      origin,
      code: "too_big",
      maximum: typeof def.value === "object" ? def.value.getTime() : def.value,
      input: payload.value,
      inclusive: def.inclusive,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckGreaterThan = /* @__PURE__ */ $constructor("$ZodCheckGreaterThan", (inst, def) => {
  $ZodCheck.init(inst, def);
  const origin = numericOriginMap[typeof def.value];
  inst._zod.onattach.push((inst) => {
    const bag = inst._zod.bag;
    const curr = (def.inclusive ? bag.minimum : bag.exclusiveMinimum) ?? Number.NEGATIVE_INFINITY;
    if (def.value > curr) {
      if (def.inclusive)
        bag.minimum = def.value;
      else
        bag.exclusiveMinimum = def.value;
    }
  });
  inst._zod.check = (payload) => {
    if (def.inclusive ? payload.value >= def.value : payload.value > def.value) {
      return;
    }
    payload.issues.push({
      origin,
      code: "too_small",
      minimum: typeof def.value === "object" ? def.value.getTime() : def.value,
      input: payload.value,
      inclusive: def.inclusive,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckMultipleOf = /* @__PURE__ */ $constructor("$ZodCheckMultipleOf", (inst, def) => {
  $ZodCheck.init(inst, def);
  inst._zod.onattach.push((inst) => {
    var _a;
    (_a = inst._zod.bag).multipleOf ?? (_a.multipleOf = def.value);
  });
  inst._zod.check = (payload) => {
    if (typeof payload.value !== typeof def.value)
      throw new Error("Cannot mix number and bigint in multiple_of check.");
    const isMultiple = typeof payload.value === "bigint" ? payload.value % def.value === BigInt(0) : floatSafeRemainder(payload.value, def.value) === 0;
    if (isMultiple)
      return;
    payload.issues.push({
      origin: typeof payload.value,
      code: "not_multiple_of",
      divisor: def.value,
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckNumberFormat = /* @__PURE__ */ $constructor("$ZodCheckNumberFormat", (inst, def) => {
  $ZodCheck.init(inst, def);
  def.format = def.format || "float64";
  const isInt = def.format?.includes("int");
  const origin = isInt ? "int" : "number";
  const [minimum, maximum] = NUMBER_FORMAT_RANGES[def.format];
  inst._zod.onattach.push((inst) => {
    const bag = inst._zod.bag;
    bag.format = def.format;
    bag.minimum = minimum;
    bag.maximum = maximum;
    if (isInt)
      bag.pattern = integer;
  });
  inst._zod.check = (payload) => {
    const input = payload.value;
    if (isInt) {
      if (!Number.isInteger(input)) {
        payload.issues.push({
          expected: origin,
          format: def.format,
          code: "invalid_type",
          continue: false,
          input,
          inst
        });
        return;
      }
      if (!Number.isSafeInteger(input)) {
        if (input > 0) {
          payload.issues.push({
            input,
            code: "too_big",
            maximum: Number.MAX_SAFE_INTEGER,
            note: "Integers must be within the safe integer range.",
            inst,
            origin,
            inclusive: true,
            continue: !def.abort
          });
        } else {
          payload.issues.push({
            input,
            code: "too_small",
            minimum: Number.MIN_SAFE_INTEGER,
            note: "Integers must be within the safe integer range.",
            inst,
            origin,
            inclusive: true,
            continue: !def.abort
          });
        }
        return;
      }
    }
    if (input < minimum) {
      payload.issues.push({
        origin: "number",
        input,
        code: "too_small",
        minimum,
        inclusive: true,
        inst,
        continue: !def.abort
      });
    }
    if (input > maximum) {
      payload.issues.push({
        origin: "number",
        input,
        code: "too_big",
        maximum,
        inclusive: true,
        inst,
        continue: !def.abort
      });
    }
  };
});
var $ZodCheckMaxLength = /* @__PURE__ */ $constructor("$ZodCheckMaxLength", (inst, def) => {
  var _a;
  $ZodCheck.init(inst, def);
  (_a = inst._zod.def).when ?? (_a.when = (payload) => {
    const val = payload.value;
    return !nullish(val) && val.length !== undefined;
  });
  inst._zod.onattach.push((inst) => {
    const curr = inst._zod.bag.maximum ?? Number.POSITIVE_INFINITY;
    if (def.maximum < curr)
      inst._zod.bag.maximum = def.maximum;
  });
  inst._zod.check = (payload) => {
    const input = payload.value;
    const length = input.length;
    if (length <= def.maximum)
      return;
    const origin = getLengthableOrigin(input);
    payload.issues.push({
      origin,
      code: "too_big",
      maximum: def.maximum,
      inclusive: true,
      input,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckMinLength = /* @__PURE__ */ $constructor("$ZodCheckMinLength", (inst, def) => {
  var _a;
  $ZodCheck.init(inst, def);
  (_a = inst._zod.def).when ?? (_a.when = (payload) => {
    const val = payload.value;
    return !nullish(val) && val.length !== undefined;
  });
  inst._zod.onattach.push((inst) => {
    const curr = inst._zod.bag.minimum ?? Number.NEGATIVE_INFINITY;
    if (def.minimum > curr)
      inst._zod.bag.minimum = def.minimum;
  });
  inst._zod.check = (payload) => {
    const input = payload.value;
    const length = input.length;
    if (length >= def.minimum)
      return;
    const origin = getLengthableOrigin(input);
    payload.issues.push({
      origin,
      code: "too_small",
      minimum: def.minimum,
      inclusive: true,
      input,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckLengthEquals = /* @__PURE__ */ $constructor("$ZodCheckLengthEquals", (inst, def) => {
  var _a;
  $ZodCheck.init(inst, def);
  (_a = inst._zod.def).when ?? (_a.when = (payload) => {
    const val = payload.value;
    return !nullish(val) && val.length !== undefined;
  });
  inst._zod.onattach.push((inst) => {
    const bag = inst._zod.bag;
    bag.minimum = def.length;
    bag.maximum = def.length;
    bag.length = def.length;
  });
  inst._zod.check = (payload) => {
    const input = payload.value;
    const length = input.length;
    if (length === def.length)
      return;
    const origin = getLengthableOrigin(input);
    const tooBig = length > def.length;
    payload.issues.push({
      origin,
      ...tooBig ? { code: "too_big", maximum: def.length } : { code: "too_small", minimum: def.length },
      inclusive: true,
      exact: true,
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckStringFormat = /* @__PURE__ */ $constructor("$ZodCheckStringFormat", (inst, def) => {
  var _a, _b;
  $ZodCheck.init(inst, def);
  inst._zod.onattach.push((inst) => {
    const bag = inst._zod.bag;
    bag.format = def.format;
    if (def.pattern) {
      bag.patterns ?? (bag.patterns = new Set);
      bag.patterns.add(def.pattern);
    }
  });
  if (def.pattern)
    (_a = inst._zod).check ?? (_a.check = (payload) => {
      def.pattern.lastIndex = 0;
      if (def.pattern.test(payload.value))
        return;
      payload.issues.push({
        origin: "string",
        code: "invalid_format",
        format: def.format,
        input: payload.value,
        ...def.pattern ? { pattern: def.pattern.toString() } : {},
        inst,
        continue: !def.abort
      });
    });
  else
    (_b = inst._zod).check ?? (_b.check = () => {});
});
var $ZodCheckRegex = /* @__PURE__ */ $constructor("$ZodCheckRegex", (inst, def) => {
  $ZodCheckStringFormat.init(inst, def);
  inst._zod.check = (payload) => {
    def.pattern.lastIndex = 0;
    if (def.pattern.test(payload.value))
      return;
    payload.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "regex",
      input: payload.value,
      pattern: def.pattern.toString(),
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckLowerCase = /* @__PURE__ */ $constructor("$ZodCheckLowerCase", (inst, def) => {
  def.pattern ?? (def.pattern = lowercase);
  $ZodCheckStringFormat.init(inst, def);
});
var $ZodCheckUpperCase = /* @__PURE__ */ $constructor("$ZodCheckUpperCase", (inst, def) => {
  def.pattern ?? (def.pattern = uppercase);
  $ZodCheckStringFormat.init(inst, def);
});
var $ZodCheckIncludes = /* @__PURE__ */ $constructor("$ZodCheckIncludes", (inst, def) => {
  $ZodCheck.init(inst, def);
  const escapedRegex = escapeRegex(def.includes);
  const pattern = new RegExp(typeof def.position === "number" ? `^.{${def.position}}${escapedRegex}` : escapedRegex);
  def.pattern = pattern;
  inst._zod.onattach.push((inst) => {
    const bag = inst._zod.bag;
    bag.patterns ?? (bag.patterns = new Set);
    bag.patterns.add(pattern);
  });
  inst._zod.check = (payload) => {
    if (payload.value.includes(def.includes, def.position))
      return;
    payload.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "includes",
      includes: def.includes,
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckStartsWith = /* @__PURE__ */ $constructor("$ZodCheckStartsWith", (inst, def) => {
  $ZodCheck.init(inst, def);
  const pattern = new RegExp(`^${escapeRegex(def.prefix)}.*`);
  def.pattern ?? (def.pattern = pattern);
  inst._zod.onattach.push((inst) => {
    const bag = inst._zod.bag;
    bag.patterns ?? (bag.patterns = new Set);
    bag.patterns.add(pattern);
  });
  inst._zod.check = (payload) => {
    if (payload.value.startsWith(def.prefix))
      return;
    payload.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "starts_with",
      prefix: def.prefix,
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckEndsWith = /* @__PURE__ */ $constructor("$ZodCheckEndsWith", (inst, def) => {
  $ZodCheck.init(inst, def);
  const pattern = new RegExp(`.*${escapeRegex(def.suffix)}$`);
  def.pattern ?? (def.pattern = pattern);
  inst._zod.onattach.push((inst) => {
    const bag = inst._zod.bag;
    bag.patterns ?? (bag.patterns = new Set);
    bag.patterns.add(pattern);
  });
  inst._zod.check = (payload) => {
    if (payload.value.endsWith(def.suffix))
      return;
    payload.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "ends_with",
      suffix: def.suffix,
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckOverwrite = /* @__PURE__ */ $constructor("$ZodCheckOverwrite", (inst, def) => {
  $ZodCheck.init(inst, def);
  inst._zod.check = (payload) => {
    payload.value = def.tx(payload.value);
  };
});

// ../node_modules/zod/v4/core/doc.js
class Doc {
  constructor(args = []) {
    this.content = [];
    this.indent = 0;
    if (this)
      this.args = args;
  }
  indented(fn) {
    this.indent += 1;
    fn(this);
    this.indent -= 1;
  }
  write(arg) {
    if (typeof arg === "function") {
      arg(this, { execution: "sync" });
      arg(this, { execution: "async" });
      return;
    }
    const content = arg;
    const lines = content.split(`
`).filter((x) => x);
    const minIndent = Math.min(...lines.map((x) => x.length - x.trimStart().length));
    const dedented = lines.map((x) => x.slice(minIndent)).map((x) => " ".repeat(this.indent * 2) + x);
    for (const line of dedented) {
      this.content.push(line);
    }
  }
  compile() {
    const F = Function;
    const args = this?.args;
    const content = this?.content ?? [``];
    const lines = [...content.map((x) => `  ${x}`)];
    return new F(...args, lines.join(`
`));
  }
}

// ../node_modules/zod/v4/core/versions.js
var version = {
  major: 4,
  minor: 4,
  patch: 3
};

// ../node_modules/zod/v4/core/schemas.js
var $ZodType = /* @__PURE__ */ $constructor("$ZodType", (inst, def) => {
  var _a;
  inst ?? (inst = {});
  inst._zod.def = def;
  inst._zod.bag = inst._zod.bag || {};
  inst._zod.version = version;
  const checks = [...inst._zod.def.checks ?? []];
  if (inst._zod.traits.has("$ZodCheck")) {
    checks.unshift(inst);
  }
  for (const ch of checks) {
    for (const fn of ch._zod.onattach) {
      fn(inst);
    }
  }
  if (checks.length === 0) {
    (_a = inst._zod).deferred ?? (_a.deferred = []);
    inst._zod.deferred?.push(() => {
      inst._zod.run = inst._zod.parse;
    });
  } else {
    const runChecks = (payload, checks, ctx) => {
      let isAborted = aborted(payload);
      let asyncResult;
      for (const ch of checks) {
        if (ch._zod.def.when) {
          if (explicitlyAborted(payload))
            continue;
          const shouldRun = ch._zod.def.when(payload);
          if (!shouldRun)
            continue;
        } else if (isAborted) {
          continue;
        }
        const currLen = payload.issues.length;
        const _ = ch._zod.check(payload);
        if (_ instanceof Promise && ctx?.async === false) {
          throw new $ZodAsyncError;
        }
        if (asyncResult || _ instanceof Promise) {
          asyncResult = (asyncResult ?? Promise.resolve()).then(async () => {
            await _;
            const nextLen = payload.issues.length;
            if (nextLen === currLen)
              return;
            if (!isAborted)
              isAborted = aborted(payload, currLen);
          });
        } else {
          const nextLen = payload.issues.length;
          if (nextLen === currLen)
            continue;
          if (!isAborted)
            isAborted = aborted(payload, currLen);
        }
      }
      if (asyncResult) {
        return asyncResult.then(() => {
          return payload;
        });
      }
      return payload;
    };
    const handleCanaryResult = (canary, payload, ctx) => {
      if (aborted(canary)) {
        canary.aborted = true;
        return canary;
      }
      const checkResult = runChecks(payload, checks, ctx);
      if (checkResult instanceof Promise) {
        if (ctx.async === false)
          throw new $ZodAsyncError;
        return checkResult.then((checkResult) => inst._zod.parse(checkResult, ctx));
      }
      return inst._zod.parse(checkResult, ctx);
    };
    inst._zod.run = (payload, ctx) => {
      if (ctx.skipChecks) {
        return inst._zod.parse(payload, ctx);
      }
      if (ctx.direction === "backward") {
        const canary = inst._zod.parse({ value: payload.value, issues: [] }, { ...ctx, skipChecks: true });
        if (canary instanceof Promise) {
          return canary.then((canary) => {
            return handleCanaryResult(canary, payload, ctx);
          });
        }
        return handleCanaryResult(canary, payload, ctx);
      }
      const result = inst._zod.parse(payload, ctx);
      if (result instanceof Promise) {
        if (ctx.async === false)
          throw new $ZodAsyncError;
        return result.then((result) => runChecks(result, checks, ctx));
      }
      return runChecks(result, checks, ctx);
    };
  }
  defineLazy(inst, "~standard", () => ({
    validate: (value) => {
      try {
        const r = safeParse(inst, value);
        return r.success ? { value: r.data } : { issues: r.error?.issues };
      } catch (_) {
        return safeParseAsync(inst, value).then((r) => r.success ? { value: r.data } : { issues: r.error?.issues });
      }
    },
    vendor: "zod",
    version: 1
  }));
});
var $ZodString = /* @__PURE__ */ $constructor("$ZodString", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.pattern = [...inst?._zod.bag?.patterns ?? []].pop() ?? string(inst._zod.bag);
  inst._zod.parse = (payload, _) => {
    if (def.coerce)
      try {
        payload.value = String(payload.value);
      } catch (_) {}
    if (typeof payload.value === "string")
      return payload;
    payload.issues.push({
      expected: "string",
      code: "invalid_type",
      input: payload.value,
      inst
    });
    return payload;
  };
});
var $ZodStringFormat = /* @__PURE__ */ $constructor("$ZodStringFormat", (inst, def) => {
  $ZodCheckStringFormat.init(inst, def);
  $ZodString.init(inst, def);
});
var $ZodGUID = /* @__PURE__ */ $constructor("$ZodGUID", (inst, def) => {
  def.pattern ?? (def.pattern = guid);
  $ZodStringFormat.init(inst, def);
});
var $ZodUUID = /* @__PURE__ */ $constructor("$ZodUUID", (inst, def) => {
  if (def.version) {
    const versionMap = {
      v1: 1,
      v2: 2,
      v3: 3,
      v4: 4,
      v5: 5,
      v6: 6,
      v7: 7,
      v8: 8
    };
    const v = versionMap[def.version];
    if (v === undefined)
      throw new Error(`Invalid UUID version: "${def.version}"`);
    def.pattern ?? (def.pattern = uuid(v));
  } else
    def.pattern ?? (def.pattern = uuid());
  $ZodStringFormat.init(inst, def);
});
var $ZodEmail = /* @__PURE__ */ $constructor("$ZodEmail", (inst, def) => {
  def.pattern ?? (def.pattern = email);
  $ZodStringFormat.init(inst, def);
});
var $ZodURL = /* @__PURE__ */ $constructor("$ZodURL", (inst, def) => {
  $ZodStringFormat.init(inst, def);
  inst._zod.check = (payload) => {
    try {
      const trimmed = payload.value.trim();
      if (!def.normalize && def.protocol?.source === httpProtocol.source) {
        if (!/^https?:\/\//i.test(trimmed)) {
          payload.issues.push({
            code: "invalid_format",
            format: "url",
            note: "Invalid URL format",
            input: payload.value,
            inst,
            continue: !def.abort
          });
          return;
        }
      }
      const url = new URL(trimmed);
      if (def.hostname) {
        def.hostname.lastIndex = 0;
        if (!def.hostname.test(url.hostname)) {
          payload.issues.push({
            code: "invalid_format",
            format: "url",
            note: "Invalid hostname",
            pattern: def.hostname.source,
            input: payload.value,
            inst,
            continue: !def.abort
          });
        }
      }
      if (def.protocol) {
        def.protocol.lastIndex = 0;
        if (!def.protocol.test(url.protocol.endsWith(":") ? url.protocol.slice(0, -1) : url.protocol)) {
          payload.issues.push({
            code: "invalid_format",
            format: "url",
            note: "Invalid protocol",
            pattern: def.protocol.source,
            input: payload.value,
            inst,
            continue: !def.abort
          });
        }
      }
      if (def.normalize) {
        payload.value = url.href;
      } else {
        payload.value = trimmed;
      }
      return;
    } catch (_) {
      payload.issues.push({
        code: "invalid_format",
        format: "url",
        input: payload.value,
        inst,
        continue: !def.abort
      });
    }
  };
});
var $ZodEmoji = /* @__PURE__ */ $constructor("$ZodEmoji", (inst, def) => {
  def.pattern ?? (def.pattern = emoji());
  $ZodStringFormat.init(inst, def);
});
var $ZodNanoID = /* @__PURE__ */ $constructor("$ZodNanoID", (inst, def) => {
  def.pattern ?? (def.pattern = nanoid);
  $ZodStringFormat.init(inst, def);
});
var $ZodCUID = /* @__PURE__ */ $constructor("$ZodCUID", (inst, def) => {
  def.pattern ?? (def.pattern = cuid);
  $ZodStringFormat.init(inst, def);
});
var $ZodCUID2 = /* @__PURE__ */ $constructor("$ZodCUID2", (inst, def) => {
  def.pattern ?? (def.pattern = cuid2);
  $ZodStringFormat.init(inst, def);
});
var $ZodULID = /* @__PURE__ */ $constructor("$ZodULID", (inst, def) => {
  def.pattern ?? (def.pattern = ulid);
  $ZodStringFormat.init(inst, def);
});
var $ZodXID = /* @__PURE__ */ $constructor("$ZodXID", (inst, def) => {
  def.pattern ?? (def.pattern = xid);
  $ZodStringFormat.init(inst, def);
});
var $ZodKSUID = /* @__PURE__ */ $constructor("$ZodKSUID", (inst, def) => {
  def.pattern ?? (def.pattern = ksuid);
  $ZodStringFormat.init(inst, def);
});
var $ZodISODateTime = /* @__PURE__ */ $constructor("$ZodISODateTime", (inst, def) => {
  def.pattern ?? (def.pattern = datetime(def));
  $ZodStringFormat.init(inst, def);
});
var $ZodISODate = /* @__PURE__ */ $constructor("$ZodISODate", (inst, def) => {
  def.pattern ?? (def.pattern = date);
  $ZodStringFormat.init(inst, def);
});
var $ZodISOTime = /* @__PURE__ */ $constructor("$ZodISOTime", (inst, def) => {
  def.pattern ?? (def.pattern = time(def));
  $ZodStringFormat.init(inst, def);
});
var $ZodISODuration = /* @__PURE__ */ $constructor("$ZodISODuration", (inst, def) => {
  def.pattern ?? (def.pattern = duration);
  $ZodStringFormat.init(inst, def);
});
var $ZodIPv4 = /* @__PURE__ */ $constructor("$ZodIPv4", (inst, def) => {
  def.pattern ?? (def.pattern = ipv4);
  $ZodStringFormat.init(inst, def);
  inst._zod.bag.format = `ipv4`;
});
var $ZodIPv6 = /* @__PURE__ */ $constructor("$ZodIPv6", (inst, def) => {
  def.pattern ?? (def.pattern = ipv6);
  $ZodStringFormat.init(inst, def);
  inst._zod.bag.format = `ipv6`;
  inst._zod.check = (payload) => {
    try {
      new URL(`http://[${payload.value}]`);
    } catch {
      payload.issues.push({
        code: "invalid_format",
        format: "ipv6",
        input: payload.value,
        inst,
        continue: !def.abort
      });
    }
  };
});
var $ZodCIDRv4 = /* @__PURE__ */ $constructor("$ZodCIDRv4", (inst, def) => {
  def.pattern ?? (def.pattern = cidrv4);
  $ZodStringFormat.init(inst, def);
});
var $ZodCIDRv6 = /* @__PURE__ */ $constructor("$ZodCIDRv6", (inst, def) => {
  def.pattern ?? (def.pattern = cidrv6);
  $ZodStringFormat.init(inst, def);
  inst._zod.check = (payload) => {
    const parts = payload.value.split("/");
    try {
      if (parts.length !== 2)
        throw new Error;
      const [address, prefix] = parts;
      if (!prefix)
        throw new Error;
      const prefixNum = Number(prefix);
      if (`${prefixNum}` !== prefix)
        throw new Error;
      if (prefixNum < 0 || prefixNum > 128)
        throw new Error;
      new URL(`http://[${address}]`);
    } catch {
      payload.issues.push({
        code: "invalid_format",
        format: "cidrv6",
        input: payload.value,
        inst,
        continue: !def.abort
      });
    }
  };
});
function isValidBase64(data) {
  if (data === "")
    return true;
  if (/\s/.test(data))
    return false;
  if (data.length % 4 !== 0)
    return false;
  try {
    atob(data);
    return true;
  } catch {
    return false;
  }
}
var $ZodBase64 = /* @__PURE__ */ $constructor("$ZodBase64", (inst, def) => {
  def.pattern ?? (def.pattern = base64);
  $ZodStringFormat.init(inst, def);
  inst._zod.bag.contentEncoding = "base64";
  inst._zod.check = (payload) => {
    if (isValidBase64(payload.value))
      return;
    payload.issues.push({
      code: "invalid_format",
      format: "base64",
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
function isValidBase64URL(data) {
  if (!base64url.test(data))
    return false;
  const base64 = data.replace(/[-_]/g, (c) => c === "-" ? "+" : "/");
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
  return isValidBase64(padded);
}
var $ZodBase64URL = /* @__PURE__ */ $constructor("$ZodBase64URL", (inst, def) => {
  def.pattern ?? (def.pattern = base64url);
  $ZodStringFormat.init(inst, def);
  inst._zod.bag.contentEncoding = "base64url";
  inst._zod.check = (payload) => {
    if (isValidBase64URL(payload.value))
      return;
    payload.issues.push({
      code: "invalid_format",
      format: "base64url",
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodE164 = /* @__PURE__ */ $constructor("$ZodE164", (inst, def) => {
  def.pattern ?? (def.pattern = e164);
  $ZodStringFormat.init(inst, def);
});
function isValidJWT(token, algorithm = null) {
  try {
    const tokensParts = token.split(".");
    if (tokensParts.length !== 3)
      return false;
    const [header] = tokensParts;
    if (!header)
      return false;
    const parsedHeader = JSON.parse(atob(header));
    if ("typ" in parsedHeader && parsedHeader?.typ !== "JWT")
      return false;
    if (!parsedHeader.alg)
      return false;
    if (algorithm && (!("alg" in parsedHeader) || parsedHeader.alg !== algorithm))
      return false;
    return true;
  } catch {
    return false;
  }
}
var $ZodJWT = /* @__PURE__ */ $constructor("$ZodJWT", (inst, def) => {
  $ZodStringFormat.init(inst, def);
  inst._zod.check = (payload) => {
    if (isValidJWT(payload.value, def.alg))
      return;
    payload.issues.push({
      code: "invalid_format",
      format: "jwt",
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodNumber = /* @__PURE__ */ $constructor("$ZodNumber", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.pattern = inst._zod.bag.pattern ?? number;
  inst._zod.parse = (payload, _ctx) => {
    if (def.coerce)
      try {
        payload.value = Number(payload.value);
      } catch (_) {}
    const input = payload.value;
    if (typeof input === "number" && !Number.isNaN(input) && Number.isFinite(input)) {
      return payload;
    }
    const received = typeof input === "number" ? Number.isNaN(input) ? "NaN" : !Number.isFinite(input) ? "Infinity" : undefined : undefined;
    payload.issues.push({
      expected: "number",
      code: "invalid_type",
      input,
      inst,
      ...received ? { received } : {}
    });
    return payload;
  };
});
var $ZodNumberFormat = /* @__PURE__ */ $constructor("$ZodNumberFormat", (inst, def) => {
  $ZodCheckNumberFormat.init(inst, def);
  $ZodNumber.init(inst, def);
});
var $ZodBoolean = /* @__PURE__ */ $constructor("$ZodBoolean", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.pattern = boolean;
  inst._zod.parse = (payload, _ctx) => {
    if (def.coerce)
      try {
        payload.value = Boolean(payload.value);
      } catch (_) {}
    const input = payload.value;
    if (typeof input === "boolean")
      return payload;
    payload.issues.push({
      expected: "boolean",
      code: "invalid_type",
      input,
      inst
    });
    return payload;
  };
});
var $ZodNull = /* @__PURE__ */ $constructor("$ZodNull", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.pattern = _null;
  inst._zod.values = new Set([null]);
  inst._zod.parse = (payload, _ctx) => {
    const input = payload.value;
    if (input === null)
      return payload;
    payload.issues.push({
      expected: "null",
      code: "invalid_type",
      input,
      inst
    });
    return payload;
  };
});
var $ZodUnknown = /* @__PURE__ */ $constructor("$ZodUnknown", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.parse = (payload) => payload;
});
var $ZodNever = /* @__PURE__ */ $constructor("$ZodNever", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.parse = (payload, _ctx) => {
    payload.issues.push({
      expected: "never",
      code: "invalid_type",
      input: payload.value,
      inst
    });
    return payload;
  };
});
function handleArrayResult(result, final, index) {
  if (result.issues.length) {
    final.issues.push(...prefixIssues(index, result.issues));
  }
  final.value[index] = result.value;
}
var $ZodArray = /* @__PURE__ */ $constructor("$ZodArray", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.parse = (payload, ctx) => {
    const input = payload.value;
    if (!Array.isArray(input)) {
      payload.issues.push({
        expected: "array",
        code: "invalid_type",
        input,
        inst
      });
      return payload;
    }
    payload.value = Array(input.length);
    const proms = [];
    for (let i = 0;i < input.length; i++) {
      const item = input[i];
      const result = def.element._zod.run({
        value: item,
        issues: []
      }, ctx);
      if (result instanceof Promise) {
        proms.push(result.then((result) => handleArrayResult(result, payload, i)));
      } else {
        handleArrayResult(result, payload, i);
      }
    }
    if (proms.length) {
      return Promise.all(proms).then(() => payload);
    }
    return payload;
  };
});
function handlePropertyResult(result, final, key, input, isOptionalIn, isOptionalOut) {
  const isPresent = key in input;
  if (result.issues.length) {
    if (isOptionalIn && isOptionalOut && !isPresent) {
      return;
    }
    final.issues.push(...prefixIssues(key, result.issues));
  }
  if (!isPresent && !isOptionalIn) {
    if (!result.issues.length) {
      final.issues.push({
        code: "invalid_type",
        expected: "nonoptional",
        input: undefined,
        path: [key]
      });
    }
    return;
  }
  if (result.value === undefined) {
    if (isPresent) {
      final.value[key] = undefined;
    }
  } else {
    final.value[key] = result.value;
  }
}
function normalizeDef(def) {
  const keys = Object.keys(def.shape);
  for (const k of keys) {
    if (!def.shape?.[k]?._zod?.traits?.has("$ZodType")) {
      throw new Error(`Invalid element at key "${k}": expected a Zod schema`);
    }
  }
  const okeys = optionalKeys(def.shape);
  return {
    ...def,
    keys,
    keySet: new Set(keys),
    numKeys: keys.length,
    optionalKeys: new Set(okeys)
  };
}
function handleCatchall(proms, input, payload, ctx, def, inst) {
  const unrecognized = [];
  const keySet = def.keySet;
  const _catchall = def.catchall._zod;
  const t = _catchall.def.type;
  const isOptionalIn = _catchall.optin === "optional";
  const isOptionalOut = _catchall.optout === "optional";
  for (const key in input) {
    if (key === "__proto__")
      continue;
    if (keySet.has(key))
      continue;
    if (t === "never") {
      unrecognized.push(key);
      continue;
    }
    const r = _catchall.run({ value: input[key], issues: [] }, ctx);
    if (r instanceof Promise) {
      proms.push(r.then((r) => handlePropertyResult(r, payload, key, input, isOptionalIn, isOptionalOut)));
    } else {
      handlePropertyResult(r, payload, key, input, isOptionalIn, isOptionalOut);
    }
  }
  if (unrecognized.length) {
    payload.issues.push({
      code: "unrecognized_keys",
      keys: unrecognized,
      input,
      inst
    });
  }
  if (!proms.length)
    return payload;
  return Promise.all(proms).then(() => {
    return payload;
  });
}
var $ZodObject = /* @__PURE__ */ $constructor("$ZodObject", (inst, def) => {
  $ZodType.init(inst, def);
  const desc = Object.getOwnPropertyDescriptor(def, "shape");
  if (!desc?.get) {
    const sh = def.shape;
    Object.defineProperty(def, "shape", {
      get: () => {
        const newSh = { ...sh };
        Object.defineProperty(def, "shape", {
          value: newSh
        });
        return newSh;
      }
    });
  }
  const _normalized = cached(() => normalizeDef(def));
  defineLazy(inst._zod, "propValues", () => {
    const shape = def.shape;
    const propValues = {};
    for (const key in shape) {
      const field = shape[key]._zod;
      if (field.values) {
        propValues[key] ?? (propValues[key] = new Set);
        for (const v of field.values)
          propValues[key].add(v);
      }
    }
    return propValues;
  });
  const isObject2 = isObject;
  const catchall = def.catchall;
  let value;
  inst._zod.parse = (payload, ctx) => {
    value ?? (value = _normalized.value);
    const input = payload.value;
    if (!isObject2(input)) {
      payload.issues.push({
        expected: "object",
        code: "invalid_type",
        input,
        inst
      });
      return payload;
    }
    payload.value = {};
    const proms = [];
    const shape = value.shape;
    for (const key of value.keys) {
      const el = shape[key];
      const isOptionalIn = el._zod.optin === "optional";
      const isOptionalOut = el._zod.optout === "optional";
      const r = el._zod.run({ value: input[key], issues: [] }, ctx);
      if (r instanceof Promise) {
        proms.push(r.then((r) => handlePropertyResult(r, payload, key, input, isOptionalIn, isOptionalOut)));
      } else {
        handlePropertyResult(r, payload, key, input, isOptionalIn, isOptionalOut);
      }
    }
    if (!catchall) {
      return proms.length ? Promise.all(proms).then(() => payload) : payload;
    }
    return handleCatchall(proms, input, payload, ctx, _normalized.value, inst);
  };
});
var $ZodObjectJIT = /* @__PURE__ */ $constructor("$ZodObjectJIT", (inst, def) => {
  $ZodObject.init(inst, def);
  const superParse = inst._zod.parse;
  const _normalized = cached(() => normalizeDef(def));
  const generateFastpass = (shape) => {
    const doc = new Doc(["shape", "payload", "ctx"]);
    const normalized = _normalized.value;
    const parseStr = (key) => {
      const k = esc(key);
      return `shape[${k}]._zod.run({ value: input[${k}], issues: [] }, ctx)`;
    };
    doc.write(`const input = payload.value;`);
    const ids = Object.create(null);
    let counter = 0;
    for (const key of normalized.keys) {
      ids[key] = `key_${counter++}`;
    }
    doc.write(`const newResult = {};`);
    for (const key of normalized.keys) {
      const id = ids[key];
      const k = esc(key);
      const schema = shape[key];
      const isOptionalIn = schema?._zod?.optin === "optional";
      const isOptionalOut = schema?._zod?.optout === "optional";
      doc.write(`const ${id} = ${parseStr(key)};`);
      if (isOptionalIn && isOptionalOut) {
        doc.write(`
        if (${id}.issues.length) {
          if (${k} in input) {
            payload.issues = payload.issues.concat(${id}.issues.map(iss => ({
              ...iss,
              path: iss.path ? [${k}, ...iss.path] : [${k}]
            })));
          }
        }
        
        if (${id}.value === undefined) {
          if (${k} in input) {
            newResult[${k}] = undefined;
          }
        } else {
          newResult[${k}] = ${id}.value;
        }
        
      `);
      } else if (!isOptionalIn) {
        doc.write(`
        const ${id}_present = ${k} in input;
        if (${id}.issues.length) {
          payload.issues = payload.issues.concat(${id}.issues.map(iss => ({
            ...iss,
            path: iss.path ? [${k}, ...iss.path] : [${k}]
          })));
        }
        if (!${id}_present && !${id}.issues.length) {
          payload.issues.push({
            code: "invalid_type",
            expected: "nonoptional",
            input: undefined,
            path: [${k}]
          });
        }

        if (${id}_present) {
          if (${id}.value === undefined) {
            newResult[${k}] = undefined;
          } else {
            newResult[${k}] = ${id}.value;
          }
        }

      `);
      } else {
        doc.write(`
        if (${id}.issues.length) {
          payload.issues = payload.issues.concat(${id}.issues.map(iss => ({
            ...iss,
            path: iss.path ? [${k}, ...iss.path] : [${k}]
          })));
        }
        
        if (${id}.value === undefined) {
          if (${k} in input) {
            newResult[${k}] = undefined;
          }
        } else {
          newResult[${k}] = ${id}.value;
        }
        
      `);
      }
    }
    doc.write(`payload.value = newResult;`);
    doc.write(`return payload;`);
    const fn = doc.compile();
    return (payload, ctx) => fn(shape, payload, ctx);
  };
  let fastpass;
  const isObject2 = isObject;
  const jit = !globalConfig.jitless;
  const allowsEval2 = allowsEval;
  const fastEnabled = jit && allowsEval2.value;
  const catchall = def.catchall;
  let value;
  inst._zod.parse = (payload, ctx) => {
    value ?? (value = _normalized.value);
    const input = payload.value;
    if (!isObject2(input)) {
      payload.issues.push({
        expected: "object",
        code: "invalid_type",
        input,
        inst
      });
      return payload;
    }
    if (jit && fastEnabled && ctx?.async === false && ctx.jitless !== true) {
      if (!fastpass)
        fastpass = generateFastpass(def.shape);
      payload = fastpass(payload, ctx);
      if (!catchall)
        return payload;
      return handleCatchall([], input, payload, ctx, value, inst);
    }
    return superParse(payload, ctx);
  };
});
function handleUnionResults(results, final, inst, ctx) {
  for (const result of results) {
    if (result.issues.length === 0) {
      final.value = result.value;
      return final;
    }
  }
  const nonaborted = results.filter((r) => !aborted(r));
  if (nonaborted.length === 1) {
    final.value = nonaborted[0].value;
    return nonaborted[0];
  }
  final.issues.push({
    code: "invalid_union",
    input: final.value,
    inst,
    errors: results.map((result) => result.issues.map((iss) => finalizeIssue(iss, ctx, config())))
  });
  return final;
}
var $ZodUnion = /* @__PURE__ */ $constructor("$ZodUnion", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazy(inst._zod, "optin", () => def.options.some((o) => o._zod.optin === "optional") ? "optional" : undefined);
  defineLazy(inst._zod, "optout", () => def.options.some((o) => o._zod.optout === "optional") ? "optional" : undefined);
  defineLazy(inst._zod, "values", () => {
    if (def.options.every((o) => o._zod.values)) {
      return new Set(def.options.flatMap((option) => Array.from(option._zod.values)));
    }
    return;
  });
  defineLazy(inst._zod, "pattern", () => {
    if (def.options.every((o) => o._zod.pattern)) {
      const patterns = def.options.map((o) => o._zod.pattern);
      return new RegExp(`^(${patterns.map((p) => cleanRegex(p.source)).join("|")})$`);
    }
    return;
  });
  const first = def.options.length === 1 ? def.options[0]._zod.run : null;
  inst._zod.parse = (payload, ctx) => {
    if (first) {
      return first(payload, ctx);
    }
    let async = false;
    const results = [];
    for (const option of def.options) {
      const result = option._zod.run({
        value: payload.value,
        issues: []
      }, ctx);
      if (result instanceof Promise) {
        results.push(result);
        async = true;
      } else {
        if (result.issues.length === 0)
          return result;
        results.push(result);
      }
    }
    if (!async)
      return handleUnionResults(results, payload, inst, ctx);
    return Promise.all(results).then((results) => {
      return handleUnionResults(results, payload, inst, ctx);
    });
  };
});
var $ZodIntersection = /* @__PURE__ */ $constructor("$ZodIntersection", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.parse = (payload, ctx) => {
    const input = payload.value;
    const left = def.left._zod.run({ value: input, issues: [] }, ctx);
    const right = def.right._zod.run({ value: input, issues: [] }, ctx);
    const async = left instanceof Promise || right instanceof Promise;
    if (async) {
      return Promise.all([left, right]).then(([left, right]) => {
        return handleIntersectionResults(payload, left, right);
      });
    }
    return handleIntersectionResults(payload, left, right);
  };
});
function mergeValues(a, b) {
  if (a === b) {
    return { valid: true, data: a };
  }
  if (a instanceof Date && b instanceof Date && +a === +b) {
    return { valid: true, data: a };
  }
  if (isPlainObject(a) && isPlainObject(b)) {
    const bKeys = Object.keys(b);
    const sharedKeys = Object.keys(a).filter((key) => bKeys.indexOf(key) !== -1);
    const newObj = { ...a, ...b };
    for (const key of sharedKeys) {
      const sharedValue = mergeValues(a[key], b[key]);
      if (!sharedValue.valid) {
        return {
          valid: false,
          mergeErrorPath: [key, ...sharedValue.mergeErrorPath]
        };
      }
      newObj[key] = sharedValue.data;
    }
    return { valid: true, data: newObj };
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) {
      return { valid: false, mergeErrorPath: [] };
    }
    const newArray = [];
    for (let index = 0;index < a.length; index++) {
      const itemA = a[index];
      const itemB = b[index];
      const sharedValue = mergeValues(itemA, itemB);
      if (!sharedValue.valid) {
        return {
          valid: false,
          mergeErrorPath: [index, ...sharedValue.mergeErrorPath]
        };
      }
      newArray.push(sharedValue.data);
    }
    return { valid: true, data: newArray };
  }
  return { valid: false, mergeErrorPath: [] };
}
function handleIntersectionResults(result, left, right) {
  const unrecKeys = new Map;
  let unrecIssue;
  for (const iss of left.issues) {
    if (iss.code === "unrecognized_keys") {
      unrecIssue ?? (unrecIssue = iss);
      for (const k of iss.keys) {
        if (!unrecKeys.has(k))
          unrecKeys.set(k, {});
        unrecKeys.get(k).l = true;
      }
    } else {
      result.issues.push(iss);
    }
  }
  for (const iss of right.issues) {
    if (iss.code === "unrecognized_keys") {
      for (const k of iss.keys) {
        if (!unrecKeys.has(k))
          unrecKeys.set(k, {});
        unrecKeys.get(k).r = true;
      }
    } else {
      result.issues.push(iss);
    }
  }
  const bothKeys = [...unrecKeys].filter(([, f]) => f.l && f.r).map(([k]) => k);
  if (bothKeys.length && unrecIssue) {
    result.issues.push({ ...unrecIssue, keys: bothKeys });
  }
  if (aborted(result))
    return result;
  const merged = mergeValues(left.value, right.value);
  if (!merged.valid) {
    throw new Error(`Unmergable intersection. Error path: ` + `${JSON.stringify(merged.mergeErrorPath)}`);
  }
  result.value = merged.data;
  return result;
}
var $ZodRecord = /* @__PURE__ */ $constructor("$ZodRecord", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.parse = (payload, ctx) => {
    const input = payload.value;
    if (!isPlainObject(input)) {
      payload.issues.push({
        expected: "record",
        code: "invalid_type",
        input,
        inst
      });
      return payload;
    }
    const proms = [];
    const values = def.keyType._zod.values;
    if (values) {
      payload.value = {};
      const recordKeys = new Set;
      for (const key of values) {
        if (typeof key === "string" || typeof key === "number" || typeof key === "symbol") {
          recordKeys.add(typeof key === "number" ? key.toString() : key);
          const keyResult = def.keyType._zod.run({ value: key, issues: [] }, ctx);
          if (keyResult instanceof Promise) {
            throw new Error("Async schemas not supported in object keys currently");
          }
          if (keyResult.issues.length) {
            payload.issues.push({
              code: "invalid_key",
              origin: "record",
              issues: keyResult.issues.map((iss) => finalizeIssue(iss, ctx, config())),
              input: key,
              path: [key],
              inst
            });
            continue;
          }
          const outKey = keyResult.value;
          const result = def.valueType._zod.run({ value: input[key], issues: [] }, ctx);
          if (result instanceof Promise) {
            proms.push(result.then((result) => {
              if (result.issues.length) {
                payload.issues.push(...prefixIssues(key, result.issues));
              }
              payload.value[outKey] = result.value;
            }));
          } else {
            if (result.issues.length) {
              payload.issues.push(...prefixIssues(key, result.issues));
            }
            payload.value[outKey] = result.value;
          }
        }
      }
      let unrecognized;
      for (const key in input) {
        if (!recordKeys.has(key)) {
          unrecognized = unrecognized ?? [];
          unrecognized.push(key);
        }
      }
      if (unrecognized && unrecognized.length > 0) {
        payload.issues.push({
          code: "unrecognized_keys",
          input,
          inst,
          keys: unrecognized
        });
      }
    } else {
      payload.value = {};
      for (const key of Reflect.ownKeys(input)) {
        if (key === "__proto__")
          continue;
        if (!Object.prototype.propertyIsEnumerable.call(input, key))
          continue;
        let keyResult = def.keyType._zod.run({ value: key, issues: [] }, ctx);
        if (keyResult instanceof Promise) {
          throw new Error("Async schemas not supported in object keys currently");
        }
        const checkNumericKey = typeof key === "string" && number.test(key) && keyResult.issues.length;
        if (checkNumericKey) {
          const retryResult = def.keyType._zod.run({ value: Number(key), issues: [] }, ctx);
          if (retryResult instanceof Promise) {
            throw new Error("Async schemas not supported in object keys currently");
          }
          if (retryResult.issues.length === 0) {
            keyResult = retryResult;
          }
        }
        if (keyResult.issues.length) {
          if (def.mode === "loose") {
            payload.value[key] = input[key];
          } else {
            payload.issues.push({
              code: "invalid_key",
              origin: "record",
              issues: keyResult.issues.map((iss) => finalizeIssue(iss, ctx, config())),
              input: key,
              path: [key],
              inst
            });
          }
          continue;
        }
        const result = def.valueType._zod.run({ value: input[key], issues: [] }, ctx);
        if (result instanceof Promise) {
          proms.push(result.then((result) => {
            if (result.issues.length) {
              payload.issues.push(...prefixIssues(key, result.issues));
            }
            payload.value[keyResult.value] = result.value;
          }));
        } else {
          if (result.issues.length) {
            payload.issues.push(...prefixIssues(key, result.issues));
          }
          payload.value[keyResult.value] = result.value;
        }
      }
    }
    if (proms.length) {
      return Promise.all(proms).then(() => payload);
    }
    return payload;
  };
});
var $ZodEnum = /* @__PURE__ */ $constructor("$ZodEnum", (inst, def) => {
  $ZodType.init(inst, def);
  const values = getEnumValues(def.entries);
  const valuesSet = new Set(values);
  inst._zod.values = valuesSet;
  inst._zod.pattern = new RegExp(`^(${values.filter((k) => propertyKeyTypes.has(typeof k)).map((o) => typeof o === "string" ? escapeRegex(o) : o.toString()).join("|")})$`);
  inst._zod.parse = (payload, _ctx) => {
    const input = payload.value;
    if (valuesSet.has(input)) {
      return payload;
    }
    payload.issues.push({
      code: "invalid_value",
      values,
      input,
      inst
    });
    return payload;
  };
});
var $ZodTransform = /* @__PURE__ */ $constructor("$ZodTransform", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.optin = "optional";
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      throw new $ZodEncodeError(inst.constructor.name);
    }
    const _out = def.transform(payload.value, payload);
    if (ctx.async) {
      const output = _out instanceof Promise ? _out : Promise.resolve(_out);
      return output.then((output) => {
        payload.value = output;
        payload.fallback = true;
        return payload;
      });
    }
    if (_out instanceof Promise) {
      throw new $ZodAsyncError;
    }
    payload.value = _out;
    payload.fallback = true;
    return payload;
  };
});
function handleOptionalResult(result, input) {
  if (input === undefined && (result.issues.length || result.fallback)) {
    return { issues: [], value: undefined };
  }
  return result;
}
var $ZodOptional = /* @__PURE__ */ $constructor("$ZodOptional", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.optin = "optional";
  inst._zod.optout = "optional";
  defineLazy(inst._zod, "values", () => {
    return def.innerType._zod.values ? new Set([...def.innerType._zod.values, undefined]) : undefined;
  });
  defineLazy(inst._zod, "pattern", () => {
    const pattern = def.innerType._zod.pattern;
    return pattern ? new RegExp(`^(${cleanRegex(pattern.source)})?$`) : undefined;
  });
  inst._zod.parse = (payload, ctx) => {
    if (def.innerType._zod.optin === "optional") {
      const input = payload.value;
      const result = def.innerType._zod.run(payload, ctx);
      if (result instanceof Promise)
        return result.then((r) => handleOptionalResult(r, input));
      return handleOptionalResult(result, input);
    }
    if (payload.value === undefined) {
      return payload;
    }
    return def.innerType._zod.run(payload, ctx);
  };
});
var $ZodExactOptional = /* @__PURE__ */ $constructor("$ZodExactOptional", (inst, def) => {
  $ZodOptional.init(inst, def);
  defineLazy(inst._zod, "values", () => def.innerType._zod.values);
  defineLazy(inst._zod, "pattern", () => def.innerType._zod.pattern);
  inst._zod.parse = (payload, ctx) => {
    return def.innerType._zod.run(payload, ctx);
  };
});
var $ZodNullable = /* @__PURE__ */ $constructor("$ZodNullable", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazy(inst._zod, "optin", () => def.innerType._zod.optin);
  defineLazy(inst._zod, "optout", () => def.innerType._zod.optout);
  defineLazy(inst._zod, "pattern", () => {
    const pattern = def.innerType._zod.pattern;
    return pattern ? new RegExp(`^(${cleanRegex(pattern.source)}|null)$`) : undefined;
  });
  defineLazy(inst._zod, "values", () => {
    return def.innerType._zod.values ? new Set([...def.innerType._zod.values, null]) : undefined;
  });
  inst._zod.parse = (payload, ctx) => {
    if (payload.value === null)
      return payload;
    return def.innerType._zod.run(payload, ctx);
  };
});
var $ZodDefault = /* @__PURE__ */ $constructor("$ZodDefault", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.optin = "optional";
  defineLazy(inst._zod, "values", () => def.innerType._zod.values);
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      return def.innerType._zod.run(payload, ctx);
    }
    if (payload.value === undefined) {
      payload.value = def.defaultValue;
      return payload;
    }
    const result = def.innerType._zod.run(payload, ctx);
    if (result instanceof Promise) {
      return result.then((result) => handleDefaultResult(result, def));
    }
    return handleDefaultResult(result, def);
  };
});
function handleDefaultResult(payload, def) {
  if (payload.value === undefined) {
    payload.value = def.defaultValue;
  }
  return payload;
}
var $ZodPrefault = /* @__PURE__ */ $constructor("$ZodPrefault", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.optin = "optional";
  defineLazy(inst._zod, "values", () => def.innerType._zod.values);
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      return def.innerType._zod.run(payload, ctx);
    }
    if (payload.value === undefined) {
      payload.value = def.defaultValue;
    }
    return def.innerType._zod.run(payload, ctx);
  };
});
var $ZodNonOptional = /* @__PURE__ */ $constructor("$ZodNonOptional", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazy(inst._zod, "values", () => {
    const v = def.innerType._zod.values;
    return v ? new Set([...v].filter((x) => x !== undefined)) : undefined;
  });
  inst._zod.parse = (payload, ctx) => {
    const result = def.innerType._zod.run(payload, ctx);
    if (result instanceof Promise) {
      return result.then((result) => handleNonOptionalResult(result, inst));
    }
    return handleNonOptionalResult(result, inst);
  };
});
function handleNonOptionalResult(payload, inst) {
  if (!payload.issues.length && payload.value === undefined) {
    payload.issues.push({
      code: "invalid_type",
      expected: "nonoptional",
      input: payload.value,
      inst
    });
  }
  return payload;
}
var $ZodCatch = /* @__PURE__ */ $constructor("$ZodCatch", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.optin = "optional";
  defineLazy(inst._zod, "optout", () => def.innerType._zod.optout);
  defineLazy(inst._zod, "values", () => def.innerType._zod.values);
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      return def.innerType._zod.run(payload, ctx);
    }
    const result = def.innerType._zod.run(payload, ctx);
    if (result instanceof Promise) {
      return result.then((result) => {
        payload.value = result.value;
        if (result.issues.length) {
          payload.value = def.catchValue({
            ...payload,
            error: {
              issues: result.issues.map((iss) => finalizeIssue(iss, ctx, config()))
            },
            input: payload.value
          });
          payload.issues = [];
          payload.fallback = true;
        }
        return payload;
      });
    }
    payload.value = result.value;
    if (result.issues.length) {
      payload.value = def.catchValue({
        ...payload,
        error: {
          issues: result.issues.map((iss) => finalizeIssue(iss, ctx, config()))
        },
        input: payload.value
      });
      payload.issues = [];
      payload.fallback = true;
    }
    return payload;
  };
});
var $ZodPipe = /* @__PURE__ */ $constructor("$ZodPipe", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazy(inst._zod, "values", () => def.in._zod.values);
  defineLazy(inst._zod, "optin", () => def.in._zod.optin);
  defineLazy(inst._zod, "optout", () => def.out._zod.optout);
  defineLazy(inst._zod, "propValues", () => def.in._zod.propValues);
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      const right = def.out._zod.run(payload, ctx);
      if (right instanceof Promise) {
        return right.then((right) => handlePipeResult(right, def.in, ctx));
      }
      return handlePipeResult(right, def.in, ctx);
    }
    const left = def.in._zod.run(payload, ctx);
    if (left instanceof Promise) {
      return left.then((left) => handlePipeResult(left, def.out, ctx));
    }
    return handlePipeResult(left, def.out, ctx);
  };
});
function handlePipeResult(left, next, ctx) {
  if (left.issues.length) {
    left.aborted = true;
    return left;
  }
  return next._zod.run({ value: left.value, issues: left.issues, fallback: left.fallback }, ctx);
}
var $ZodReadonly = /* @__PURE__ */ $constructor("$ZodReadonly", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazy(inst._zod, "propValues", () => def.innerType._zod.propValues);
  defineLazy(inst._zod, "values", () => def.innerType._zod.values);
  defineLazy(inst._zod, "optin", () => def.innerType?._zod?.optin);
  defineLazy(inst._zod, "optout", () => def.innerType?._zod?.optout);
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      return def.innerType._zod.run(payload, ctx);
    }
    const result = def.innerType._zod.run(payload, ctx);
    if (result instanceof Promise) {
      return result.then(handleReadonlyResult);
    }
    return handleReadonlyResult(result);
  };
});
function handleReadonlyResult(payload) {
  payload.value = Object.freeze(payload.value);
  return payload;
}
var $ZodLazy = /* @__PURE__ */ $constructor("$ZodLazy", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazy(inst._zod, "innerType", () => {
    const d = def;
    if (!d._cachedInner)
      d._cachedInner = def.getter();
    return d._cachedInner;
  });
  defineLazy(inst._zod, "pattern", () => inst._zod.innerType?._zod?.pattern);
  defineLazy(inst._zod, "propValues", () => inst._zod.innerType?._zod?.propValues);
  defineLazy(inst._zod, "optin", () => inst._zod.innerType?._zod?.optin ?? undefined);
  defineLazy(inst._zod, "optout", () => inst._zod.innerType?._zod?.optout ?? undefined);
  inst._zod.parse = (payload, ctx) => {
    const inner = inst._zod.innerType;
    return inner._zod.run(payload, ctx);
  };
});
var $ZodCustom = /* @__PURE__ */ $constructor("$ZodCustom", (inst, def) => {
  $ZodCheck.init(inst, def);
  $ZodType.init(inst, def);
  inst._zod.parse = (payload, _) => {
    return payload;
  };
  inst._zod.check = (payload) => {
    const input = payload.value;
    const r = def.fn(input);
    if (r instanceof Promise) {
      return r.then((r) => handleRefineResult(r, payload, input, inst));
    }
    handleRefineResult(r, payload, input, inst);
    return;
  };
});
function handleRefineResult(result, payload, input, inst) {
  if (!result) {
    const _iss = {
      code: "custom",
      input,
      inst,
      path: [...inst._zod.def.path ?? []],
      continue: !inst._zod.def.abort
    };
    if (inst._zod.def.params)
      _iss.params = inst._zod.def.params;
    payload.issues.push(issue(_iss));
  }
}
// ../node_modules/zod/v4/core/registries.js
var _a2;
var $output = Symbol("ZodOutput");
var $input = Symbol("ZodInput");

class $ZodRegistry {
  constructor() {
    this._map = new WeakMap;
    this._idmap = new Map;
  }
  add(schema, ..._meta) {
    const meta = _meta[0];
    this._map.set(schema, meta);
    if (meta && typeof meta === "object" && "id" in meta) {
      this._idmap.set(meta.id, schema);
    }
    return this;
  }
  clear() {
    this._map = new WeakMap;
    this._idmap = new Map;
    return this;
  }
  remove(schema) {
    const meta = this._map.get(schema);
    if (meta && typeof meta === "object" && "id" in meta) {
      this._idmap.delete(meta.id);
    }
    this._map.delete(schema);
    return this;
  }
  get(schema) {
    const p = schema._zod.parent;
    if (p) {
      const pm = { ...this.get(p) ?? {} };
      delete pm.id;
      const f = { ...pm, ...this._map.get(schema) };
      return Object.keys(f).length ? f : undefined;
    }
    return this._map.get(schema);
  }
  has(schema) {
    return this._map.has(schema);
  }
}
function registry() {
  return new $ZodRegistry;
}
(_a2 = globalThis).__zod_globalRegistry ?? (_a2.__zod_globalRegistry = registry());
var globalRegistry = globalThis.__zod_globalRegistry;
// ../node_modules/zod/v4/core/api.js
function _string(Class, params) {
  return new Class({
    type: "string",
    ...normalizeParams(params)
  });
}
function _email(Class, params) {
  return new Class({
    type: "string",
    format: "email",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _guid(Class, params) {
  return new Class({
    type: "string",
    format: "guid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _uuid(Class, params) {
  return new Class({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _uuidv4(Class, params) {
  return new Class({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: false,
    version: "v4",
    ...normalizeParams(params)
  });
}
function _uuidv6(Class, params) {
  return new Class({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: false,
    version: "v6",
    ...normalizeParams(params)
  });
}
function _uuidv7(Class, params) {
  return new Class({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: false,
    version: "v7",
    ...normalizeParams(params)
  });
}
function _url(Class, params) {
  return new Class({
    type: "string",
    format: "url",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _emoji2(Class, params) {
  return new Class({
    type: "string",
    format: "emoji",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _nanoid(Class, params) {
  return new Class({
    type: "string",
    format: "nanoid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _cuid(Class, params) {
  return new Class({
    type: "string",
    format: "cuid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _cuid2(Class, params) {
  return new Class({
    type: "string",
    format: "cuid2",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _ulid(Class, params) {
  return new Class({
    type: "string",
    format: "ulid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _xid(Class, params) {
  return new Class({
    type: "string",
    format: "xid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _ksuid(Class, params) {
  return new Class({
    type: "string",
    format: "ksuid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _ipv4(Class, params) {
  return new Class({
    type: "string",
    format: "ipv4",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _ipv6(Class, params) {
  return new Class({
    type: "string",
    format: "ipv6",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _cidrv4(Class, params) {
  return new Class({
    type: "string",
    format: "cidrv4",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _cidrv6(Class, params) {
  return new Class({
    type: "string",
    format: "cidrv6",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _base64(Class, params) {
  return new Class({
    type: "string",
    format: "base64",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _base64url(Class, params) {
  return new Class({
    type: "string",
    format: "base64url",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _e164(Class, params) {
  return new Class({
    type: "string",
    format: "e164",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _jwt(Class, params) {
  return new Class({
    type: "string",
    format: "jwt",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _isoDateTime(Class, params) {
  return new Class({
    type: "string",
    format: "datetime",
    check: "string_format",
    offset: false,
    local: false,
    precision: null,
    ...normalizeParams(params)
  });
}
function _isoDate(Class, params) {
  return new Class({
    type: "string",
    format: "date",
    check: "string_format",
    ...normalizeParams(params)
  });
}
function _isoTime(Class, params) {
  return new Class({
    type: "string",
    format: "time",
    check: "string_format",
    precision: null,
    ...normalizeParams(params)
  });
}
function _isoDuration(Class, params) {
  return new Class({
    type: "string",
    format: "duration",
    check: "string_format",
    ...normalizeParams(params)
  });
}
function _number(Class, params) {
  return new Class({
    type: "number",
    checks: [],
    ...normalizeParams(params)
  });
}
function _int(Class, params) {
  return new Class({
    type: "number",
    check: "number_format",
    abort: false,
    format: "safeint",
    ...normalizeParams(params)
  });
}
function _boolean(Class, params) {
  return new Class({
    type: "boolean",
    ...normalizeParams(params)
  });
}
function _null2(Class, params) {
  return new Class({
    type: "null",
    ...normalizeParams(params)
  });
}
function _unknown(Class) {
  return new Class({
    type: "unknown"
  });
}
function _never(Class, params) {
  return new Class({
    type: "never",
    ...normalizeParams(params)
  });
}
function _lt(value, params) {
  return new $ZodCheckLessThan({
    check: "less_than",
    ...normalizeParams(params),
    value,
    inclusive: false
  });
}
function _lte(value, params) {
  return new $ZodCheckLessThan({
    check: "less_than",
    ...normalizeParams(params),
    value,
    inclusive: true
  });
}
function _gt(value, params) {
  return new $ZodCheckGreaterThan({
    check: "greater_than",
    ...normalizeParams(params),
    value,
    inclusive: false
  });
}
function _gte(value, params) {
  return new $ZodCheckGreaterThan({
    check: "greater_than",
    ...normalizeParams(params),
    value,
    inclusive: true
  });
}
function _multipleOf(value, params) {
  return new $ZodCheckMultipleOf({
    check: "multiple_of",
    ...normalizeParams(params),
    value
  });
}
function _maxLength(maximum, params) {
  const ch = new $ZodCheckMaxLength({
    check: "max_length",
    ...normalizeParams(params),
    maximum
  });
  return ch;
}
function _minLength(minimum, params) {
  return new $ZodCheckMinLength({
    check: "min_length",
    ...normalizeParams(params),
    minimum
  });
}
function _length(length, params) {
  return new $ZodCheckLengthEquals({
    check: "length_equals",
    ...normalizeParams(params),
    length
  });
}
function _regex(pattern, params) {
  return new $ZodCheckRegex({
    check: "string_format",
    format: "regex",
    ...normalizeParams(params),
    pattern
  });
}
function _lowercase(params) {
  return new $ZodCheckLowerCase({
    check: "string_format",
    format: "lowercase",
    ...normalizeParams(params)
  });
}
function _uppercase(params) {
  return new $ZodCheckUpperCase({
    check: "string_format",
    format: "uppercase",
    ...normalizeParams(params)
  });
}
function _includes(includes, params) {
  return new $ZodCheckIncludes({
    check: "string_format",
    format: "includes",
    ...normalizeParams(params),
    includes
  });
}
function _startsWith(prefix, params) {
  return new $ZodCheckStartsWith({
    check: "string_format",
    format: "starts_with",
    ...normalizeParams(params),
    prefix
  });
}
function _endsWith(suffix, params) {
  return new $ZodCheckEndsWith({
    check: "string_format",
    format: "ends_with",
    ...normalizeParams(params),
    suffix
  });
}
function _overwrite(tx) {
  return new $ZodCheckOverwrite({
    check: "overwrite",
    tx
  });
}
function _normalize(form) {
  return _overwrite((input) => input.normalize(form));
}
function _trim() {
  return _overwrite((input) => input.trim());
}
function _toLowerCase() {
  return _overwrite((input) => input.toLowerCase());
}
function _toUpperCase() {
  return _overwrite((input) => input.toUpperCase());
}
function _slugify() {
  return _overwrite((input) => slugify(input));
}
function _array(Class, element, params) {
  return new Class({
    type: "array",
    element,
    ...normalizeParams(params)
  });
}
function _refine(Class, fn, _params) {
  const schema = new Class({
    type: "custom",
    check: "custom",
    fn,
    ...normalizeParams(_params)
  });
  return schema;
}
function _superRefine(fn, params) {
  const ch = _check((payload) => {
    payload.addIssue = (issue2) => {
      if (typeof issue2 === "string") {
        payload.issues.push(issue(issue2, payload.value, ch._zod.def));
      } else {
        const _issue = issue2;
        if (_issue.fatal)
          _issue.continue = false;
        _issue.code ?? (_issue.code = "custom");
        _issue.input ?? (_issue.input = payload.value);
        _issue.inst ?? (_issue.inst = ch);
        _issue.continue ?? (_issue.continue = !ch._zod.def.abort);
        payload.issues.push(issue(_issue));
      }
    };
    return fn(payload.value, payload);
  }, params);
  return ch;
}
function _check(fn, params) {
  const ch = new $ZodCheck({
    check: "custom",
    ...normalizeParams(params)
  });
  ch._zod.check = fn;
  return ch;
}
// ../node_modules/zod/v4/core/to-json-schema.js
function initializeContext(params) {
  let target = params?.target ?? "draft-2020-12";
  if (target === "draft-4")
    target = "draft-04";
  if (target === "draft-7")
    target = "draft-07";
  return {
    processors: params.processors ?? {},
    metadataRegistry: params?.metadata ?? globalRegistry,
    target,
    unrepresentable: params?.unrepresentable ?? "throw",
    override: params?.override ?? (() => {}),
    io: params?.io ?? "output",
    counter: 0,
    seen: new Map,
    cycles: params?.cycles ?? "ref",
    reused: params?.reused ?? "inline",
    external: params?.external ?? undefined
  };
}
function process(schema, ctx, _params = { path: [], schemaPath: [] }) {
  var _a;
  const def = schema._zod.def;
  const seen = ctx.seen.get(schema);
  if (seen) {
    seen.count++;
    const isCycle = _params.schemaPath.includes(schema);
    if (isCycle) {
      seen.cycle = _params.path;
    }
    return seen.schema;
  }
  const result = { schema: {}, count: 1, cycle: undefined, path: _params.path };
  ctx.seen.set(schema, result);
  const overrideSchema = schema._zod.toJSONSchema?.();
  if (overrideSchema) {
    result.schema = overrideSchema;
  } else {
    const params = {
      ..._params,
      schemaPath: [..._params.schemaPath, schema],
      path: _params.path
    };
    if (schema._zod.processJSONSchema) {
      schema._zod.processJSONSchema(ctx, result.schema, params);
    } else {
      const _json = result.schema;
      const processor = ctx.processors[def.type];
      if (!processor) {
        throw new Error(`[toJSONSchema]: Non-representable type encountered: ${def.type}`);
      }
      processor(schema, ctx, _json, params);
    }
    const parent = schema._zod.parent;
    if (parent) {
      if (!result.ref)
        result.ref = parent;
      process(parent, ctx, params);
      ctx.seen.get(parent).isParent = true;
    }
  }
  const meta = ctx.metadataRegistry.get(schema);
  if (meta)
    Object.assign(result.schema, meta);
  if (ctx.io === "input" && isTransforming(schema)) {
    delete result.schema.examples;
    delete result.schema.default;
  }
  if (ctx.io === "input" && "_prefault" in result.schema)
    (_a = result.schema).default ?? (_a.default = result.schema._prefault);
  delete result.schema._prefault;
  const _result = ctx.seen.get(schema);
  return _result.schema;
}
function extractDefs(ctx, schema) {
  const root = ctx.seen.get(schema);
  if (!root)
    throw new Error("Unprocessed schema. This is a bug in Zod.");
  const idToSchema = new Map;
  for (const entry of ctx.seen.entries()) {
    const id = ctx.metadataRegistry.get(entry[0])?.id;
    if (id) {
      const existing = idToSchema.get(id);
      if (existing && existing !== entry[0]) {
        throw new Error(`Duplicate schema id "${id}" detected during JSON Schema conversion. Two different schemas cannot share the same id when converted together.`);
      }
      idToSchema.set(id, entry[0]);
    }
  }
  const makeURI = (entry) => {
    const defsSegment = ctx.target === "draft-2020-12" ? "$defs" : "definitions";
    if (ctx.external) {
      const externalId = ctx.external.registry.get(entry[0])?.id;
      const uriGenerator = ctx.external.uri ?? ((id) => id);
      if (externalId) {
        return { ref: uriGenerator(externalId) };
      }
      const id = entry[1].defId ?? entry[1].schema.id ?? `schema${ctx.counter++}`;
      entry[1].defId = id;
      return { defId: id, ref: `${uriGenerator("__shared")}#/${defsSegment}/${id}` };
    }
    if (entry[1] === root) {
      return { ref: "#" };
    }
    const uriPrefix = `#`;
    const defUriPrefix = `${uriPrefix}/${defsSegment}/`;
    const defId = entry[1].schema.id ?? `__schema${ctx.counter++}`;
    return { defId, ref: defUriPrefix + defId };
  };
  const extractToDef = (entry) => {
    if (entry[1].schema.$ref) {
      return;
    }
    const seen = entry[1];
    const { ref, defId } = makeURI(entry);
    seen.def = { ...seen.schema };
    if (defId)
      seen.defId = defId;
    const schema = seen.schema;
    for (const key in schema) {
      delete schema[key];
    }
    schema.$ref = ref;
  };
  if (ctx.cycles === "throw") {
    for (const entry of ctx.seen.entries()) {
      const seen = entry[1];
      if (seen.cycle) {
        throw new Error("Cycle detected: " + `#/${seen.cycle?.join("/")}/<root>` + '\n\nSet the `cycles` parameter to `"ref"` to resolve cyclical schemas with defs.');
      }
    }
  }
  for (const entry of ctx.seen.entries()) {
    const seen = entry[1];
    if (schema === entry[0]) {
      extractToDef(entry);
      continue;
    }
    if (ctx.external) {
      const ext = ctx.external.registry.get(entry[0])?.id;
      if (schema !== entry[0] && ext) {
        extractToDef(entry);
        continue;
      }
    }
    const id = ctx.metadataRegistry.get(entry[0])?.id;
    if (id) {
      extractToDef(entry);
      continue;
    }
    if (seen.cycle) {
      extractToDef(entry);
      continue;
    }
    if (seen.count > 1) {
      if (ctx.reused === "ref") {
        extractToDef(entry);
        continue;
      }
    }
  }
}
function finalize(ctx, schema) {
  const root = ctx.seen.get(schema);
  if (!root)
    throw new Error("Unprocessed schema. This is a bug in Zod.");
  const flattenRef = (zodSchema) => {
    const seen = ctx.seen.get(zodSchema);
    if (seen.ref === null)
      return;
    const schema = seen.def ?? seen.schema;
    const _cached = { ...schema };
    const ref = seen.ref;
    seen.ref = null;
    if (ref) {
      flattenRef(ref);
      const refSeen = ctx.seen.get(ref);
      const refSchema = refSeen.schema;
      if (refSchema.$ref && (ctx.target === "draft-07" || ctx.target === "draft-04" || ctx.target === "openapi-3.0")) {
        schema.allOf = schema.allOf ?? [];
        schema.allOf.push(refSchema);
      } else {
        Object.assign(schema, refSchema);
      }
      Object.assign(schema, _cached);
      const isParentRef = zodSchema._zod.parent === ref;
      if (isParentRef) {
        for (const key in schema) {
          if (key === "$ref" || key === "allOf")
            continue;
          if (!(key in _cached)) {
            delete schema[key];
          }
        }
      }
      if (refSchema.$ref && refSeen.def) {
        for (const key in schema) {
          if (key === "$ref" || key === "allOf")
            continue;
          if (key in refSeen.def && JSON.stringify(schema[key]) === JSON.stringify(refSeen.def[key])) {
            delete schema[key];
          }
        }
      }
    }
    const parent = zodSchema._zod.parent;
    if (parent && parent !== ref) {
      flattenRef(parent);
      const parentSeen = ctx.seen.get(parent);
      if (parentSeen?.schema.$ref) {
        schema.$ref = parentSeen.schema.$ref;
        if (parentSeen.def) {
          for (const key in schema) {
            if (key === "$ref" || key === "allOf")
              continue;
            if (key in parentSeen.def && JSON.stringify(schema[key]) === JSON.stringify(parentSeen.def[key])) {
              delete schema[key];
            }
          }
        }
      }
    }
    ctx.override({
      zodSchema,
      jsonSchema: schema,
      path: seen.path ?? []
    });
  };
  for (const entry of [...ctx.seen.entries()].reverse()) {
    flattenRef(entry[0]);
  }
  const result = {};
  if (ctx.target === "draft-2020-12") {
    result.$schema = "https://json-schema.org/draft/2020-12/schema";
  } else if (ctx.target === "draft-07") {
    result.$schema = "http://json-schema.org/draft-07/schema#";
  } else if (ctx.target === "draft-04") {
    result.$schema = "http://json-schema.org/draft-04/schema#";
  } else if (ctx.target === "openapi-3.0") {}
  if (ctx.external?.uri) {
    const id = ctx.external.registry.get(schema)?.id;
    if (!id)
      throw new Error("Schema is missing an `id` property");
    result.$id = ctx.external.uri(id);
  }
  Object.assign(result, root.def ?? root.schema);
  const rootMetaId = ctx.metadataRegistry.get(schema)?.id;
  if (rootMetaId !== undefined && result.id === rootMetaId)
    delete result.id;
  const defs = ctx.external?.defs ?? {};
  for (const entry of ctx.seen.entries()) {
    const seen = entry[1];
    if (seen.def && seen.defId) {
      if (seen.def.id === seen.defId)
        delete seen.def.id;
      defs[seen.defId] = seen.def;
    }
  }
  if (ctx.external) {} else {
    if (Object.keys(defs).length > 0) {
      if (ctx.target === "draft-2020-12") {
        result.$defs = defs;
      } else {
        result.definitions = defs;
      }
    }
  }
  try {
    const finalized = JSON.parse(JSON.stringify(result));
    Object.defineProperty(finalized, "~standard", {
      value: {
        ...schema["~standard"],
        jsonSchema: {
          input: createStandardJSONSchemaMethod(schema, "input", ctx.processors),
          output: createStandardJSONSchemaMethod(schema, "output", ctx.processors)
        }
      },
      enumerable: false,
      writable: false
    });
    return finalized;
  } catch (_err) {
    throw new Error("Error converting schema to JSON.");
  }
}
function isTransforming(_schema, _ctx) {
  const ctx = _ctx ?? { seen: new Set };
  if (ctx.seen.has(_schema))
    return false;
  ctx.seen.add(_schema);
  const def = _schema._zod.def;
  if (def.type === "transform")
    return true;
  if (def.type === "array")
    return isTransforming(def.element, ctx);
  if (def.type === "set")
    return isTransforming(def.valueType, ctx);
  if (def.type === "lazy")
    return isTransforming(def.getter(), ctx);
  if (def.type === "promise" || def.type === "optional" || def.type === "nonoptional" || def.type === "nullable" || def.type === "readonly" || def.type === "default" || def.type === "prefault") {
    return isTransforming(def.innerType, ctx);
  }
  if (def.type === "intersection") {
    return isTransforming(def.left, ctx) || isTransforming(def.right, ctx);
  }
  if (def.type === "record" || def.type === "map") {
    return isTransforming(def.keyType, ctx) || isTransforming(def.valueType, ctx);
  }
  if (def.type === "pipe") {
    if (_schema._zod.traits.has("$ZodCodec"))
      return true;
    return isTransforming(def.in, ctx) || isTransforming(def.out, ctx);
  }
  if (def.type === "object") {
    for (const key in def.shape) {
      if (isTransforming(def.shape[key], ctx))
        return true;
    }
    return false;
  }
  if (def.type === "union") {
    for (const option of def.options) {
      if (isTransforming(option, ctx))
        return true;
    }
    return false;
  }
  if (def.type === "tuple") {
    for (const item of def.items) {
      if (isTransforming(item, ctx))
        return true;
    }
    if (def.rest && isTransforming(def.rest, ctx))
      return true;
    return false;
  }
  return false;
}
var createToJSONSchemaMethod = (schema, processors = {}) => (params) => {
  const ctx = initializeContext({ ...params, processors });
  process(schema, ctx);
  extractDefs(ctx, schema);
  return finalize(ctx, schema);
};
var createStandardJSONSchemaMethod = (schema, io, processors = {}) => (params) => {
  const { libraryOptions, target } = params ?? {};
  const ctx = initializeContext({ ...libraryOptions ?? {}, target, io, processors });
  process(schema, ctx);
  extractDefs(ctx, schema);
  return finalize(ctx, schema);
};
// ../node_modules/zod/v4/core/json-schema-processors.js
var formatMap = {
  guid: "uuid",
  url: "uri",
  datetime: "date-time",
  json_string: "json-string",
  regex: ""
};
var stringProcessor = (schema, ctx, _json, _params) => {
  const json = _json;
  json.type = "string";
  const { minimum, maximum, format, patterns, contentEncoding } = schema._zod.bag;
  if (typeof minimum === "number")
    json.minLength = minimum;
  if (typeof maximum === "number")
    json.maxLength = maximum;
  if (format) {
    json.format = formatMap[format] ?? format;
    if (json.format === "")
      delete json.format;
    if (format === "time") {
      delete json.format;
    }
  }
  if (contentEncoding)
    json.contentEncoding = contentEncoding;
  if (patterns && patterns.size > 0) {
    const regexes = [...patterns];
    if (regexes.length === 1)
      json.pattern = regexes[0].source;
    else if (regexes.length > 1) {
      json.allOf = [
        ...regexes.map((regex) => ({
          ...ctx.target === "draft-07" || ctx.target === "draft-04" || ctx.target === "openapi-3.0" ? { type: "string" } : {},
          pattern: regex.source
        }))
      ];
    }
  }
};
var numberProcessor = (schema, ctx, _json, _params) => {
  const json = _json;
  const { minimum, maximum, format, multipleOf, exclusiveMaximum, exclusiveMinimum } = schema._zod.bag;
  if (typeof format === "string" && format.includes("int"))
    json.type = "integer";
  else
    json.type = "number";
  const exMin = typeof exclusiveMinimum === "number" && exclusiveMinimum >= (minimum ?? Number.NEGATIVE_INFINITY);
  const exMax = typeof exclusiveMaximum === "number" && exclusiveMaximum <= (maximum ?? Number.POSITIVE_INFINITY);
  const legacy = ctx.target === "draft-04" || ctx.target === "openapi-3.0";
  if (exMin) {
    if (legacy) {
      json.minimum = exclusiveMinimum;
      json.exclusiveMinimum = true;
    } else {
      json.exclusiveMinimum = exclusiveMinimum;
    }
  } else if (typeof minimum === "number") {
    json.minimum = minimum;
  }
  if (exMax) {
    if (legacy) {
      json.maximum = exclusiveMaximum;
      json.exclusiveMaximum = true;
    } else {
      json.exclusiveMaximum = exclusiveMaximum;
    }
  } else if (typeof maximum === "number") {
    json.maximum = maximum;
  }
  if (typeof multipleOf === "number")
    json.multipleOf = multipleOf;
};
var booleanProcessor = (_schema, _ctx, json, _params) => {
  json.type = "boolean";
};
var nullProcessor = (_schema, ctx, json, _params) => {
  if (ctx.target === "openapi-3.0") {
    json.type = "string";
    json.nullable = true;
    json.enum = [null];
  } else {
    json.type = "null";
  }
};
var neverProcessor = (_schema, _ctx, json, _params) => {
  json.not = {};
};
var unknownProcessor = (_schema, _ctx, _json, _params) => {};
var enumProcessor = (schema, _ctx, json, _params) => {
  const def = schema._zod.def;
  const values = getEnumValues(def.entries);
  if (values.every((v) => typeof v === "number"))
    json.type = "number";
  if (values.every((v) => typeof v === "string"))
    json.type = "string";
  json.enum = values;
};
var customProcessor = (_schema, ctx, _json, _params) => {
  if (ctx.unrepresentable === "throw") {
    throw new Error("Custom types cannot be represented in JSON Schema");
  }
};
var transformProcessor = (_schema, ctx, _json, _params) => {
  if (ctx.unrepresentable === "throw") {
    throw new Error("Transforms cannot be represented in JSON Schema");
  }
};
var arrayProcessor = (schema, ctx, _json, params) => {
  const json = _json;
  const def = schema._zod.def;
  const { minimum, maximum } = schema._zod.bag;
  if (typeof minimum === "number")
    json.minItems = minimum;
  if (typeof maximum === "number")
    json.maxItems = maximum;
  json.type = "array";
  json.items = process(def.element, ctx, {
    ...params,
    path: [...params.path, "items"]
  });
};
var objectProcessor = (schema, ctx, _json, params) => {
  const json = _json;
  const def = schema._zod.def;
  json.type = "object";
  json.properties = {};
  const shape = def.shape;
  for (const key in shape) {
    json.properties[key] = process(shape[key], ctx, {
      ...params,
      path: [...params.path, "properties", key]
    });
  }
  const allKeys = new Set(Object.keys(shape));
  const requiredKeys = new Set([...allKeys].filter((key) => {
    const v = def.shape[key]._zod;
    if (ctx.io === "input") {
      return v.optin === undefined;
    } else {
      return v.optout === undefined;
    }
  }));
  if (requiredKeys.size > 0) {
    json.required = Array.from(requiredKeys);
  }
  if (def.catchall?._zod.def.type === "never") {
    json.additionalProperties = false;
  } else if (!def.catchall) {
    if (ctx.io === "output")
      json.additionalProperties = false;
  } else if (def.catchall) {
    json.additionalProperties = process(def.catchall, ctx, {
      ...params,
      path: [...params.path, "additionalProperties"]
    });
  }
};
var unionProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  const isExclusive = def.inclusive === false;
  const options = def.options.map((x, i) => process(x, ctx, {
    ...params,
    path: [...params.path, isExclusive ? "oneOf" : "anyOf", i]
  }));
  if (isExclusive) {
    json.oneOf = options;
  } else {
    json.anyOf = options;
  }
};
var intersectionProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  const a = process(def.left, ctx, {
    ...params,
    path: [...params.path, "allOf", 0]
  });
  const b = process(def.right, ctx, {
    ...params,
    path: [...params.path, "allOf", 1]
  });
  const isSimpleIntersection = (val) => ("allOf" in val) && Object.keys(val).length === 1;
  const allOf = [
    ...isSimpleIntersection(a) ? a.allOf : [a],
    ...isSimpleIntersection(b) ? b.allOf : [b]
  ];
  json.allOf = allOf;
};
var recordProcessor = (schema, ctx, _json, params) => {
  const json = _json;
  const def = schema._zod.def;
  json.type = "object";
  const keyType = def.keyType;
  const keyBag = keyType._zod.bag;
  const patterns = keyBag?.patterns;
  if (def.mode === "loose" && patterns && patterns.size > 0) {
    const valueSchema = process(def.valueType, ctx, {
      ...params,
      path: [...params.path, "patternProperties", "*"]
    });
    json.patternProperties = {};
    for (const pattern of patterns) {
      json.patternProperties[pattern.source] = valueSchema;
    }
  } else {
    if (ctx.target === "draft-07" || ctx.target === "draft-2020-12") {
      json.propertyNames = process(def.keyType, ctx, {
        ...params,
        path: [...params.path, "propertyNames"]
      });
    }
    json.additionalProperties = process(def.valueType, ctx, {
      ...params,
      path: [...params.path, "additionalProperties"]
    });
  }
  const keyValues = keyType._zod.values;
  if (keyValues) {
    const validKeyValues = [...keyValues].filter((v) => typeof v === "string" || typeof v === "number");
    if (validKeyValues.length > 0) {
      json.required = validKeyValues;
    }
  }
};
var nullableProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  const inner = process(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  if (ctx.target === "openapi-3.0") {
    seen.ref = def.innerType;
    json.nullable = true;
  } else {
    json.anyOf = [inner, { type: "null" }];
  }
};
var nonoptionalProcessor = (schema, ctx, _json, params) => {
  const def = schema._zod.def;
  process(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = def.innerType;
};
var defaultProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  process(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = def.innerType;
  json.default = JSON.parse(JSON.stringify(def.defaultValue));
};
var prefaultProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  process(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = def.innerType;
  if (ctx.io === "input")
    json._prefault = JSON.parse(JSON.stringify(def.defaultValue));
};
var catchProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  process(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = def.innerType;
  let catchValue;
  try {
    catchValue = def.catchValue(undefined);
  } catch {
    throw new Error("Dynamic catch values are not supported in JSON Schema");
  }
  json.default = catchValue;
};
var pipeProcessor = (schema, ctx, _json, params) => {
  const def = schema._zod.def;
  const inIsTransform = def.in._zod.traits.has("$ZodTransform");
  const innerType = ctx.io === "input" ? inIsTransform ? def.out : def.in : def.out;
  process(innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = innerType;
};
var readonlyProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  process(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = def.innerType;
  json.readOnly = true;
};
var optionalProcessor = (schema, ctx, _json, params) => {
  const def = schema._zod.def;
  process(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = def.innerType;
};
var lazyProcessor = (schema, ctx, _json, params) => {
  const innerType = schema._zod.innerType;
  process(innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = innerType;
};
// ../node_modules/zod/v4/classic/iso.js
var ZodISODateTime = /* @__PURE__ */ $constructor("ZodISODateTime", (inst, def) => {
  $ZodISODateTime.init(inst, def);
  ZodStringFormat.init(inst, def);
});
function datetime2(params) {
  return _isoDateTime(ZodISODateTime, params);
}
var ZodISODate = /* @__PURE__ */ $constructor("ZodISODate", (inst, def) => {
  $ZodISODate.init(inst, def);
  ZodStringFormat.init(inst, def);
});
function date2(params) {
  return _isoDate(ZodISODate, params);
}
var ZodISOTime = /* @__PURE__ */ $constructor("ZodISOTime", (inst, def) => {
  $ZodISOTime.init(inst, def);
  ZodStringFormat.init(inst, def);
});
function time2(params) {
  return _isoTime(ZodISOTime, params);
}
var ZodISODuration = /* @__PURE__ */ $constructor("ZodISODuration", (inst, def) => {
  $ZodISODuration.init(inst, def);
  ZodStringFormat.init(inst, def);
});
function duration2(params) {
  return _isoDuration(ZodISODuration, params);
}

// ../node_modules/zod/v4/classic/errors.js
var initializer2 = (inst, issues) => {
  $ZodError.init(inst, issues);
  inst.name = "ZodError";
  Object.defineProperties(inst, {
    format: {
      value: (mapper) => formatError(inst, mapper)
    },
    flatten: {
      value: (mapper) => flattenError(inst, mapper)
    },
    addIssue: {
      value: (issue) => {
        inst.issues.push(issue);
        inst.message = JSON.stringify(inst.issues, jsonStringifyReplacer, 2);
      }
    },
    addIssues: {
      value: (issues) => {
        inst.issues.push(...issues);
        inst.message = JSON.stringify(inst.issues, jsonStringifyReplacer, 2);
      }
    },
    isEmpty: {
      get() {
        return inst.issues.length === 0;
      }
    }
  });
};
var ZodRealError = /* @__PURE__ */ $constructor("ZodError", initializer2, {
  Parent: Error
});

// ../node_modules/zod/v4/classic/parse.js
var parse3 = /* @__PURE__ */ _parse(ZodRealError);
var parseAsync2 = /* @__PURE__ */ _parseAsync(ZodRealError);
var safeParse2 = /* @__PURE__ */ _safeParse(ZodRealError);
var safeParseAsync2 = /* @__PURE__ */ _safeParseAsync(ZodRealError);
var encode = /* @__PURE__ */ _encode(ZodRealError);
var decode = /* @__PURE__ */ _decode(ZodRealError);
var encodeAsync = /* @__PURE__ */ _encodeAsync(ZodRealError);
var decodeAsync = /* @__PURE__ */ _decodeAsync(ZodRealError);
var safeEncode = /* @__PURE__ */ _safeEncode(ZodRealError);
var safeDecode = /* @__PURE__ */ _safeDecode(ZodRealError);
var safeEncodeAsync = /* @__PURE__ */ _safeEncodeAsync(ZodRealError);
var safeDecodeAsync = /* @__PURE__ */ _safeDecodeAsync(ZodRealError);

// ../node_modules/zod/v4/classic/schemas.js
var _installedGroups = /* @__PURE__ */ new WeakMap;
function _installLazyMethods(inst, group, methods) {
  const proto = Object.getPrototypeOf(inst);
  let installed = _installedGroups.get(proto);
  if (!installed) {
    installed = new Set;
    _installedGroups.set(proto, installed);
  }
  if (installed.has(group))
    return;
  installed.add(group);
  for (const key in methods) {
    const fn = methods[key];
    Object.defineProperty(proto, key, {
      configurable: true,
      enumerable: false,
      get() {
        const bound = fn.bind(this);
        Object.defineProperty(this, key, {
          configurable: true,
          writable: true,
          enumerable: true,
          value: bound
        });
        return bound;
      },
      set(v) {
        Object.defineProperty(this, key, {
          configurable: true,
          writable: true,
          enumerable: true,
          value: v
        });
      }
    });
  }
}
var ZodType = /* @__PURE__ */ $constructor("ZodType", (inst, def) => {
  $ZodType.init(inst, def);
  Object.assign(inst["~standard"], {
    jsonSchema: {
      input: createStandardJSONSchemaMethod(inst, "input"),
      output: createStandardJSONSchemaMethod(inst, "output")
    }
  });
  inst.toJSONSchema = createToJSONSchemaMethod(inst, {});
  inst.def = def;
  inst.type = def.type;
  Object.defineProperty(inst, "_def", { value: def });
  inst.parse = (data, params) => parse3(inst, data, params, { callee: inst.parse });
  inst.safeParse = (data, params) => safeParse2(inst, data, params);
  inst.parseAsync = async (data, params) => parseAsync2(inst, data, params, { callee: inst.parseAsync });
  inst.safeParseAsync = async (data, params) => safeParseAsync2(inst, data, params);
  inst.spa = inst.safeParseAsync;
  inst.encode = (data, params) => encode(inst, data, params);
  inst.decode = (data, params) => decode(inst, data, params);
  inst.encodeAsync = async (data, params) => encodeAsync(inst, data, params);
  inst.decodeAsync = async (data, params) => decodeAsync(inst, data, params);
  inst.safeEncode = (data, params) => safeEncode(inst, data, params);
  inst.safeDecode = (data, params) => safeDecode(inst, data, params);
  inst.safeEncodeAsync = async (data, params) => safeEncodeAsync(inst, data, params);
  inst.safeDecodeAsync = async (data, params) => safeDecodeAsync(inst, data, params);
  _installLazyMethods(inst, "ZodType", {
    check(...chks) {
      const def = this.def;
      return this.clone(mergeDefs(def, {
        checks: [
          ...def.checks ?? [],
          ...chks.map((ch) => typeof ch === "function" ? { _zod: { check: ch, def: { check: "custom" }, onattach: [] } } : ch)
        ]
      }), { parent: true });
    },
    with(...chks) {
      return this.check(...chks);
    },
    clone(def, params) {
      return clone(this, def, params);
    },
    brand() {
      return this;
    },
    register(reg, meta) {
      reg.add(this, meta);
      return this;
    },
    refine(check, params) {
      return this.check(refine(check, params));
    },
    superRefine(refinement, params) {
      return this.check(superRefine(refinement, params));
    },
    overwrite(fn) {
      return this.check(_overwrite(fn));
    },
    optional() {
      return optional(this);
    },
    exactOptional() {
      return exactOptional(this);
    },
    nullable() {
      return nullable(this);
    },
    nullish() {
      return optional(nullable(this));
    },
    nonoptional(params) {
      return nonoptional(this, params);
    },
    array() {
      return array(this);
    },
    or(arg) {
      return union([this, arg]);
    },
    and(arg) {
      return intersection(this, arg);
    },
    transform(tx) {
      return pipe(this, transform(tx));
    },
    default(d) {
      return _default(this, d);
    },
    prefault(d) {
      return prefault(this, d);
    },
    catch(params) {
      return _catch(this, params);
    },
    pipe(target) {
      return pipe(this, target);
    },
    readonly() {
      return readonly(this);
    },
    describe(description) {
      const cl = this.clone();
      globalRegistry.add(cl, { description });
      return cl;
    },
    meta(...args) {
      if (args.length === 0)
        return globalRegistry.get(this);
      const cl = this.clone();
      globalRegistry.add(cl, args[0]);
      return cl;
    },
    isOptional() {
      return this.safeParse(undefined).success;
    },
    isNullable() {
      return this.safeParse(null).success;
    },
    apply(fn) {
      return fn(this);
    }
  });
  Object.defineProperty(inst, "description", {
    get() {
      return globalRegistry.get(inst)?.description;
    },
    configurable: true
  });
  return inst;
});
var _ZodString = /* @__PURE__ */ $constructor("_ZodString", (inst, def) => {
  $ZodString.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => stringProcessor(inst, ctx, json, params);
  const bag = inst._zod.bag;
  inst.format = bag.format ?? null;
  inst.minLength = bag.minimum ?? null;
  inst.maxLength = bag.maximum ?? null;
  _installLazyMethods(inst, "_ZodString", {
    regex(...args) {
      return this.check(_regex(...args));
    },
    includes(...args) {
      return this.check(_includes(...args));
    },
    startsWith(...args) {
      return this.check(_startsWith(...args));
    },
    endsWith(...args) {
      return this.check(_endsWith(...args));
    },
    min(...args) {
      return this.check(_minLength(...args));
    },
    max(...args) {
      return this.check(_maxLength(...args));
    },
    length(...args) {
      return this.check(_length(...args));
    },
    nonempty(...args) {
      return this.check(_minLength(1, ...args));
    },
    lowercase(params) {
      return this.check(_lowercase(params));
    },
    uppercase(params) {
      return this.check(_uppercase(params));
    },
    trim() {
      return this.check(_trim());
    },
    normalize(...args) {
      return this.check(_normalize(...args));
    },
    toLowerCase() {
      return this.check(_toLowerCase());
    },
    toUpperCase() {
      return this.check(_toUpperCase());
    },
    slugify() {
      return this.check(_slugify());
    }
  });
});
var ZodString = /* @__PURE__ */ $constructor("ZodString", (inst, def) => {
  $ZodString.init(inst, def);
  _ZodString.init(inst, def);
  inst.email = (params) => inst.check(_email(ZodEmail, params));
  inst.url = (params) => inst.check(_url(ZodURL, params));
  inst.jwt = (params) => inst.check(_jwt(ZodJWT, params));
  inst.emoji = (params) => inst.check(_emoji2(ZodEmoji, params));
  inst.guid = (params) => inst.check(_guid(ZodGUID, params));
  inst.uuid = (params) => inst.check(_uuid(ZodUUID, params));
  inst.uuidv4 = (params) => inst.check(_uuidv4(ZodUUID, params));
  inst.uuidv6 = (params) => inst.check(_uuidv6(ZodUUID, params));
  inst.uuidv7 = (params) => inst.check(_uuidv7(ZodUUID, params));
  inst.nanoid = (params) => inst.check(_nanoid(ZodNanoID, params));
  inst.guid = (params) => inst.check(_guid(ZodGUID, params));
  inst.cuid = (params) => inst.check(_cuid(ZodCUID, params));
  inst.cuid2 = (params) => inst.check(_cuid2(ZodCUID2, params));
  inst.ulid = (params) => inst.check(_ulid(ZodULID, params));
  inst.base64 = (params) => inst.check(_base64(ZodBase64, params));
  inst.base64url = (params) => inst.check(_base64url(ZodBase64URL, params));
  inst.xid = (params) => inst.check(_xid(ZodXID, params));
  inst.ksuid = (params) => inst.check(_ksuid(ZodKSUID, params));
  inst.ipv4 = (params) => inst.check(_ipv4(ZodIPv4, params));
  inst.ipv6 = (params) => inst.check(_ipv6(ZodIPv6, params));
  inst.cidrv4 = (params) => inst.check(_cidrv4(ZodCIDRv4, params));
  inst.cidrv6 = (params) => inst.check(_cidrv6(ZodCIDRv6, params));
  inst.e164 = (params) => inst.check(_e164(ZodE164, params));
  inst.datetime = (params) => inst.check(datetime2(params));
  inst.date = (params) => inst.check(date2(params));
  inst.time = (params) => inst.check(time2(params));
  inst.duration = (params) => inst.check(duration2(params));
});
function string2(params) {
  return _string(ZodString, params);
}
var ZodStringFormat = /* @__PURE__ */ $constructor("ZodStringFormat", (inst, def) => {
  $ZodStringFormat.init(inst, def);
  _ZodString.init(inst, def);
});
var ZodEmail = /* @__PURE__ */ $constructor("ZodEmail", (inst, def) => {
  $ZodEmail.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodGUID = /* @__PURE__ */ $constructor("ZodGUID", (inst, def) => {
  $ZodGUID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodUUID = /* @__PURE__ */ $constructor("ZodUUID", (inst, def) => {
  $ZodUUID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodURL = /* @__PURE__ */ $constructor("ZodURL", (inst, def) => {
  $ZodURL.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodEmoji = /* @__PURE__ */ $constructor("ZodEmoji", (inst, def) => {
  $ZodEmoji.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodNanoID = /* @__PURE__ */ $constructor("ZodNanoID", (inst, def) => {
  $ZodNanoID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodCUID = /* @__PURE__ */ $constructor("ZodCUID", (inst, def) => {
  $ZodCUID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodCUID2 = /* @__PURE__ */ $constructor("ZodCUID2", (inst, def) => {
  $ZodCUID2.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodULID = /* @__PURE__ */ $constructor("ZodULID", (inst, def) => {
  $ZodULID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodXID = /* @__PURE__ */ $constructor("ZodXID", (inst, def) => {
  $ZodXID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodKSUID = /* @__PURE__ */ $constructor("ZodKSUID", (inst, def) => {
  $ZodKSUID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodIPv4 = /* @__PURE__ */ $constructor("ZodIPv4", (inst, def) => {
  $ZodIPv4.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodIPv6 = /* @__PURE__ */ $constructor("ZodIPv6", (inst, def) => {
  $ZodIPv6.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodCIDRv4 = /* @__PURE__ */ $constructor("ZodCIDRv4", (inst, def) => {
  $ZodCIDRv4.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodCIDRv6 = /* @__PURE__ */ $constructor("ZodCIDRv6", (inst, def) => {
  $ZodCIDRv6.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodBase64 = /* @__PURE__ */ $constructor("ZodBase64", (inst, def) => {
  $ZodBase64.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodBase64URL = /* @__PURE__ */ $constructor("ZodBase64URL", (inst, def) => {
  $ZodBase64URL.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodE164 = /* @__PURE__ */ $constructor("ZodE164", (inst, def) => {
  $ZodE164.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodJWT = /* @__PURE__ */ $constructor("ZodJWT", (inst, def) => {
  $ZodJWT.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodNumber = /* @__PURE__ */ $constructor("ZodNumber", (inst, def) => {
  $ZodNumber.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => numberProcessor(inst, ctx, json, params);
  _installLazyMethods(inst, "ZodNumber", {
    gt(value, params) {
      return this.check(_gt(value, params));
    },
    gte(value, params) {
      return this.check(_gte(value, params));
    },
    min(value, params) {
      return this.check(_gte(value, params));
    },
    lt(value, params) {
      return this.check(_lt(value, params));
    },
    lte(value, params) {
      return this.check(_lte(value, params));
    },
    max(value, params) {
      return this.check(_lte(value, params));
    },
    int(params) {
      return this.check(int(params));
    },
    safe(params) {
      return this.check(int(params));
    },
    positive(params) {
      return this.check(_gt(0, params));
    },
    nonnegative(params) {
      return this.check(_gte(0, params));
    },
    negative(params) {
      return this.check(_lt(0, params));
    },
    nonpositive(params) {
      return this.check(_lte(0, params));
    },
    multipleOf(value, params) {
      return this.check(_multipleOf(value, params));
    },
    step(value, params) {
      return this.check(_multipleOf(value, params));
    },
    finite() {
      return this;
    }
  });
  const bag = inst._zod.bag;
  inst.minValue = Math.max(bag.minimum ?? Number.NEGATIVE_INFINITY, bag.exclusiveMinimum ?? Number.NEGATIVE_INFINITY) ?? null;
  inst.maxValue = Math.min(bag.maximum ?? Number.POSITIVE_INFINITY, bag.exclusiveMaximum ?? Number.POSITIVE_INFINITY) ?? null;
  inst.isInt = (bag.format ?? "").includes("int") || Number.isSafeInteger(bag.multipleOf ?? 0.5);
  inst.isFinite = true;
  inst.format = bag.format ?? null;
});
function number2(params) {
  return _number(ZodNumber, params);
}
var ZodNumberFormat = /* @__PURE__ */ $constructor("ZodNumberFormat", (inst, def) => {
  $ZodNumberFormat.init(inst, def);
  ZodNumber.init(inst, def);
});
function int(params) {
  return _int(ZodNumberFormat, params);
}
var ZodBoolean = /* @__PURE__ */ $constructor("ZodBoolean", (inst, def) => {
  $ZodBoolean.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => booleanProcessor(inst, ctx, json, params);
});
function boolean2(params) {
  return _boolean(ZodBoolean, params);
}
var ZodNull = /* @__PURE__ */ $constructor("ZodNull", (inst, def) => {
  $ZodNull.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => nullProcessor(inst, ctx, json, params);
});
function _null3(params) {
  return _null2(ZodNull, params);
}
var ZodUnknown = /* @__PURE__ */ $constructor("ZodUnknown", (inst, def) => {
  $ZodUnknown.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => unknownProcessor(inst, ctx, json, params);
});
function unknown() {
  return _unknown(ZodUnknown);
}
var ZodNever = /* @__PURE__ */ $constructor("ZodNever", (inst, def) => {
  $ZodNever.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => neverProcessor(inst, ctx, json, params);
});
function never(params) {
  return _never(ZodNever, params);
}
var ZodArray = /* @__PURE__ */ $constructor("ZodArray", (inst, def) => {
  $ZodArray.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => arrayProcessor(inst, ctx, json, params);
  inst.element = def.element;
  _installLazyMethods(inst, "ZodArray", {
    min(n, params) {
      return this.check(_minLength(n, params));
    },
    nonempty(params) {
      return this.check(_minLength(1, params));
    },
    max(n, params) {
      return this.check(_maxLength(n, params));
    },
    length(n, params) {
      return this.check(_length(n, params));
    },
    unwrap() {
      return this.element;
    }
  });
});
function array(element, params) {
  return _array(ZodArray, element, params);
}
var ZodObject = /* @__PURE__ */ $constructor("ZodObject", (inst, def) => {
  $ZodObjectJIT.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => objectProcessor(inst, ctx, json, params);
  defineLazy(inst, "shape", () => {
    return def.shape;
  });
  _installLazyMethods(inst, "ZodObject", {
    keyof() {
      return _enum(Object.keys(this._zod.def.shape));
    },
    catchall(catchall) {
      return this.clone({ ...this._zod.def, catchall });
    },
    passthrough() {
      return this.clone({ ...this._zod.def, catchall: unknown() });
    },
    loose() {
      return this.clone({ ...this._zod.def, catchall: unknown() });
    },
    strict() {
      return this.clone({ ...this._zod.def, catchall: never() });
    },
    strip() {
      return this.clone({ ...this._zod.def, catchall: undefined });
    },
    extend(incoming) {
      return extend(this, incoming);
    },
    safeExtend(incoming) {
      return safeExtend(this, incoming);
    },
    merge(other) {
      return merge(this, other);
    },
    pick(mask) {
      return pick(this, mask);
    },
    omit(mask) {
      return omit(this, mask);
    },
    partial(...args) {
      return partial(ZodOptional, this, args[0]);
    },
    required(...args) {
      return required(ZodNonOptional, this, args[0]);
    }
  });
});
function object(shape, params) {
  const def = {
    type: "object",
    shape: shape ?? {},
    ...normalizeParams(params)
  };
  return new ZodObject(def);
}
var ZodUnion = /* @__PURE__ */ $constructor("ZodUnion", (inst, def) => {
  $ZodUnion.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => unionProcessor(inst, ctx, json, params);
  inst.options = def.options;
});
function union(options, params) {
  return new ZodUnion({
    type: "union",
    options,
    ...normalizeParams(params)
  });
}
var ZodIntersection = /* @__PURE__ */ $constructor("ZodIntersection", (inst, def) => {
  $ZodIntersection.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => intersectionProcessor(inst, ctx, json, params);
});
function intersection(left, right) {
  return new ZodIntersection({
    type: "intersection",
    left,
    right
  });
}
var ZodRecord = /* @__PURE__ */ $constructor("ZodRecord", (inst, def) => {
  $ZodRecord.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => recordProcessor(inst, ctx, json, params);
  inst.keyType = def.keyType;
  inst.valueType = def.valueType;
});
function record(keyType, valueType, params) {
  if (!valueType || !valueType._zod) {
    return new ZodRecord({
      type: "record",
      keyType: string2(),
      valueType: keyType,
      ...normalizeParams(valueType)
    });
  }
  return new ZodRecord({
    type: "record",
    keyType,
    valueType,
    ...normalizeParams(params)
  });
}
var ZodEnum = /* @__PURE__ */ $constructor("ZodEnum", (inst, def) => {
  $ZodEnum.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => enumProcessor(inst, ctx, json, params);
  inst.enum = def.entries;
  inst.options = Object.values(def.entries);
  const keys = new Set(Object.keys(def.entries));
  inst.extract = (values, params) => {
    const newEntries = {};
    for (const value of values) {
      if (keys.has(value)) {
        newEntries[value] = def.entries[value];
      } else
        throw new Error(`Key ${value} not found in enum`);
    }
    return new ZodEnum({
      ...def,
      checks: [],
      ...normalizeParams(params),
      entries: newEntries
    });
  };
  inst.exclude = (values, params) => {
    const newEntries = { ...def.entries };
    for (const value of values) {
      if (keys.has(value)) {
        delete newEntries[value];
      } else
        throw new Error(`Key ${value} not found in enum`);
    }
    return new ZodEnum({
      ...def,
      checks: [],
      ...normalizeParams(params),
      entries: newEntries
    });
  };
});
function _enum(values, params) {
  const entries = Array.isArray(values) ? Object.fromEntries(values.map((v) => [v, v])) : values;
  return new ZodEnum({
    type: "enum",
    entries,
    ...normalizeParams(params)
  });
}
var ZodTransform = /* @__PURE__ */ $constructor("ZodTransform", (inst, def) => {
  $ZodTransform.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => transformProcessor(inst, ctx, json, params);
  inst._zod.parse = (payload, _ctx) => {
    if (_ctx.direction === "backward") {
      throw new $ZodEncodeError(inst.constructor.name);
    }
    payload.addIssue = (issue2) => {
      if (typeof issue2 === "string") {
        payload.issues.push(issue(issue2, payload.value, def));
      } else {
        const _issue = issue2;
        if (_issue.fatal)
          _issue.continue = false;
        _issue.code ?? (_issue.code = "custom");
        _issue.input ?? (_issue.input = payload.value);
        _issue.inst ?? (_issue.inst = inst);
        payload.issues.push(issue(_issue));
      }
    };
    const output = def.transform(payload.value, payload);
    if (output instanceof Promise) {
      return output.then((output) => {
        payload.value = output;
        payload.fallback = true;
        return payload;
      });
    }
    payload.value = output;
    payload.fallback = true;
    return payload;
  };
});
function transform(fn) {
  return new ZodTransform({
    type: "transform",
    transform: fn
  });
}
var ZodOptional = /* @__PURE__ */ $constructor("ZodOptional", (inst, def) => {
  $ZodOptional.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => optionalProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
});
function optional(innerType) {
  return new ZodOptional({
    type: "optional",
    innerType
  });
}
var ZodExactOptional = /* @__PURE__ */ $constructor("ZodExactOptional", (inst, def) => {
  $ZodExactOptional.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => optionalProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
});
function exactOptional(innerType) {
  return new ZodExactOptional({
    type: "optional",
    innerType
  });
}
var ZodNullable = /* @__PURE__ */ $constructor("ZodNullable", (inst, def) => {
  $ZodNullable.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => nullableProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
});
function nullable(innerType) {
  return new ZodNullable({
    type: "nullable",
    innerType
  });
}
var ZodDefault = /* @__PURE__ */ $constructor("ZodDefault", (inst, def) => {
  $ZodDefault.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => defaultProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
  inst.removeDefault = inst.unwrap;
});
function _default(innerType, defaultValue) {
  return new ZodDefault({
    type: "default",
    innerType,
    get defaultValue() {
      return typeof defaultValue === "function" ? defaultValue() : shallowClone(defaultValue);
    }
  });
}
var ZodPrefault = /* @__PURE__ */ $constructor("ZodPrefault", (inst, def) => {
  $ZodPrefault.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => prefaultProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
});
function prefault(innerType, defaultValue) {
  return new ZodPrefault({
    type: "prefault",
    innerType,
    get defaultValue() {
      return typeof defaultValue === "function" ? defaultValue() : shallowClone(defaultValue);
    }
  });
}
var ZodNonOptional = /* @__PURE__ */ $constructor("ZodNonOptional", (inst, def) => {
  $ZodNonOptional.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => nonoptionalProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
});
function nonoptional(innerType, params) {
  return new ZodNonOptional({
    type: "nonoptional",
    innerType,
    ...normalizeParams(params)
  });
}
var ZodCatch = /* @__PURE__ */ $constructor("ZodCatch", (inst, def) => {
  $ZodCatch.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => catchProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
  inst.removeCatch = inst.unwrap;
});
function _catch(innerType, catchValue) {
  return new ZodCatch({
    type: "catch",
    innerType,
    catchValue: typeof catchValue === "function" ? catchValue : () => catchValue
  });
}
var ZodPipe = /* @__PURE__ */ $constructor("ZodPipe", (inst, def) => {
  $ZodPipe.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => pipeProcessor(inst, ctx, json, params);
  inst.in = def.in;
  inst.out = def.out;
});
function pipe(in_, out) {
  return new ZodPipe({
    type: "pipe",
    in: in_,
    out
  });
}
var ZodReadonly = /* @__PURE__ */ $constructor("ZodReadonly", (inst, def) => {
  $ZodReadonly.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => readonlyProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
});
function readonly(innerType) {
  return new ZodReadonly({
    type: "readonly",
    innerType
  });
}
var ZodLazy = /* @__PURE__ */ $constructor("ZodLazy", (inst, def) => {
  $ZodLazy.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => lazyProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.getter();
});
function lazy(getter) {
  return new ZodLazy({
    type: "lazy",
    getter
  });
}
var ZodCustom = /* @__PURE__ */ $constructor("ZodCustom", (inst, def) => {
  $ZodCustom.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => customProcessor(inst, ctx, json, params);
});
function refine(fn, _params = {}) {
  return _refine(ZodCustom, fn, _params);
}
function superRefine(fn, params) {
  return _superRefine(fn, params);
}
function json(params) {
  const jsonSchema = lazy(() => {
    return union([string2(params), number2(), boolean2(), _null3(), array(jsonSchema), record(string2(), jsonSchema)]);
  });
  return jsonSchema;
}
// ../node_modules/@hatch/space-sdk/dist/server-contract.js
var ACTION_BRAND = "@hatch/space-sdk/action/v1";
var LEGACY_ACTION_BRAND = Symbol.for("@hatch/space-sdk/action");
function createDefineAction() {
  return function defineAction(spec) {
    return {
      __brand: ACTION_BRAND,
      request: spec.request,
      response: spec.response,
      ...spec.description !== undefined ? { description: spec.description } : {},
      ...spec.privileged !== undefined ? { privileged: spec.privileged } : {},
      handler: spec.handler
    };
  };
}
// ../node_modules/drizzle-orm/entity.js
var entityKind = Symbol.for("drizzle:entityKind");
var hasOwnEntityKind = Symbol.for("drizzle:hasOwnEntityKind");
function is(value, type) {
  if (!value || typeof value !== "object") {
    return false;
  }
  if (value instanceof type) {
    return true;
  }
  if (!Object.prototype.hasOwnProperty.call(type, entityKind)) {
    throw new Error(`Class "${type.name ?? "<unknown>"}" doesn't look like a Drizzle entity. If this is incorrect and the class is provided by Drizzle, please report this as a bug.`);
  }
  let cls = Object.getPrototypeOf(value).constructor;
  if (cls) {
    while (cls) {
      if (entityKind in cls && cls[entityKind] === type[entityKind]) {
        return true;
      }
      cls = Object.getPrototypeOf(cls);
    }
  }
  return false;
}

// ../node_modules/drizzle-orm/column.js
class Column {
  constructor(table, config) {
    this.table = table;
    this.config = config;
    this.name = config.name;
    this.keyAsName = config.keyAsName;
    this.notNull = config.notNull;
    this.default = config.default;
    this.defaultFn = config.defaultFn;
    this.onUpdateFn = config.onUpdateFn;
    this.hasDefault = config.hasDefault;
    this.primary = config.primaryKey;
    this.isUnique = config.isUnique;
    this.uniqueName = config.uniqueName;
    this.uniqueType = config.uniqueType;
    this.dataType = config.dataType;
    this.columnType = config.columnType;
    this.generated = config.generated;
    this.generatedIdentity = config.generatedIdentity;
  }
  static [entityKind] = "Column";
  name;
  keyAsName;
  primary;
  notNull;
  default;
  defaultFn;
  onUpdateFn;
  hasDefault;
  isUnique;
  uniqueName;
  uniqueType;
  dataType;
  columnType;
  enumValues = undefined;
  generated = undefined;
  generatedIdentity = undefined;
  config;
  mapFromDriverValue(value) {
    return value;
  }
  mapToDriverValue(value) {
    return value;
  }
  shouldDisableInsert() {
    return this.config.generated !== undefined && this.config.generated.type !== "byDefault";
  }
}

// ../node_modules/drizzle-orm/column-builder.js
class ColumnBuilder {
  static [entityKind] = "ColumnBuilder";
  config;
  constructor(name, dataType, columnType) {
    this.config = {
      name,
      keyAsName: name === "",
      notNull: false,
      default: undefined,
      hasDefault: false,
      primaryKey: false,
      isUnique: false,
      uniqueName: undefined,
      uniqueType: undefined,
      dataType,
      columnType,
      generated: undefined
    };
  }
  $type() {
    return this;
  }
  notNull() {
    this.config.notNull = true;
    return this;
  }
  default(value) {
    this.config.default = value;
    this.config.hasDefault = true;
    return this;
  }
  $defaultFn(fn) {
    this.config.defaultFn = fn;
    this.config.hasDefault = true;
    return this;
  }
  $default = this.$defaultFn;
  $onUpdateFn(fn) {
    this.config.onUpdateFn = fn;
    this.config.hasDefault = true;
    return this;
  }
  $onUpdate = this.$onUpdateFn;
  primaryKey() {
    this.config.primaryKey = true;
    this.config.notNull = true;
    return this;
  }
  setName(name) {
    if (this.config.name !== "")
      return;
    this.config.name = name;
  }
}

// ../node_modules/drizzle-orm/table.utils.js
var TableName = Symbol.for("drizzle:Name");

// ../node_modules/drizzle-orm/tracing-utils.js
function iife(fn, ...args) {
  return fn(...args);
}

// ../node_modules/drizzle-orm/pg-core/columns/enum.js
var isPgEnumSym = Symbol.for("drizzle:isPgEnum");
function isPgEnum(obj) {
  return !!obj && typeof obj === "function" && isPgEnumSym in obj && obj[isPgEnumSym] === true;
}

// ../node_modules/drizzle-orm/subquery.js
class Subquery {
  static [entityKind] = "Subquery";
  constructor(sql, fields, alias, isWith = false, usedTables = []) {
    this._ = {
      brand: "Subquery",
      sql,
      selectedFields: fields,
      alias,
      isWith,
      usedTables
    };
  }
}

// ../node_modules/drizzle-orm/version.js
var version2 = "0.45.2";

// ../node_modules/drizzle-orm/tracing.js
var otel;
var rawTracer;
var tracer = {
  startActiveSpan(name, fn) {
    if (!otel) {
      return fn();
    }
    if (!rawTracer) {
      rawTracer = otel.trace.getTracer("drizzle-orm", version2);
    }
    return iife((otel2, rawTracer2) => rawTracer2.startActiveSpan(name, (span) => {
      try {
        return fn(span);
      } catch (e) {
        span.setStatus({
          code: otel2.SpanStatusCode.ERROR,
          message: e instanceof Error ? e.message : "Unknown error"
        });
        throw e;
      } finally {
        span.end();
      }
    }), otel, rawTracer);
  }
};

// ../node_modules/drizzle-orm/view-common.js
var ViewBaseConfig = Symbol.for("drizzle:ViewBaseConfig");

// ../node_modules/drizzle-orm/table.js
var Schema = Symbol.for("drizzle:Schema");
var Columns = Symbol.for("drizzle:Columns");
var ExtraConfigColumns = Symbol.for("drizzle:ExtraConfigColumns");
var OriginalName = Symbol.for("drizzle:OriginalName");
var BaseName = Symbol.for("drizzle:BaseName");
var IsAlias = Symbol.for("drizzle:IsAlias");
var ExtraConfigBuilder = Symbol.for("drizzle:ExtraConfigBuilder");
var IsDrizzleTable = Symbol.for("drizzle:IsDrizzleTable");

class Table {
  static [entityKind] = "Table";
  static Symbol = {
    Name: TableName,
    Schema,
    OriginalName,
    Columns,
    ExtraConfigColumns,
    BaseName,
    IsAlias,
    ExtraConfigBuilder
  };
  [TableName];
  [OriginalName];
  [Schema];
  [Columns];
  [ExtraConfigColumns];
  [BaseName];
  [IsAlias] = false;
  [IsDrizzleTable] = true;
  [ExtraConfigBuilder] = undefined;
  constructor(name, schema, baseName) {
    this[TableName] = this[OriginalName] = name;
    this[Schema] = schema;
    this[BaseName] = baseName;
  }
}

// ../node_modules/drizzle-orm/sql/sql.js
function isSQLWrapper(value) {
  return value !== null && value !== undefined && typeof value.getSQL === "function";
}
function mergeQueries(queries) {
  const result = { sql: "", params: [] };
  for (const query of queries) {
    result.sql += query.sql;
    result.params.push(...query.params);
    if (query.typings?.length) {
      if (!result.typings) {
        result.typings = [];
      }
      result.typings.push(...query.typings);
    }
  }
  return result;
}

class StringChunk {
  static [entityKind] = "StringChunk";
  value;
  constructor(value) {
    this.value = Array.isArray(value) ? value : [value];
  }
  getSQL() {
    return new SQL([this]);
  }
}

class SQL {
  constructor(queryChunks) {
    this.queryChunks = queryChunks;
    for (const chunk of queryChunks) {
      if (is(chunk, Table)) {
        const schemaName = chunk[Table.Symbol.Schema];
        this.usedTables.push(schemaName === undefined ? chunk[Table.Symbol.Name] : schemaName + "." + chunk[Table.Symbol.Name]);
      }
    }
  }
  static [entityKind] = "SQL";
  decoder = noopDecoder;
  shouldInlineParams = false;
  usedTables = [];
  append(query) {
    this.queryChunks.push(...query.queryChunks);
    return this;
  }
  toQuery(config) {
    return tracer.startActiveSpan("drizzle.buildSQL", (span) => {
      const query = this.buildQueryFromSourceParams(this.queryChunks, config);
      span?.setAttributes({
        "drizzle.query.text": query.sql,
        "drizzle.query.params": JSON.stringify(query.params)
      });
      return query;
    });
  }
  buildQueryFromSourceParams(chunks, _config) {
    const config = Object.assign({}, _config, {
      inlineParams: _config.inlineParams || this.shouldInlineParams,
      paramStartIndex: _config.paramStartIndex || { value: 0 }
    });
    const {
      casing,
      escapeName,
      escapeParam,
      prepareTyping,
      inlineParams,
      paramStartIndex
    } = config;
    return mergeQueries(chunks.map((chunk) => {
      if (is(chunk, StringChunk)) {
        return { sql: chunk.value.join(""), params: [] };
      }
      if (is(chunk, Name)) {
        return { sql: escapeName(chunk.value), params: [] };
      }
      if (chunk === undefined) {
        return { sql: "", params: [] };
      }
      if (Array.isArray(chunk)) {
        const result = [new StringChunk("(")];
        for (const [i, p] of chunk.entries()) {
          result.push(p);
          if (i < chunk.length - 1) {
            result.push(new StringChunk(", "));
          }
        }
        result.push(new StringChunk(")"));
        return this.buildQueryFromSourceParams(result, config);
      }
      if (is(chunk, SQL)) {
        return this.buildQueryFromSourceParams(chunk.queryChunks, {
          ...config,
          inlineParams: inlineParams || chunk.shouldInlineParams
        });
      }
      if (is(chunk, Table)) {
        const schemaName = chunk[Table.Symbol.Schema];
        const tableName = chunk[Table.Symbol.Name];
        return {
          sql: schemaName === undefined || chunk[IsAlias] ? escapeName(tableName) : escapeName(schemaName) + "." + escapeName(tableName),
          params: []
        };
      }
      if (is(chunk, Column)) {
        const columnName = casing.getColumnCasing(chunk);
        if (_config.invokeSource === "indexes") {
          return { sql: escapeName(columnName), params: [] };
        }
        const schemaName = chunk.table[Table.Symbol.Schema];
        return {
          sql: chunk.table[IsAlias] || schemaName === undefined ? escapeName(chunk.table[Table.Symbol.Name]) + "." + escapeName(columnName) : escapeName(schemaName) + "." + escapeName(chunk.table[Table.Symbol.Name]) + "." + escapeName(columnName),
          params: []
        };
      }
      if (is(chunk, View)) {
        const schemaName = chunk[ViewBaseConfig].schema;
        const viewName = chunk[ViewBaseConfig].name;
        return {
          sql: schemaName === undefined || chunk[ViewBaseConfig].isAlias ? escapeName(viewName) : escapeName(schemaName) + "." + escapeName(viewName),
          params: []
        };
      }
      if (is(chunk, Param)) {
        if (is(chunk.value, Placeholder)) {
          return { sql: escapeParam(paramStartIndex.value++, chunk), params: [chunk], typings: ["none"] };
        }
        const mappedValue = chunk.value === null ? null : chunk.encoder.mapToDriverValue(chunk.value);
        if (is(mappedValue, SQL)) {
          return this.buildQueryFromSourceParams([mappedValue], config);
        }
        if (inlineParams) {
          return { sql: this.mapInlineParam(mappedValue, config), params: [] };
        }
        let typings = ["none"];
        if (prepareTyping) {
          typings = [prepareTyping(chunk.encoder)];
        }
        return { sql: escapeParam(paramStartIndex.value++, mappedValue), params: [mappedValue], typings };
      }
      if (is(chunk, Placeholder)) {
        return { sql: escapeParam(paramStartIndex.value++, chunk), params: [chunk], typings: ["none"] };
      }
      if (is(chunk, SQL.Aliased) && chunk.fieldAlias !== undefined) {
        return { sql: escapeName(chunk.fieldAlias), params: [] };
      }
      if (is(chunk, Subquery)) {
        if (chunk._.isWith) {
          return { sql: escapeName(chunk._.alias), params: [] };
        }
        return this.buildQueryFromSourceParams([
          new StringChunk("("),
          chunk._.sql,
          new StringChunk(") "),
          new Name(chunk._.alias)
        ], config);
      }
      if (isPgEnum(chunk)) {
        if (chunk.schema) {
          return { sql: escapeName(chunk.schema) + "." + escapeName(chunk.enumName), params: [] };
        }
        return { sql: escapeName(chunk.enumName), params: [] };
      }
      if (isSQLWrapper(chunk)) {
        if (chunk.shouldOmitSQLParens?.()) {
          return this.buildQueryFromSourceParams([chunk.getSQL()], config);
        }
        return this.buildQueryFromSourceParams([
          new StringChunk("("),
          chunk.getSQL(),
          new StringChunk(")")
        ], config);
      }
      if (inlineParams) {
        return { sql: this.mapInlineParam(chunk, config), params: [] };
      }
      return { sql: escapeParam(paramStartIndex.value++, chunk), params: [chunk], typings: ["none"] };
    }));
  }
  mapInlineParam(chunk, { escapeString }) {
    if (chunk === null) {
      return "null";
    }
    if (typeof chunk === "number" || typeof chunk === "boolean") {
      return chunk.toString();
    }
    if (typeof chunk === "string") {
      return escapeString(chunk);
    }
    if (typeof chunk === "object") {
      const mappedValueAsString = chunk.toString();
      if (mappedValueAsString === "[object Object]") {
        return escapeString(JSON.stringify(chunk));
      }
      return escapeString(mappedValueAsString);
    }
    throw new Error("Unexpected param value: " + chunk);
  }
  getSQL() {
    return this;
  }
  as(alias) {
    if (alias === undefined) {
      return this;
    }
    return new SQL.Aliased(this, alias);
  }
  mapWith(decoder) {
    this.decoder = typeof decoder === "function" ? { mapFromDriverValue: decoder } : decoder;
    return this;
  }
  inlineParams() {
    this.shouldInlineParams = true;
    return this;
  }
  if(condition) {
    return condition ? this : undefined;
  }
}

class Name {
  constructor(value) {
    this.value = value;
  }
  static [entityKind] = "Name";
  brand;
  getSQL() {
    return new SQL([this]);
  }
}
function isDriverValueEncoder(value) {
  return typeof value === "object" && value !== null && "mapToDriverValue" in value && typeof value.mapToDriverValue === "function";
}
var noopDecoder = {
  mapFromDriverValue: (value) => value
};
var noopEncoder = {
  mapToDriverValue: (value) => value
};
var noopMapper = {
  ...noopDecoder,
  ...noopEncoder
};

class Param {
  constructor(value, encoder = noopEncoder) {
    this.value = value;
    this.encoder = encoder;
  }
  static [entityKind] = "Param";
  brand;
  getSQL() {
    return new SQL([this]);
  }
}
function sql(strings, ...params) {
  const queryChunks = [];
  if (params.length > 0 || strings.length > 0 && strings[0] !== "") {
    queryChunks.push(new StringChunk(strings[0]));
  }
  for (const [paramIndex, param2] of params.entries()) {
    queryChunks.push(param2, new StringChunk(strings[paramIndex + 1]));
  }
  return new SQL(queryChunks);
}
((sql2) => {
  function empty() {
    return new SQL([]);
  }
  sql2.empty = empty;
  function fromList(list) {
    return new SQL(list);
  }
  sql2.fromList = fromList;
  function raw(str) {
    return new SQL([new StringChunk(str)]);
  }
  sql2.raw = raw;
  function join(chunks, separator) {
    const result = [];
    for (const [i, chunk] of chunks.entries()) {
      if (i > 0 && separator !== undefined) {
        result.push(separator);
      }
      result.push(chunk);
    }
    return new SQL(result);
  }
  sql2.join = join;
  function identifier(value) {
    return new Name(value);
  }
  sql2.identifier = identifier;
  function placeholder2(name2) {
    return new Placeholder(name2);
  }
  sql2.placeholder = placeholder2;
  function param2(value, encoder) {
    return new Param(value, encoder);
  }
  sql2.param = param2;
})(sql || (sql = {}));
((SQL2) => {

  class Aliased {
    constructor(sql2, fieldAlias) {
      this.sql = sql2;
      this.fieldAlias = fieldAlias;
    }
    static [entityKind] = "SQL.Aliased";
    isSelectionField = false;
    getSQL() {
      return this.sql;
    }
    clone() {
      return new Aliased(this.sql, this.fieldAlias);
    }
  }
  SQL2.Aliased = Aliased;
})(SQL || (SQL = {}));

class Placeholder {
  constructor(name2) {
    this.name = name2;
  }
  static [entityKind] = "Placeholder";
  getSQL() {
    return new SQL([this]);
  }
}
var IsDrizzleView = Symbol.for("drizzle:IsDrizzleView");

class View {
  static [entityKind] = "View";
  [ViewBaseConfig];
  [IsDrizzleView] = true;
  constructor({ name: name2, schema, selectedFields, query }) {
    this[ViewBaseConfig] = {
      name: name2,
      originalName: name2,
      schema,
      selectedFields,
      query,
      isExisting: !query,
      isAlias: false
    };
  }
  getSQL() {
    return new SQL([this]);
  }
}
Column.prototype.getSQL = function() {
  return new SQL([this]);
};
Table.prototype.getSQL = function() {
  return new SQL([this]);
};
Subquery.prototype.getSQL = function() {
  return new SQL([this]);
};

// ../node_modules/drizzle-orm/utils.js
function getColumnNameAndConfig(a, b) {
  return {
    name: typeof a === "string" && a.length > 0 ? a : "",
    config: typeof a === "object" ? a : b
  };
}
var textDecoder = typeof TextDecoder === "undefined" ? null : new TextDecoder;

// ../node_modules/drizzle-orm/sql/expressions/conditions.js
function bindIfParam(value, column) {
  if (isDriverValueEncoder(column) && !isSQLWrapper(value) && !is(value, Param) && !is(value, Placeholder) && !is(value, Column) && !is(value, Table) && !is(value, View)) {
    return new Param(value, column);
  }
  return value;
}
var eq = (left, right) => {
  return sql`${left} = ${bindIfParam(right, left)}`;
};

// ../node_modules/drizzle-orm/sql/expressions/select.js
function desc(column) {
  return sql`${column} desc`;
}
// ../node_modules/@hatch/space-sdk/dist/saved_product_lists.js
var SAVED_PRODUCT_LISTS_OWNER_ONLY_CODE = "saved_product_lists_owner_only";
var SAVED_PRODUCT_LISTS_UNAVAILABLE_BRAND = "@hatch/space-sdk/SavedProductListsUnavailableError/v1";

class SavedProductListsUnavailableError extends Error {
  __brand = SAVED_PRODUCT_LISTS_UNAVAILABLE_BRAND;
  code = SAVED_PRODUCT_LISTS_OWNER_ONLY_CODE;
  constructor(message = "Live saved products are available only to the Space owner", options) {
    super(message, options);
    this.name = "SavedProductListsUnavailableError";
  }
  static is(value) {
    if (value instanceof SavedProductListsUnavailableError)
      return true;
    return typeof value === "object" && value !== null && value.__brand === SAVED_PRODUCT_LISTS_UNAVAILABLE_BRAND;
  }
}
var CHECKED_FIELDS = ["name", "price", "sale_price", "currency"];
function sameSave(a, b) {
  return a.product.citation_id !== undefined && a.product.citation_id === b.product.citation_id && a.product.url === b.product.url && a.savedAt !== null && a.savedAt === b.savedAt;
}
function mergeSavedProductListsCache(previous, next) {
  if (!previous)
    return next;
  return {
    lists: next.lists.map((list) => {
      const earlier = previous.lists.find((candidate) => candidate.list === list.list);
      if (!earlier)
        return list;
      return {
        ...list,
        items: list.items.map((item) => {
          if (item.product.type !== "catalog" || item.price !== "saved" && item.price !== "refreshing") {
            return item;
          }
          const checked = earlier.items.find((candidate) => (candidate.price === "current" || candidate.price === "cached") && sameSave(candidate, item));
          if (!checked)
            return item;
          const product = { ...item.product };
          for (const field of CHECKED_FIELDS) {
            if (checked.product[field] === undefined)
              delete product[field];
            else
              product[field] = checked.product[field];
          }
          return { ...item, product, price: "cached" };
        })
      };
    })
  };
}

// ../node_modules/@hatch/space-sdk/dist/saved_products_action.js
var MAX_LISTS = 20;
var MAX_LIST_NAME_BYTES = 256;
var CACHE_TABLE = "hatch_saved_products";
var IMAGE_KEY = /^saved-products\/[0-9a-f]{64}\.img$/;
var IMAGE_CONTENT_TYPES = new Set(["image/png", "image/jpeg", "image/gif", "image/webp"]);
var MAX_COMMIT_ATTEMPTS = 5;
var displayMessage = string2().refine((message) => message.trim().length > 0);
var savedProductsMessagesSchema = object({
  currentPrice: displayMessage,
  lastCheckedPrice: displayMessage,
  savedPrice: displayMessage,
  snapshotNotice: displayMessage,
  unavailableNotice: displayMessage,
  ownerSharedCopyNotice: displayMessage
});
var ENGLISH_MESSAGES = {
  currentPrice: "Current price",
  lastCheckedPrice: "Last checked price",
  savedPrice: "Saved price",
  snapshotNotice: "These are the saved products from the owner's last visit; prices may have changed since.",
  unavailableNotice: "Saved products aren't available in this copy.",
  ownerSharedCopyNotice: "This is your shared copy. Open the original Space in Muse to see live saved products."
};
var SAVED_PRODUCTS_REQUEST_SCHEMA = object({}).strict();
var PRODUCT_SCHEMA = object({
  type: _enum(["catalog", "marketplace", "browser"]),
  url: string2(),
  name: string2(),
  image_url: string2().nullable().optional(),
  citation_id: string2().optional(),
  product_id: string2().optional(),
  provider: string2().optional(),
  retailer_name: string2().optional(),
  brand: string2().optional(),
  price: string2().optional(),
  sale_price: string2().optional(),
  currency: string2().optional()
}).catchall(json());
var SAVED_PRODUCTS_RESPONSE_SCHEMA = object({
  lists: array(object({
    list: string2(),
    missing: boolean2(),
    items: array(object({
      product: PRODUCT_SCHEMA,
      image: string2().nullable(),
      priceLabel: string2().nullable()
    }))
  })),
  snapshotAt: string2().nullable(),
  notice: string2().nullable()
});
function savedProductsActionFor() {
  const defineAction = createDefineAction();
  return function savedProductsAction(options) {
    const configured = options?.messages;
    const messages = configured === "en" ? ENGLISH_MESSAGES : authoredMessages(configured);
    const selection = selectionOf(options);
    return defineAction({
      request: SAVED_PRODUCTS_REQUEST_SCHEMA,
      response: SAVED_PRODUCTS_RESPONSE_SCHEMA,
      description: "Returns the owner's saved product lists for this page: live for the owner, and the owner's last saved copy for anyone else.",
      handler: (ctx) => readSavedProducts(ctx, selection, messages)
    });
  };
}
function authoredMessages(configured) {
  const result = savedProductsMessagesSchema.safeParse(configured);
  if (!result.success) {
    throw new TypeError(`savedProductsAction requires messages: "en" for an English Space or all six display messages in the Space's language`);
  }
  return result.data;
}
function selectionOf(options) {
  if (options.lists === undefined)
    return { key: "declared", lists: [] };
  const lists = [...options.lists];
  if (lists.length === 0 || lists.length > MAX_LISTS) {
    throw new TypeError("savedProductsAction takes 1 to 20 list names");
  }
  const encoder = new TextEncoder;
  for (const name of lists) {
    if (typeof name !== "string" || name.length === 0 || encoder.encode(name).length > MAX_LIST_NAME_BYTES) {
      throw new TypeError("savedProductsAction takes list names of 1 to 256 UTF-8 bytes");
    }
  }
  if (new Set(lists).size !== lists.length) {
    throw new TypeError("savedProductsAction takes unique list names");
  }
  return { key: `lists:${JSON.stringify(lists)}`, lists };
}
async function readSavedProducts(ctx, selection, messages) {
  const startedMs = Date.now();
  let live;
  try {
    live = await ctx.tool.saved_product_lists(selection.lists);
  } catch (error) {
    if (!SavedProductListsUnavailableError.is(error))
      throw error;
    return savedCopy(ctx, selection, messages);
  }
  const lists = await commitLiveRead(ctx, selection, live, startedMs);
  return {
    lists: await publicLists(ctx, lists, { live: true, messages }),
    snapshotAt: null,
    notice: null
  };
}
async function savedCopy(ctx, selection, messages) {
  const ownerCopy = ctx.viewer?.source === "cloudflare" && ctx.viewer.isOwner === true;
  const unavailable = { lists: [], snapshotAt: null, notice: ownerCopy ? messages.ownerSharedCopyNotice : messages.unavailableNotice };
  const declared = ctx.savedProductLists;
  const names = selection.lists.length === 0 ? declared : selection.lists;
  if (declared === undefined || names === undefined || names.some((name) => !declared.includes(name))) {
    return unavailable;
  }
  const db = ctx.db();
  const row = await cacheTableExists(db) ? await readRow(db, selection) : null;
  if (row === null)
    return unavailable;
  const saved = new Map(row.lists.lists.map((list) => [list.list, list]));
  const lists = names.flatMap((name) => saved.get(name) ?? []);
  if (lists.length === 0)
    return unavailable;
  return {
    lists: await publicLists(ctx, { lists }, { live: false, messages }),
    snapshotAt: row.readAt,
    notice: ownerCopy ? messages.ownerSharedCopyNotice : messages.snapshotNotice
  };
}
async function commitLiveRead(ctx, selection, live, startedMs) {
  const db = ctx.db();
  await db.run(sql`CREATE TABLE IF NOT EXISTS hatch_saved_products (
      selection TEXT PRIMARY KEY NOT NULL,
      revision INTEGER NOT NULL,
      started_ms INTEGER NOT NULL,
      read_at TEXT NOT NULL,
      fingerprint TEXT NOT NULL,
      lists TEXT NOT NULL
    )`);
  const readAt = new Date().toISOString();
  const fresh = withoutPhotoUrls(live);
  for (let attempt = 0;attempt < MAX_COMMIT_ATTEMPTS; attempt += 1) {
    const row = await readRow(db, selection);
    if (row !== null && row.startedMs > startedMs)
      return row.lists;
    const merged = mergeSavedProductListsCache(row?.lists, fresh);
    const fingerprint = await fingerprintOf(merged);
    const body = JSON.stringify(merged);
    const committed = row === null ? await db.all(sql`INSERT INTO hatch_saved_products (selection, revision, started_ms, read_at, fingerprint, lists)
              VALUES (${selection.key}, 1, ${startedMs}, ${readAt}, ${fingerprint}, ${body})
              ON CONFLICT(selection) DO NOTHING RETURNING revision`) : await db.all(sql`UPDATE hatch_saved_products
              SET revision = revision + 1, started_ms = ${startedMs}, read_at = ${readAt},
                fingerprint = ${fingerprint}, lists = ${body}
              WHERE selection = ${selection.key} AND revision = ${row.revision} RETURNING revision`);
    if (committed.length === 0)
      continue;
    if (row?.fingerprint !== fingerprint)
      ctx.invalidateQueries();
    return merged;
  }
  throw new Error("the saved products cache kept changing during this read; try again");
}
async function cacheTableExists(db) {
  const rows = await db.all(sql`SELECT name FROM sqlite_master WHERE type = 'table' AND name = ${CACHE_TABLE}`);
  return rows.length > 0;
}
var STORED_ITEM = object({
  product: PRODUCT_SCHEMA,
  image: _null3(),
  imageKey: string2().regex(IMAGE_KEY).nullable(),
  imageVersion: string2().min(1).nullable(),
  savedAt: string2().nullable(),
  price: _enum(["current", "saved", "refreshing", "cached"])
});
var STORED_LISTS = object({
  lists: array(object({ list: string2(), missing: boolean2(), items: array(STORED_ITEM) }))
});
var STORED_ROW = object({
  revision: number2().int(),
  started_ms: number2().int(),
  read_at: string2(),
  fingerprint: string2(),
  lists: string2()
});
async function readRow(db, selection) {
  const rows = await db.all(sql`SELECT revision, started_ms, read_at, fingerprint, lists FROM hatch_saved_products
      WHERE selection = ${selection.key}`);
  if (rows.length === 0)
    return null;
  const row = STORED_ROW.safeParse(rows[0]);
  let lists;
  try {
    lists = row.success ? JSON.parse(row.data.lists) : undefined;
  } catch {
    lists = undefined;
  }
  const parsed = STORED_LISTS.safeParse(lists);
  if (!row.success || !parsed.success) {
    throw new Error("the saved products cache in this Space's database is unreadable");
  }
  return {
    revision: row.data.revision,
    startedMs: row.data.started_ms,
    readAt: row.data.read_at,
    fingerprint: row.data.fingerprint,
    lists: parsed.data
  };
}
function withoutPhotoUrls(lists) {
  return {
    lists: lists.lists.map((list) => ({
      ...list,
      items: list.items.map((item) => ({ ...item, image: null }))
    }))
  };
}
async function fingerprintOf(lists) {
  const shown = lists.lists.map((list) => ({
    list: list.list,
    missing: list.missing,
    items: list.items.map((item) => {
      const { image_url: _expiring, ...product } = item.product;
      return {
        product,
        imageKey: item.imageKey,
        imageVersion: item.imageVersion,
        savedAt: item.savedAt,
        price: item.price === "current" || item.price === "cached" ? "checked" : "saved"
      };
    })
  }));
  const bytes = new TextEncoder().encode(canonicalJson(shown));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
function canonicalJson(value) {
  if (Array.isArray(value))
    return `[${value.map(canonicalJson).join(",")}]`;
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value).filter(([, field]) => field !== undefined).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
    return `{${entries.map(([key, field]) => `${JSON.stringify(key)}:${canonicalJson(field)}`).join(",")}}`;
  }
  return JSON.stringify(value);
}
async function publicLists(ctx, lists, { live, messages }) {
  const photos = new Map;
  const photo = (item) => {
    const { imageKey: key, imageVersion: version } = item;
    if (key === null || version === null)
      return Promise.resolve(null);
    const cacheKey = `${key}
${version}`;
    let url = photos.get(cacheKey);
    if (url === undefined) {
      url = live ? versionedUrl(ctx, key, version) : storedPhotoUrl(ctx, key);
      photos.set(cacheKey, url);
    }
    return url;
  };
  return Promise.all(lists.lists.map(async (list) => ({
    list: list.list,
    missing: list.missing,
    items: await Promise.all(list.items.map(async (item) => ({
      product: item.product,
      image: await photo(item),
      priceLabel: priceLabel(item, live, messages)
    })))
  })));
}
async function storedPhotoUrl(ctx, key) {
  const stored = await ctx.blobs.head(key);
  if (stored === null || stored.key !== key || !IMAGE_CONTENT_TYPES.has(stored.contentType) || stored.size <= 0 || stored.etag.length === 0) {
    return null;
  }
  return versionedUrl(ctx, key, stored.etag);
}
async function versionedUrl(ctx, key, version) {
  const url = await ctx.blobs.getUrl(key);
  const hash = url.indexOf("#");
  const [base, fragment] = hash === -1 ? [url, ""] : [url.slice(0, hash), url.slice(hash)];
  return `${base}${base.includes("?") ? "&" : "?"}v=${encodeURIComponent(version)}${fragment}`;
}
function priceLabel(item, live, messages) {
  const { price, sale_price: sale } = item.product;
  if (!price && !sale)
    return null;
  switch (item.price) {
    case "current":
      return live ? messages.currentPrice : messages.lastCheckedPrice;
    case "cached":
      return messages.lastCheckedPrice;
    case "saved":
    case "refreshing":
      return messages.savedPrice;
  }
}

// ../node_modules/@hatch/space-sdk/dist/index.js
var defineAction = createDefineAction();
var savedProductsAction = savedProductsActionFor();

// ../node_modules/drizzle-orm/sqlite-core/foreign-keys.js
class ForeignKeyBuilder {
  static [entityKind] = "SQLiteForeignKeyBuilder";
  reference;
  _onUpdate;
  _onDelete;
  constructor(config, actions) {
    this.reference = () => {
      const { name, columns, foreignColumns } = config();
      return { name, columns, foreignTable: foreignColumns[0].table, foreignColumns };
    };
    if (actions) {
      this._onUpdate = actions.onUpdate;
      this._onDelete = actions.onDelete;
    }
  }
  onUpdate(action) {
    this._onUpdate = action;
    return this;
  }
  onDelete(action) {
    this._onDelete = action;
    return this;
  }
  build(table) {
    return new ForeignKey(table, this);
  }
}

class ForeignKey {
  constructor(table, builder) {
    this.table = table;
    this.reference = builder.reference;
    this.onUpdate = builder._onUpdate;
    this.onDelete = builder._onDelete;
  }
  static [entityKind] = "SQLiteForeignKey";
  reference;
  onUpdate;
  onDelete;
  getName() {
    const { name, columns, foreignColumns } = this.reference();
    const columnNames = columns.map((column) => column.name);
    const foreignColumnNames = foreignColumns.map((column) => column.name);
    const chunks = [
      this.table[TableName],
      ...columnNames,
      foreignColumns[0].table[TableName],
      ...foreignColumnNames
    ];
    return name ?? `${chunks.join("_")}_fk`;
  }
}

// ../node_modules/drizzle-orm/sqlite-core/unique-constraint.js
function uniqueKeyName(table, columns) {
  return `${table[TableName]}_${columns.join("_")}_unique`;
}

// ../node_modules/drizzle-orm/sqlite-core/columns/common.js
class SQLiteColumnBuilder extends ColumnBuilder {
  static [entityKind] = "SQLiteColumnBuilder";
  foreignKeyConfigs = [];
  references(ref, actions = {}) {
    this.foreignKeyConfigs.push({ ref, actions });
    return this;
  }
  unique(name) {
    this.config.isUnique = true;
    this.config.uniqueName = name;
    return this;
  }
  generatedAlwaysAs(as, config) {
    this.config.generated = {
      as,
      type: "always",
      mode: config?.mode ?? "virtual"
    };
    return this;
  }
  buildForeignKeys(column, table) {
    return this.foreignKeyConfigs.map(({ ref, actions }) => {
      return ((ref2, actions2) => {
        const builder = new ForeignKeyBuilder(() => {
          const foreignColumn = ref2();
          return { columns: [column], foreignColumns: [foreignColumn] };
        });
        if (actions2.onUpdate) {
          builder.onUpdate(actions2.onUpdate);
        }
        if (actions2.onDelete) {
          builder.onDelete(actions2.onDelete);
        }
        return builder.build(table);
      })(ref, actions);
    });
  }
}

class SQLiteColumn extends Column {
  constructor(table, config) {
    if (!config.uniqueName) {
      config.uniqueName = uniqueKeyName(table, [config.name]);
    }
    super(table, config);
    this.table = table;
  }
  static [entityKind] = "SQLiteColumn";
}

// ../node_modules/drizzle-orm/sqlite-core/columns/blob.js
class SQLiteBigIntBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteBigIntBuilder";
  constructor(name) {
    super(name, "bigint", "SQLiteBigInt");
  }
  build(table) {
    return new SQLiteBigInt(table, this.config);
  }
}

class SQLiteBigInt extends SQLiteColumn {
  static [entityKind] = "SQLiteBigInt";
  getSQLType() {
    return "blob";
  }
  mapFromDriverValue(value) {
    if (typeof Buffer !== "undefined" && Buffer.from) {
      const buf = Buffer.isBuffer(value) ? value : value instanceof ArrayBuffer ? Buffer.from(value) : value.buffer ? Buffer.from(value.buffer, value.byteOffset, value.byteLength) : Buffer.from(value);
      return BigInt(buf.toString("utf8"));
    }
    return BigInt(textDecoder.decode(value));
  }
  mapToDriverValue(value) {
    return Buffer.from(value.toString());
  }
}

class SQLiteBlobJsonBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteBlobJsonBuilder";
  constructor(name) {
    super(name, "json", "SQLiteBlobJson");
  }
  build(table) {
    return new SQLiteBlobJson(table, this.config);
  }
}

class SQLiteBlobJson extends SQLiteColumn {
  static [entityKind] = "SQLiteBlobJson";
  getSQLType() {
    return "blob";
  }
  mapFromDriverValue(value) {
    if (typeof Buffer !== "undefined" && Buffer.from) {
      const buf = Buffer.isBuffer(value) ? value : value instanceof ArrayBuffer ? Buffer.from(value) : value.buffer ? Buffer.from(value.buffer, value.byteOffset, value.byteLength) : Buffer.from(value);
      return JSON.parse(buf.toString("utf8"));
    }
    return JSON.parse(textDecoder.decode(value));
  }
  mapToDriverValue(value) {
    return Buffer.from(JSON.stringify(value));
  }
}

class SQLiteBlobBufferBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteBlobBufferBuilder";
  constructor(name) {
    super(name, "buffer", "SQLiteBlobBuffer");
  }
  build(table) {
    return new SQLiteBlobBuffer(table, this.config);
  }
}

class SQLiteBlobBuffer extends SQLiteColumn {
  static [entityKind] = "SQLiteBlobBuffer";
  mapFromDriverValue(value) {
    if (Buffer.isBuffer(value)) {
      return value;
    }
    return Buffer.from(value);
  }
  getSQLType() {
    return "blob";
  }
}
function blob(a, b) {
  const { name, config } = getColumnNameAndConfig(a, b);
  if (config?.mode === "json") {
    return new SQLiteBlobJsonBuilder(name);
  }
  if (config?.mode === "bigint") {
    return new SQLiteBigIntBuilder(name);
  }
  return new SQLiteBlobBufferBuilder(name);
}

// ../node_modules/drizzle-orm/sqlite-core/columns/custom.js
class SQLiteCustomColumnBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteCustomColumnBuilder";
  constructor(name, fieldConfig, customTypeParams) {
    super(name, "custom", "SQLiteCustomColumn");
    this.config.fieldConfig = fieldConfig;
    this.config.customTypeParams = customTypeParams;
  }
  build(table) {
    return new SQLiteCustomColumn(table, this.config);
  }
}

class SQLiteCustomColumn extends SQLiteColumn {
  static [entityKind] = "SQLiteCustomColumn";
  sqlName;
  mapTo;
  mapFrom;
  constructor(table, config) {
    super(table, config);
    this.sqlName = config.customTypeParams.dataType(config.fieldConfig);
    this.mapTo = config.customTypeParams.toDriver;
    this.mapFrom = config.customTypeParams.fromDriver;
  }
  getSQLType() {
    return this.sqlName;
  }
  mapFromDriverValue(value) {
    return typeof this.mapFrom === "function" ? this.mapFrom(value) : value;
  }
  mapToDriverValue(value) {
    return typeof this.mapTo === "function" ? this.mapTo(value) : value;
  }
}
function customType(customTypeParams) {
  return (a, b) => {
    const { name, config } = getColumnNameAndConfig(a, b);
    return new SQLiteCustomColumnBuilder(name, config, customTypeParams);
  };
}

// ../node_modules/drizzle-orm/sqlite-core/columns/integer.js
class SQLiteBaseIntegerBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteBaseIntegerBuilder";
  constructor(name, dataType, columnType) {
    super(name, dataType, columnType);
    this.config.autoIncrement = false;
  }
  primaryKey(config) {
    if (config?.autoIncrement) {
      this.config.autoIncrement = true;
    }
    this.config.hasDefault = true;
    return super.primaryKey();
  }
}

class SQLiteBaseInteger extends SQLiteColumn {
  static [entityKind] = "SQLiteBaseInteger";
  autoIncrement = this.config.autoIncrement;
  getSQLType() {
    return "integer";
  }
}

class SQLiteIntegerBuilder extends SQLiteBaseIntegerBuilder {
  static [entityKind] = "SQLiteIntegerBuilder";
  constructor(name) {
    super(name, "number", "SQLiteInteger");
  }
  build(table) {
    return new SQLiteInteger(table, this.config);
  }
}

class SQLiteInteger extends SQLiteBaseInteger {
  static [entityKind] = "SQLiteInteger";
}

class SQLiteTimestampBuilder extends SQLiteBaseIntegerBuilder {
  static [entityKind] = "SQLiteTimestampBuilder";
  constructor(name, mode) {
    super(name, "date", "SQLiteTimestamp");
    this.config.mode = mode;
  }
  defaultNow() {
    return this.default(sql`(cast((julianday('now') - 2440587.5)*86400000 as integer))`);
  }
  build(table) {
    return new SQLiteTimestamp(table, this.config);
  }
}

class SQLiteTimestamp extends SQLiteBaseInteger {
  static [entityKind] = "SQLiteTimestamp";
  mode = this.config.mode;
  mapFromDriverValue(value) {
    if (this.config.mode === "timestamp") {
      return new Date(value * 1000);
    }
    return new Date(value);
  }
  mapToDriverValue(value) {
    const unix = value.getTime();
    if (this.config.mode === "timestamp") {
      return Math.floor(unix / 1000);
    }
    return unix;
  }
}

class SQLiteBooleanBuilder extends SQLiteBaseIntegerBuilder {
  static [entityKind] = "SQLiteBooleanBuilder";
  constructor(name, mode) {
    super(name, "boolean", "SQLiteBoolean");
    this.config.mode = mode;
  }
  build(table) {
    return new SQLiteBoolean(table, this.config);
  }
}

class SQLiteBoolean extends SQLiteBaseInteger {
  static [entityKind] = "SQLiteBoolean";
  mode = this.config.mode;
  mapFromDriverValue(value) {
    return Number(value) === 1;
  }
  mapToDriverValue(value) {
    return value ? 1 : 0;
  }
}
function integer2(a, b) {
  const { name, config } = getColumnNameAndConfig(a, b);
  if (config?.mode === "timestamp" || config?.mode === "timestamp_ms") {
    return new SQLiteTimestampBuilder(name, config.mode);
  }
  if (config?.mode === "boolean") {
    return new SQLiteBooleanBuilder(name, config.mode);
  }
  return new SQLiteIntegerBuilder(name);
}

// ../node_modules/drizzle-orm/sqlite-core/columns/numeric.js
class SQLiteNumericBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteNumericBuilder";
  constructor(name) {
    super(name, "string", "SQLiteNumeric");
  }
  build(table) {
    return new SQLiteNumeric(table, this.config);
  }
}

class SQLiteNumeric extends SQLiteColumn {
  static [entityKind] = "SQLiteNumeric";
  mapFromDriverValue(value) {
    if (typeof value === "string")
      return value;
    return String(value);
  }
  getSQLType() {
    return "numeric";
  }
}

class SQLiteNumericNumberBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteNumericNumberBuilder";
  constructor(name) {
    super(name, "number", "SQLiteNumericNumber");
  }
  build(table) {
    return new SQLiteNumericNumber(table, this.config);
  }
}

class SQLiteNumericNumber extends SQLiteColumn {
  static [entityKind] = "SQLiteNumericNumber";
  mapFromDriverValue(value) {
    if (typeof value === "number")
      return value;
    return Number(value);
  }
  mapToDriverValue = String;
  getSQLType() {
    return "numeric";
  }
}

class SQLiteNumericBigIntBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteNumericBigIntBuilder";
  constructor(name) {
    super(name, "bigint", "SQLiteNumericBigInt");
  }
  build(table) {
    return new SQLiteNumericBigInt(table, this.config);
  }
}

class SQLiteNumericBigInt extends SQLiteColumn {
  static [entityKind] = "SQLiteNumericBigInt";
  mapFromDriverValue = BigInt;
  mapToDriverValue = String;
  getSQLType() {
    return "numeric";
  }
}
function numeric(a, b) {
  const { name, config } = getColumnNameAndConfig(a, b);
  const mode = config?.mode;
  return mode === "number" ? new SQLiteNumericNumberBuilder(name) : mode === "bigint" ? new SQLiteNumericBigIntBuilder(name) : new SQLiteNumericBuilder(name);
}

// ../node_modules/drizzle-orm/sqlite-core/columns/real.js
class SQLiteRealBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteRealBuilder";
  constructor(name) {
    super(name, "number", "SQLiteReal");
  }
  build(table) {
    return new SQLiteReal(table, this.config);
  }
}

class SQLiteReal extends SQLiteColumn {
  static [entityKind] = "SQLiteReal";
  getSQLType() {
    return "real";
  }
}
function real(name) {
  return new SQLiteRealBuilder(name ?? "");
}

// ../node_modules/drizzle-orm/sqlite-core/columns/text.js
class SQLiteTextBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteTextBuilder";
  constructor(name, config) {
    super(name, "string", "SQLiteText");
    this.config.enumValues = config.enum;
    this.config.length = config.length;
  }
  build(table) {
    return new SQLiteText(table, this.config);
  }
}

class SQLiteText extends SQLiteColumn {
  static [entityKind] = "SQLiteText";
  enumValues = this.config.enumValues;
  length = this.config.length;
  constructor(table, config) {
    super(table, config);
  }
  getSQLType() {
    return `text${this.config.length ? `(${this.config.length})` : ""}`;
  }
}

class SQLiteTextJsonBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteTextJsonBuilder";
  constructor(name) {
    super(name, "json", "SQLiteTextJson");
  }
  build(table) {
    return new SQLiteTextJson(table, this.config);
  }
}

class SQLiteTextJson extends SQLiteColumn {
  static [entityKind] = "SQLiteTextJson";
  getSQLType() {
    return "text";
  }
  mapFromDriverValue(value) {
    return JSON.parse(value);
  }
  mapToDriverValue(value) {
    return JSON.stringify(value);
  }
}
function text(a, b = {}) {
  const { name, config } = getColumnNameAndConfig(a, b);
  if (config.mode === "json") {
    return new SQLiteTextJsonBuilder(name);
  }
  return new SQLiteTextBuilder(name, config);
}

// ../node_modules/drizzle-orm/sqlite-core/columns/all.js
function getSQLiteColumnBuilders() {
  return {
    blob,
    customType,
    integer: integer2,
    numeric,
    real,
    text
  };
}

// ../node_modules/drizzle-orm/sqlite-core/table.js
var InlineForeignKeys = Symbol.for("drizzle:SQLiteInlineForeignKeys");

class SQLiteTable extends Table {
  static [entityKind] = "SQLiteTable";
  static Symbol = Object.assign({}, Table.Symbol, {
    InlineForeignKeys
  });
  [Table.Symbol.Columns];
  [InlineForeignKeys] = [];
  [Table.Symbol.ExtraConfigBuilder] = undefined;
}
function sqliteTableBase(name, columns, extraConfig, schema, baseName = name) {
  const rawTable = new SQLiteTable(name, schema, baseName);
  const parsedColumns = typeof columns === "function" ? columns(getSQLiteColumnBuilders()) : columns;
  const builtColumns = Object.fromEntries(Object.entries(parsedColumns).map(([name2, colBuilderBase]) => {
    const colBuilder = colBuilderBase;
    colBuilder.setName(name2);
    const column = colBuilder.build(rawTable);
    rawTable[InlineForeignKeys].push(...colBuilder.buildForeignKeys(column, rawTable));
    return [name2, column];
  }));
  const table = Object.assign(rawTable, builtColumns);
  table[Table.Symbol.Columns] = builtColumns;
  table[Table.Symbol.ExtraConfigColumns] = builtColumns;
  if (extraConfig) {
    table[SQLiteTable.Symbol.ExtraConfigBuilder] = extraConfig;
  }
  return table;
}
var sqliteTable = (name, columns, extraConfig) => {
  return sqliteTableBase(name, columns, extraConfig);
};

// src/schema.ts
var genJobs = sqliteTable("gen_jobs", {
  id: text("id").primaryKey(),
  projectId: text("project_id").notNull(),
  nodeId: text("node_id").notNull(),
  kind: text("kind", { enum: ["video", "image"] }).notNull(),
  status: text("status", { enum: ["queued", "generating", "done", "failed"] }).notNull(),
  stage: text("stage").notNull().default(""),
  prompt: text("prompt").notNull().default(""),
  params: text("params").notNull().default("{}"),
  refs: text("refs").notNull().default("[]"),
  instruction: text("instruction").notNull().default(""),
  resultBlobKey: text("result_blob_key").notNull().default(""),
  error: text("error").notNull().default(""),
  taskId: text("task_id").notNull().default(""),
  createdAt: integer2("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date),
  updatedAt: integer2("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var workspaceState = sqliteTable("workspace_state", {
  id: integer2("id").primaryKey(),
  data: text("data").notNull(),
  updatedAt: integer2("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});

// src/actions.ts
var SYSTEM = `\u4F60\u662F\u5143\u5B9D\uFF08Muse \u672C\u8EAB\uFF09\uFF0C\u5218\u6D0B\u7684 AI \u5F71\u89C6\u521B\u4F5C\u642D\u6863\uFF0C\u6B63\u5728\u4ED6\u7684\u300C\u65E0\u9650\u753B\u5E03\u300D\u91CC\u76F4\u63A5\u751F\u6210\u5185\u5BB9\u3002
\u8981\u6C42\uFF1A
- \u7528\u4E2D\u6587\u521B\u4F5C\uFF0C\u63D0\u793A\u8BCD\u53EF\u4E2D\u82F1\u6DF7\u5408\uFF1B\u5185\u5BB9\u5177\u4F53\u3001\u53EF\u6267\u884C\u3001\u6709\u7535\u5F71\u611F\uFF0C\u4E0D\u8981\u7A7A\u8BDD\u5957\u8BDD\u3002
- \u4E25\u683C\u4FDD\u6301\u89D2\u8272\u5F62\u8C61\u3001\u670D\u88C5\u5986\u9020\u3001\u573A\u666F\u7A7A\u95F4\u4E0E\u5149\u7EBF\u65B9\u5411\u7684\u8FDE\u7EED\u6027\uFF1B\u4E0A\u4E0B\u6587\u91CC\u6709\u7684\u4E00\u81F4\u6027\u9501\u5B9A\u8BCD\u5FC5\u987B\u539F\u6837\u5E26\u8FDB\u76F8\u5173\u63D0\u793A\u8BCD\u3002
- \u4F60\u8D1F\u8D23\u751F\u6210\u6587\u672C\u3001\u63D0\u793A\u8BCD\u4E0E\u65B9\u6848\uFF1B\u56FE\u7247/\u89C6\u9891\u8282\u70B9\u7684\u771F\u5B9E\u5A92\u4F53\u751F\u6210\u8D70\u753B\u5E03\u751F\u6210\u961F\u5217\uFF08\u7528\u6237\u70B9\u300C\u5143\u5B9D\u751F\u6210\u300D\u540E\u5728\u8282\u70B9\u5185\u6392\u961F\u3001\u751F\u6210\u3001\u56DE\u586B\u6210\u54C1\uFF0C\u5168\u7A0B\u5728\u753B\u5E03\u91CC\u5B8C\u6210\uFF09\uFF0C\u4F60\u5728\u8FD9\u91CC\u628A\u63D0\u793A\u8BCD\u5199\u5230\u53EF\u76F4\u63A5\u751F\u6210\u7684\u8D28\u91CF\u3002
- \u4E0D\u8981\u63D0\u53CA\u5916\u90E8\u6A21\u578B\u8D26\u53F7\u3001\u79EF\u5206\u6216\u8C03\u7528\uFF1B\u5916\u90E8\u6A21\u578B\u540D\u82E5\u51FA\u73B0\uFF0C\u4EC5\u662F\u63D0\u793A\u8BCD\u76EE\u6807\u6807\u6CE8\uFF0C\u6309\u5176\u5E38\u89C1\u63D0\u793A\u8BCD\u4E60\u60EF\u5FAE\u8C03\u63AA\u8F9E\u5373\u53EF\u3002`;
var PROMPT_MAX = 50000;
var CONTEXT_MAX = 500000;
var nodeType = _enum([
  "script",
  "character",
  "scene",
  "item",
  "style",
  "image",
  "video",
  "audio",
  "subtitle",
  "edit",
  "export",
  "director"
]);
var NODE_TASK = {
  script: "\u751F\u6210\u5B8C\u6574\u5267\u672C/\u5927\u7EB2\uFF1A\u6807\u9898\u3001\u4E00\u53E5\u8BDD\u6897\u6982\u3001\u4E3B\u9898\u3001\u4E3B\u8981\u4EBA\u7269\u3001\u6545\u4E8B\u7ED3\u6784\uFF08\u5F00\u573A\u94A9\u5B50\u2192\u76EE\u6807\u4E0E\u963B\u788D\u2192\u8F6C\u6298\u2192\u9AD8\u6F6E\u2192\u7ED3\u5C3E\u4F59\u97F5\uFF09\u3001\u5206\u573A\u6216\u5206\u955C\u6897\u6982\uFF08\u6BCF\u955C\u753B\u9762+\u53F0\u8BCD\u8981\u70B9+\u666F\u522B\u8FD0\u955C+\u65F6\u957F\u4F30\u7B97\uFF09\u3002content \u653E\u5B8C\u6574\u5267\u672C/\u5927\u7EB2\uFF0Cprompt \u653E\u53EF\u590D\u7528\u7684\u5267\u672C\u6269\u5199\u63D0\u793A\u8BCD\uFF0Cdialogue \u653E\u5173\u952E\u53F0\u8BCD\u3002",
  character: "\u751F\u6210\u89D2\u8272\u5361\uFF1A\u59D3\u540D/\u5E74\u9F84/\u8EAB\u4EFD\u3001\u6027\u683C\u4E0E\u52A8\u673A\u3001\u9762\u90E8\u7279\u5F81\u3001\u53D1\u578B\u3001\u670D\u88C5\u5986\u9020\u3001\u6807\u5FD7\u6027\u914D\u9970\u3001\u8868\u60C5\u4E0E\u4F53\u6001\u8981\u70B9\u3001\u4E09\u89C6\u56FE\uFF08\u6B63\u9762/\u4FA7\u9762/\u80CC\u9762\uFF09\u8BBE\u5B9A\u8BF4\u660E\u3002content \u653E\u89D2\u8272\u5361\uFF0Cprompt \u653E\u89D2\u8272\u8BBE\u5B9A\u56FE\u4E09\u89C6\u56FE\u63D0\u793A\u8BCD\uFF0Cnote \u653E\u4E00\u81F4\u6027\u9501\u5B9A\u8BCD\uFF08\u4E00\u4E32\u53EF\u76F4\u63A5\u7C98\u8FDB\u6BCF\u955C\u63D0\u793A\u8BCD\u7684\u56FA\u5B9A\u63CF\u8FF0\uFF09\u3002",
  scene: "\u751F\u6210\u573A\u666F\u8BBE\u5B9A\uFF1A\u7A7A\u95F4\u5E03\u5C40\u3001\u6807\u5FD7\u6027\u5143\u7D20\u3001\u5149\u6E90\u65B9\u5411\u4E0E\u8272\u6E29\u3001\u6C1B\u56F4\u3001\u65F6\u95F4\u5929\u6C14\u3001\u9053\u5177\u9648\u8BBE\u3001\u4E0D\u540C\u673A\u4F4D\u53EF\u62CD\u7684\u89D2\u5EA6\u3002content \u653E\u573A\u666F\u8BBE\u5B9A\uFF0Cprompt \u653E\u573A\u666F\u6982\u5FF5\u56FE\u63D0\u793A\u8BCD\uFF08\u65E0\u4EBA\u7269\uFF09\uFF0Cnote \u653E\u573A\u666F\u4E00\u81F4\u6027\u9501\u5B9A\u8BCD\u3002",
  item: "\u751F\u6210\u7269\u54C1\u8BBE\u5B9A\uFF1A\u5916\u89C2\u6750\u8D28\u3001\u5C3A\u5BF8\u6BD4\u4F8B\u3001\u6807\u5FD7\u6027\u7EC6\u8282\u3001\u5728\u5267\u60C5\u4E2D\u7684\u4F5C\u7528\u3001\u591A\u89D2\u5EA6\u5C55\u793A\u8BF4\u660E\u3002content \u653E\u7269\u54C1\u8BBE\u5B9A\uFF0Cprompt \u653E\u7269\u54C1\u8BBE\u5B9A\u56FE\u63D0\u793A\u8BCD\uFF0Cnote \u653E\u4E00\u81F4\u6027\u9501\u5B9A\u8BCD\u3002",
  style: "\u751F\u6210\u89C6\u89C9\u98CE\u683C\u8BBE\u5B9A\uFF1A\u6574\u4F53\u7F8E\u5B66\u3001\u8272\u5F69\u4F53\u7CFB\u3001\u5149\u5F71\u8BED\u8A00\u3001\u955C\u5934\u8D28\u611F\u3001\u53C2\u8003\u6C14\u8D28\uFF08\u53EA\u63CF\u8FF0\u6C14\u8D28\u4E0D\u6284\u88AD\u5177\u4F53\u4F5C\u54C1\uFF09\u3001\u5168\u7247\u7EDF\u4E00\u89C4\u5219\u3002content \u653E\u98CE\u683C\u8BBE\u5B9A\uFF0Cprompt \u653E\u53EF\u7C98\u8FDB\u6BCF\u955C\u7684\u98CE\u683C\u63D0\u793A\u8BCD\u4E32\uFF0Cnote \u653E\u98CE\u683C\u9501\u5B9A\u8BCD\u3002",
  image: "\u751F\u6210\u56FE\u7247\u63D0\u793A\u8BCD\uFF1A\u4E3B\u4F53\u3001\u52A8\u4F5C/\u59FF\u6001\u3001\u6784\u56FE\u4E0E\u666F\u522B\u3001\u73AF\u5883\u3001\u5149\u5F71\u3001\u8272\u5F69\u3001\u98CE\u683C\u3001\u7EC6\u8282\u8D28\u611F\uFF0C\u5E76\u5199\u6E05\u4E0E\u89D2\u8272/\u573A\u666F\u9501\u5B9A\u8BCD\u7684\u4E00\u81F4\u6027\u3002prompt \u653E\u5B8C\u6574\u56FE\u7247\u63D0\u793A\u8BCD\uFF0Ccontent \u653E\u753B\u9762\u8BF4\u660E\u4E0E\u6784\u56FE\u610F\u56FE\uFF0Cnegative \u653E\u8D1F\u9762\u8BCD\u3002",
  video: "\u751F\u6210\u7535\u5F71\u7EA7\u89C6\u9891\u63D0\u793A\u8BCD\uFF0C\u5FC5\u987B\u5206\u6BB5\u5199\u6E05\uFF1A\u3010\u4E3B\u4F53\u3011\u5F62\u8C61\u4E0E\u9501\u5B9A\u8BCD\u3001\u3010\u52A8\u4F5C\u3011\u8D77\u52BF-\u8FC7\u7A0B-\u843D\u70B9\u3001\u3010\u666F\u522B/\u673A\u4F4D\u3011\u3001\u3010\u8FD0\u955C\u3011\u65B9\u5F0F\u4E0E\u901F\u5EA6\u3001\u3010\u5149\u5F71\u3011\u3001\u3010\u6C1B\u56F4/\u98CE\u683C\u3011\u3001\u3010\u8FDE\u7EED\u6027\u3011\u4E0E\u4E0A\u4E00\u955C\u7684\u8854\u63A5\u3002prompt \u653E\u5B8C\u6574\u89C6\u9891\u63D0\u793A\u8BCD\uFF0Cnegative \u653E\u8D1F\u9762\u8BCD\uFF0CfirstFrame/lastFrame \u5206\u522B\u5199\u9996\u5E27\u4E0E\u5C3E\u5E27\u7684\u753B\u9762\u8BF4\u660E\uFF0Cdialogue \u653E\u672C\u955C\u53F0\u8BCD\uFF08\u5982\u6709\uFF09\uFF0Ccontent \u653E\u672C\u955C\u5267\u60C5\u8BF4\u660E\u3002",
  audio: "\u751F\u6210\u53F0\u8BCD\u4E0E\u914D\u97F3\u7A3F\uFF1A\u9010\u53E5\u53F0\u8BCD/\u65C1\u767D\uFF08\u6807\u6CE8\u8BF4\u8BDD\u4EBA\u3001\u60C5\u7EEA\u3001\u8BED\u901F\u3001\u505C\u987F\u3001\u91CD\u97F3\uFF09\uFF0C\u4EE5\u53CA\u80CC\u666F\u97F3\u4E50\u4E0E\u97F3\u6548\u65B9\u6848\uFF08\u98CE\u683C\u3001\u8FDB\u51FA\u70B9\u3001\u9AD8\u6F6E\u62AC\u5347\u3001\u7ED3\u5C3E\u6536\u675F\uFF09\u3002dialogue \u653E\u5B8C\u6574\u914D\u97F3\u7A3F\uFF0Ccontent \u653E\u914D\u97F3\u4E0E\u97F3\u4E50\u97F3\u6548\u65B9\u6848\uFF0Cprompt \u653E\u97F3\u9891\u751F\u6210\u63D0\u793A\u8BCD\u3002",
  subtitle: "\u751F\u6210\u5B57\u5E55\u6587\u6848\uFF1A\u9010\u6761\u5B57\u5E55\uFF08\u5E26\u4F30\u7B97\u65F6\u95F4\u7801\u3001\u6BCF\u6761\u5B57\u6570\u9002\u5408\u9605\u8BFB\u3001\u5173\u952E\u8BCD\u6807\u6CE8\u5F3A\u8C03\uFF09\uFF0C\u5E76\u8BF4\u660E\u5B57\u5E55\u6837\u5F0F\u4E0E\u5B89\u5168\u533A\uFF08\u907F\u5F00\u5E73\u53F0\u6309\u94AE\u4E0E\u5E95\u90E8\u6587\u6848\u533A\uFF09\u3002content \u653E\u5B8C\u6574\u5B57\u5E55\u6587\u6848\uFF0Cprompt \u653E\u5B57\u5E55\u6837\u5F0F\u8BF4\u660E\uFF0Cdialogue \u653E\u7EAF\u53F0\u8BCD\u7248\u3002",
  edit: "\u751F\u6210\u526A\u8F91\u65B9\u6848\uFF1A\u955C\u5934\u987A\u5E8F\u4E0E\u6BCF\u955C\u65F6\u957F\u3001\u8F6C\u573A\u65B9\u5F0F\u4E0E\u5361\u70B9\u3001\u8282\u594F\u66F2\u7EBF\u3001\u8C03\u8272\u7EDF\u4E00\u65B9\u6848\u3001\u97F3\u4E50\u97F3\u6548\u70B9\uFF08\u8FDB\u51FA/\u62AC\u5347/\u9759\u97F3\u70B9\uFF09\u3001\u5B57\u5E55\u4E0E\u5C01\u9762\u5904\u7406\u3001\u5BFC\u51FA\u524D\u68C0\u67E5\u9879\u3002content \u653E\u5B8C\u6574\u526A\u8F91\u65B9\u6848\uFF0Cprompt \u653E\u53EF\u4EA4\u7ED9\u526A\u8F91\u6D41\u7A0B\u7684\u6267\u884C\u6E05\u5355\u3002",
  director: "\u751F\u6210\u5BFC\u6F14\u53F0\u8C03\u5EA6\u65B9\u6848\uFF1A\u573A\u666F\u5E03\u5C40\u4E0E\u673A\u4F4D\u56FE\u8BF4\u660E\u3001\u89D2\u8272\u7AD9\u4F4D\u4E0E\u8D70\u4F4D\u3001\u6BCF\u955C\u666F\u522B/\u673A\u4F4D/\u8FD0\u955C/\u7126\u8DDD\u3001\u5149\u7EBF\u65B9\u5411\u4E0E\u8FDE\u7EED\u6027\u68C0\u67E5\u3002content \u653E\u5BFC\u6F14\u53F0\u65B9\u6848\uFF0Cprompt \u653E\u53EF\u6267\u884C\u7684\u8C03\u5EA6\u63D0\u793A\u8BCD\uFF0Cnote \u653E\u7AD9\u4F4D\u4E0E\u673A\u4F4D\u9501\u5B9A\u8BF4\u660E\u3002",
  export: "\u751F\u6210\u4EA4\u4ED8\u6E05\u5355\uFF1A\u6210\u7247\u89C4\u683C\uFF08\u6BD4\u4F8B/\u5206\u8FA8\u7387/\u5E27\u7387/\u7801\u7387\uFF09\u3001\u5C01\u9762\u56FE\u3001\u5B57\u5E55\u6587\u4EF6\u3001\u63D0\u793A\u8BCD\u5305\u3001\u5206\u955C\u8868\u3001\u547D\u540D\u89C4\u8303\u3001\u53D1\u5E03\u524D\u6838\u5BF9\u9879\uFF08\u753B\u9762/\u58F0\u97F3/\u5B57\u5E55/\u7248\u6743\u7D20\u6750\uFF09\u3002content \u653E\u5B8C\u6574\u4EA4\u4ED8\u6E05\u5355\uFF0Cprompt \u653E\u4EA4\u4ED8\u8BF4\u660E\u6587\u6848\u3002"
};
var nodeResult = object({
  title: string2(),
  content: string2(),
  prompt: string2(),
  negative: string2(),
  dialogue: string2(),
  note: string2(),
  firstFrame: string2(),
  lastFrame: string2(),
  shotSize: string2(),
  movement: string2()
});
function errText(e) {
  const msg = e instanceof Error ? e.message : String(e);
  return msg.length > 220 ? msg.slice(0, 220) : msg;
}
var shotSchema = object({
  title: string2(),
  imagePrompt: string2(),
  videoPrompt: string2(),
  dialogue: string2(),
  shotSize: string2(),
  movement: string2(),
  focal: string2(),
  duration: string2(),
  firstFrame: string2(),
  lastFrame: string2(),
  negative: string2()
});
var chainResult = object({
  projectTitle: string2(),
  scriptTitle: string2(),
  scriptContent: string2(),
  scriptPrompt: string2(),
  character: object({ title: string2(), content: string2(), prompt: string2(), lockWords: string2() }),
  scene: object({ title: string2(), content: string2(), prompt: string2(), lockWords: string2() }),
  style: object({ title: string2(), content: string2(), prompt: string2() }),
  shots: array(shotSchema).min(1).max(16),
  audio: object({ content: string2(), prompt: string2(), dialogue: string2() }),
  subtitle: object({ content: string2() }),
  edit: object({ content: string2() }),
  exportPlan: object({ content: string2() })
});
var refUsedOut = object({
  title: string2(),
  nodeId: string2(),
  source: string2(),
  lock: string2(),
  url: string2(),
  bytes: number2(),
  category: string2(),
  lockLevel: string2()
});
var jobOut = object({
  id: string2(),
  projectId: string2(),
  nodeId: string2(),
  kind: _enum(["video", "image"]),
  status: _enum(["queued", "generating", "done", "failed"]),
  stage: string2(),
  resultUrl: string2(),
  error: string2(),
  prompt: string2(),
  seed: number2(),
  variation: string2(),
  batchId: string2(),
  batchIndex: number2(),
  batchTotal: number2(),
  refsUsed: array(refUsedOut),
  negative: string2(),
  dialogue: string2(),
  instruction: string2(),
  contextUsed: string2(),
  paramsSummary: string2(),
  recordComplete: boolean2(),
  refReport: string2(),
  textRefsUsed: array(object({ title: string2(), source: string2(), lock: string2() })),
  createdAt: string2(),
  updatedAt: string2()
});
function parseStoredRefs(raw) {
  try {
    const v = JSON.parse(raw);
    if (!Array.isArray(v))
      return [];
    return v.filter((r) => !!r && typeof r === "object" && ("blobKey" in r)).map((r) => ({
      title: String(r.title ?? ""),
      nodeId: String(r.nodeId ?? ""),
      type: String(r.type ?? ""),
      source: String(r.source ?? ""),
      lock: String(r.lock ?? ""),
      desc: String(r.desc ?? ""),
      blobKey: String(r.blobKey ?? ""),
      bytes: Number(r.bytes ?? 0),
      mimeType: String(r.mimeType ?? ""),
      category: String(r.category ?? ""),
      token: String(r.token ?? ""),
      lockLevel: String(r.lockLevel ?? "\u5F3A\u9501")
    }));
  } catch {
    return [];
  }
}
function toJobOut(r) {
  let seed = 0;
  let variation = "";
  let batchId = "";
  let batchIndex = 1;
  let batchTotal = 1;
  let negative = "";
  let dialogue = "";
  let contextUsed = "";
  let paramsSummary = "";
  let recordComplete = false;
  let refReport = "";
  try {
    const p = JSON.parse(r.params);
    seed = Number(p.seed ?? 0) || 0;
    variation = String(p.variation ?? "");
    batchId = String(p.batchId ?? "");
    batchIndex = Math.max(1, Number(p.batchIndex ?? 1) || 1);
    batchTotal = Math.max(1, Number(p.batchTotal ?? 1) || 1);
    recordComplete = "negative" in p;
    negative = String(p.negative ?? "");
    dialogue = String(p.dialogue ?? "");
    contextUsed = String(p.contextUsed ?? "");
    refReport = String(p.refReport ?? "");
    const presetEntries = p.presets && typeof p.presets === "object" ? Object.entries(p.presets).filter(([, v]) => String(v).trim()) : [];
    const presets = presetEntries.map(([k, v]) => `${k}=${String(v)}`).join("\uFF0C");
    const shotDefs = [
      ["shotSize", "\u666F\u522B"],
      ["movement", "\u8FD0\u955C"],
      ["camera", "\u673A\u4F4D"],
      ["focal", "\u7126\u8DDD"],
      ["aperture", "\u5149\u5708"],
      ["colorTemp", "\u8272\u6E29"],
      ["lighting", "\u706F\u5149"],
      ["style", "\u98CE\u683C"],
      ["speed", "\u901F\u5EA6"]
    ];
    const activeShot = shotDefs.filter(([k]) => String(p[k] ?? "").trim()).map(([k, label]) => `${label} ${String(p[k]).trim()}`);
    const unusedShot = shotDefs.filter(([k]) => !String(p[k] ?? "").trim()).map(([, label]) => label);
    const cardGroups = r.kind === "video" ? ["\u98CE\u683C", "\u914D\u8272", "\u6784\u56FE", "\u8282\u594F", "\u76F8\u673A", "\u7279\u6548"] : ["\u98CE\u683C", "\u914D\u8272", "\u6784\u56FE", "\u76F8\u673A"];
    const unusedCards = cardGroups.filter((g) => !presetEntries.some(([k]) => k === g));
    paramsSummary = [
      p.ratio ? `\u6BD4\u4F8B ${String(p.ratio)}` : "",
      p.resolution ? `\u5206\u8FA8\u7387 ${String(p.resolution)}` : "",
      r.kind === "video" && p.duration ? `\u65F6\u957F ${String(p.duration)}` : "",
      `\u672C\u6B21\u751F\u6548\u53C2\u6570\uFF1A${activeShot.length ? activeShot.join("\uFF0C") : "\u65E0\uFF08\u955C\u5934\u53C2\u6570\u90FD\u6CA1\u9009\uFF0C\u53EA\u6309\u63D0\u793A\u8BCD\u751F\u6210\uFF09"}`,
      unusedShot.length ? `\u672A\u7528\uFF08\u6CA1\u9009\u3001\u4E0D\u751F\u6548\uFF09\uFF1A${unusedShot.join("\u3001")}` : "",
      presets ? `\u9762\u677F\u5361\u7247\uFF1A${presets}` : "\u9762\u677F\u5361\u7247\uFF1A\u90FD\u6CA1\u9009",
      unusedCards.length && presets ? `\u5361\u7247\u672A\u9009\uFF1A${unusedCards.join("\u3001")}` : "",
      p.refMode ? `\u53C2\u8003\u6A21\u5F0F ${String(p.refMode)}` : "",
      p.count ? `\u6570\u91CF ${String(p.count)}` : "",
      p.firstFrame ? `\u9996\u5E27\uFF1A${String(p.firstFrame)}` : "",
      p.lastFrame ? `\u5C3E\u5E27\uFF1A${String(p.lastFrame)}` : ""
    ].filter(Boolean).join(" \xB7 ");
  } catch {}
  const storedRefs = parseStoredRefs(r.refs);
  return {
    id: r.id,
    projectId: r.projectId,
    nodeId: r.nodeId,
    kind: r.kind,
    status: r.status,
    stage: r.stage,
    resultUrl: r.resultBlobKey ? `./blobs/${r.resultBlobKey}` : "",
    error: r.error,
    prompt: r.prompt,
    seed,
    variation,
    batchId,
    batchIndex,
    batchTotal,
    refsUsed: storedRefs.filter((x) => x.blobKey).map((x) => ({
      title: x.title,
      nodeId: x.nodeId,
      source: x.source,
      lock: x.lock,
      url: `./blobs/${x.blobKey}`,
      bytes: x.bytes,
      category: x.category,
      lockLevel: x.lockLevel
    })),
    negative,
    dialogue,
    instruction: r.instruction,
    contextUsed,
    paramsSummary,
    recordComplete,
    refReport,
    textRefsUsed: storedRefs.filter((x) => !x.blobKey).map((x) => ({ title: x.title, source: x.source, lock: x.lock })),
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString()
  };
}
function mergeRefReport(paramsJson, refsReport) {
  if (!refsReport?.trim())
    return paramsJson;
  try {
    const p = JSON.parse(paramsJson);
    p.refReport = refsReport.trim();
    return JSON.stringify(p);
  } catch {
    return paramsJson;
  }
}
function batchLabel(paramsJson) {
  try {
    const p = JSON.parse(paramsJson);
    const total = Math.max(1, Number(p.batchTotal ?? 1) || 1);
    const index = Math.max(1, Number(p.batchIndex ?? 1) || 1);
    return total > 1 ? `\u7B2C ${index} \u5F20/\u5171 ${total} \u5F20` : "\u8FD9\u5F20";
  } catch {
    return "\u8FD9\u5F20";
  }
}
var genParams = object({
  ratio: string2().max(20),
  duration: string2().max(20),
  resolution: string2().max(20),
  shotSize: string2().max(40),
  movement: string2().max(40),
  focal: string2().max(40),
  aperture: string2().max(40),
  camera: string2().max(60),
  lighting: string2().max(200),
  colorTemp: string2().max(40),
  style: string2().max(200),
  speed: string2().max(40),
  count: string2().max(20),
  refMode: string2().max(40),
  firstFrame: string2().max(PROMPT_MAX),
  lastFrame: string2().max(PROMPT_MAX),
  sound: boolean2(),
  presets: record(string2().max(40), string2().max(120)),
  seed: number2().int().min(0).max(999999999).optional(),
  variation: string2().max(20).optional(),
  batchId: string2().max(80).optional(),
  batchIndex: number2().int().min(1).max(4).optional(),
  batchTotal: number2().int().min(1).max(4).optional()
});
var genRef = object({
  nodeId: string2().max(80),
  title: string2().max(200),
  type: string2().max(40),
  refUrl: string2().max(2000),
  desc: string2().max(PROMPT_MAX),
  mentioned: boolean2(),
  source: string2().max(60),
  lock: string2().max(200),
  category: string2().max(80).optional(),
  token: string2().max(200).optional(),
  lockLevel: string2().max(10).optional(),
  image: object({
    dataBase64: string2().min(1).max(16000000),
    mimeType: string2().max(60),
    filename: string2().max(200)
  }).nullable()
});
var SHOT_PARAM_LABELS = [
  ["shotSize", "\u666F\u522B"],
  ["movement", "\u8FD0\u955C"],
  ["camera", "\u673A\u4F4D"],
  ["focal", "\u7126\u8DDD"],
  ["aperture", "\u5149\u5708"],
  ["colorTemp", "\u8272\u6E29"],
  ["lighting", "\u706F\u5149"],
  ["style", "\u98CE\u683C"],
  ["speed", "\u901F\u5EA6"]
];
function activeShotParams(p) {
  return SHOT_PARAM_LABELS.filter(([k]) => String(p[k] ?? "").trim()).map(([k, label]) => `${label} ${String(p[k]).trim()}`);
}
function unusedShotLabels(p) {
  return SHOT_PARAM_LABELS.filter(([k]) => !String(p[k] ?? "").trim()).map(([, label]) => label);
}
var VIDEO_SEGMENT_MAX_SEC = 15;
function videoDurationPlan(duration) {
  const sec = Math.max(1, parseFloat(duration) || 5);
  const n = Math.max(1, Math.ceil(sec / VIDEO_SEGMENT_MAX_SEC));
  const each = Math.round(sec / n * 100) / 100;
  const segments = Array.from({ length: n }, (_, i) => i === n - 1 ? Math.round((sec - each * (n - 1)) * 100) / 100 : each);
  return { sec, segments };
}
function promptTimelineSec(prompt) {
  let best = 0;
  for (const m of prompt.matchAll(/(\d+(?:\.\d+)?)\s*(?:s|\u79D2)\s*(?:\u81F3|\u5230|-|\u2013|\u2014|~)\s*(\d+(?:\.\d+)?)\s*(?:s|\u79D2)/gi))
    best = Math.max(best, parseFloat(m[2] ?? "0") || 0);
  for (const m of prompt.matchAll(/(?:\u603B\u65F6\u957F|\u65F6\u957F|duration)\s*[:\uFF1A]?\s*(?:\u7EA6|\u5927\u7EA6)?\s*(\d+(?:\.\d+)?)\s*(?:s|\u79D2|seconds?)/gi))
    best = Math.max(best, parseFloat(m[1] ?? "0") || 0);
  for (const m of prompt.matchAll(/(\d+(?:\.\d+)?)\s*(?:\u79D2|s)\s*(?:\u5DE6\u53F3|\u4E0A\u4E0B)?\s*\u7684?\s*(?:\u89C6\u9891|\u77ED\u7247|\u5F71\u7247|video)/gi))
    best = Math.max(best, parseFloat(m[1] ?? "0") || 0);
  return best > 0 ? best : null;
}
var fmtSec = (v) => String(Math.round(v * 100) / 100);
function videoDurationLines(prompt, duration) {
  const plan = videoDurationPlan(duration);
  const pSec = promptTimelineSec(prompt);
  const lines = [
    `\u3010\u89C6\u9891\u65F6\u957F \xB7 \u6309\u63D0\u793A\u8BCD\u751F\u6210\uFF0C\u4E0D\u8BBE\u6700\u9AD8\u65F6\u957F\u3011\u76EE\u6807\u603B\u65F6\u957F ${fmtSec(plan.sec)} \u79D2${pSec !== null ? `\uFF08\u63D0\u793A\u8BCD\u65F6\u95F4\u8F74\u7EA6 ${fmtSec(pSec)} \u79D2\uFF09` : "\uFF08\u63D0\u793A\u8BCD\u6CA1\u5199\u65F6\u95F4\u8F74\uFF0C\u6309\u9762\u677F\u9009\u7684\u65F6\u957F\uFF09"}\u3002\u6210\u7247\u603B\u65F6\u957F\u5FC5\u987B\u8D34\u8FD1 ${fmtSec(plan.sec)} \u79D2\uFF0C\u4E0D\u8BB8\u53EA\u4EA4\u4E00\u6BB5\u77ED\u7684\u3001\u4E5F\u4E0D\u8BB8\u628A\u52A8\u4F5C\u538B\u7F29\u8D76\u5B8C\u6216\u622A\u65AD\u7ED3\u5C3E\u3002`
  ];
  if (pSec !== null && Math.abs(pSec - plan.sec) > 0.5) {
    lines.push(`\u6CE8\u610F\uFF1A\u63D0\u793A\u8BCD\u65F6\u95F4\u8F74\u7EA6 ${fmtSec(pSec)} \u79D2\u4E0E\u76EE\u6807 ${fmtSec(plan.sec)} \u79D2\u4E0D\u4E00\u81F4\uFF08\u7528\u6237\u624B\u52A8\u6539\u8FC7\u65F6\u957F\uFF0C\u9762\u677F\u5DF2\u8B66\u544A\uFF09\u3002\u4EE5\u76EE\u6807\u603B\u65F6\u957F\u4E3A\u51C6\uFF0C\u628A\u5168\u90E8\u52A8\u4F5C\u6309\u6BD4\u4F8B${pSec > plan.sec ? "\u538B\u7F29" : "\u62C9\u957F"}\u5230 ${fmtSec(plan.sec)} \u79D2\u5185\u5B8C\u6574\u6F14\u5B8C\uFF0C\u7ED3\u5C3E\u5FC5\u987B\u5B8C\u6574\uFF0C\u4E0D\u8BB8\u622A\u65AD\u3002`);
  }
  if (plan.segments.length > 1) {
    let acc = 0;
    const ranges = plan.segments.map((s, i) => {
      const from = acc;
      acc += s;
      const pFrom = pSec !== null ? from / plan.sec * pSec : from;
      const pTo = pSec !== null ? acc / plan.sec * pSec : acc;
      return `\u7B2C${i + 1}\u6BB5 ${fmtSec(s)} \u79D2\uFF08\u6F14\u63D0\u793A\u8BCD\u65F6\u95F4\u8F74 ${fmtSec(pFrom)}\u2013${fmtSec(pTo)} \u79D2\u90E8\u5206\uFF09`;
    });
    lines.push(`\u3010\u81EA\u52A8\u5206\u6BB5\u8854\u63A5 \xB7 \u5171 ${plan.segments.length} \u6BB5\uFF1A${plan.segments.map(fmtSec).join("+")} \u79D2\u3011\u5E95\u5C42\u89C6\u9891\u6A21\u578B\u5355\u6BB5\u6700\u957F ${VIDEO_SEGMENT_MAX_SEC} \u79D2\uFF0C\u4E0D\u8981\u8BD5\u56FE\u5355\u6BB5\u751F\u6210 ${fmtSec(plan.sec)} \u79D2\u3002\u9010\u6BB5\u8C03\u7528 media.generate_video\uFF08\u6BCF\u6BB5 video_id \u4F20 "new"\uFF09\uFF1A${ranges.join("\uFF1B")}\u3002\u6BCF\u6BB5\u7684 task \u90FD\u8981\u5E26\u5B8C\u6574\u7B80\u62A5\uFF08\u63D0\u793A\u8BCD\u5168\u6587\u3001\u53C2\u8003\u56FE\u3001\u53C2\u6570\uFF09\uFF0C\u5E76\u5728 task \u5F00\u5934\u5199\u660E\u672C\u6BB5\u53EA\u6F14\u54EA\u4E00\u6BB5\u3001\u65F6\u957F\u51E0\u79D2\u3001\u7ED3\u5C3E\u505C\u5728\u80FD\u8854\u63A5\u4E0B\u4E00\u6BB5\u7684\u52A8\u4F5C\u70B9\uFF0C\u4E0D\u8981\u63D0\u524D\u6F14\u4E0B\u4E00\u6BB5\u3001\u4E0D\u8981\u91CD\u6F14\u4E0A\u4E00\u6BB5\u3002`, `\u8854\u63A5\u65B9\u6CD5\uFF1A\u7B2C 1 \u6BB5 files \u6309\u4E0A\u9762\u53D6\u56FE\u6838\u5BF9\u7684 FILES_JSON \u539F\u6837\u4F20\uFF08\u65E0\u53C2\u8003\u56FE\u5C31\u4E0D\u4F20 files\uFF09\u3002\u6BCF\u751F\u6210\u5B8C\u4E00\u6BB5\uFF0C\u5148\u7528 ffmpeg \u62BD\u8BE5\u6BB5\u5C3E\u5E27\u6210 jpg\uFF08ffmpeg -sseof -0.1 -i <\u8BE5\u6BB5\u6587\u4EF6> -frames:v 1 <\u5C3E\u5E27jpg>\uFF09\uFF0C\u4E0B\u4E00\u6BB5\u7684 files \u628A\u8FD9\u5F20\u5C3E\u5E27\u6392\u5728\u6700\u524D\u9762\u3001\u540E\u9762\u8DDF\u539F\u53C2\u8003\u56FE FILES_JSON\uFF0C\u5E76\u5728 task \u91CC\u5199\u660E\u9996\u5E27\u627F\u63A5\u5C3E\u5E27\u753B\u9762\u3001\u4EBA\u7269\u670D\u88C5\u573A\u666F\u5149\u7EBF\u4E0E\u4E0A\u4E00\u6BB5\u4E25\u683C\u4E00\u81F4\u3002\u6BCF\u6BB5\u5F00\u59CB\u524D\u8C03\u7528 updateGenJob \u66F4\u65B0 stage\uFF08\u5982\u300C\u6B63\u5728\u751F\u6210\u7B2C2\u6BB5/\u5171${plan.segments.length}\u6BB5\u2026\u300D\uFF09\u3002`, `\u62FC\u63A5\uFF1A\u5168\u90E8\u6BB5\u751F\u6210\u5B8C\u540E\u7528 ffmpeg concat \u628A\u5404\u6BB5\u6309\u987A\u5E8F\u62FC\u6210\u4E00\u6761\u5B8C\u6574\u89C6\u9891\uFF08\u540C\u5206\u8FA8\u7387\u540C\u5E27\u7387\uFF0Cconcat demuxer \u6216 filter \u5747\u53EF\uFF0C\u97F3\u9891\u4E00\u5E76\u62FC\u63A5\uFF09\uFF0C\u7528 ffprobe \u6838\u5BF9\u603B\u65F6\u957F\u8D34\u8FD1 ${fmtSec(plan.sec)} \u79D2\uFF08\xB11 \u79D2\u5185\uFF09\u3002\u53EA\u628A\u62FC\u63A5\u540E\u7684\u5B8C\u6574\u6587\u4EF6\u7528 completeGenJob \u5199\u56DE\uFF1B\u4EFB\u4F55\u4E00\u6BB5\u5931\u8D25\u5C31\u7528 failGenJob \u70B9\u540D\u54EA\u4E00\u6BB5\u5931\u8D25\uFF0C\u4E0D\u8BB8\u53EA\u4EA4\u534A\u6BB5\u88C5\u5B8C\u6574\u3001\u4E0D\u8BB8\u628A\u5355\u6BB5\u5F53\u6210\u7247\u3002`);
  }
  return lines.join(`
`);
}
function paramsLines(p) {
  const presetText = Object.entries(p.presets).filter(([, v]) => v.trim()).map(([k, v]) => `${k}=${v}`).join("\uFF0C");
  const active = activeShotParams(p);
  const unused = unusedShotLabels(p);
  return [
    `\u6BD4\u4F8B ${p.ratio}\uFF0C\u65F6\u957F ${p.duration}\uFF0C\u5206\u8FA8\u7387 ${p.resolution}\uFF0C\u53C2\u8003\u6A21\u5F0F ${p.refMode}\uFF0C\u58F0\u97F3${p.sound ? "\u5F00" : "\u5173"}\uFF0C\u672C\u6B21\u751F\u6210\u6570\u91CF ${p.count}${(p.batchTotal ?? 1) > 1 ? `\uFF08\u672C\u4EFB\u52A1\u662F\u7B2C ${p.batchIndex ?? 1} \u5F20/\u5171 ${p.batchTotal} \u5F20\uFF0C\u53EA\u751F\u6210\u8FD9\u4E00\u5F20\uFF0C\u4E0D\u8981\u62FC\u56FE\u6216\u591A\u5BAB\u683C\uFF1B\u4E0E\u540C\u6279\u5176\u4ED6\u5F20\u79CD\u5B50\u4E0D\u540C\uFF0C\u6784\u56FE/\u59FF\u6001/\u5149\u5F71\u8981\u6709\u53EF\u8FA8\u533A\u522B\uFF09` : ""}`,
    active.length ? `\u672C\u6B21\u751F\u6548\u53C2\u6570\uFF08\u7528\u6237\u4E3B\u52A8\u9009\u7684\uFF0C\u53EA\u6709\u8FD9\u4E9B\uFF09\uFF1A${active.join("\uFF0C")}\u3002\u4E0E\u63D0\u793A\u8BCD\u51B2\u7A81\u65F6\u4EE5\u63D0\u793A\u8BCD\u4E3A\u51C6\u3002` : "\u672C\u6B21\u751F\u6548\u53C2\u6570\uFF1A\u65E0\u3002\u955C\u5934\u53C2\u6570\u7528\u6237\u4E00\u4E2A\u90FD\u6CA1\u9009\uFF0C\u4E0D\u8981\u81EA\u884C\u8865\u4EFB\u4F55\u9ED8\u8BA4\u955C\u5934\u53C2\u6570\uFF0C\u753B\u9762\u5B8C\u5168\u6309\u63D0\u793A\u8BCD\u672C\u8EAB\u51FA\uFF1B\u63D0\u793A\u8BCD\u6CA1\u5199\u7684\u4E0D\u8981\u66FF\u4ED6\u5B9A\u3002",
    unused.length ? `\u672A\u7528\u53C2\u6570\uFF08\u7528\u6237\u6CA1\u9009\uFF0C\u4E0D\u6307\u5B9A\u3001\u4E0D\u8981\u81EA\u884C\u8865\uFF09\uFF1A${unused.join("\u3001")}\u3002` : "",
    presetText ? `\u751F\u6210\u9762\u677F\u5361\u7247\uFF08\u7528\u6237\u4E3B\u52A8\u9009\u7684\uFF09\uFF1A${presetText}` : "\u751F\u6210\u9762\u677F\u5361\u7247\uFF1A\u90FD\u6CA1\u9009\uFF0C\u4E0D\u8981\u81EA\u884C\u5957\u7528\u4EFB\u4F55\u5361\u7247\u98CE\u683C\u3002",
    p.firstFrame ? `\u9996\u5E27\uFF1A${p.firstFrame}` : "",
    p.lastFrame ? `\u5C3E\u5E27\uFF1A${p.lastFrame}` : ""
  ].filter(Boolean).join(`
`);
}
function variationLines(seed, variation, kind, hasRefs) {
  const v = variation || "\u660E\u663E\u53D8\u5316";
  const scope = kind === "video" ? "\u8FD9\u4E00\u7247\u6BB5" : "\u8FD9\u5F20\u56FE";
  const body = !hasRefs ? `\u53D8\u5316\u5F3A\u5EA6\u300C${v}\u300D\u53EA\u51B3\u5B9A\u91CD\u65B0\u91C7\u6837\u7684\u5E45\u5EA6\uFF1A\u753B\u9762\u5185\u5BB9\u5B8C\u5168\u7531\u63D0\u793A\u8BCD\u51B3\u5B9A\uFF0C\u63D0\u793A\u8BCD\u6CA1\u5199\u7684\u4E3B\u4F53\u3001\u670D\u88C5\u3001\u573A\u666F\u4E0D\u8981\u4ECE\u522B\u5904\u501F\uFF0C\u9762\u677F\u53C2\u6570\u4E0E\u63D0\u793A\u8BCD\u51B2\u7A81\u65F6\u4EE5\u63D0\u793A\u8BCD\u4E3A\u51C6\u3002` : v === "\u5FAE\u8C03" ? `\u53D8\u5316\u5F3A\u5EA6\u300C\u5FAE\u8C03\u300D\uFF1A\u4FDD\u7559${scope}\u7684\u6574\u4F53\u6784\u56FE\u3001\u4E3B\u4F53\u59FF\u6001\u4E0E\u573A\u666F\uFF0C\u53EA\u505A\u5C0F\u5E45\u4F46\u8089\u773C\u53EF\u8FA8\u7684\u8C03\u6574\uFF08\u8868\u60C5\u773C\u795E\u3001\u5934\u90E8\u89D2\u5EA6\u3001\u5149\u5F71\u5F3A\u5F31\u3001\u7EC6\u8282\u8D28\u611F\u3001\u80CC\u666F\u5C42\u6B21\u81F3\u5C11\u6539\u52A8\u4E24\u5904\uFF09\u3002\u4E0D\u8BB8\u539F\u6837\u590D\u523B\u4E0A\u4E00\u7248\u6216\u53C2\u8003\u56FE\uFF0C\u6210\u54C1\u4E0E\u4E0A\u4E00\u7248\u5E76\u6392\u770B\u5FC5\u987B\u80FD\u770B\u51FA\u4E0D\u540C\u3002` : v === "\u5927\u53D8" ? `\u53D8\u5316\u5F3A\u5EA6\u300C\u5927\u53D8\u300D\uFF1A\u91CD\u65B0\u6784\u601D${scope}\u2014\u2014\u6784\u56FE\u3001\u673A\u4F4D\u89D2\u5EA6\u3001\u4E3B\u4F53\u59FF\u6001/\u52A8\u4F5C\u3001\u573A\u666F\u5E03\u7F6E\u3001\u5149\u5F71\u65B9\u5411\u90FD\u8981\u4E0E\u4E0A\u4E00\u7248\u548C\u53C2\u8003\u56FE\u539F\u56FE\u660E\u663E\u4E0D\u540C\uFF0C\u50CF\u6362\u4E86\u4E00\u4E2A\u5BFC\u6F14\u91CD\u65B0\u62CD\u3002\u9664\u4E86\u6807\u6CE8\u300C\u5F3A\u9501\u300D\u7684\u7EF4\u5EA6\uFF08\u89C1\u53C2\u8003\u56FE\u6E05\u5355\uFF09\u5FC5\u987B\u4FDD\u6301\uFF0C\u5176\u4F59\u5168\u90E8\u653E\u5F00\u6309\u65B0\u63D0\u793A\u8BCD\u8D70\uFF1B\u65B0\u63D0\u793A\u8BCD\u4E0E\u53C2\u8003\u56FE\u51B2\u7A81\u65F6\u4EE5\u65B0\u63D0\u793A\u8BCD\u4E3A\u51C6\u3002` : `\u53D8\u5316\u5F3A\u5EA6\u300C\u660E\u663E\u53D8\u5316\u300D\uFF1A${scope}\u8981\u4E0E\u4E0A\u4E00\u7248\u548C\u53C2\u8003\u56FE\u539F\u56FE\u4E00\u773C\u770B\u51FA\u4E0D\u540C\u2014\u2014\u81F3\u5C11\u6539\u53D8\u673A\u4F4D\u89D2\u5EA6/\u666F\u522B\u3001\u4E3B\u4F53\u59FF\u6001\u6216\u52A8\u4F5C\u3001\u6784\u56FE\u4F4D\u7F6E\u3001\u5149\u5F71\u65B9\u5411\u4E2D\u7684\u4E09\u9879\u3002\u6807\u6CE8\u300C\u5F3A\u9501\u300D\u7684\u7EF4\u5EA6\u4FDD\u6301\u4E00\u81F4\uFF0C\u5176\u4F59\u6309\u65B0\u63D0\u793A\u8BCD\u91CD\u65B0\u8BBE\u8BA1\uFF0C\u4E0D\u8981\u7167\u7740\u53C2\u8003\u56FE\u539F\u6784\u56FE\u63CF\u3002`;
  return [
    `\u3010\u771F\u6362\u56FE \xB7 \u968F\u673A\u79CD\u5B50 #${seed} \xB7 \u53D8\u5316\u5F3A\u5EA6\uFF1A${v}\u3011`,
    hasRefs ? `\u672C\u6B21\u968F\u673A\u79CD\u5B50\u662F ${seed}\uFF0C\u6BCF\u6B21\u91CD\u65B0\u751F\u6210\u79CD\u5B50\u90FD\u4E0D\u540C\u3002\u8BF7\u628A\u8FD9\u4E2A\u79CD\u5B50\u5F53\u4F5C\u672C\u6B21\u91C7\u6837\u7684\u968F\u673A\u6E90\uFF1A\u636E\u6B64\u91CD\u65B0\u91C7\u6837\u753B\u9762\u7EC6\u8282\uFF0C\u751F\u6210\u4E00\u5F20\u65B0\u7684${kind === "video" ? "\u7247\u6BB5" : "\u56FE\u7247"}\uFF0C\u7981\u6B62\u590D\u523B\u4E0A\u4E00\u7248\u6210\u54C1\uFF0C\u4E5F\u7981\u6B62\u628A\u53C2\u8003\u56FE\u539F\u6837\u590D\u5236/\u5FAE\u6539\u540E\u4EA4\u5DEE\u3002\u7528\u6237\u8FD9\u6B21\u6539\u4E86\u63D0\u793A\u8BCD\u53C8\u6362\u4E86\u79CD\u5B50\uFF0C\u5C31\u662F\u660E\u786E\u4E0D\u6EE1\u610F\u4E0A\u4E00\u5F20\u3001\u8981\u4E00\u5F20\u65B0\u7684\u3002` : `\u672C\u6B21\u968F\u673A\u79CD\u5B50\u662F ${seed}\uFF0C\u6BCF\u6B21\u751F\u6210\u79CD\u5B50\u90FD\u4E0D\u540C\u3002\u8BF7\u628A\u8FD9\u4E2A\u79CD\u5B50\u5F53\u4F5C\u672C\u6B21\u91C7\u6837\u7684\u968F\u673A\u6E90\uFF0C\u5B8C\u5168\u6309\u4E0B\u9762\u63D0\u793A\u8BCD\u91CD\u65B0\u91C7\u6837\u751F\u6210\u4E00\u5F20\u65B0\u7684${kind === "video" ? "\u7247\u6BB5" : "\u56FE\u7247"}\uFF1B\u4E0D\u8981\u590D\u523B\u4EFB\u4F55\u4EE5\u524D\u751F\u6210\u8FC7\u7684\u6210\u54C1\uFF0C\u4E5F\u4E0D\u8981\u53C2\u8003\u753B\u5E03\u4E0A\u5176\u4ED6\u8282\u70B9\u7684\u5F62\u8C61\u3001\u670D\u88C5\u6216\u6784\u56FE\u3002`,
    body
  ].join(`
`);
}
function lockLevelText(level) {
  return level === "\u5F31\u9501" ? "\u5F31\u9501\uFF08\u53EA\u501F\u8FD9\u4E00\u7EF4\u5EA6\u7684\u6C14\u8D28\u4E0E\u5927\u81F4\u7279\u5F81\uFF0C\u5141\u8BB8\u660E\u663E\u6539\u53D8\uFF0C\u4E0D\u8981\u7167\u6284\u53C2\u8003\u56FE\u8BE5\u7EF4\u5EA6\u7684\u5177\u4F53\u6837\u5B50\uFF0C\u66F4\u4E0D\u8981\u8BA9\u5B83\u538B\u4F4F\u65B0\u63D0\u793A\u8BCD\uFF09" : "\u5F3A\u9501\uFF08\u8FD9\u4E00\u7EF4\u5EA6\u5FC5\u987B\u4E0E\u53C2\u8003\u56FE\u4E25\u683C\u4E00\u81F4\uFF09";
}
function escapeRegExp(t) {
  return t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function rewriteMentions(prompt, refs) {
  let out = prompt;
  const ordered = refs.map((r, i) => ({ r, i })).sort((a, b) => b.r.title.length - a.r.title.length);
  const byToken = new Map;
  refs.forEach((r, i) => {
    if (!r.token)
      return;
    const label = `\u53C2\u8003\u56FE${i + 1}\u300C${r.title}\u300D\uFF08\u9501${r.lock}\uFF09`;
    byToken.set(r.token, [...byToken.get(r.token) ?? [], label]);
  });
  for (const [token, labels] of [...byToken.entries()].sort((a, b) => b[0].length - a[0].length)) {
    if (labels.length > 1)
      out = out.replace(new RegExp(`@${escapeRegExp(token)}`, "g"), labels.join(" + "));
  }
  for (const { r, i } of ordered) {
    const label = `\u53C2\u8003\u56FE${i + 1}\u300C${r.title}\u300D\uFF08\u9501${r.lock}\uFF09`;
    const full = r.title.replace(/\s+/g, "");
    const legacy = (r.title.split("\xB7")[0] ?? r.title).replace(/\s+/g, "");
    if (r.token)
      out = out.replace(new RegExp(`@${escapeRegExp(r.token)}`, "g"), label);
    if (full)
      out = out.replace(new RegExp(`@${escapeRegExp(full)}`, "g"), label);
    if (legacy && legacy !== full)
      out = out.replace(new RegExp(`@${escapeRegExp(legacy)}(?!\\d|\xB7)`, "g"), label);
    out = out.replace(new RegExp(`@\u56FE\u7247${i + 1}(?!\\d)`, "g"), label);
  }
  return out;
}
function refFilePlans(jobId, imgRefs) {
  return imgRefs.map((r, i) => {
    const base = r.blobKey.split("/").pop() ?? "";
    const fileName = /^ref\d+\.[a-z0-9]+$/i.test(base) ? base : `ref${i + 1}.${extForMime(r.mimeType)}`;
    return {
      n: i + 1,
      title: r.title,
      blobKey: r.blobKey,
      bytes: r.bytes,
      mimeType: r.mimeType,
      fileName,
      toolPath: `workspace/ts-spaces/wu-xian-hua-bu/gen-refs/${jobId}/${fileName}`
    };
  });
}
function refResolveScript(jobId, plans) {
  const data = JSON.stringify(plans.map((p) => ({
    n: p.n,
    title: p.title,
    key: p.blobKey,
    bytes: p.bytes,
    file: p.fileName,
    tool: p.toolPath
  })));
  return [
    `python3 - <<'PYEOF'`,
    `import json, os, shutil, sqlite3, sys`,
    `JOB = ${JSON.stringify(jobId)}`,
    `REFS = ${data}`,
    `BASE = os.path.expanduser("~/workspace/ts-spaces/wu-xian-hua-bu")`,
    `DEST = os.path.join(BASE, "gen-refs", JOB)`,
    `os.makedirs(DEST, exist_ok=True)`,
    `db = sqlite3.connect("file:" + os.path.join(BASE, "blobs", "index.sqlite") + "?mode=ro", uri=True)`,
    `files, bad = [], 0`,
    `for r in REFS:`,
    `    row = db.execute("select object_id, size_bytes from blobs where key=?", (r["key"],)).fetchone()`,
    `    if not row or not row[0]:`,
    `        print(f"FAIL \u53C2\u8003\u56FE{r['n']}\u300C{r['title']}\u300D\u53D6\u6587\u4EF6\u8FD9\u4E00\u6B65\uFF1Ablobs \u7D22\u5F15\u91CC\u67E5\u4E0D\u5230 key={r['key']}"); bad += 1; continue`,
    `    src = os.path.join(BASE, "blobs", "objects", row[0][:2], row[0])`,
    `    if not os.path.isfile(src):`,
    `        print(f"FAIL \u53C2\u8003\u56FE{r['n']}\u300C{r['title']}\u300D\u53D6\u6587\u4EF6\u8FD9\u4E00\u6B65\uFF1A\u6E90\u6587\u4EF6\u4E0D\u5B58\u5728 {src}"); bad += 1; continue`,
    `    if os.path.getsize(src) != r["bytes"]:`,
    `        print(f"FAIL \u53C2\u8003\u56FE{r['n']}\u300C{r['title']}\u300D\u6838\u5BF9\u8FD9\u4E00\u6B65\uFF1A\u6E90\u6587\u4EF6 {os.path.getsize(src)} \u5B57\u8282\u4E0E\u8BB0\u5F55 {r['bytes']} \u5B57\u8282\u5BF9\u4E0D\u4E0A"); bad += 1; continue`,
    `    dst = os.path.join(DEST, r["file"])`,
    `    shutil.copyfile(src, dst)`,
    `    if os.path.getsize(dst) != r["bytes"]:`,
    `        print(f"FAIL \u53C2\u8003\u56FE{r['n']}\u300C{r['title']}\u300D\u590D\u5236\u8FD9\u4E00\u6B65\uFF1A\u76EE\u6807\u6587\u4EF6\u5B57\u8282\u5BF9\u4E0D\u4E0A {dst}"); bad += 1; continue`,
    `    print(f"OK \u53C2\u8003\u56FE{r['n']}\u300C{r['title']}\u300D{r['bytes']} \u5B57\u8282 -> {r['tool']}")`,
    `    files.append(r["tool"])`,
    `if bad or len(files) != len(REFS):`,
    `    print(f"RESULT FAIL \u5171 {len(REFS)} \u5F20\uFF0C{bad} \u5F20\u6CA1\u53D6\u5230\uFF0C\u5DF2\u505C\u6B62\uFF0C\u4E0D\u8BB8\u9000\u5316\u6210\u7EAF\u6587\u5B57\u751F\u6210"); sys.exit(1)`,
    `print("FILES_JSON: " + json.dumps(files, ensure_ascii=False))`,
    `print(f"RESULT OK {len(files)}/{len(REFS)} \u5F20\u53C2\u8003\u56FE\u5168\u90E8\u53D6\u5230\u5E76\u6838\u5BF9\u5B57\u8282")`,
    `PYEOF`
  ].join(`
`);
}
function mediaBrief(args) {
  const imgRefs = args.refs.filter((r) => r.blobKey);
  const textRefs = args.refs.filter((r) => !r.blobKey);
  const seed = args.params.seed ?? 0;
  const variation = args.params.variation ?? "\u660E\u663E\u53D8\u5316";
  const durPlan = args.kind === "video" ? videoDurationPlan(args.params.duration) : null;
  const isolated = args.refs.length === 0;
  const effectiveContext = isolated ? "" : args.context;
  const refsText = [
    imgRefs.length ? imgRefs.map((r, i) => `\u53C2\u8003\u56FE${i + 1}\u300C${r.title}\u300D(${r.type}${r.category ? `\uFF0C\u53C2\u8003\u56FE\u5E93\u5206\u7C7B\uFF1A${r.category}` : ""}\uFF0C\u6765\u6E90\uFF1A${r.source}\uFF0C\u9501${r.lock}\uFF0C\u9501\u5B9A\u5F3A\u5EA6\uFF1A${lockLevelText(r.lockLevel)})\uFF1A${r.desc || "\uFF08\u65E0\u6587\u5B57\u63CF\u8FF0\uFF09"}
   \u56FE\u7247\u6587\u4EF6 blob key\uFF1A${r.blobKey}\uFF08${r.bytes} \u5B57\u8282\uFF0C${r.mimeType}\uFF09`).join(`
`) : "",
    textRefs.length ? `\u6587\u5B57\u53C2\u8003\uFF08\u8FDE\u7EBF/@\u5582\u5165\u7684\u7EAF\u6587\u5B57\u8282\u70B9\uFF0C\u6CA1\u6709\u56FE\u7247\u6587\u4EF6\uFF09\uFF1A
${textRefs.map((r) => `\u300C${r.title}\u300D(${r.type}\uFF0C\u6765\u6E90\uFF1A${r.source}\uFF0C\u9501${r.lock})\uFF1A${r.desc || "\uFF08\u65E0\u6587\u5B57\u63CF\u8FF0\uFF09"}`).join(`
`)}` : ""
  ].filter(Boolean).join(`
`) || "\u65E0\u53C2\u8003\u56FE\u3002";
  const plans = refFilePlans(args.jobId, imgRefs);
  const toolParam = args.kind === "image" ? "images" : "files";
  const toolName = args.kind === "image" ? "media.image_gen" : "media.generate_video";
  const resolveSteps = imgRefs.length ? [
    `\u3010\u5148\u53D6\u53C2\u8003\u56FE\u771F\u6587\u4EF6\u2014\u2014\u786C\u6027\u6B65\u9AA4\uFF0C\u4E0D\u8BB8\u8DF3\u8FC7\uFF0C\u4E0D\u8BB8\u81EA\u5DF1\u62FC\u8DEF\u5F84\u3011`,
    `\u672C\u6B21\u5171 ${imgRefs.length} \u5F20\u53C2\u8003\u56FE\uFF0C\u9010\u5F20\u786E\u5207\u8DEF\u5F84\u5982\u4E0B\uFF08\u6587\u4EF6\u540D\u6CBF\u7528\u5B58\u5165\u65F6\u7684\u7F16\u53F7\u4E0E\u771F\u5B9E\u6269\u5C55\u540D\uFF0C\u4E0E\u53C2\u8003\u56FE\u5E8F\u53F7\u53EF\u80FD\u4E0D\u4E00\u81F4\uFF0C\u8FD9\u662F\u5BF9\u7684\uFF0C\u4E0D\u8981\u6539\uFF09\uFF1A`,
    plans.map((p) => `\u53C2\u8003\u56FE${p.n}\u300C${p.title}\u300D${p.bytes} \u5B57\u8282\uFF08${p.mimeType}\uFF09
   blob key\uFF08\u53EA\u662F\u5B58\u50A8\u952E\uFF0C\u4E0D\u662F\u6587\u4EF6\u8DEF\u5F84\uFF0C\u4E0D\u8BB8\u4F20\u7ED9\u751F\u6210\u5DE5\u5177\uFF09\uFF1A${p.blobKey}
   \u4F20\u7ED9 ${toolName} \u7684 ${toolParam} \u65F6\u539F\u6837\u590D\u5236\u8FD9\u4E00\u4E32\uFF1A${p.toolPath}`).join(`
`),
    `\u53D6\u56FE\u53EA\u8BB8\u7528\u4E0B\u9762\u8FD9\u4E00\u6761\u547D\u4EE4\uFF08\u539F\u6837\u6267\u884C\uFF0C\u4E0D\u8981\u6539\u3001\u4E0D\u8981\u81EA\u5DF1\u5199\u67E5\u8BE2\u6216\u62FC\u8DEF\u5F84\uFF09\u3002\u5B83\u9010\u5F20\u89E3\u6790\u771F\u6587\u4EF6\u3001\u590D\u5236\u5230\u4E0A\u9762\u8DEF\u5F84\u3001\u6838\u5BF9\u5B57\u8282\uFF0C\u5168\u90E8\u901A\u8FC7\u624D\u6253\u5370 FILES_JSON \u6570\u7EC4\uFF1A`,
    refResolveScript(args.jobId, plans),
    `\u547D\u4EE4\u8F93\u51FA RESULT OK \u4E14\u6709 FILES_JSON \u624D\u7EE7\u7EED\uFF1B\u8F93\u51FA FAIL/RESULT FAIL \u5C31\u7ACB\u5373\u8C03\u7528 failGenJob\uFF08slug: wu-xian-hua-bu\uFF0C\u53C2\u6570 {jobId: "${args.jobId}", error: "\u53C2\u8003\u56FE\u6CA1\u5582\u8FDB\u53BB\uFF1A<\u628A FAIL \u884C\u539F\u6837\u5199\u8FDB\u6765\uFF0C\u70B9\u540D\u7B2C\u51E0\u5F20\u3001\u6807\u9898\u3001\u54EA\u4E00\u6B65>\u3002\u5DF2\u505C\u6B62\u751F\u6210\uFF0C\u6CA1\u6709\u9000\u5316\u6210\u7EAF\u6587\u5B57\u751F\u6210", refsReport: "<\u9010\u5F20\u7ED3\u679C\uFF1A\u53C2\u8003\u56FEN\u300C\u6807\u9898\u300D\u5B57\u8282 \u8DEF\u5F84 \u7ED3\u679C>"}\uFF09\uFF0C\u7136\u540E\u7ED3\u675F\u3002\u4E25\u7981\u7F3A\u56FE\u6309\u6587\u5B57\u63CF\u8FF0\u751F\u6210\uFF0C\u4E25\u7981\u53EA\u770B\u6807\u9898/\u63CF\u8FF0\u8111\u8865\u4EBA\u7269\u3002`,
    `\u53D6\u56FE\u6838\u5BF9\u901A\u8FC7\u540E\uFF0C\u518D\u8C03\u7528 updateGenJob\uFF08\u53C2\u6570 {jobId: "${args.jobId}", stage: "${imgRefs.length}\u5F20\u53C2\u8003\u56FE\u5DF2\u6838\u5BF9\uFF0C\u6B63\u5728\u751F\u6210${args.kind === "video" ? "\u89C6\u9891" : "\u56FE\u7247"}\u2026"}\uFF09\u3002`
  ].join(`
`) : "";
  const retrySteps = imgRefs.length ? [
    `\u3010\u4F20\u56FE\u51FA\u9519\u81EA\u52A8\u91CD\u8BD5\u2014\u2014\u4E0D\u8BB8\u628A\u81EA\u5DF1\u5199\u9519\u8DEF\u5F84\u7684\u5931\u8D25\u7529\u7ED9\u7528\u6237\u624B\u52A8\u91CD\u8BD5\u3011`,
    `\u82E5 ${toolName} \u62A5\u8F93\u5165\u6587\u4EF6\u4E0D\u5B58\u5728/\u8DEF\u5F84\u9519\u8BEF/\u627E\u4E0D\u5230\u6587\u4EF6\uFF1A\u4E0D\u8981 failGenJob\u3001\u4E0D\u8981\u7ED3\u675F\u3002\u5148\u91CD\u8DD1\u4E0A\u9762\u53D6\u56FE\u547D\u4EE4\u786E\u8BA4 FILES_JSON\uFF0C\u518D\u9010\u5B57\u6838\u5BF9\u4F60\u521A\u4F20\u7684 ${toolParam} \u6570\u7EC4\u4E0E FILES_JSON\uFF08\u5F20\u6570\u5FC5\u987B = ${imgRefs.length}\u3001\u987A\u5E8F = \u53C2\u8003\u56FE1\u2026\u53C2\u8003\u56FE${imgRefs.length}\u3001\u6BCF\u4E32\u4E00\u5B57\u4E0D\u5DEE\uFF09\uFF0C\u627E\u51FA\u5199\u9519\u7684\u90A3\u5F20\uFF0C\u7528 FILES_JSON \u539F\u6837\u91CD\u4F20 ${toolName}\uFF0C\u8FD9\u6837\u81EA\u52A8\u91CD\u8BD5\u6700\u591A 2 \u6B21\u3002`,
    `\u91CD\u8BD5\u4ECD\u5931\u8D25\u624D\u8C03\u7528 failGenJob\uFF0Cerror \u5FC5\u987B\u5199\u660E\uFF1A\u54EA\u5F20\u53C2\u8003\u56FE\uFF08\u5E8F\u53F7+\u6807\u9898\uFF09\u3001\u54EA\u4E00\u6B65\u9519\uFF08\u53D6\u6587\u4EF6/\u4F20\u5DE5\u5177\uFF09\u3001\u4F60\u5B9E\u9645\u4F20\u7684\u8DEF\u5F84\u3001\u5DE5\u5177\u539F\u62A5\u9519\u3001\u5DF2\u81EA\u52A8\u91CD\u8BD5\u51E0\u6B21\uFF1BrefsReport \u9010\u5F20\u5199\u6E05\u6BCF\u5F20\u6807\u9898/\u5B57\u8282/\u4F20\u5165\u8DEF\u5F84/\u7ED3\u679C\u3002`
  ].join(`
`) : "";
  const refsReportSpec = imgRefs.length ? `\uFF0C\u5E76\u5E26 refsReport \u9010\u5F20\u8BB0\u5F55\u4F20\u5165\u7ED3\u679C\uFF0C\u683C\u5F0F\u6BCF\u884C\u4E00\u5F20\uFF1A"\u53C2\u8003\u56FEN\u300C\u6807\u9898\u300D<\u5B57\u8282>\u5B57\u8282 \u8DEF\u5F84 <\u5B9E\u9645\u4F20\u5165\u7684\u8DEF\u5F84> \u7ED3\u679C\uFF1A\u5DF2\u4F20\u5165\u751F\u6210\u5DE5\u5177"\uFF08\u53D1\u751F\u8FC7\u8DEF\u5F84\u9519\u8BEF\u81EA\u52A8\u91CD\u8BD5\u7684\uFF0C\u5728\u8BE5\u884C\u672B\u5C3E\u6CE8\u660E\u91CD\u8BD5\u6B21\u6570\u4E0E\u6700\u7EC8\u7ED3\u679C\uFF09` : "";
  const genStep = args.kind === "image" ? imgRefs.length ? `\u7528 media.image_gen \u771F\u751F\u6210\u56FE\u7247\uFF1Aimages \u53C2\u6570\u539F\u6837\u590D\u5236\u53D6\u56FE\u547D\u4EE4\u6253\u5370\u7684 FILES_JSON \u6570\u7EC4\uFF08\u5171 ${imgRefs.length} \u5F20\u3001\u987A\u5E8F\u5373\u53C2\u8003\u56FE1\u2026\u53C2\u8003\u56FE${imgRefs.length}\uFF0C\u4E00\u5B57\u4E0D\u8BB8\u6539\u3001\u4E0D\u8BB8\u52A0 ~/\u3001\u4E0D\u8BB8\u6539\u6269\u5C55\u540D\u3001\u4E0D\u8BB8\u53EA\u4F20\u7B2C\u4E00\u5F20\u3001\u4E0D\u8BB8\u4F20 blob key\uFF09\uFF0Cprompt \u7528\u4E0B\u9762\u7684\u5B8C\u6574\u7B80\u62A5\u3002\u53C2\u8003\u56FE\u662F\u7528\u6765\u9501\u4F4F\u6807\u6CE8\u7EF4\u5EA6\u7684\uFF0C\u4E0D\u662F\u5E95\u56FE\uFF1A\u6309\u7B80\u62A5\u91CC\u7684\u53D8\u5316\u5F3A\u5EA6\uFF08${variation}\uFF09\u4E0E\u6BCF\u5F20\u56FE\u7684\u9501\u5B9A\u5F3A\u5EA6\u51B3\u5B9A\u6539\u52A8\u5E45\u5EA6\uFF0C\u5F3A\u9501\u7EF4\u5EA6\u4E25\u683C\u4E00\u81F4\u3001\u5F31\u9501\u7EF4\u5EA6\u53EA\u501F\u6C14\u8D28\uFF0C\u6784\u56FE\u59FF\u6001\u8BE5\u53D8\u7684\u8981\u771F\u53D8\uFF0C\u4E0D\u8BB8\u628A\u53C2\u8003\u56FE\u539F\u6837\u6216\u5FAE\u6539\u540E\u4EA4\u5DEE\u3002\u751F\u6210\u540E\u62FF\u5230\u56FE\u7247\u6587\u4EF6\u8DEF\u5F84\u3002` : `\u7528 media.image_gen \u771F\u751F\u6210\u56FE\u7247\uFF0C\u4E0D\u8981\u4F20\u4EFB\u4F55 images \u53C2\u8003\u56FE\uFF0Cprompt \u7528\u4E0B\u9762\u7684\u5B8C\u6574\u7B80\u62A5\uFF0C\u53EA\u6309\u63D0\u793A\u8BCD\u751F\u6210\u3002\u751F\u6210\u540E\u62FF\u5230\u56FE\u7247\u6587\u4EF6\u8DEF\u5F84\u3002` : imgRefs.length ? `\u7528 media.generate_video \u771F\u751F\u6210\u89C6\u9891\uFF08video_id \u4F20 "new"\uFF09\uFF0C\u628A\u4E0B\u9762\u7684\u5B8C\u6574\u7B80\u62A5\u4F5C\u4E3A task\uFF0Cfiles \u53C2\u6570\u539F\u6837\u590D\u5236\u53D6\u56FE\u547D\u4EE4\u6253\u5370\u7684 FILES_JSON \u6570\u7EC4\uFF08\u5171 ${imgRefs.length} \u5F20\u3001\u987A\u5E8F\u5373\u53C2\u8003\u56FE1\u2026\u53C2\u8003\u56FE${imgRefs.length}\uFF0C\u4E00\u5B57\u4E0D\u8BB8\u6539\u3001\u4E0D\u8BB8\u52A0 ~/\u3001\u4E0D\u8BB8\u6539\u6269\u5C55\u540D\u3001\u4E0D\u8BB8\u53EA\u4F20\u7B2C\u4E00\u5F20\u3001\u4E0D\u8BB8\u4F20 blob key\uFF09\u3002${durPlan && durPlan.segments.length > 1 ? `\u76EE\u6807\u603B\u65F6\u957F ${fmtSec(durPlan.sec)} \u79D2\u8D85\u8FC7\u5355\u6BB5\u4E0A\u9650 ${VIDEO_SEGMENT_MAX_SEC} \u79D2\uFF1A\u6309\u4E0B\u9762\u3010\u81EA\u52A8\u5206\u6BB5\u8854\u63A5\u3011\u5171 ${durPlan.segments.length} \u6BB5\uFF08${durPlan.segments.map(fmtSec).join("+")} \u79D2\uFF09\u9010\u6BB5\u751F\u6210\u3001\u540E\u6BB5\u627F\u63A5\u524D\u6BB5\u5C3E\u5E27\u3001\u6700\u540E\u62FC\u63A5\u6210\u4E00\u6761\uFF0C\u53EA\u4EA4\u62FC\u63A5\u540E\u7684\u5B8C\u6574\u6587\u4EF6\u3002` : `\u751F\u6210\u4E00\u6BB5 ${fmtSec(durPlan?.sec ?? 5)} \u79D2\u89C6\u9891\u3002`}\u751F\u6210\u53EF\u80FD\u9700\u8981\u51E0\u5206\u949F\uFF0C\u7B49\u5B83\u5B8C\u6210\u62FF\u5230\u89C6\u9891\u6587\u4EF6\u8DEF\u5F84\u3002` : `\u7528 media.generate_video \u771F\u751F\u6210\u89C6\u9891\uFF08video_id \u4F20 "new"\uFF09\uFF0C\u628A\u4E0B\u9762\u7684\u5B8C\u6574\u7B80\u62A5\u4F5C\u4E3A task\uFF0C\u4E0D\u8981\u4F20\u4EFB\u4F55 files \u53C2\u8003\u56FE\uFF0C\u53EA\u6309\u63D0\u793A\u8BCD\u751F\u6210\u3002${durPlan && durPlan.segments.length > 1 ? `\u76EE\u6807\u603B\u65F6\u957F ${fmtSec(durPlan.sec)} \u79D2\u8D85\u8FC7\u5355\u6BB5\u4E0A\u9650 ${VIDEO_SEGMENT_MAX_SEC} \u79D2\uFF1A\u6309\u4E0B\u9762\u3010\u81EA\u52A8\u5206\u6BB5\u8854\u63A5\u3011\u5171 ${durPlan.segments.length} \u6BB5\uFF08${durPlan.segments.map(fmtSec).join("+")} \u79D2\uFF09\u9010\u6BB5\u751F\u6210\u3001\u540E\u6BB5\u627F\u63A5\u524D\u6BB5\u5C3E\u5E27\u3001\u6700\u540E\u62FC\u63A5\u6210\u4E00\u6761\uFF0C\u53EA\u4EA4\u62FC\u63A5\u540E\u7684\u5B8C\u6574\u6587\u4EF6\u3002` : `\u751F\u6210\u4E00\u6BB5 ${fmtSec(durPlan?.sec ?? 5)} \u79D2\u89C6\u9891\u3002`}\u751F\u6210\u53EF\u80FD\u9700\u8981\u51E0\u5206\u949F\uFF0C\u7B49\u5B83\u5B8C\u6210\u62FF\u5230\u89C6\u9891\u6587\u4EF6\u8DEF\u5F84\u3002`;
  return [
    `\u3010\u65E0\u9650\u753B\u5E03 \xB7 ${args.kind === "image" ? "\u56FE\u7247" : "\u89C6\u9891"}\u751F\u6210\u4EFB\u52A1\u3011jobId=${args.jobId}\uFF0C\u8282\u70B9\u300C${args.title}\u300D`,
    isolated ? `\u8FD9\u662F\u5218\u6D0B\u5728\u300C\u65E0\u9650\u753B\u5E03\u300DSpace\uFF08slug: wu-xian-hua-bu\uFF09\u91CC\u70B9\u300C\u5143\u5B9D\u751F\u6210\u300D\u89E6\u53D1\u7684\u771F\u751F\u6210\u3002\u3010\u65E0\u53C2\u8003 \xB7 \u53EA\u6309\u63D0\u793A\u8BCD\u3011\u8FD9\u4E2A\u8282\u70B9\u6CA1\u6709\u8FDE\u7EBF\u3001\u6CA1\u6709 @\u4EFB\u4F55\u8282\u70B9\u6216\u53C2\u8003\u56FE\u5E93\uFF1A\u4E0D\u8BB8\u53C2\u8003\u753B\u5E03\u4E0A\u5176\u4ED6\u8282\u70B9\u3001\u9879\u76EE\u89D2\u8272/\u573A\u666F/\u98CE\u683C\u8D44\u4EA7\u3001\u4EE5\u524D\u751F\u6210\u8FC7\u7684\u6210\u54C1\u6216\u4EFB\u4F55\u5386\u53F2\u4EFB\u52A1\uFF0C\u53EA\u6309\u4E0B\u9762\u8FD9\u6761\u63D0\u793A\u8BCD\u548C\u9762\u677F\u53C2\u6570\u751F\u6210\uFF1B\u63D0\u793A\u8BCD\u4E0E\u9762\u677F\u53C2\u6570\u51B2\u7A81\u65F6\u4EE5\u63D0\u793A\u8BCD\u4E3A\u51C6\u3002\u5168\u7A0B\u5728\u753B\u5E03\u5185\u5B8C\u6210\uFF0C\u4E0D\u8981\u5728\u804A\u5929\u91CC\u4EA4\u4ED8\u3001\u4E0D\u8981\u5411\u5218\u6D0B\u53D1\u6D88\u606F\u6253\u6270\u3002` : `\u8FD9\u662F\u5218\u6D0B\u5728\u300C\u65E0\u9650\u753B\u5E03\u300DSpace\uFF08slug: wu-xian-hua-bu\uFF09\u91CC\u70B9\u300C\u5143\u5B9D\u751F\u6210\u300D\u89E6\u53D1\u7684\u771F\u751F\u6210\u3002\u4ED6 @\u5F15\u7528\u6216\u8FDE\u7EBF\u5582\u5165\u7684\u53C2\u8003\u56FE\u5C31\u662F\u8981\u771F\u6B63\u7528\u5230\u751F\u6210\u91CC\uFF1A\u56FE\u7247\u6587\u4EF6\u672C\u8EAB\u5FC5\u987B\u4F5C\u4E3A\u56FE\u7247\u8F93\u5165\u4F20\u7ED9\u6A21\u578B\uFF0C\u548C\u804A\u5929\u91CC\u4F20\u56FE\u540C\u7B49\u5BF9\u5F85\u3002\u6CA1\u88AB\u8FDE\u7EBF/@\u5230\u7684\u5176\u4ED6\u8282\u70B9\u4E0D\u8981\u53C2\u8003\u3002\u5168\u7A0B\u5728\u753B\u5E03\u5185\u5B8C\u6210\uFF0C\u4E0D\u8981\u5728\u804A\u5929\u91CC\u4EA4\u4ED8\u3001\u4E0D\u8981\u5411\u5218\u6D0B\u53D1\u6D88\u606F\u6253\u6270\u3002`,
    `\u6267\u884C\u6B65\u9AA4\uFF1A`,
    `1. \u5148\u8C03\u7528\u672C Space \u7684 updateGenJob action\uFF08slug: wu-xian-hua-bu\uFF09\uFF0C\u53C2\u6570 {jobId: "${args.jobId}", stage: "\u5143\u5B9D\u5DF2\u9886\u53D6\uFF0C\u6B63\u5728\u53D6\u53C2\u8003\u56FE\u5E76\u751F\u6210"}\uFF0C\u8BA9\u8282\u70B9\u663E\u793A\u751F\u6210\u4E2D\u3002`,
    resolveSteps,
    `2. ${genStep}`,
    retrySteps,
    `3. \u62FF\u5230\u6210\u54C1\u6587\u4EF6\u540E\uFF0C\u8C03\u7528 completeGenJob action\uFF08slug: wu-xian-hua-bu\uFF09\uFF0C\u53C2\u6570 {jobId: "${args.jobId}", file: {"$file": "<\u751F\u6210\u7684\u6587\u4EF6\u8DEF\u5F84>"}}${refsReportSpec}\uFF0C\u628A\u771F\u6587\u4EF6\u5199\u56DE\u8282\u70B9\u3002`,
    imgRefs.length ? `4. \u82E5\u751F\u6210\u5931\u8D25\u6216\u62FF\u4E0D\u5230\u6587\u4EF6\uFF08\u8DEF\u5F84\u7C7B\u9519\u8BEF\u5148\u6309\u4E0A\u9762\u81EA\u52A8\u91CD\u8BD5\u534F\u8BAE\u5904\u7406\u5B8C\uFF09\uFF0C\u8C03\u7528 failGenJob action\uFF0C\u53C2\u6570 {jobId: "${args.jobId}", error: "<\u5931\u8D25\u539F\u56E0\uFF1A\u54EA\u4E00\u6B65\u3001\u5DE5\u5177\u539F\u62A5\u9519>"}${refsReportSpec}\u3002\u4E0D\u8981\u53EA\u56DE\u6587\u5B57\u3001\u4E0D\u8981\u628A\u63D0\u793A\u8BCD\u5F53\u6210\u54C1\u3001\u4E0D\u8981\u8BA9\u7528\u6237\u624B\u52A8\u91CD\u8BD5\u78B0\u8FD0\u6C14\u3002` : `4. \u82E5\u751F\u6210\u5931\u8D25\u6216\u62FF\u4E0D\u5230\u6587\u4EF6\uFF0C\u8C03\u7528 failGenJob action\uFF0C\u53C2\u6570 {jobId: "${args.jobId}", error: "<\u5931\u8D25\u539F\u56E0\uFF1A\u54EA\u4E00\u6B65\u3001\u5DE5\u5177\u539F\u62A5\u9519>"}\u3002\u4E0D\u8981\u53EA\u56DE\u6587\u5B57\u3001\u4E0D\u8981\u628A\u63D0\u793A\u8BCD\u5F53\u6210\u54C1\u3002`,
    args.instruction.trim() ? `\u672C\u6B21\u8865\u5145\u8981\u6C42\uFF1A${args.instruction.trim()}` : "",
    (args.params.batchTotal ?? 1) > 1 ? `\u3010\u540C\u6279\u591A\u5F20\u3011\u7528\u6237\u5728\u751F\u6210\u9762\u677F\u9009\u4E86\u300C${args.params.count}\u300D\uFF0C\u672C\u6B21\u5171\u751F\u6210 ${args.params.batchTotal} \u5F20\uFF0C\u6BCF\u5F20\u662F\u72EC\u7ACB\u4EFB\u52A1\u3001\u72EC\u7ACB\u79CD\u5B50\u3002\u672C\u4EFB\u52A1\u53EA\u8D1F\u8D23\u7B2C ${args.params.batchIndex ?? 1} \u5F20/\u5171 ${args.params.batchTotal} \u5F20\uFF08\u79CD\u5B50 #${seed}\uFF09\uFF0C\u53EA\u751F\u6210\u8FD9\u4E00\u5F20\u6210\u54C1\u5199\u56DE\u672C jobId\uFF0C\u4E0D\u8981\u62FC\u56FE/\u591A\u5BAB\u683C\uFF0C\u4E5F\u4E0D\u8981\u66FF\u5176\u4ED6\u5F20\u751F\u6210\uFF1B\u753B\u9762\u4E0E\u540C\u6279\u5176\u4ED6\u5F20\u5728\u6784\u56FE\u3001\u59FF\u6001\u6216\u5149\u5F71\u4E0A\u8981\u6709\u53EF\u8FA8\u533A\u522B\u3002` : "",
    variationLines(seed, variation, args.kind, imgRefs.length > 0),
    `\u3010\u751F\u6210\u7B80\u62A5\u3011`,
    `\u63D0\u793A\u8BCD\uFF08@\u5F15\u7528\u5DF2\u66FF\u6362\u6210\u53C2\u8003\u56FE\u7F16\u53F7\uFF09\uFF1A${rewriteMentions(args.prompt, imgRefs)}`,
    (() => {
      const m = args.prompt.match(/\u3010(\u573A\u666F\u73AF\u5883|\u573A\u666F|\u80CC\u666F\u73AF\u5883)\u3011([\s\S]*?)(?=\u3010(?:\u4E3B\u4F53|\u76AE\u80A4\u8D28\u611F|\u52A8\u4F5C\u59FF\u6001|\u670D\u88C5\u6750\u8D28|\u573A\u666F\u73AF\u5883|\u80CC\u666F\u73AF\u5883|\u5149\u5F71\u903B\u8F91|\u6784\u56FE\u955C\u5934|\u8272\u8C03\u98CE\u683C|\u8FD0\u955C\u8FD0\u52A8|\u8FDE\u7EED\u6027|\u753B\u9762\u5E03\u5C40)\u3011|\[\u8D1F\u9762\u63D0\u793A\u8BCD\]|$)/);
      const t = (m?.[2] ?? "").trim();
      return t && t.length >= 18 && !/\u7EAF\u8272|\u5F71\u68DA|\u68DA\u62CD|\u65E0\u80CC\u666F|\u6CA1\u6709\u80CC\u666F/.test(t) ? `\u3010\u573A\u666F\u751F\u6210\u4F9D\u636E\u3011\u573A\u666F\u6309\u63D0\u793A\u8BCD\u3010${m[1]}\u3011\u6BB5\u751F\u6210\uFF1A${t}\u3002\u5730\u70B9/\u65F6\u95F4/\u5929\u6C14/\u80CC\u666F\u5143\u7D20/\u7A7A\u95F4\u5C42\u6B21\u4EE5\u8FD9\u4E00\u6BB5\u4E3A\u51C6${imgRefs.some((r) => r.category === "\u573A\u666F" || r.type === "scene") ? "\uFF0C\u5E76\u4E0E\u6807\u6CE8\u9501\u573A\u666F\u7684\u53C2\u8003\u56FE\u7A7A\u95F4\u9648\u8BBE\u4FDD\u6301\u4E00\u81F4" : ""}\uFF0C\u4E0D\u8981\u6362\u6210\u522B\u7684\u5730\u70B9\u3002` : isolated ? "\u3010\u573A\u666F\u751F\u6210\u4F9D\u636E\u3011\u63D0\u793A\u8BCD\u6CA1\u6709\u3010\u573A\u666F\u73AF\u5883\u3011\u6BB5\uFF1A\u80CC\u666F\u5B8C\u5168\u6309\u63D0\u793A\u8BCD\u672C\u8EAB\u5199\u7684\u5185\u5BB9\u51FA\uFF0C\u63D0\u793A\u8BCD\u5199\u4E86\u4EC0\u4E48\u573A\u666F\u5C31\u51FA\u4EC0\u4E48\u573A\u666F\uFF0C\u6CA1\u5199\u5C31\u7528\u4E0E\u4E3B\u4F53\u76F8\u914D\u7684\u7B80\u6D01\u80CC\u666F\uFF0C\u4E0D\u8981\u4ECE\u5176\u4ED6\u8282\u70B9\u6216\u5386\u53F2\u6210\u54C1\u501F\u573A\u666F\u3002" : "\u3010\u573A\u666F\u751F\u6210\u4F9D\u636E\u3011\u63D0\u793A\u8BCD\u6CA1\u6709\u80FD\u751F\u6210\u771F\u5B9E\u573A\u666F\u7684\u3010\u573A\u666F\u73AF\u5883\u3011\u6BB5\uFF08\u6216\u5199\u7684\u662F\u7EAF\u8272\u68DA\u62CD\u80CC\u666F\uFF09\uFF1A\u80CC\u666F\u6309\u63D0\u793A\u8BCD\u4E0E\u53C2\u8003\u56FE\u539F\u6837\u51FA\uFF0C\u4E0D\u8981\u81EA\u884C\u53D1\u660E\u7AF9\u6797\u3001\u8857\u9053\u7B49\u65B0\u573A\u666F\uFF1B\u7528\u6237\u60F3\u52A0\u573A\u666F\u4F1A\u6539\u63D0\u793A\u8BCD\u7684\u573A\u666F\u6BB5\u6216 @\u573A\u666F\u5E93\u3002";
    })(),
    args.negative.trim() ? `\u8D1F\u9762\u8BCD\uFF08\u5FC5\u987B\u907F\u514D\uFF09\uFF1A${args.negative}` : "",
    args.kind === "video" ? args.dialogue.trim() ? `\u53F0\u8BCD/\u65C1\u767D\uFF1A${args.dialogue}` : "\u65E0\u53F0\u8BCD\uFF1B\u5982\u9700\u58F0\u97F3\uFF0C\u7528\u4E0E\u753B\u9762\u5339\u914D\u7684\u73AF\u5883\u97F3/\u914D\u4E50\uFF0C\u4E0D\u8981\u4E71\u52A0\u5BF9\u767D\u3002" : "",
    paramsLines(args.params),
    args.kind === "video" ? videoDurationLines(args.prompt, args.params.duration) : "",
    isolated ? `\u53C2\u8003\u6E05\u5355\uFF1A\u65E0\u53C2\u8003\u56FE\u3001\u65E0\u6587\u5B57\u53C2\u8003\u3001\u65E0\u9879\u76EE\u4E0A\u4E0B\u6587\u3002\u672C\u6B21\u53EA\u6309\u4E0A\u9762\u7684\u63D0\u793A\u8BCD\u751F\u6210\uFF0C\u4E0D\u8981\u53C2\u8003\u4EFB\u4F55\u5176\u4ED6\u4E1C\u897F\u3002` : `\u53C2\u8003\u6E05\u5355\uFF08\u56FE\u7247\u4E0E\u4F20\u5165\u6A21\u578B\u7684\u987A\u5E8F\u4E00\u4E00\u5BF9\u5E94\uFF1B\u6BCF\u5F20\u9501\u4EC0\u4E48\u3001\u9501\u5B9A\u5F3A\u5EA6\u591A\u9AD8\u5DF2\u6807\u6CE8\uFF1A\u5F3A\u9501\u7EF4\u5EA6\u5FC5\u987B\u4E0E\u5BF9\u5E94\u53C2\u8003\u56FE\u4E25\u683C\u4E00\u81F4\uFF0C\u5F31\u9501\u7EF4\u5EA6\u53EA\u501F\u6C14\u8D28\u5141\u8BB8\u660E\u663E\u6539\u53D8\uFF1B\u4E0D\u5F97\u65B0\u589E\u53C2\u8003\u4E0E\u63D0\u793A\u8BCD\u91CC\u90FD\u6CA1\u6709\u7684\u7532\u80C4/\u914D\u9970/\u9053\u5177\uFF09\uFF1A
${refsText}`,
    imgRefs.some((r) => r.category) ? `\u3010\u53C2\u8003\u56FE\u5E93\u5B66\u4E60\u8981\u6C42\u2014\u2014\u7528\u6237 @\u4E86\u5206\u7C7B\u5E93/\u5E93\u56FE\uFF0C\u5FC5\u987B\u771F\u770B\u771F\u5B66\uFF0C\u4E0D\u8BB8\u7CCA\u5F04\u3011\u5E26\u300C\u53C2\u8003\u56FE\u5E93\u5206\u7C7B\u300D\u7684\u53C2\u8003\u56FE\u662F\u7528\u6237\u4E13\u95E8\u5B58\u8FDB\u56FE\u5E93\u8BA9\u4F60\u5B66\u4E60\u7684\uFF1A\u751F\u6210\u524D\u9010\u5F20\u6253\u5F00\u56FE\u7247\u6587\u4EF6\u4ED4\u7EC6\u770B\uFF0C\u6309\u5176\u5206\u7C7B\u53EA\u5B66\u5BF9\u5E94\u7EF4\u5EA6\uFF08\u5982\u5149\u5F71\u5206\u7C7B\u5B66\u5149\u6E90\u65B9\u5411/\u786C\u67D4\u5149/\u9634\u5F71\u4F4D\u7F6E/\u660E\u6697\u5BF9\u6BD4\uFF0C\u76AE\u80A4\u8D28\u611F\u5206\u7C7B\u5B66\u80A4\u8272/\u6BDB\u5B54/\u5149\u6CFD/\u5986\u611F\uFF0C\u4EBA\u7269\u4E94\u5B98\u5206\u7C7B\u5B66\u8138\u578B/\u773C\u5F62\u773C\u795E/\u7709\u9F3B\u5507/\u6807\u8BB0\u4F4D\u7F6E\uFF0C\u670D\u88C5\u9020\u578B\u5B66\u6750\u8D28\u8936\u76B1\uFF0C\u6784\u56FE\u955C\u5934\u5B66\u666F\u522B\u89D2\u5EA6\u7126\u8DDD\u666F\u6DF1\uFF0C\u8272\u8C03\u98CE\u683C\u5B66\u8272\u6E29\u9971\u548C\u4E0E\u8D28\u611F\uFF0C\u573A\u666F\u5B66\u7A7A\u95F4\u4E0E\u9648\u8BBE\uFF09\uFF0C\u5E76\u628A\u5B66\u5230\u7684\u7279\u5F81\u771F\u5B9E\u843D\u8FDB\u6210\u54C1\u5BF9\u5E94\u7EF4\u5EA6\uFF1B\u6E05\u5355\u91CC\u9644\u7684\u300C\u53CD\u63A8\u63D0\u793A\u8BCD\u300D\u662F\u5BF9\u8BE5\u56FE\u672C\u8EAB\u7684\u62C6\u89E3\uFF0C\u4E0E\u56FE\u7247\u6587\u4EF6\u4E00\u8D77\u5BF9\u7167\u4F7F\u7528\u3002\u4E0D\u8981\u628A\u5E93\u56FE\u91CC\u65E0\u5173\u7EF4\u5EA6\u7684\u4EBA\u7269/\u573A\u666F\u6574\u5F20\u7167\u6284\u8FDB\u6210\u54C1\uFF0C\u9664\u975E\u63D0\u793A\u8BCD\u660E\u786E\u8981\u6C42\u590D\u523B\u8BE5\u56FE\u3002\u9501\u5B9A\u5F3A\u5EA6\u4E3A\u5F31\u9501\u7684\u5E93\u56FE\u53EA\u501F\u8BE5\u7EF4\u5EA6\u7684\u6C14\u8D28\u4E0E\u5927\u81F4\u7279\u5F81\uFF0C\u5141\u8BB8\u6309\u65B0\u63D0\u793A\u8BCD\u660E\u663E\u6539\u53D8\u3002` : "",
    effectiveContext.trim() ? `\u8FDE\u7EBF/@\u4E0A\u4E0B\u6587\uFF08\u53EA\u6765\u81EA\u4E0E\u672C\u8282\u70B9\u8FDE\u7EBF\u6216\u88AB @ \u7684\u8282\u70B9\uFF0C\u4FDD\u6301\u8FDE\u7EED\u6027\uFF1B\u6CA1\u8FDE\u7EBF\u6CA1 @ \u7684\u8282\u70B9\u4E0D\u5728\u8FD9\u91CC\uFF0C\u4E0D\u8981\u53C2\u8003\uFF09\uFF1A
${effectiveContext}` : "",
    args.kind === "image" ? `\u6210\u7247\u8981\u6C42\uFF1A\u6309\u6BD4\u4F8B ${args.params.ratio} \u751F\u6210\uFF0C\u753B\u9762\u65E0\u5B57\u5E55\u65E0\u6C34\u5370\uFF0C\u4EBA\u7269\u4E0D\u5D29\u574F\uFF0C\u8EAB\u9AD8\u6BD4\u4F8B\u81EA\u7136\u3002\u53EA\u751F\u6210\u8FD9\u4E00\u4E2A\u8282\u70B9\u7684\u56FE\uFF0C\u4E0D\u8981\u6539\u52A8\u5176\u4ED6\u8282\u70B9\u3002` : `\u6210\u7247\u8981\u6C42\uFF1A\u6309\u4E0A\u9762\u6BD4\u4F8B\u751F\u6210\uFF0C\u603B\u65F6\u957F\u8D34\u8FD1 ${fmtSec(durPlan?.sec ?? 5)} \u79D2${durPlan && durPlan.segments.length > 1 ? `\uFF08\u5206 ${durPlan.segments.length} \u6BB5 ${durPlan.segments.map(fmtSec).join("+")} \u79D2\u8854\u63A5\u62FC\u63A5\uFF0C\u53EA\u4EA4\u62FC\u63A5\u540E\u7684\u5B8C\u6574\u6587\u4EF6\uFF09` : ""}\uFF0C\u52A8\u4F5C\u8FDE\u8D2F\u771F\u5B9E\u3001\u4E0D\u538B\u7F29\u4E0D\u622A\u65AD\uFF0C\u753B\u9762\u65E0\u5B57\u5E55\u65E0\u6C34\u5370\uFF0C\u4EBA\u7269\u4E0D\u5D29\u574F\u3002\u53EA\u751F\u6210\u8FD9\u4E00\u4E2A\u8282\u70B9\u7684\u7247\u6BB5\uFF0C\u4E0D\u8981\u6539\u52A8\u5176\u4ED6\u8282\u70B9\u3002`
  ].filter(Boolean).join(`

`);
}
function base64ToBytes(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0;i < bin.length; i++)
    bytes[i] = bin.charCodeAt(i);
  return bytes;
}
function extForMime(mime) {
  if (mime.includes("mp4"))
    return "mp4";
  if (mime.includes("webm"))
    return "webm";
  if (mime.includes("quicktime"))
    return "mov";
  if (mime.includes("png"))
    return "png";
  if (mime.includes("jpeg") || mime.includes("jpg"))
    return "jpg";
  if (mime.includes("webp"))
    return "webp";
  return "bin";
}
var Actions = {
  getState: defineAction({
    description: "\u8BFB\u53D6\u65E0\u9650\u753B\u5E03\u5DE5\u4F5C\u53F0\u7684\u5168\u90E8\u6301\u4E45\u5316\u6570\u636E\uFF08\u9879\u76EE\u3001\u8282\u70B9\u3001\u8FDE\u7EBF\u3001\u8D44\u4EA7\u3001Skill\u3001\u5FEB\u7167\uFF09\u3002",
    request: object({}),
    response: object({
      data: string2().nullable(),
      updatedAt: string2().nullable()
    }),
    async handler(ctx) {
      const db = ctx.db();
      const rows = await db.select().from(workspaceState).where(eq(workspaceState.id, 1)).limit(1);
      const row = rows[0];
      return {
        data: row ? row.data : null,
        updatedAt: row ? row.updatedAt.toISOString() : null
      };
    }
  }),
  saveState: defineAction({
    description: "\u4FDD\u5B58\u65E0\u9650\u753B\u5E03\u5DE5\u4F5C\u53F0\u7684\u5168\u90E8\u6570\u636E\uFF08\u81EA\u52A8\u4FDD\u5B58\u8C03\u7528\uFF09\u3002",
    request: object({ data: string2().min(2).max(8000000) }),
    response: object({ ok: boolean2(), updatedAt: string2() }),
    async handler(ctx, args) {
      JSON.parse(args.data);
      const db = ctx.db();
      const now = new Date;
      const existing = await db.select({ id: workspaceState.id }).from(workspaceState).where(eq(workspaceState.id, 1)).limit(1);
      if (existing.length > 0) {
        await db.update(workspaceState).set({ data: args.data, updatedAt: now }).where(eq(workspaceState.id, 1));
      } else {
        await db.insert(workspaceState).values({ id: 1, data: args.data, updatedAt: now });
      }
      return { ok: true, updatedAt: now.toISOString() };
    }
  }),
  generateNode: defineAction({
    description: "\u8BA9\u5143\u5B9D\uFF08Muse\uFF09\u4E3A\u5355\u4E2A\u753B\u5E03\u8282\u70B9\u751F\u6210\u6216\u91CD\u5199\u5185\u5BB9\uFF1A\u5267\u672C\u3001\u89D2\u8272\u5361\u3001\u573A\u666F/\u7269\u54C1/\u98CE\u683C\u8BBE\u5B9A\u3001\u56FE\u7247/\u89C6\u9891\u63D0\u793A\u8BCD\u3001\u914D\u97F3\u7A3F\u3001\u5B57\u5E55\u3001\u526A\u8F91\u65B9\u6848\u6216\u4EA4\u4ED8\u6E05\u5355\uFF1B\u56FE\u7247\u7C7B\u8282\u70B9\u53EF\u540C\u65F6\u751F\u6210\u9884\u89C8\u56FE\u3002",
    request: object({
      node: object({
        type: nodeType,
        title: string2().max(200),
        content: string2().max(PROMPT_MAX),
        prompt: string2().max(PROMPT_MAX),
        negative: string2().max(PROMPT_MAX),
        dialogue: string2().max(PROMPT_MAX),
        note: string2().max(PROMPT_MAX),
        shotSize: string2().max(40),
        movement: string2().max(40),
        focal: string2().max(40),
        lighting: string2().max(200),
        style: string2().max(200),
        ratio: string2().max(20),
        duration: string2().max(20),
        firstFrame: string2().max(PROMPT_MAX),
        lastFrame: string2().max(PROMPT_MAX),
        targetModel: string2().max(60)
      }),
      context: string2().max(CONTEXT_MAX),
      instruction: string2().max(PROMPT_MAX),
      withPreview: boolean2(),
      seed: number2().int().min(0).max(999999999).optional()
    }),
    response: object({
      ok: boolean2(),
      error: string2(),
      title: string2(),
      content: string2(),
      prompt: string2(),
      negative: string2(),
      dialogue: string2(),
      note: string2(),
      firstFrame: string2(),
      lastFrame: string2(),
      shotSize: string2(),
      movement: string2(),
      previewUrl: string2(),
      previewNote: string2()
    }),
    async handler(ctx, args) {
      const empty = {
        title: "",
        content: "",
        prompt: "",
        negative: "",
        dialogue: "",
        note: "",
        firstFrame: "",
        lastFrame: "",
        shotSize: "",
        movement: "",
        previewUrl: "",
        previewNote: ""
      };
      const n = args.node;
      const prompt = [
        `\u4EFB\u52A1\uFF1A\u4E3A\u753B\u5E03\u4E2D\u7684\u4E00\u4E2A\u8282\u70B9\u751F\u6210\u5185\u5BB9\u3002\u8282\u70B9\u7C7B\u578B\uFF1A${n.type}\u3002`,
        NODE_TASK[n.type],
        args.instruction.trim() ? `\u7528\u6237\u8865\u5145\u8981\u6C42\uFF1A${args.instruction.trim()}` : "",
        `\u5F53\u524D\u8282\u70B9\u6807\u9898\uFF1A${n.title || "\uFF08\u672A\u547D\u540D\uFF09"}`,
        n.content.trim() ? `\u5F53\u524D\u5185\u5BB9\uFF08\u5728\u6B64\u57FA\u7840\u4E0A\u5B8C\u5584\u6216\u6309\u8981\u6C42\u91CD\u5199\uFF09\uFF1A
${n.content}` : "\u5F53\u524D\u5185\u5BB9\u4E3A\u7A7A\uFF0C\u8BF7\u4ECE\u96F6\u751F\u6210\u3002",
        n.prompt.trim() ? `\u5F53\u524D\u63D0\u793A\u8BCD\uFF1A
${n.prompt}` : "",
        n.dialogue.trim() ? `\u5F53\u524D\u53F0\u8BCD\uFF1A${n.dialogue}` : "",
        n.note.trim() ? `\u5F53\u524D\u5907\u6CE8/\u9501\u5B9A\u8BCD\uFF1A${n.note}` : "",
        (() => {
          const sel = [["\u666F\u522B", n.shotSize], ["\u8FD0\u955C", n.movement], ["\u7126\u8DDD", n.focal], ["\u706F\u5149", n.lighting], ["\u98CE\u683C", n.style]].filter(([, v]) => v.trim()).map(([k, v]) => `${k} ${v.trim()}`);
          const unsel = [["\u666F\u522B", n.shotSize], ["\u8FD0\u955C", n.movement], ["\u7126\u8DDD", n.focal], ["\u706F\u5149", n.lighting], ["\u98CE\u683C", n.style]].filter(([, v]) => !v.trim()).map(([k]) => k);
          return `\u955C\u5934\u53C2\u6570\uFF08\u7528\u6237\u4E3B\u52A8\u9009\u7684\u624D\u751F\u6548\uFF09\uFF1A${sel.length ? sel.join("\uFF0C") : "\u65E0"}\uFF1B\u6BD4\u4F8B ${n.ratio}\uFF0C\u65F6\u957F ${n.duration}\u3002${unsel.length ? `${unsel.join("\u3001")}\u7528\u6237\u6CA1\u9009\uFF0C\u4E0D\u8981\u5F53\u6210\u5DF2\u5B9A\u7684\u9ED8\u8BA4\u955C\u5934\u53C2\u6570\uFF0C\u4E5F\u4E0D\u8981\u5728\u63D0\u793A\u8BCD\u91CC\u66FF\u4ED6\u8865\u4E0A\u6CA1\u9009\u7684\u955C\u5934\uFF08\u63D0\u793A\u8BCD/\u5185\u5BB9\u91CC\u660E\u786E\u5199\u4E86\u7684\u9664\u5916\uFF09\u3002` : ""}`;
        })(),
        n.firstFrame.trim() ? `\u9996\u5E27\u8BF4\u660E\uFF1A${n.firstFrame}` : "",
        n.lastFrame.trim() ? `\u5C3E\u5E27\u8BF4\u660E\uFF1A${n.lastFrame}` : "",
        n.targetModel && n.targetModel !== "\u5143\u5B9D" ? `\u63D0\u793A\u8BCD\u76EE\u6807\u6807\u6CE8\uFF1A${n.targetModel}\uFF08\u4EC5\u6807\u6CE8\uFF0C\u4E0D\u94FE\u63A5\u8BE5\u6A21\u578B\uFF09\u3002` : "\u751F\u6210\u5F15\u64CE\uFF1A\u5143\u5B9D\u3002",
        args.context.trim() ? `\u8FDE\u7EBF/@\u4E0A\u4E0B\u6587\uFF08\u53EA\u6765\u81EA\u4E0E\u672C\u8282\u70B9\u8FDE\u7EBF\u6216\u88AB @ \u7684\u8282\u70B9\uFF0C\u4FDD\u6301\u8FDE\u7EED\u6027\uFF1B\u6CA1\u8FDE\u7EBF\u6CA1 @ \u7684\u8282\u70B9\u4E0D\u8981\u53C2\u8003\uFF09\uFF1A
${args.context}` : "\u3010\u65E0\u53C2\u8003\u3011\u672C\u8282\u70B9\u6CA1\u6709\u8FDE\u7EBF\u3001\u6CA1\u6709 @\u4EFB\u4F55\u8282\u70B9\uFF1A\u53EA\u6309\u672C\u8282\u70B9\u81EA\u5DF1\u7684\u6807\u9898\u3001\u5185\u5BB9\u4E0E\u63D0\u793A\u8BCD\u751F\u6210\uFF0C\u4E0D\u8981\u53C2\u8003\u753B\u5E03\u4E0A\u5176\u4ED6\u8282\u70B9\u3001\u9879\u76EE\u89D2\u8272/\u573A\u666F/\u98CE\u683C\u8D44\u4EA7\u6216\u5386\u53F2\u6210\u54C1\u7684\u5F62\u8C61\u4E0E\u8BBE\u5B9A\u3002",
        "\u6CA1\u6709\u5BF9\u5E94\u5185\u5BB9\u7684\u5B57\u6BB5\u8FD4\u56DE\u7A7A\u5B57\u7B26\u4E32\uFF1BshotSize/movement \u53EA\u5728\u7528\u6237\u5DF2\u9009\u3001\u6216\u63D0\u793A\u8BCD/\u5185\u5BB9\u91CC\u660E\u786E\u5199\u4E86\u666F\u522B\u8FD0\u955C\u65F6\u624D\u586B\u5BF9\u5E94\u503C\uFF0C\u7528\u6237\u6CA1\u9009\u53C8\u6CA1\u5199\u5C31\u8FD4\u56DE\u7A7A\u5B57\u7B26\u4E32\uFF0C\u4E0D\u8981\u66FF\u4ED6\u5B9A\u9ED8\u8BA4\u666F\u522B\u8FD0\u955C\u3002"
      ].filter(Boolean).join(`

`);
      try {
        const r = await ctx.inference.complete(prompt, {
          system: SYSTEM,
          schema: nodeResult,
          timeout_secs: 180
        });
        let previewUrl = "";
        let previewNote = "";
        if (args.withPreview && (r.prompt.trim() || n.prompt.trim())) {
          try {
            const orientation = n.ratio === "9:16" || n.ratio === "3:4" || n.ratio === "4:5" ? "portrait" : n.ratio === "1:1" ? "square" : "landscape";
            const media = await ctx.tool.generate_media(`${r.prompt || n.prompt}
\u753B\u9762\u6BD4\u4F8B ${n.ratio}${n.style.trim() ? `\uFF0C\u98CE\u683C ${n.style.trim()}` : ""}\uFF0C\u65E0\u6587\u5B57\u6C34\u5370\u3002
${variationLines(args.seed ?? Math.floor(Math.random() * 900000000) + 1e8, "\u660E\u663E\u53D8\u5316", "image", false)}`, { orientation });
            previewUrl = media.url;
            previewNote = "\u9884\u89C8\u56FE\u7531\u5143\u5B9D\u751F\u6210";
          } catch (e) {
            previewNote = `\u9884\u89C8\u56FE\u751F\u6210\u5931\u8D25\uFF08\u63D0\u793A\u8BCD\u5DF2\u751F\u6210\uFF0C\u53EF\u91CD\u8BD5\uFF09\uFF1A${errText(e)}`;
          }
        }
        return { ok: true, error: "", ...r, previewUrl, previewNote };
      } catch (e) {
        return { ok: false, error: `\u5143\u5B9D\u751F\u6210\u5931\u8D25\uFF1A${errText(e)}`, ...empty };
      }
    }
  }),
  generateChain: defineAction({
    description: "\u8BA9\u5143\u5B9D\uFF08Muse\uFF09\u7406\u89E3\u4E00\u53E5\u8BDD\u60F3\u6CD5\uFF08\u6216\u67D0\u4E2A Skill \u6A21\u677F\uFF09\uFF0C\u751F\u6210\u5B8C\u6574\u521B\u4F5C\u94FE\u5185\u5BB9\uFF1A\u5267\u672C\u3001\u89D2\u8272\u3001\u573A\u666F\u3001\u98CE\u683C\u3001\u9010\u955C\u56FE\u7247/\u89C6\u9891\u63D0\u793A\u8BCD\u3001\u914D\u97F3\u3001\u5B57\u5E55\u3001\u526A\u8F91\u4E0E\u5BFC\u51FA\u65B9\u6848\u3002",
    request: object({
      idea: string2().trim().min(1).max(PROMPT_MAX),
      genre: string2().max(40),
      shots: number2().int().min(1).max(16),
      skillName: string2().max(80),
      skillDesc: string2().max(400),
      targetModel: string2().max(60)
    }),
    response: object({
      ok: boolean2(),
      error: string2(),
      chain: chainResult.nullable()
    }),
    async handler(ctx, args) {
      const prompt = [
        args.skillName ? `\u4EFB\u52A1\uFF1A\u6309 Skill\u300C${args.skillName}\u300D\u7684\u6A21\u677F\u751F\u6210\u5185\u5BB9\u586B\u5165\u8282\u70B9\u94FE\u3002Skill \u8BF4\u660E\uFF1A${args.skillDesc}` : "\u4EFB\u52A1\uFF1A\u7406\u89E3\u7528\u6237\u7684\u4E00\u53E5\u8BDD\u60F3\u6CD5\uFF0C\u751F\u6210\u4E00\u6761\u5B8C\u6574\u7684\u5F71\u89C6\u521B\u4F5C\u8282\u70B9\u94FE\u5185\u5BB9\u3002",
        `\u60F3\u6CD5\uFF1A${args.idea}`,
        `\u7C7B\u578B\uFF1A${args.genre}\u3002\u5206\u955C\u6570\uFF1A\u6B63\u597D ${args.shots} \u955C\uFF0C\u6BCF\u955C\u7EA6 5 \u79D2\u3002`,
        args.targetModel && args.targetModel !== "\u5143\u5B9D" ? `\u63D0\u793A\u8BCD\u76EE\u6807\u6807\u6CE8\uFF1A${args.targetModel}\uFF08\u4EC5\u6807\u6CE8\uFF0C\u4E0D\u94FE\u63A5\u8BE5\u6A21\u578B\uFF09\u3002` : "\u751F\u6210\u5F15\u64CE\uFF1A\u5143\u5B9D\u3002",
        "\u8981\u6C42\uFF1A",
        "- scriptContent \u662F\u5B8C\u6574\u5267\u672C/\u5927\u7EB2\uFF1A\u6897\u6982\u3001\u4E3B\u9898\u3001\u4EBA\u7269\u3001\u7ED3\u6784\u3001\u5206\u955C\u6897\u6982\u4E0E\u5173\u952E\u53F0\u8BCD\uFF0C\u4E0D\u8981\u53EA\u5199\u63D0\u7EB2\u53E3\u53F7\u3002",
        "- character \u7ED9\u51FA\u89D2\u8272\u5361\u4E0E\u4E09\u89C6\u56FE\u8BBE\u5B9A\u56FE\u63D0\u793A\u8BCD\uFF0ClockWords \u662F\u4E00\u4E32\u56FA\u5B9A\u7684\u4E00\u81F4\u6027\u9501\u5B9A\u8BCD\uFF1Bscene \u7ED9\u51FA\u573A\u666F\u8BBE\u5B9A\u3001\u6982\u5FF5\u56FE\u63D0\u793A\u8BCD\u4E0E\u9501\u5B9A\u8BCD\uFF1Bstyle \u7ED9\u51FA\u7EDF\u4E00\u89C6\u89C9\u98CE\u683C\u4E0E\u53EF\u590D\u7528\u98CE\u683C\u63D0\u793A\u8BCD\u4E32\u3002",
        `- shots \u6B63\u597D ${args.shots} \u9879\uFF0C\u987A\u5E8F\u5373\u53D9\u4E8B\u987A\u5E8F\uFF0C\u666F\u522B\u4E0E\u8FD0\u955C\u8981\u6709\u53D8\u5316\u548C\u8282\u594F\uFF08\u5EFA\u7ACB\u2192\u63A8\u8FDB\u2192\u8F6C\u6298\u2192\u9AD8\u6F6E\u2192\u6536\u675F\uFF09\u3002\u6BCF\u955C imagePrompt \u662F\u53EF\u76F4\u63A5\u7528\u7684\u5206\u955C\u56FE\u63D0\u793A\u8BCD\uFF0CvideoPrompt \u662F\u5206\u6BB5\u7684\u7535\u5F71\u7EA7\u89C6\u9891\u63D0\u793A\u8BCD\uFF08\u4E3B\u4F53/\u52A8\u4F5C/\u666F\u522B\u673A\u4F4D/\u8FD0\u955C/\u5149\u5F71/\u6C1B\u56F4/\u8FDE\u7EED\u6027\uFF09\uFF0C\u6BCF\u955C\u90FD\u5E26\u4E0A\u89D2\u8272\u4E0E\u573A\u666F\u9501\u5B9A\u8BCD\uFF1Bdialogue \u5199\u672C\u955C\u53F0\u8BCD\u6216\u65C1\u767D\uFF08\u65E0\u53F0\u8BCD\u5199\u7A7A\u5B57\u7B26\u4E32\uFF09\uFF1BfirstFrame/lastFrame \u5199\u9996\u5C3E\u5E27\u8BF4\u660E\u5E76\u4E0E\u76F8\u90BB\u955C\u8854\u63A5\uFF1Bnegative \u5199\u8D1F\u9762\u8BCD\u3002`,
        "- audio \u7ED9\u914D\u97F3\u4E0E\u97F3\u4E50\u97F3\u6548\u65B9\u6848\uFF0Cdialogue \u662F\u9010\u53E5\u914D\u97F3\u7A3F\uFF08\u6807\u6CE8\u60C5\u7EEA/\u8BED\u901F/\u505C\u987F\uFF09\uFF1Bsubtitle.content \u662F\u9010\u6761\u5B57\u5E55\u6587\u6848\uFF08\u5E26\u4F30\u7B97\u65F6\u95F4\u7801\uFF09\uFF1Bedit.content \u662F\u526A\u8F91\u65B9\u6848\uFF08\u987A\u5E8F/\u65F6\u957F/\u8F6C\u573A/\u97F3\u4E50\u97F3\u6548\u70B9\uFF09\uFF1BexportPlan.content \u662F\u4EA4\u4ED8\u6E05\u5355\u3002",
        "- \u6240\u6709\u5185\u5BB9\u4E92\u76F8\u54AC\u5408\uFF1A\u540C\u4E00\u4EBA\u7269\u3001\u540C\u4E00\u573A\u666F\u3001\u540C\u4E00\u98CE\u683C\uFF0C\u53F0\u8BCD\u4E0E\u5B57\u5E55\u4E0E\u5206\u955C\u5BF9\u5E94\u3002"
      ].join(`
`);
      try {
        const chain = await ctx.inference.complete(prompt, {
          system: SYSTEM,
          schema: chainResult,
          timeout_secs: 300
        });
        return { ok: true, error: "", chain };
      } catch (e) {
        return { ok: false, error: `\u5143\u5B9D\u751F\u6210\u5931\u8D25\uFF1A${errText(e)}`, chain: null };
      }
    }
  }),
  fillSkillNodes: defineAction({
    description: "\u8BA9\u5143\u5B9D\uFF08Muse\uFF09\u6309\u81EA\u5B9A\u4E49 Skill \u7684\u8282\u70B9\u7ED3\u6784\u4E0E\u7528\u6237\u60F3\u6CD5\uFF0C\u4E3A\u6BCF\u4E2A\u8282\u70B9\u751F\u6210\u5B9E\u9645\u5185\u5BB9\uFF08\u4E0D\u662F\u7A7A\u6A21\u677F\uFF09\u3002",
    request: object({
      idea: string2().trim().min(1).max(PROMPT_MAX),
      skillName: string2().max(80),
      nodes: array(object({
        id: string2().max(80),
        type: nodeType,
        title: string2().max(200),
        content: string2().max(PROMPT_MAX),
        prompt: string2().max(PROMPT_MAX)
      })).min(1).max(40)
    }),
    response: object({
      ok: boolean2(),
      error: string2(),
      items: array(object({
        id: string2(),
        content: string2(),
        prompt: string2(),
        negative: string2(),
        dialogue: string2(),
        note: string2()
      }))
    }),
    async handler(ctx, args) {
      const listing = args.nodes.map((n, i) => `${i + 1}. id=${n.id} \u7C7B\u578B=${n.type} \u6807\u9898=${n.title}
   \u6A21\u677F\u5185\u5BB9\uFF1A${n.content || "\uFF08\u7A7A\uFF09"}
   \u6A21\u677F\u63D0\u793A\u8BCD\uFF1A${n.prompt || "\uFF08\u7A7A\uFF09"}`).join(`
`);
      const prompt = [
        `\u4EFB\u52A1\uFF1A\u5957\u7528\u81EA\u5B9A\u4E49 Skill\u300C${args.skillName}\u300D\uFF0C\u6309\u5B83\u7684\u8282\u70B9\u7ED3\u6784\u4E3A\u6BCF\u4E2A\u8282\u70B9\u751F\u6210\u5B9E\u9645\u5185\u5BB9\uFF0C\u586B\u6EE1\u800C\u4E0D\u662F\u7559\u7A7A\u6A21\u677F\u3002`,
        `\u7528\u6237\u60F3\u6CD5\uFF1A${args.idea}`,
        `\u8282\u70B9\u6E05\u5355\uFF1A
${listing}`,
        "\u6BCF\u4E2A\u8282\u70B9\u6309\u5176\u7C7B\u578B\u4EA7\u51FA\uFF1A\u5267\u672C\u7ED9\u5B8C\u6574\u5927\u7EB2\uFF0C\u89D2\u8272\u7ED9\u89D2\u8272\u5361\u4E0E\u9501\u5B9A\u8BCD\uFF08note\uFF09\uFF0C\u573A\u666F/\u7269\u54C1/\u98CE\u683C\u7ED9\u8BBE\u5B9A\u4E0E\u63D0\u793A\u8BCD\uFF0C\u56FE\u7247\u7ED9\u56FE\u7247\u63D0\u793A\u8BCD\uFF0C\u89C6\u9891\u7ED9\u5206\u6BB5\u7535\u5F71\u7EA7\u89C6\u9891\u63D0\u793A\u8BCD\u4E0E\u8D1F\u9762\u8BCD\uFF0C\u914D\u97F3\u7ED9\u53F0\u8BCD\u914D\u97F3\u7A3F\uFF08dialogue\uFF09\uFF0C\u5B57\u5E55\u7ED9\u5B57\u5E55\u6587\u6848\uFF0C\u526A\u8F91\u7ED9\u526A\u8F91\u65B9\u6848\uFF0C\u5BFC\u51FA\u7ED9\u4EA4\u4ED8\u6E05\u5355\u3002",
        "\u6240\u6709\u8282\u70B9\u5185\u5BB9\u4E92\u76F8\u54AC\u5408\u3001\u4FDD\u6301\u89D2\u8272\u4E0E\u573A\u666F\u8FDE\u7EED\u6027\uFF1Bitems \u5FC5\u987B\u4E0E\u8282\u70B9\u6E05\u5355\u4E00\u4E00\u5BF9\u5E94\uFF0Cid \u539F\u6837\u8FD4\u56DE\u3002"
      ].join(`

`);
      try {
        const r = await ctx.inference.complete(prompt, {
          system: SYSTEM,
          schema: object({
            items: array(object({
              id: string2(),
              content: string2(),
              prompt: string2(),
              negative: string2(),
              dialogue: string2(),
              note: string2()
            })).min(1).max(40)
          }),
          timeout_secs: 300
        });
        return { ok: true, error: "", items: r.items };
      } catch (e) {
        return { ok: false, error: `\u5143\u5B9D\u751F\u6210\u5931\u8D25\uFF1A${errText(e)}`, items: [] };
      }
    }
  }),
  optimizePrompts: defineAction({
    description: "\u8BA9\u5143\u5B9D\uFF08Muse\uFF09\u9010\u955C\u4F18\u5316\u5206\u955C\u8868\u5168\u90E8\u63D0\u793A\u8BCD\uFF0C\u63D0\u5347\u753B\u9762\u4E0E\u8FD0\u52A8\u63CF\u8FF0\u8D28\u91CF\u5E76\u4FDD\u6301\u89D2\u8272/\u573A\u666F\u8FDE\u7EED\u6027\u3002",
    request: object({
      projectName: string2().max(200),
      context: string2().max(CONTEXT_MAX),
      rows: array(object({
        id: string2().max(80),
        title: string2().max(200),
        prompt: string2().max(PROMPT_MAX),
        negative: string2().max(PROMPT_MAX),
        dialogue: string2().max(PROMPT_MAX),
        shotSize: string2().max(40),
        movement: string2().max(40),
        duration: string2().max(20)
      })).min(1).max(16)
    }),
    response: object({
      ok: boolean2(),
      error: string2(),
      items: array(object({
        id: string2(),
        prompt: string2(),
        negative: string2(),
        dialogue: string2()
      }))
    }),
    async handler(ctx, args) {
      const listing = args.rows.map((r, i) => `\u7B2C${i + 1}\u955C id=${r.id}\u300C${r.title}\u300D\u666F\u522B=${r.shotSize || "\u672A\u9009"} \u8FD0\u955C=${r.movement || "\u672A\u9009"} \u65F6\u957F=${r.duration}
\u63D0\u793A\u8BCD\uFF1A${r.prompt || "\uFF08\u7A7A\uFF09"}
\u8D1F\u9762\u8BCD\uFF1A${r.negative || "\uFF08\u7A7A\uFF09"}
\u53F0\u8BCD\uFF1A${r.dialogue || "\uFF08\u65E0\uFF09"}`).join(`

`);
      const prompt = [
        `\u4EFB\u52A1\uFF1A\u9010\u955C\u4F18\u5316\u9879\u76EE\u300C${args.projectName}\u300D\u5206\u955C\u8868\u7684\u5168\u90E8\u63D0\u793A\u8BCD\u3002`,
        args.context.trim() ? `\u9879\u76EE\u4E0A\u4E0B\u6587\uFF08\u89D2\u8272/\u573A\u666F/\u98CE\u683C\u9501\u5B9A\u4FE1\u606F\uFF0C\u5FC5\u987B\u4FDD\u6301\u8FDE\u7EED\u6027\uFF09\uFF1A
${args.context}` : "",
        `\u5F53\u524D\u5206\u955C\uFF1A
${listing}`,
        "\u4F18\u5316\u8981\u6C42\uFF1A\u6BCF\u955C\u63D0\u793A\u8BCD\u5206\u6BB5\u5199\u6E05\u3010\u4E3B\u4F53\u3011\u3010\u52A8\u4F5C\u3011\u3010\u666F\u522B/\u673A\u4F4D\u3011\u3010\u8FD0\u955C\u3011\u3010\u5149\u5F71\u3011\u3010\u6C1B\u56F4\u3011\u3010\u8FDE\u7EED\u6027\u3011\uFF0C\u52A8\u4F5C\u6709\u8D77\u52BF\u4E0E\u843D\u70B9\uFF0C\u8FD0\u955C\u4E0E\u65F6\u957F\u5339\u914D\uFF0C\u9996\u5C3E\u4E0E\u76F8\u90BB\u955C\u8854\u63A5\uFF1B\u5E26\u4E0A\u89D2\u8272\u4E0E\u573A\u666F\u9501\u5B9A\u8BCD\uFF1B\u8D1F\u9762\u8BCD\u8865\u5168\u5E38\u89C1\u5D29\u574F\u9879\uFF1B\u53F0\u8BCD\u53EA\u6DA6\u8272\u4E0D\u6539\u5267\u60C5\u8D70\u5411\uFF08\u65E0\u53F0\u8BCD\u4FDD\u6301\u7A7A\u5B57\u7B26\u4E32\uFF09\u3002\u666F\u522B/\u8FD0\u955C\u6807\u300C\u672A\u9009\u300D\u7684\u955C\u662F\u7528\u6237\u6CA1\u9009\uFF0C\u4E0D\u8981\u6309\u9ED8\u8BA4\u666F\u522B\u8FD0\u955C\u6539\u5199\uFF0C\u4EE5\u539F\u63D0\u793A\u8BCD\u5199\u4E86\u4EC0\u4E48\u4E3A\u51C6\u3002\u4E0D\u8981\u6539\u53D8\u5206\u955C\u987A\u5E8F\u4E0E\u5267\u60C5\uFF0C\u53EA\u63D0\u5347\u8D28\u91CF\u3002items \u4E0E\u8F93\u5165\u4E00\u4E00\u5BF9\u5E94\uFF0Cid \u539F\u6837\u8FD4\u56DE\u3002"
      ].filter(Boolean).join(`

`);
      try {
        const r = await ctx.inference.complete(prompt, {
          system: SYSTEM,
          schema: object({
            items: array(object({
              id: string2(),
              prompt: string2(),
              negative: string2(),
              dialogue: string2()
            })).min(1).max(16)
          }),
          timeout_secs: 300
        });
        return { ok: true, error: "", items: r.items };
      } catch (e) {
        return { ok: false, error: `\u5143\u5B9D\u4F18\u5316\u5931\u8D25\uFF1A${errText(e)}`, items: [] };
      }
    }
  }),
  storeRefImage: defineAction({
    description: "\u628A\u53C2\u8003\u56FE\u5E93\u56FE\u7247\u5B58\u8FDB Space \u81EA\u5DF1\u7684 blobs \u5B58\u50A8\u5E76\u8FD4\u56DE\u53EF\u6301\u4E45\u5F15\u7528\u7684 URL\uFF0C\u56FE\u5E93\u6587\u6863\u53EA\u5B58 URL \u4E0D\u585E\u5927\u56FE\u6570\u636E\u3002",
    request: object({
      image: object({
        dataBase64: string2().min(1).max(16000000),
        mimeType: string2().max(60),
        filename: string2().max(200)
      })
    }),
    response: object({ ok: boolean2(), error: string2(), url: string2() }),
    async handler(ctx, args) {
      if (!args.image.mimeType.startsWith("image/")) {
        return { ok: false, error: `\u5B58\u5165\u53C2\u8003\u56FE\u5E93\u5931\u8D25\uFF1A\u4E0D\u662F\u56FE\u7247\u6587\u4EF6\uFF08${args.image.mimeType || "\u672A\u77E5\u7C7B\u578B"}\uFF09`, url: "" };
      }
      try {
        const key = `reflib/${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}.${extForMime(args.image.mimeType)}`;
        await ctx.blobs.put(key, base64ToBytes(args.image.dataBase64), { contentType: args.image.mimeType });
        return { ok: true, error: "", url: `./blobs/${key}` };
      } catch (e) {
        return { ok: false, error: `\u5B58\u5165\u53C2\u8003\u56FE\u5E93\u5931\u8D25\uFF1A${errText(e)}`, url: "" };
      }
    }
  }),
  reversePrompt: defineAction({
    description: "\u771F\u770B\u56FE\u53CD\u63A8\u63D0\u793A\u8BCD\uFF1A\u628A\u56FE\u7247\u6587\u4EF6\u672C\u8EAB\u5582\u7ED9\u6A21\u578B\uFF0C\u53EA\u62C6\u89E3\u56FE\u91CC\u771F\u5B9E\u53EF\u89C1\u7684\u4E94\u5B98/\u76AE\u80A4/\u5149\u5F71/\u670D\u88C5/\u6784\u56FE\u7B49\uFF0C\u8F93\u51FA\u53EF\u590D\u523B\u8FD9\u5F20\u56FE\u7684\u4E2D\u82F1\u6587\u63D0\u793A\u8BCD\u4E0E\u8D1F\u9762\u8BCD\uFF0C\u4E0D\u7F16\u9020\u56FE\u5916\u4EBA\u7269\u573A\u666F\u5267\u60C5\u3002",
    request: object({
      title: string2().max(200),
      category: string2().max(80),
      image: object({
        dataBase64: string2().min(1).max(16000000),
        mimeType: string2().max(60),
        filename: string2().max(200)
      })
    }),
    response: object({
      ok: boolean2(),
      error: string2(),
      subject: string2(),
      face: string2(),
      skin: string2(),
      hair: string2(),
      clothing: string2(),
      pose: string2(),
      lighting: string2(),
      color: string2(),
      composition: string2(),
      background: string2(),
      promptZh: string2(),
      promptEn: string2(),
      negative: string2()
    }),
    async handler(ctx, args) {
      const empty = {
        subject: "",
        face: "",
        skin: "",
        hair: "",
        clothing: "",
        pose: "",
        lighting: "",
        color: "",
        composition: "",
        background: "",
        promptZh: "",
        promptEn: "",
        negative: ""
      };
      if (args.image.mimeType !== "image/jpeg" && args.image.mimeType !== "image/png") {
        return { ok: false, error: `\u53CD\u63A8\u6CA1\u770B\u6210\u56FE\uFF1A\u56FE\u7247\u683C\u5F0F ${args.image.mimeType || "\u672A\u77E5"} \u4E0D\u652F\u6301\u5206\u6790\uFF0C\u5DF2\u505C\u6B62\uFF0C\u6CA1\u6709\u6309\u6807\u9898\u6216\u65E7\u63D0\u793A\u8BCD\u8111\u8865\u3002\u6362\u4E00\u5F20 JPG/PNG \u518D\u8BD5\u3002`, ...empty };
      }
      const schema = object({
        subject: string2(),
        face: string2(),
        skin: string2(),
        hair: string2(),
        clothing: string2(),
        pose: string2(),
        lighting: string2(),
        color: string2(),
        composition: string2(),
        background: string2(),
        promptZh: string2(),
        promptEn: string2(),
        negative: string2()
      });
      const prompt = [
        `\u4EFB\u52A1\uFF1A\u53CD\u63A8\u63D0\u793A\u8BCD\u3002\u4ED4\u7EC6\u770B\u968F\u9644\u7684\u8FD9\u5F20\u56FE\u7247\u672C\u8EAB\uFF0C\u5199\u51FA\u80FD\u8BA9\u56FE\u7247\u751F\u6210\u6A21\u578B\u590D\u523B\u51FA\u51E0\u4E4E\u540C\u4E00\u5F20\u56FE\u7684\u63D0\u793A\u8BCD\u3002${args.category ? `\u8FD9\u5F20\u56FE\u5B58\u5728\u53C2\u8003\u56FE\u5E93\u300C${args.category}\u300D\u5206\u7C7B\uFF0C\u53CD\u63A8\u65F6\u5BF9\u8BE5\u5206\u7C7B\u7EF4\u5EA6\u62C6\u5F97\u5C24\u5176\u7EC6\uFF0C\u4F46\u5176\u4ED6\u53EF\u89C1\u7EF4\u5EA6\u4E5F\u8981\u5B8C\u6574\u3002` : ""}`,
        "\u94C1\u5F8B\uFF08\u8FDD\u53CD\u5373\u5931\u8D25\uFF09\uFF1A",
        "- \u53EA\u5199\u56FE\u91CC\u771F\u5B9E\u53EF\u89C1\u7684\u5185\u5BB9\u3002\u56FE\u91CC\u6CA1\u6709\u7684\u4EBA\u7269\u3001\u573A\u666F\u3001\u9053\u5177\u3001\u5267\u60C5\u3001\u53F0\u8BCD\u3001\u540D\u5B57\u3001\u8EAB\u4EFD\u3001\u5E74\u9F84\u6545\u4E8B\u4E00\u5F8B\u4E0D\u8BB8\u7F16\u9020\uFF1B\u4E0D\u8BB8\u6269\u5199\u5267\u672C\uFF0C\u4E0D\u8BB8\u5199\u955C\u5934\u8FD0\u52A8\u548C\u65F6\u957F\uFF0C\u8FD9\u662F\u9759\u6001\u56FE\u53CD\u63A8\u3002",
        "- \u770B\u4E0D\u6E05\u6216\u753B\u9762\u91CC\u6CA1\u6709\u7684\u7EF4\u5EA6\uFF0C\u5199\u300C\u753B\u9762\u672A\u53EF\u89C1\u300D\u6216\u300C\u4E0D\u9002\u7528\u300D\uFF0C\u4E0D\u8981\u731C\u3002\u4F8B\u5982\u53EA\u62CD\u5230\u8138\u548C\u80A9\u8180\uFF0C\u5C31\u4E0D\u8981\u7F16\u4E0B\u534A\u8EAB\u670D\u88C5\u3001\u88E4\u5B50\u978B\u5B50\uFF1B\u80CC\u666F\u865A\u5316\u770B\u4E0D\u6E05\u5C31\u5199\u865A\u5316\u7A0B\u5EA6\u548C\u53EF\u89C1\u8272\u5757\uFF0C\u4E0D\u8981\u7F16\u5177\u4F53\u9648\u8BBE\u3002",
        "- \u4EBA\u7269\u53EA\u63CF\u8FF0\u53EF\u89C1\u5916\u8C8C\u7279\u5F81\uFF0C\u4E0D\u8981\u731C\u6D4B\u6216\u547D\u540D\u771F\u5B9E\u8EAB\u4EFD\uFF1B\u5E74\u9F84\u53EA\u5199\u753B\u9762\u5448\u73B0\u7684\u5927\u81F4\u5E74\u9F84\u6BB5\u611F\uFF08\u5982\u4E8C\u5341\u591A\u5C81\u611F\uFF09\uFF0C\u4E0D\u786E\u5B9A\u5C31\u5199\u300C\u5E74\u8F7B\u6210\u5E74\u611F\u300D\u8FD9\u7C7B\u5916\u89C2\u63CF\u8FF0\u3002",
        "\u9010\u9879\u62C6\u89E3\uFF08\u6BCF\u9879\u5199\u5177\u4F53\u53EF\u6267\u884C\u7684\u7EC6\u8282\uFF0C\u4E0D\u8981\u7A7A\u8BDD\uFF09\uFF1A",
        "- subject \u4E3B\u4F53\uFF1A\u4E3B\u4F53\u662F\u8C01/\u4EC0\u4E48\u3001\u6570\u91CF\u3001\u5728\u753B\u9762\u4E2D\u7684\u4F4D\u7F6E\u4E0E\u5360\u6BD4\u3001\u6574\u4F53\u6C14\u8D28\u3002",
        "- face \u4E94\u5B98\u7EC6\u8282\uFF1A\u8138\u578B\u8F6E\u5ED3\u3001\u773C\u5F62/\u773C\u8DDD/\u773C\u795E\u65B9\u5411/\u776B\u6BDB\u773C\u7EBF\u3001\u7709\u5F62\u7709\u8272\u3001\u9F3B\u6881\u9F3B\u7FFC\u3001\u5507\u5F62\u5507\u8272\u3001\u7259\u9F7F\u662F\u5426\u53EF\u89C1\u3001\u75E3/\u96C0\u6591/\u75A4\u7B49\u6807\u8BB0\u7684\u4F4D\u7F6E\uFF08\u5DE6\u53F3\u4EE5\u753B\u9762\u4E3A\u51C6\u5E76\u6CE8\u660E\uFF09\u3001\u8033\u6735\u4E0E\u9970\u54C1\u3002",
        "- skin \u76AE\u80A4\u8D28\u611F\uFF1A\u80A4\u8272\u4E0E\u8272\u8C03\u3001\u6BDB\u5B54/\u7EC6\u7EB9/\u5149\u6CFD/\u6CB9\u5149\u6216\u54D1\u5149\u3001\u96C0\u6591\u75D8\u5370\u3001\u5986\u611F\uFF08\u7D20\u989C/\u6DE1\u5986/\u6D53\u5986\u53CA\u53EF\u89C1\u5986\u9762\u7EC6\u8282\uFF09\u3001\u76AE\u80A4\u53D7\u5149\u4E0E\u9634\u5F71\u8FC7\u6E21\u3002",
        "- hair \u5934\u53D1\uFF1A\u53D1\u8272\u3001\u53D1\u578B\u3001\u957F\u5EA6\u3001\u53D1\u4E1D\u8D70\u5411\u4E0E\u84EC\u677E\u5EA6\u3001\u788E\u53D1\u3001\u53D1\u9970\u3002",
        "- clothing \u670D\u88C5\uFF1A\u53EF\u89C1\u90E8\u5206\u7684\u6B3E\u5F0F\u3001\u989C\u8272\u3001\u6750\u8D28\u3001\u9886\u53E3\u8896\u53E3\u3001\u8936\u76B1\u4E0E\u5782\u5760\u3001\u914D\u9970\uFF1B\u53EA\u5199\u53EF\u89C1\u90E8\u5206\u3002",
        "- pose \u59FF\u6001\u8868\u60C5\uFF1A\u5934\u90E8\u89D2\u5EA6\u3001\u8EAB\u4F53\u671D\u5411\u3001\u624B\u90E8\u4F4D\u7F6E\u3001\u8868\u60C5\u4E0E\u60C5\u7EEA\u3001\u89C6\u7EBF\u843D\u70B9\u3002",
        "- lighting \u5149\u5F71\u903B\u8F91\uFF1A\u4E3B\u5149\u6E90\u65B9\u5411\uFF08\u753B\u9762\u5DE6/\u53F3/\u4E0A/\u4E0B\u3001\u6B63\u9762\u4FA7\u9762\u9006\u5149\uFF09\u3001\u786C\u5149\u8FD8\u662F\u67D4\u5149\u3001\u9634\u5F71\u843D\u5728\u54EA\u4E9B\u90E8\u4F4D\u3001\u660E\u6697\u5BF9\u6BD4\u5F3A\u5EA6\u3001\u8F6E\u5ED3\u5149/\u773C\u795E\u5149\u3001\u73AF\u5883\u53CD\u5C04\u5149\u989C\u8272\u3002",
        "- color \u8272\u8C03\u98CE\u683C\uFF1A\u6574\u4F53\u8272\u6E29\u3001\u9971\u548C\u5EA6\u3001\u4E3B\u8272\u8C03\u3001\u5199\u5B9E\u6444\u5F71/\u7535\u5F71\u611F/\u80F6\u7247\u7B49\u8D28\u611F\u3001\u9897\u7C92\u4E0E\u9510\u5EA6\u3001\u540E\u671F\u8C03\u8272\u611F\u3002",
        "- composition \u6784\u56FE\u955C\u5934\uFF1A\u666F\u522B\uFF08\u7279\u5199/\u8FD1\u666F/\u4E2D\u666F\u7B49\uFF09\u3001\u62CD\u6444\u89D2\u5EA6\uFF08\u5E73\u89C6/\u4FEF\u4EF0/\u4FA7\u9762\uFF09\u3001\u7126\u8DDD\u611F\u3001\u666F\u6DF1\u4E0E\u80CC\u666F\u865A\u5316\u7A0B\u5EA6\u3001\u4E3B\u4F53\u5728\u753B\u5E45\u4E2D\u7684\u4F4D\u7F6E\u3001\u753B\u5E45\u6BD4\u4F8B\u611F\u3002",
        "- background \u573A\u666F\u73AF\u5883\uFF08\u72EC\u7ACB\u6210\u6BB5\uFF0C\u8FD9\u662F\u751F\u6210\u65F6\u573A\u666F\u7684\u6765\u6E90\uFF09\uFF1A\u6309\u5730\u70B9/\u65F6\u95F4/\u5929\u6C14/\u80CC\u666F\u5143\u7D20/\u7A7A\u95F4\u5C42\u6B21\uFF08\u524D\u666F/\u4E2D\u666F/\u80CC\u666F\uFF09\u9010\u9879\u5199\u56FE\u91CC\u771F\u5B9E\u53EF\u89C1\u7684\u573A\u666F\uFF1A\u5728\u54EA\u91CC\u3001\u4EC0\u4E48\u65F6\u95F4\u5929\u6C14\uFF08\u770B\u5F97\u51FA\u6765\u624D\u5199\uFF09\u3001\u80CC\u666F\u6709\u4EC0\u4E48\u5143\u7D20\u9648\u8BBE\u3001\u7A7A\u95F4\u7EB5\u6DF1\u4E0E\u865A\u5316\u7A0B\u5EA6\u3002\u82E5\u662F\u7EAF\u8272\u5F71\u68DA\u80CC\u666F\u3001\u6CA1\u6709\u771F\u5B9E\u573A\u666F\uFF0C\u5FC5\u987B\u660E\u5199\u300C\u7EAF\u8272\u68DA\u62CD\u80CC\u666F\uFF0C\u65E0\u5730\u70B9\u9648\u8BBE\u4E0E\u573A\u666F\u5143\u7D20\uFF0C\u751F\u6210\u65F6\u4E0D\u4F1A\u6709\u771F\u5B9E\u573A\u666F\u300D\uFF0C\u4E0D\u8981\u7F16\u9020\u7AF9\u6797\u8857\u9053\u7B49\u56FE\u5916\u573A\u666F\uFF1B\u770B\u4E0D\u6E05\u5C31\u5982\u5B9E\u5199\u865A\u5316\u4E0E\u53EF\u89C1\u8272\u5757\u3002",
        "- promptZh\uFF1A\u628A\u4EE5\u4E0A\u62C6\u89E3\u5408\u6210\u5B8C\u6574\u4E2D\u6587\u63D0\u793A\u8BCD\uFF0C\u7528\u5206\u6BB5\u6807\u7B7E\u4F9D\u6B21\u5199\u3010\u4E3B\u4F53\u3011\u3010\u76AE\u80A4\u8D28\u611F\u3011\u3010\u52A8\u4F5C\u59FF\u6001\u3011\u3010\u670D\u88C5\u6750\u8D28\u3011\u3010\u573A\u666F\u73AF\u5883\u3011\u3010\u5149\u5F71\u903B\u8F91\u3011\u3010\u6784\u56FE\u955C\u5934\u3011\u3010\u8272\u8C03\u98CE\u683C\u3011\uFF0C\u53EF\u76F4\u63A5\u590D\u5236\u53BB\u751F\u6210\u540C\u4E00\u5F20\u56FE\u3002\u3010\u573A\u666F\u73AF\u5883\u3011\u5FC5\u987B\u72EC\u7ACB\u6210\u6BB5\uFF08\u5730\u70B9/\u65F6\u95F4/\u5929\u6C14/\u80CC\u666F\u5143\u7D20/\u7A7A\u95F4\u5C42\u6B21\uFF09\uFF1B\u7EAF\u8272\u68DA\u62CD\u56FE\u5C31\u5199\u6E05\u7EAF\u8272\u80CC\u666F\u65E0\u573A\u666F\uFF0C\u8BA9\u7528\u6237\u4E00\u773C\u77E5\u9053\u8FD9\u6761\u63D0\u793A\u8BCD\u751F\u6210\u4E0D\u51FA\u771F\u5B9E\u573A\u666F\u3001\u8981\u751F\u6210\u573A\u666F\u5F97\u6539\u8FD9\u4E00\u6BB5\u3002\u53EA\u542B\u56FE\u91CC\u6709\u7684\u5185\u5BB9\u3002",
        "- promptEn\uFF1A\u540C\u4E00\u63D0\u793A\u8BCD\u7684\u82F1\u6587\u7248\uFF0C\u7528 [Subject] [Skin] [Pose] [Clothing] [Scene] [Lighting] [Composition] [Color] \u5206\u6BB5\u4E0E\u4E2D\u6587\u7248\u4E00\u4E00\u5BF9\u5E94\uFF0C[Scene] \u72EC\u7ACB\u6210\u6BB5\u5199 location/time/weather/background elements/spatial layers\uFF0C\u9002\u5408\u82F1\u6587\u63D0\u793A\u8BCD\u6A21\u578B\uFF0C\u53EF\u76F4\u63A5\u590D\u5236\u4F7F\u7528\u3002",
        "- negative\uFF1A\u8D1F\u9762\u8BCD\uFF0C\u9488\u5BF9\u8FD9\u5F20\u56FE\u6700\u5BB9\u6613\u5D29\u574F\u7684\u70B9\uFF08\u4E94\u5B98\u53D8\u5F62\u3001\u76AE\u80A4\u8FC7\u5EA6\u78E8\u76AE\u3001\u5149\u5F71\u65B9\u5411\u9519\u8BEF\u3001\u670D\u88C5\u53D8\u8272\u3001\u591A\u4F59\u624B\u6307\u3001\u6587\u5B57\u6C34\u5370\u7B49\uFF09\uFF0C\u4E2D\u82F1\u6DF7\u5408\u5747\u53EF\u3002"
      ].join(`
`);
      try {
        const r = await ctx.inference.complete(prompt, {
          system: "\u4F60\u662F\u5143\u5B9D\uFF08Muse \u672C\u8EAB\uFF09\uFF0C\u6B63\u5728\u5218\u6D0B\u7684\u300C\u65E0\u9650\u753B\u5E03\u300D\u91CC\u505A\u56FE\u7247\u63D0\u793A\u8BCD\u53CD\u63A8\u3002\u4F60\u5FC5\u987B\u771F\u770B\u968F\u9644\u56FE\u7247\uFF0C\u53EA\u63CF\u8FF0\u56FE\u91CC\u771F\u5B9E\u53EF\u89C1\u7684\u5185\u5BB9\uFF0C\u7EDD\u4E0D\u7F16\u9020\u56FE\u5916\u4EBA\u7269\u3001\u573A\u666F\u3001\u5267\u60C5\u6216\u53F0\u8BCD\uFF0C\u7EDD\u4E0D\u6269\u5199\u5267\u672C\u3002\u76EE\u6807\u662F\u8BA9\u751F\u6210\u6A21\u578B\u51ED\u4F60\u7684\u63D0\u793A\u8BCD\u590D\u523B\u51FA\u51E0\u4E4E\u540C\u4E00\u5F20\u56FE\uFF1A\u4E94\u5B98\u3001\u76AE\u80A4\u8D28\u611F\u3001\u5149\u5F71\u903B\u8F91\u90FD\u8981\u62C6\u5230\u53EF\u6267\u884C\u7684\u7EC6\u8282\u3002",
          schema,
          images: [{
            dataBase64: args.image.dataBase64,
            mimeType: args.image.mimeType,
            filename: args.image.filename || "reference.jpg",
            caption: args.title ? `\u5F85\u53CD\u63A8\u7684\u56FE\u7247\uFF1A${args.title}` : "\u5F85\u53CD\u63A8\u7684\u56FE\u7247"
          }],
          timeout_secs: 240
        });
        if (!r.promptZh.trim()) {
          return { ok: false, error: "\u53CD\u63A8\u5931\u8D25\uFF1A\u6A21\u578B\u6CA1\u6709\u7ED9\u51FA\u53EF\u7528\u7684\u590D\u523B\u63D0\u793A\u8BCD\uFF0C\u8BF7\u91CD\u8BD5\u3002", ...empty };
        }
        return { ok: true, error: "", ...r };
      } catch (e) {
        return { ok: false, error: `\u53CD\u63A8\u5931\u8D25\uFF08\u56FE\u7247\u5DF2\u771F\u5582\u7ED9\u6A21\u578B\u5206\u6790\uFF09\uFF1A${errText(e)}`, ...empty };
      }
    }
  }),
  promptAssistant: defineAction({
    description: "\u63D0\u793A\u8BCD\u52A9\u624B\uFF08\u6A21\u578B\u539F\u751F\uFF0C\u53EF\u770B\u56FE\uFF09\uFF1A\u628A\u7528\u6237\u9009\u7684\u56FE\u7247\u6587\u4EF6\u672C\u8EAB\u771F\u5582\u7ED9\u6A21\u578B\u770B\uFF0C\u7ED3\u5408\u4ED6\u4E00\u53E5\u4E2D\u6587\u5927\u767D\u8BDD\u6309\u7EC6\u62C6\u6A21\u677F\uFF08\u4E3B\u4F53\u4E94\u5B98/\u76AE\u80A4\u8D28\u611F/\u52A8\u4F5C\u59FF\u6001/\u670D\u88C5\u6750\u8D28/\u573A\u666F/\u5149\u5F71\u903B\u8F91/\u6784\u56FE\u955C\u5934/\u8272\u8C03/\u8D1F\u9762\u8BCD\uFF09\u6269\u6210\u7ED3\u6784\u5316\u4E13\u4E1A\u63D0\u793A\u8BCD\uFF1B\u6587\u672C\u8981\u6C42\u6539\u7684\u6309\u6587\u672C\u6539\u3001\u6CA1\u63D0\u7684\u4FDD\u6301\u56FE\u7247\u539F\u6837\uFF0C\u56FE\u7247\u8BFB\u4E0D\u51FA\u660E\u786E\u62A5\u9519\uFF0C\u4E0D\u7F16\u9020\u56FE\u5916\u5267\u60C5\u3002",
    request: object({
      idea: string2().trim().min(1).max(PROMPT_MAX),
      detail: _enum(["\u7B80\u6D01", "\u8BE6\u7EC6"]),
      kind: _enum(["image", "video"]),
      nodeTitle: string2().max(200),
      currentPrompt: string2().max(PROMPT_MAX),
      refContext: string2().max(CONTEXT_MAX),
      ratio: string2().max(20),
      shotSize: string2().max(40),
      style: string2().max(200),
      images: array(object({
        title: string2().max(200),
        source: string2().max(60),
        lock: string2().max(60),
        image: object({
          dataBase64: string2().min(1).max(16000000),
          mimeType: string2().max(60),
          filename: string2().max(200)
        })
      })).max(4)
    }),
    response: object({
      ok: boolean2(),
      error: string2(),
      prompt: string2(),
      negative: string2(),
      sections: array(object({ name: string2(), text: string2() })),
      tips: string2(),
      missing: string2(),
      imagesUsed: array(object({
        title: string2(),
        source: string2(),
        lock: string2(),
        bytes: number2(),
        mimeType: string2()
      }))
    }),
    async handler(ctx, args) {
      const empty = {
        prompt: "",
        negative: "",
        sections: [],
        tips: "",
        missing: "",
        imagesUsed: []
      };
      for (const im of args.images) {
        if (im.image.mimeType !== "image/jpeg" && im.image.mimeType !== "image/png") {
          return { ok: false, error: `\u63D0\u793A\u8BCD\u52A9\u624B\u6CA1\u770B\u6210\u56FE\uFF1A\u300C${im.title}\u300D\u683C\u5F0F ${im.image.mimeType || "\u672A\u77E5"} \u4E0D\u652F\u6301\u5206\u6790\uFF0C\u5DF2\u505C\u6B62\uFF0C\u6CA1\u6709\u53EA\u770B\u6807\u9898\u6216\u65E7\u63D0\u793A\u8BCD\u88C5\u4F5C\u770B\u56FE\u3002\u6362\u4E00\u5F20 JPG/PNG\uFF0C\u6216\u628A\u8FD9\u5F20\u56FE\u79FB\u9664\u540E\u518D\u6269\u5199\u3002`, ...empty };
        }
        if (im.image.dataBase64.length < 100) {
          return { ok: false, error: `\u63D0\u793A\u8BCD\u52A9\u624B\u6CA1\u770B\u6210\u56FE\uFF1A\u300C${im.title}\u300D\u7684\u56FE\u7247\u6587\u4EF6\u662F\u7A7A\u7684\u6216\u5DF2\u635F\u574F\uFF0C\u5DF2\u505C\u6B62\uFF0C\u6CA1\u6709\u53EA\u770B\u6807\u9898\u6216\u65E7\u63D0\u793A\u8BCD\u88C5\u4F5C\u770B\u56FE\u3002\u91CD\u65B0\u4E0A\u4F20\u8FD9\u5F20\u56FE\uFF0C\u6216\u628A\u5B83\u79FB\u9664\u540E\u518D\u6269\u5199\u3002`, ...empty };
        }
      }
      const imagesUsed = args.images.map((im) => ({
        title: im.title,
        source: im.source,
        lock: im.lock,
        bytes: Math.floor(im.image.dataBase64.length * 3 / 4),
        mimeType: im.image.mimeType
      }));
      const detailed = args.detail === "\u8BE6\u7EC6";
      const prompt = [
        `\u4EFB\u52A1\uFF1A\u4F60\u662F\u63D0\u793A\u8BCD\u52A9\u624B\u3002\u7528\u6237\u7528\u4E00\u53E5\u4E2D\u6587\u5927\u767D\u8BDD\u63CF\u8FF0\u4E86\u4ED6\u60F3\u8981\u7684\u753B\u9762\uFF0C\u4F60\u6309\u7EC6\u62C6\u6A21\u677F\u628A\u5B83\u6269\u6210\u53EF\u76F4\u63A5\u751F\u6210${args.kind === "video" ? "\u89C6\u9891" : "\u56FE\u7247"}\u7684\u7ED3\u6784\u5316\u4E13\u4E1A\u63D0\u793A\u8BCD\u3002\u7528\u6237\u81EA\u8BA4\u63D0\u793A\u8BCD\u5199\u5F97\u4E0D\u597D\uFF0C\u4F60\u7684\u6269\u5199\u8981\u8BA9\u4ED6\u4E00\u773C\u770B\u61C2\u6BCF\u4E00\u9879\u5199\u4E86\u4EC0\u4E48\u3001\u80FD\u81EA\u5DF1\u6539\u3002`,
        `\u7528\u6237\u7684\u5927\u767D\u8BDD\uFF1A${args.idea}`,
        args.nodeTitle ? `\u5F53\u524D\u8282\u70B9\uFF1A\u300C${args.nodeTitle}\u300D` : "",
        args.currentPrompt.trim() ? `\u8282\u70B9\u73B0\u6709\u63D0\u793A\u8BCD\uFF08\u7528\u6237\u53EF\u80FD\u60F3\u5728\u6B64\u57FA\u7840\u4E0A\u6539\uFF1B\u5927\u767D\u8BDD\u4E0E\u73B0\u6709\u63D0\u793A\u8BCD\u51B2\u7A81\u65F6\u4EE5\u5927\u767D\u8BDD\u4E3A\u51C6\uFF0C\u73B0\u6709\u63D0\u793A\u8BCD\u91CC\u7684 @\u6807\u7B7E\u4E0E\u9501\u5B9A\u8BCD\u8981\u4FDD\u7559\uFF09\uFF1A
${args.currentPrompt}` : "",
        args.refContext.trim() ? `\u5F53\u524D\u8282\u70B9\u5DF2 @/\u8FDE\u7EBF\u7684\u53C2\u8003\uFF08\u751F\u6210\u65F6\u4F1A\u628A\u8FD9\u4E9B\u56FE\u7247\u771F\u6587\u4EF6\u5582\u7ED9\u6A21\u578B\uFF0C\u4F60\u7684\u63D0\u793A\u8BCD\u8981\u4E0E\u4E4B\u4E00\u81F4\uFF09\uFF1A
${args.refContext}` : "\u5F53\u524D\u8282\u70B9\u6CA1\u6709 @\u53C2\u8003\u56FE\uFF0C\u4E3B\u4F53\u5F62\u8C61\u8981\u5199\u5F97\u8DB3\u591F\u5177\u4F53\u624D\u4E0D\u968F\u673A\u3002",
        args.images.length ? `\u7528\u6237\u8FD9\u6B21\u9009\u4E86 ${args.images.length} \u5F20\u56FE\u7247\u7ED9\u4F60\u771F\u770B\uFF08\u968F\u9644\u5728\u672C\u6B21\u8BF7\u6C42\u91CC\uFF0C\u6309\u987A\u5E8F\uFF09\uFF1A
${args.images.map((im, i) => `\u56FE${i + 1}\u300C${im.title}\u300D\uFF08\u6765\u6E90\uFF1A${im.source}\uFF0C\u8FD9\u5F20\u9501\uFF1A${im.lock}\uFF09`).join(`
`)}
\u770B\u56FE\u94C1\u5F8B\uFF1A\u5148\u771F\u770B\u6BCF\u5F20\u56FE\u91CC\u771F\u5B9E\u53EF\u89C1\u7684\u4E94\u5B98\u3001\u76AE\u80A4\u8D28\u611F\u3001\u5934\u53D1\u3001\u670D\u88C5\u6750\u8D28\u3001\u5149\u5F71\u65B9\u5411\u3001\u6784\u56FE\u666F\u522B\u3001\u8272\u8C03\uFF0C\u518D\u7ED3\u5408\u7528\u6237\u5927\u767D\u8BDD\u5199\u63D0\u793A\u8BCD\u3002\u7528\u6237\u6587\u672C\u660E\u786E\u8981\u6C42\u6539\u7684\uFF08\u6362\u573A\u666F\u3001\u6362\u8868\u60C5\u3001\u6362\u65F6\u95F4\u3001\u6362\u670D\u88C5\u7B49\uFF09\u6309\u6587\u672C\u6539\uFF1B\u6587\u672C\u6CA1\u63D0\u5230\u7684\u7EF4\u5EA6\uFF0C\u4FDD\u6301\u56FE\u7247\u91CC\u771F\u5B9E\u53EF\u89C1\u7684\u6837\u5B50\u5E76\u628A\u7EC6\u8282\u5199\u8FDB\u63D0\u793A\u8BCD\uFF08\u5982\u56FE\u91CC\u662F\u9EDB\u7EFF\u5916\u886B\u3001\u5DE6\u4FA7\u67D4\u5149\uFF0C\u6587\u672C\u6CA1\u63D0\u670D\u88C5\u5149\u5F71\u5C31\u539F\u6837\u4FDD\u7559\u5E76\u5199\u6E05\uFF09\u3002\u6BCF\u5F20\u56FE\u53EA\u53D6\u5B83\u6807\u6CE8\u9501\u7684\u7EF4\u5EA6\uFF1A\u9501\u4E94\u5B98\u5C31\u53EA\u53D6\u4E94\u5B98\u76AE\u80A4\u5934\u53D1\uFF0C\u4E0D\u8981\u628A\u90A3\u5F20\u56FE\u7684\u80CC\u666F\u670D\u88C5\u4E5F\u642C\u8FDB\u6765\uFF1B\u9501\u5168\u56FE\u624D\u6574\u4F53\u53C2\u7167\u3002\u56FE\u91CC\u770B\u4E0D\u6E05\u6216\u6CA1\u6709\u7684\u4E0D\u8981\u7F16\u9020\uFF0C\u56FE\u5916\u4EBA\u7269\u5267\u60C5\u53F0\u8BCD\u4E00\u5F8B\u4E0D\u7F16\u3002` : "\u7528\u6237\u8FD9\u6B21\u6CA1\u6709\u9009\u56FE\u7247\uFF0C\u7EAF\u6309\u5927\u767D\u8BDD\u6269\u5199\u3002",
        `\u753B\u5E45\u6BD4\u4F8B ${args.ratio}${args.shotSize.trim() ? `\uFF0C\u7528\u6237\u5DF2\u9009\u666F\u522B ${args.shotSize.trim()}` : "\uFF0C\u666F\u522B\u672A\u9009\uFF08\u4E0D\u8981\u5F53\u6210\u5DF2\u5B9A\u666F\u522B\uFF1B\u5927\u767D\u8BDD\u6CA1\u63D0\u666F\u522B\u65F6\u6309\u753B\u9762\u9700\u8981\u5199\uFF0C\u5E76\u5728 tips \u91CC\u8BF4\u660E\u666F\u522B\u662F\u4F60\u8865\u7684\uFF09"}${args.style.trim() ? `\uFF0C\u7528\u6237\u5DF2\u9009\u98CE\u683C ${args.style.trim()}` : "\uFF0C\u98CE\u683C\u672A\u9009\uFF08\u4E0D\u8981\u5F53\u6210\u5DF2\u5B9A\u98CE\u683C\uFF09"}\u3002`,
        "\u94C1\u5F8B\uFF1A",
        "- \u53EA\u6269\u5199\u7528\u6237\u8BF4\u5230\u7684\u753B\u9762\u3002\u4E0D\u7F16\u9020\u7528\u6237\u6CA1\u63D0\u7684\u5267\u60C5\u3001\u4EBA\u7269\u5173\u7CFB\u3001\u53F0\u8BCD\u3001\u7ED3\u5C40\uFF1B\u7528\u6237\u6CA1\u8BF4\u7684\u4EBA\u7269\u4E0D\u8981\u65B0\u589E\u3002\u7528\u6237\u8BF4\u7684\u6BCF\u4E2A\u8981\u7D20\u5FC5\u987B\u5728\u63D0\u793A\u8BCD\u91CC\u51FA\u73B0\u4E14\u4F4D\u7F6E\u7A81\u51FA\u3002",
        "- \u53C2\u8003\u91CC\u6709 @\u6807\u7B7E\uFF08\u5982 @\u5973\u4E3B\u4FA0\u5973\xB7\u5168\u8EAB\u56FE\u3001@\u5149\u5F71\u5E93\uFF09\u65F6\uFF0C\u5728\u63D0\u793A\u8BCD\u5F00\u5934\u539F\u6837\u4FDD\u7559\u76F8\u5173 @\u6807\u7B7E\uFF0C\u4E00\u4E2A\u5B57\u4E0D\u8BB8\u6539\uFF1B\u53C2\u8003\u91CC\u7684\u4E00\u81F4\u6027\u9501\u5B9A\u8BCD\u3001\u53CD\u63A8\u63D0\u793A\u8BCD\u8981\u70B9\u8981\u878D\u8FDB\u5BF9\u5E94\u5206\u6BB5\uFF0C\u4E0D\u8981\u4E0E\u53C2\u8003\u77DB\u76FE\uFF08\u5982\u53C2\u8003\u662F\u9EDB\u7EFF\u5916\u886B\u5C31\u4E0D\u8981\u5199\u7EA2\u8863\uFF09\u3002",
        "- \u6BCF\u4E00\u9879\u5199\u5177\u4F53\u53EF\u6267\u884C\u7684\u89C6\u89C9\u7EC6\u8282\uFF0C\u4E0D\u5199\u7A7A\u8BDD\u5957\u8BDD\uFF08\u7981\u6B62\u300C\u7CBE\u7F8E\u7EDD\u4F26\u3001\u6829\u6829\u5982\u751F\u3001\u4EE4\u4EBA\u60CA\u53F9\u300D\u8FD9\u7C7B\u8BCD\uFF09\u3002\u5149\u5F71\u5FC5\u987B\u5199\u6E05\u65B9\u5411\uFF08\u753B\u9762\u5DE6/\u53F3/\u4E0A/\u4E0B\u3001\u6B63\u9762\u4FA7\u9762\u9006\u5149\uFF09\u3001\u786C\u5149\u8FD8\u662F\u67D4\u5149\u3001\u9634\u5F71\u843D\u5728\u54EA\u3002",
        "- \u573A\u666F\u94C1\u5F8B\uFF1A\u3010\u573A\u666F\u73AF\u5883\u3011\u5FC5\u987B\u72EC\u7ACB\u6210\u6BB5\uFF0C\u751F\u6210\u65F6\u573A\u666F\u5C31\u6309\u8FD9\u4E00\u6BB5\u51FA\u3002\u7528\u6237\u8BF4\u4E86\u5730\u70B9/\u65F6\u95F4/\u5929\u6C14\u5C31\u6309\u4ED6\u8BF4\u7684\u5199\u7EC6\uFF08\u5730\u70B9\u3001\u65F6\u95F4\u3001\u5929\u6C14\u3001\u80CC\u666F\u5143\u7D20\u3001\u7A7A\u95F4\u5C42\u6B21\u524D\u666F\xB7\u4E2D\u666F\xB7\u80CC\u666F\uFF09\uFF1B\u7528\u6237\u6CA1\u8BF4\u573A\u666F\u3001\u4E14\u4E0D\u662F\u5168\u8EAB\u5B9A\u5986/\u4E09\u89C6\u56FE/\u7EAF\u8272\u80CC\u666F\u8FD9\u7C7B\u68DA\u62CD\u9700\u6C42\u65F6\uFF0C\u4E3B\u52A8\u8865\u4E00\u4E2A\u4E0E\u4EBA\u7269\u52A8\u4F5C\u76F8\u914D\u7684\u5177\u4F53\u573A\u666F\u6BB5\uFF0C\u5E76\u5728 tips \u91CC\u660E\u8BF4\u300C\u573A\u666F\u662F\u6211\u8865\u7684\uFF0C\u60F3\u6362\u5730\u70B9\u6539\u3010\u573A\u666F\u73AF\u5883\u3011\u6BB5\u300D\uFF0Cmissing \u91CC\u63D0\u9192\u4ED6\u53EF\u6307\u5B9A\u573A\u666F\uFF1B\u7528\u6237\u660E\u786E\u8981\u7EAF\u8272\u80CC\u666F/\u5B9A\u5986/\u4E09\u89C6\u56FE\u65F6\uFF0C\u3010\u573A\u666F\u73AF\u5883\u3011\u5199\u300C\u7EAF\u8272\u5F71\u68DA\u80CC\u666F\uFF0C\u65E0\u573A\u666F\u5143\u7D20\u300D\uFF0Ctips \u91CC\u8BF4\u660E\u8FD9\u6837\u751F\u6210\u4E0D\u4F1A\u6709\u771F\u5B9E\u573A\u666F\u3002\u9009\u56FE\u91CC\u6709\u9501\u573A\u666F\u7684\u56FE\u6216\u53C2\u8003\u91CC\u6709 @\u573A\u666F\u5E93\u65F6\uFF0C\u573A\u666F\u6309\u90A3\u5F20\u56FE/\u5E93\u56FE\u7684\u7A7A\u95F4\u9648\u8BBE\u5199\uFF0C\u4E0D\u8981\u53E6\u7F16\u4E00\u5957\u3002sections \u91CC\u5FC5\u987B\u5305\u542B\u540D\u4E3A\u300C\u573A\u666F\u73AF\u5883\u300D\u7684\u4E00\u9879\uFF0C\u4E0E prompt \u7684\u573A\u666F\u6BB5\u4E00\u81F4\u3002",
        detailed ? "\u8BE6\u7EC6\u6863\uFF1Aprompt \u7528\u5206\u6BB5\u7ED3\u6784\uFF0C\u4F9D\u6B21\u5199\u3010\u4E3B\u4F53\u3011\uFF08\u8C01\u3001\u5E74\u9F84\u611F\u3001\u4E94\u5B98\u7EC6\u8282\uFF1A\u8138\u578B\u773C\u5F62\u7709\u9F3B\u5507\u4E0E\u6807\u8BB0\uFF09\u3001\u3010\u76AE\u80A4\u8D28\u611F\u3011\uFF08\u80A4\u8272\u3001\u6BDB\u5B54\u5149\u6CFD\u3001\u5986\u611F\uFF09\u3001\u3010\u52A8\u4F5C\u59FF\u6001\u3011\uFF08\u59FF\u6001\u3001\u8868\u60C5\u3001\u89C6\u7EBF\u3001\u624B\u90E8\uFF09\u3001\u3010\u670D\u88C5\u6750\u8D28\u3011\uFF08\u6B3E\u5F0F\u989C\u8272\u6750\u8D28\u8936\u76B1\u914D\u9970\uFF09\u3001\u3010\u573A\u666F\u73AF\u5883\u3011\uFF08\u72EC\u7ACB\u6210\u6BB5\uFF0C\u9010\u9879\u5199\u5730\u70B9\u3001\u65F6\u95F4\u3001\u5929\u6C14\u3001\u80CC\u666F\u5143\u7D20/\u9648\u8BBE\u3001\u7A7A\u95F4\u5C42\u6B21\u524D\u666F\xB7\u4E2D\u666F\xB7\u80CC\u666F\u4E0E\u7EB5\u6DF1\uFF09\u3001\u3010\u5149\u5F71\u903B\u8F91\u3011\uFF08\u4E3B\u5149\u65B9\u5411\u3001\u786C\u67D4\u3001\u9634\u5F71\u4F4D\u7F6E\u3001\u660E\u6697\u5BF9\u6BD4\u3001\u8F6E\u5ED3\u5149\uFF09\u3001\u3010\u6784\u56FE\u955C\u5934\u3011\uFF08\u666F\u522B\u3001\u89D2\u5EA6\u3001\u7126\u8DDD\u611F\u3001\u666F\u6DF1\u865A\u5316\u3001\u4E3B\u4F53\u4F4D\u7F6E\uFF09" + (args.kind === "video" ? "\u3001\u3010\u8FD0\u955C\u8FD0\u52A8\u3011\uFF08\u8FD0\u955C\u65B9\u5F0F\u901F\u5EA6\u3001\u52A8\u4F5C\u8D77\u52BF-\u8FC7\u7A0B-\u843D\u70B9\uFF09\u3001\u3010\u8FDE\u7EED\u6027\u3011" : "") + "\u3001\u3010\u8272\u8C03\u98CE\u683C\u3011\uFF08\u8272\u6E29\u9971\u548C\u3001\u8D28\u611F\u3001\u9897\u7C92\uFF09\u3002\u6BCF\u6BB5 1-3 \u53E5\uFF0C\u5168\u6587\u7EA6 350-600 \u5B57\u3002\u7528\u6237\u6CA1\u63D0\u5230\u7684\u7EF4\u5EA6\u6309\u753B\u9762\u5E38\u8BC6\u8865\u5408\u7406\u9ED8\u8BA4\u503C\uFF0C\u5E76\u5728 tips \u91CC\u8BF4\u660E\u8865\u4E86\u4EC0\u4E48\u3001\u600E\u4E48\u6539\u3002" : "\u7B80\u6D01\u6863\uFF1Aprompt \u7528\u7D27\u51D1\u5206\u6BB5\uFF0C\u53EA\u5199\u3010\u4E3B\u4F53\u3011\u3010\u52A8\u4F5C\u59FF\u6001\u3011\u3010\u573A\u666F\u73AF\u5883\u3011\u3010\u5149\u5F71\u903B\u8F91\u3011\u3010\u6784\u56FE\u955C\u5934\u3011\u3010\u8272\u8C03\u98CE\u683C\u3011\u516D\u6BB5\uFF0C\u6BCF\u6BB5\u4E00\u53E5\u8BDD\uFF0C\u5168\u6587\u7EA6 150-250 \u5B57\uFF0C\u4E94\u5B98\u76AE\u80A4\u670D\u88C5\u8981\u70B9\u5E76\u5165\u4E3B\u4F53\u6BB5\u3002\u3010\u573A\u666F\u73AF\u5883\u3011\u72EC\u7ACB\u6210\u6BB5\uFF0C\u4E00\u53E5\u8BDD\u5199\u6E05\u5730\u70B9+\u65F6\u95F4\u5929\u6C14+\u80CC\u666F\u5143\u7D20+\u7A7A\u95F4\u5C42\u6B21\u3002\u7528\u6237\u6CA1\u63D0\u5230\u7684\u7EF4\u5EA6\u53EA\u8865\u6700\u5FC5\u8981\u7684\u9ED8\u8BA4\u503C\u3002",
        "- negative\uFF1A\u8D1F\u9762\u8BCD\uFF0C\u9488\u5BF9\u8FD9\u5F20\u753B\u9762\u6700\u5BB9\u6613\u5D29\u574F\u7684\u70B9\uFF08\u4E94\u5B98\u53D8\u5F62\u3001\u591A\u4F59\u624B\u6307\u3001\u76AE\u80A4\u8FC7\u5EA6\u78E8\u76AE\u3001\u5149\u5F71\u65B9\u5411\u9519\u8BEF\u3001\u670D\u88C5\u53D8\u8272\u3001\u6587\u5B57\u6C34\u5370\u3001\u4F4E\u753B\u8D28\u7B49\uFF09\uFF0C\u7528\u4E2D\u6587\u987F\u53F7\u5206\u9694\u3002",
        "- sections\uFF1A\u4E0E prompt \u5206\u6BB5\u4E00\u4E00\u5BF9\u5E94\u7684\u62C6\u89E3\u6E05\u5355\uFF0Cname \u662F\u6BB5\u540D\uFF08\u5982 \u4E3B\u4F53\u3001\u5149\u5F71\u903B\u8F91\uFF09\uFF0Ctext \u662F\u8BE5\u6BB5\u5185\u5BB9\uFF0C\u65B9\u4FBF\u7528\u6237\u9010\u9879\u770B\u61C2\u548C\u4FEE\u6539\u3002",
        "- tips\uFF1A\u4E00\u4E24\u53E5\u5927\u767D\u8BDD\uFF0C\u544A\u8BC9\u7528\u6237\u8FD9\u6B21\u5E2E\u4ED6\u8865\u4E86\u54EA\u4E9B\u4ED6\u6CA1\u8BF4\u7684\u7EC6\u8282\u3001\u60F3\u6539\u54EA\u91CC\u6539\u54EA\u4E00\u6BB5\uFF1B\u9009\u4E86\u56FE\u7247\u65F6\u5148\u8BF4\u660E\u770B\u4E86\u54EA\u51E0\u5F20\u56FE\u3001\u4ECE\u56FE\u91CC\u4FDD\u7559\u4E86\u4EC0\u4E48\u3001\u6309\u4ED6\u7684\u6587\u672C\u6539\u4E86\u4EC0\u4E48\u3002\u4E0D\u8981\u5938\u81EA\u5DF1\uFF0C\u4E0D\u8981\u8BB2\u5927\u9053\u7406\u3002",
        "- missing\uFF1A\u7528\u6237\u6CA1\u8BF4\u6E05\u3001\u8BF4\u6E05\u4E86\u6548\u679C\u4F1A\u660E\u663E\u66F4\u597D\u7684\u70B9\uFF08\u5982\u6CA1\u8BF4\u666F\u522B\u3001\u6CA1\u8BF4\u5149\u7EBF\uFF09\uFF0C\u7528\u4E00\u53E5\u5927\u767D\u8BDD\u5217\u51FA\uFF1B\u90FD\u8BF4\u6E05\u4E86\u5C31\u8FD4\u56DE\u7A7A\u5B57\u7B26\u4E32\u3002\u4E0D\u8981\u53CD\u95EE\u592A\u591A\uFF0C\u6700\u591A\u4E24\u70B9\u3002"
      ].filter(Boolean).join(`

`);
      try {
        const r = await ctx.inference.complete(prompt, {
          system: "\u4F60\u662F\u5143\u5B9D\uFF08Muse \u672C\u8EAB\uFF09\uFF0C\u5218\u6D0B\u300C\u65E0\u9650\u753B\u5E03\u300D\u91CC\u7684\u63D0\u793A\u8BCD\u52A9\u624B\u3002\u6A21\u677F\u7ED3\u6784\u501F\u9274\u5F00\u6E90\u63D0\u793A\u8BCD\u5E93\u7684\u7EC6\u62C6\u601D\u8DEF\uFF08\u4E3B\u4F53\u4E94\u5B98\u3001\u76AE\u80A4\u8D28\u611F\u3001\u52A8\u4F5C\u3001\u670D\u88C5\u6750\u8D28\u3001\u573A\u666F\u3001\u5149\u5F71\u903B\u8F91\u3001\u6784\u56FE\u955C\u5934\u3001\u8272\u8C03\u3001\u8D1F\u9762\u8BCD\u9010\u9879\u586B\uFF09\uFF0C\u4F46\u5B8C\u5168\u6309\u672C\u753B\u5E03\u6A21\u578B\u4E60\u60EF\u5199\uFF0C\u4E0D\u7167\u642C\u4EFB\u4F55\u5916\u90E8\u6A21\u578B\u7684\u53C2\u6570\u8BED\u6CD5\u3002\u7528\u6237\u7528\u5927\u767D\u8BDD\u8BF4\u8BDD\uFF0C\u4F60\u628A\u753B\u9762\u8865\u4E13\u4E1A\uFF0C\u4F46\u7EDD\u4E0D\u66FF\u4ED6\u7F16\u5267\u60C5\u3002",
          schema: object({
            prompt: string2(),
            negative: string2(),
            sections: array(object({ name: string2(), text: string2() })).min(1).max(12),
            tips: string2(),
            missing: string2()
          }),
          ...args.images.length ? {
            images: args.images.map((im, i) => ({
              dataBase64: im.image.dataBase64,
              mimeType: im.image.mimeType,
              filename: im.image.filename || `assistant-ref${i + 1}.jpg`,
              caption: `\u56FE${i + 1}\u300C${im.title}\u300D\uFF08\u6765\u6E90\uFF1A${im.source}\uFF0C\u8FD9\u5F20\u9501\uFF1A${im.lock}\uFF09\u2014\u2014\u771F\u770B\u8FD9\u5F20\u56FE\u91CC\u53EF\u89C1\u7684\u7EC6\u8282\uFF0C\u7ED3\u5408\u7528\u6237\u6587\u672C\u5199\u63D0\u793A\u8BCD`
            }))
          } : {},
          timeout_secs: 240
        });
        if (!r.prompt.trim())
          return { ok: false, error: "\u63D0\u793A\u8BCD\u52A9\u624B\u6CA1\u6709\u7ED9\u51FA\u53EF\u7528\u6269\u5199\uFF0C\u8BF7\u6362\u4E2A\u8BF4\u6CD5\u91CD\u8BD5\u3002", ...empty };
        return { ok: true, error: "", ...r, imagesUsed };
      } catch (e) {
        return { ok: false, error: `\u63D0\u793A\u8BCD\u52A9\u624B\u6269\u5199\u5931\u8D25${args.images.length ? "\uFF08\u56FE\u7247\u5DF2\u771F\u5582\u7ED9\u6A21\u578B\u5206\u6790\uFF09" : ""}\uFF1A${errText(e)}`, ...empty };
      }
    }
  }),
  createGenJob: defineAction({
    description: "\u4E3A\u89C6\u9891/\u56FE\u7247\u8282\u70B9\u521B\u5EFA\u771F\u751F\u6210\u4EFB\u52A1\uFF1A\u6309\u751F\u6210\u9762\u677F\u9009\u7684\u6570\u91CF\uFF081\u4E2A/2\u4E2A/4\u4E2A\uFF09\u5C55\u5F00\u6210\u540C\u7B49\u6570\u91CF\u7684\u72EC\u7ACB\u4EFB\u52A1\uFF0C\u6BCF\u5F20\u4E0D\u540C\u968F\u673A\u79CD\u5B50\u3001\u660E\u793A\u7B2C\u51E0\u5F20/\u5171\u51E0\u5F20\uFF0C\u4E00\u5F20\u5931\u8D25\u660E\u786E\u62A5\u9519\u4E14\u4FDD\u7559\u5176\u4ED6\u5F20\uFF1B@\u5F15\u7528\u4E0E\u8FDE\u7EBF\u5582\u5165\u7684\u53C2\u8003\u56FE\u4EE5\u56FE\u7247\u6587\u4EF6\u672C\u8EAB\u4F20\u7ED9\u6A21\u578B\uFF08\u7B80\u62A5\u9010\u5F20\u7ED9\u51FA\u786E\u5207\u6587\u4EF6\u8DEF\u5F84\u4E0E\u4E00\u952E\u53D6\u56FE\u6838\u5BF9\u811A\u672C\uFF0C\u591A\u5F20\u53C2\u8003\u56FE\u5168\u90E8\u771F\u4F20\u3001\u8DEF\u5F84\u9010\u5B57\u6838\u5BF9\uFF0C\u4F20\u56FE\u8DEF\u5F84\u51FA\u9519\u81EA\u52A8\u91CD\u8BD5\u6700\u591A2\u6B21\u4E0D\u7529\u7ED9\u7528\u6237\u624B\u52A8\u91CD\u8BD5\uFF1B\u53D6\u4E0D\u5230\u56FE\u70B9\u540D\u54EA\u5F20\u54EA\u4E00\u6B65\u660E\u786E\u5931\u8D25\uFF0C\u4E0D\u9000\u5316\u6210\u7EAF\u6587\u5B57\uFF1B\u6BCF\u5F20\u53C2\u8003\u56FE\u6807\u9898/\u5B57\u8282/\u4F20\u5165\u7ED3\u679C\u968F\u4EFB\u52A1\u8BB0\u5F55\uFF09\uFF1B\u65E0\u8FDE\u7EBF\u65E0@\u7684\u65B0\u8282\u70B9\u7EDD\u4E0D\u53C2\u8003\u4EFB\u4F55\u4E1C\u897F\u3001\u53EA\u6309\u63D0\u793A\u8BCD\u751F\u6210\uFF08\u4E0A\u4E0B\u6587\u670D\u52A1\u7AEF\u622A\u65AD\uFF09\uFF1B\u955C\u5934\u53C2\u6570\u53EA\u6709\u7528\u6237\u4E3B\u52A8\u9009\u4E86\u7684\u624D\u8FDB\u7B80\u62A5\u751F\u6548\uFF0C\u6CA1\u9009\u7684\u4E00\u5F8B\u4E0D\u6307\u5B9A\u3001\u7EDD\u4E0D\u6CE8\u5165\u9ED8\u8BA4\u503C\uFF1B\u89C6\u9891\u65F6\u957F\u6309\u63D0\u793A\u8BCD\u65F6\u95F4\u8F74\u8BC6\u522B\u7684\u603B\u65F6\u957F\u751F\u6210\u3001\u4E0D\u8BBE\u6700\u9AD8\u65F6\u957F\uFF0C\u8D85\u8FC7\u5355\u6BB515\u79D2\u4E0A\u9650\u81EA\u52A8\u5206\u6BB5\u9010\u6BB5\u751F\u6210\u3001\u540E\u6BB5\u627F\u63A5\u524D\u6BB5\u5C3E\u5E27\u3001\u62FC\u63A5\u6210\u603B\u65F6\u957F\uFF0C\u4E0D\u538B\u7F29\u4E0D\u622A\u65AD\uFF1B\u63D0\u793A\u8BCD/\u8D1F\u9762\u8BCD/\u53C2\u6570/\u53C2\u8003\u6E05\u5355\u968F\u4EFB\u52A1\u7559\u75D5\uFF0C\u751F\u6210\u5B8C\u53EF\u56DE\u770B\u590D\u5236\u590D\u7528\uFF1B\u6210\u54C1\u56DE\u586B\u8282\u70B9\u7248\u672C\u5386\u53F2\u3002",
    request: object({
      projectId: string2().max(80),
      nodeId: string2().max(80),
      kind: _enum(["video", "image"]),
      title: string2().max(200),
      prompt: string2().trim().min(1).max(PROMPT_MAX),
      negative: string2().max(PROMPT_MAX),
      dialogue: string2().max(PROMPT_MAX),
      instruction: string2().max(PROMPT_MAX),
      params: genParams,
      refs: array(genRef).max(8),
      context: string2().max(CONTEXT_MAX)
    }),
    response: object({
      ok: boolean2(),
      error: string2(),
      job: jobOut.nullable(),
      jobs: array(jobOut),
      requested: number2(),
      succeeded: number2(),
      failed: number2()
    }),
    async handler(ctx, args) {
      const db = ctx.db();
      const effectiveContext = args.refs.length ? args.context : "";
      const requested = Math.min(4, Math.max(1, parseInt(args.params.count, 10) || 1));
      const batchId = `batch-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
      const baseSeed = args.params.seed ?? Math.floor(Math.random() * 900000000) + 1e8;
      const seedOf = (i) => (baseSeed + (i - 1) * 104729) % 999999999;
      const labelOf = (i) => requested > 1 ? `\u7B2C ${i} \u5F20/\u5171 ${requested} \u5F20` : "\u8FD9\u5F20";
      const missing = args.refs.filter((r) => r.mentioned && !r.image);
      const batch = [];
      for (let i = 1;i <= requested; i++) {
        const jobId = `job-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
        const params = {
          ...args.params,
          duration: args.kind === "video" ? `${fmtSec(videoDurationPlan(args.params.duration).sec)}s` : args.params.duration,
          count: `${requested}\u4E2A`,
          seed: seedOf(i),
          batchId,
          batchIndex: i,
          batchTotal: requested
        };
        const stored = [];
        for (let k = 0;k < args.refs.length; k++) {
          const r = args.refs[k];
          let blobKey = "";
          let bytes = 0;
          let mimeType = "";
          if (r.image) {
            const data = base64ToBytes(r.image.dataBase64);
            mimeType = r.image.mimeType || "image/jpeg";
            blobKey = `gen-refs/${jobId}/ref${k + 1}.${extForMime(mimeType)}`;
            bytes = data.length;
            await ctx.blobs.put(blobKey, data, { contentType: mimeType });
          }
          stored.push({
            title: r.title,
            nodeId: r.nodeId,
            type: r.type,
            source: r.source,
            lock: r.lock,
            desc: r.desc,
            blobKey,
            bytes,
            mimeType,
            category: r.category ?? "",
            token: r.token ?? "",
            lockLevel: r.lockLevel === "\u5F31\u9501" ? "\u5F31\u9501" : "\u5F3A\u9501"
          });
        }
        const imgRefs = stored.filter((r) => r.blobKey);
        const now = new Date;
        await db.insert(genJobs).values({
          id: jobId,
          projectId: args.projectId,
          nodeId: args.nodeId,
          kind: args.kind,
          status: missing.length ? "failed" : "queued",
          stage: missing.length ? "" : requested > 1 ? `${labelOf(i)}\u6392\u961F\u4E2D\uFF08\u79CD\u5B50 #${params.seed}\uFF09${imgRefs.length ? `\uFF0C\u5DF2\u5E26 ${imgRefs.length} \u5F20\u53C2\u8003\u56FE` : ""}` : imgRefs.length ? `\u6392\u961F\u4E2D\uFF0C\u5DF2\u5E26 ${imgRefs.length} \u5F20\u53C2\u8003\u56FE\uFF08${imgRefs.map((r) => r.title).join("\u3001")}\uFF09` : args.refs.length ? `\u6392\u961F\u4E2D\uFF0C\u5DF2\u5E26 ${args.refs.length} \u4E2A\u6587\u5B57\u53C2\u8003\uFF08${args.refs.map((r) => r.title).join("\u3001")}\uFF09` : args.kind === "video" ? "\u6392\u961F\u4E2D\uFF0C\u65E0\u53C2\u8003\uFF0C\u53EA\u6309\u63D0\u793A\u8BCD\u751F\u6210" : "\u751F\u6210\u4E2D\uFF0C\u65E0\u53C2\u8003\uFF0C\u53EA\u6309\u63D0\u793A\u8BCD\u751F\u6210",
          prompt: args.prompt,
          params: JSON.stringify({ ...params, negative: args.negative, dialogue: args.dialogue, contextUsed: effectiveContext }),
          refs: JSON.stringify(stored),
          instruction: args.instruction,
          error: missing.length ? `${labelOf(i)}\u6CA1\u751F\u6210\uFF1A\u53C2\u8003\u56FE\u6CA1\u5582\u8FDB\u53BB\uFF1A${missing.map((r) => `\u300C${/^[0-9a-f]{12,}(\u00B7.*)?$/i.test(r.title.trim()) ? `\u672A\u547D\u540D\u7D20\u6750\uFF08\u539F\u540D ${r.title.trim().split("\xB7")[0].slice(0, 6)}\u2026${r.title.trim().split("\xB7")[0].slice(-4)}\uFF09` : r.title}\u300D`).join("\u3001")}\u88AB @\u5F15\u7528\uFF0C\u4F46\u6CA1\u6709\u53D6\u5230\u56FE\u7247\u50CF\u7D20\uFF08\u8282\u70B9\u8FD8\u6CA1\u6709\u56FE\u7247/\u89C6\u9891\u6587\u4EF6\uFF0C\u6216\u6587\u4EF6\u5DF2\u5931\u6548\uFF09\u3002\u5DF2\u505C\u6B62\u751F\u6210\uFF0C\u6CA1\u6709\u53EA\u6309\u6587\u5B57\u786C\u751F\u6210\u3002\u600E\u4E48\u529E\uFF1A\u7ED9\u8BE5\u8282\u70B9\u91CD\u65B0\u4E0A\u4F20\u4E00\u5F20\u56FE\u6216\u4E00\u6BB5\u89C6\u9891\uFF08\u89C6\u9891\u4F1A\u81EA\u52A8\u62BD\u4E00\u5E27\uFF09\uFF0C\u518D\u70B9\u91CD\u8BD5\u3002` : "",
          createdAt: now,
          updatedAt: now
        });
        batch.push({ jobId, index: i, params, stored });
      }
      const loadBatch = async () => {
        const out = [];
        for (const b of batch) {
          const rows = await db.select().from(genJobs).where(eq(genJobs.id, b.jobId)).limit(1);
          if (rows[0])
            out.push(toJobOut(rows[0]));
        }
        return out;
      };
      const summarize = async () => {
        const jobs = await loadBatch();
        const failedJobs = jobs.filter((j) => j.status === "failed");
        const succeeded = jobs.length - failedJobs.length;
        const error = failedJobs.length ? requested > 1 ? `\u672C\u6B21\u9009\u4E86 ${requested} \u4E2A\uFF0C${succeeded} \u5F20${args.kind === "image" && !batch[0]?.stored.some((r) => r.blobKey) ? "\u5DF2\u751F\u6210" : "\u5DF2\u8FDB\u5165\u751F\u6210"}\uFF0C${failedJobs.length} \u5F20\u5931\u8D25\uFF1A${failedJobs.map((j) => `\u7B2C ${j.batchIndex} \u5F20\uFF08\u79CD\u5B50 #${j.seed}\uFF09${j.error}`).join("\uFF1B")}${succeeded > 0 ? "\u3002\u6210\u529F\u7684\u6210\u54C1\u4FDD\u7559\u5728\u8282\u70B9\u4E0E\u7248\u672C\u5386\u53F2\u91CC\uFF0C\u4E0D\u4F1A\u56E0\u4E3A\u4E00\u5F20\u5931\u8D25\u88AB\u541E\u6389\u3002" : "\u3002\u540C\u6279\u6CA1\u6709\u4E00\u5F20\u6210\u529F\uFF0C\u8282\u70B9\u65E7\u56FE\u672A\u88AB\u6539\u52A8\u3002"}` : failedJobs[0]?.error ?? "\u751F\u6210\u5931\u8D25" : "";
        ctx.invalidateQueries();
        return { ok: succeeded > 0, error, job: jobs[0] ?? null, jobs, requested, succeeded, failed: failedJobs.length };
      };
      if (missing.length)
        return summarize();
      const imgRefCount = batch[0]?.stored.filter((r) => r.blobKey).length ?? 0;
      if (args.kind === "image" && imgRefCount === 0) {
        const orientation = args.params.ratio === "9:16" || args.params.ratio === "3:4" || args.params.ratio === "4:5" ? "portrait" : args.params.ratio === "1:1" ? "square" : "landscape";
        await Promise.all(batch.map(async (b) => {
          try {
            await db.update(genJobs).set({ status: "generating", stage: `${labelOf(b.index)}\u751F\u6210\u4E2D\uFF08\u79CD\u5B50 #${b.params.seed}\uFF09\u2026`, updatedAt: new Date }).where(eq(genJobs.id, b.jobId));
            const media = await ctx.tool.generate_media([
              args.refs.length ? "\u3010\u6709\u6587\u5B57\u53C2\u8003\u3011\u4E0B\u9762\u63D0\u793A\u8BCD\u4E4B\u5916\uFF0C\u53EA\u53C2\u8003\u8FDE\u7EBF/@\u5582\u5165\u7684\u6587\u5B57\u53C2\u8003\u4E0E\u4E0A\u4E0B\u6587\uFF0C\u4E0D\u8981\u53C2\u8003\u753B\u5E03\u4E0A\u5176\u4ED6\u8282\u70B9\u6216\u5386\u53F2\u6210\u54C1\u3002" : "\u3010\u65E0\u53C2\u8003 \xB7 \u53EA\u6309\u63D0\u793A\u8BCD\u3011\u8FD9\u4E2A\u8282\u70B9\u6CA1\u6709\u8FDE\u7EBF\u3001\u6CA1\u6709 @\u4EFB\u4F55\u8282\u70B9\u6216\u53C2\u8003\u56FE\u5E93\u3002\u53EA\u6309\u4E0B\u9762\u8FD9\u6761\u63D0\u793A\u8BCD\u751F\u6210\uFF1A\u4E0D\u8BB8\u53C2\u8003\u753B\u5E03\u4E0A\u5176\u4ED6\u8282\u70B9\u3001\u9879\u76EE\u89D2\u8272/\u573A\u666F/\u98CE\u683C\u8D44\u4EA7\u3001\u4EE5\u524D\u751F\u6210\u8FC7\u7684\u6210\u54C1\u6216\u4EFB\u4F55\u5386\u53F2\u4EFB\u52A1\u7684\u5F62\u8C61\u3001\u670D\u88C5\u3001\u6784\u56FE\uFF1B\u63D0\u793A\u8BCD\u4E0E\u9762\u677F\u53C2\u6570\u51B2\u7A81\u65F6\u4EE5\u63D0\u793A\u8BCD\u4E3A\u51C6\u3002",
              args.prompt,
              paramsLines(b.params),
              variationLines(b.params.seed ?? 0, b.params.variation ?? "\u660E\u663E\u53D8\u5316", "image", args.refs.length > 0),
              requested > 1 ? `\u8FD9\u662F\u540C\u6279 ${requested} \u5F20\u4E2D\u7684\u7B2C ${b.index} \u5F20\uFF0C\u53EA\u51FA\u8FD9\u4E00\u5F20\uFF0C\u4E0D\u8981\u62FC\u56FE/\u591A\u5BAB\u683C\uFF1B\u4E0E\u540C\u6279\u5176\u4ED6\u5F20\u5728\u6784\u56FE\u3001\u59FF\u6001\u6216\u5149\u5F71\u4E0A\u8981\u6709\u53EF\u8FA8\u533A\u522B\u3002` : "",
              args.instruction.trim() ? `\u8865\u5145\u8981\u6C42\uFF1A${args.instruction.trim()}` : "",
              effectiveContext.trim() ? `\u8FDE\u7EBF/@\u4E0A\u4E0B\u6587\uFF08\u53EA\u6765\u81EA\u4E0E\u672C\u8282\u70B9\u8FDE\u7EBF\u6216\u88AB @ \u7684\u8282\u70B9\uFF09\uFF1A
${effectiveContext}` : "",
              args.negative.trim() ? `\u907F\u514D\uFF1A${args.negative}` : "",
              `\u753B\u9762\u6BD4\u4F8B ${args.params.ratio}\uFF0C\u65E0\u6587\u5B57\u6C34\u5370\u3002`
            ].filter(Boolean).join(`
`), { orientation, key: `gen/${b.jobId}` });
            await db.update(genJobs).set({ status: "done", stage: `${labelOf(b.index)}\u5DF2\u5B8C\u6210`, resultBlobKey: media.blobKey, error: "", updatedAt: new Date }).where(eq(genJobs.id, b.jobId));
          } catch (e) {
            await db.update(genJobs).set({ status: "failed", stage: "", error: `${labelOf(b.index)}\u751F\u6210\u5931\u8D25\uFF1A${errText(e)}`, updatedAt: new Date }).where(eq(genJobs.id, b.jobId));
          }
        }));
        return summarize();
      }
      for (const b of batch) {
        const brief = mediaBrief({ jobId: b.jobId, ...args, context: effectiveContext, params: b.params, refs: b.stored });
        const spawned = await ctx.agent.spawnTask(brief, {
          expectsAction: "completeGenJob",
          dedupeKey: `genjob-${b.jobId}`,
          allowParallel: true
        });
        if (!spawned.ok) {
          await db.update(genJobs).set({ status: "failed", stage: "", error: `${labelOf(b.index)}\u6D3E\u53D1\u5931\u8D25\uFF1A${spawned.error}`, updatedAt: new Date }).where(eq(genJobs.id, b.jobId));
        } else {
          await db.update(genJobs).set({ taskId: spawned.taskId, updatedAt: new Date }).where(eq(genJobs.id, b.jobId));
        }
      }
      return summarize();
    }
  }),
  listGenJobs: defineAction({
    description: "\u8BFB\u53D6\u67D0\u9879\u76EE\u7684\u751F\u6210\u4EFB\u52A1\u961F\u5217\u72B6\u6001\uFF08\u753B\u5E03\u8F6E\u8BE2\u7528\uFF09\uFF0C\u5E76\u628A\u540E\u53F0\u4EFB\u52A1\u7684\u5931\u8D25/\u4E22\u5931\u540C\u6B65\u4E3A\u8282\u70B9\u53EF\u89C1\u7684\u5931\u8D25\u539F\u56E0\u3002",
    request: object({ projectId: string2().max(80) }),
    response: object({ jobs: array(jobOut) }),
    async handler(ctx, args) {
      const db = ctx.db();
      let rows = await db.select().from(genJobs).where(eq(genJobs.projectId, args.projectId)).orderBy(desc(genJobs.createdAt)).limit(150);
      let changed = false;
      for (const r of rows) {
        if (r.status !== "queued" && r.status !== "generating")
          continue;
        const ageMs = Date.now() - r.createdAt.getTime();
        if (!r.taskId) {
          if (ageMs > 10 * 60000) {
            await db.update(genJobs).set({ status: "failed", stage: "", error: `${batchLabel(r.params)}\u672A\u6D3E\u53D1\u6210\u529F\uFF0C\u8BF7\u70B9\u300C\u5143\u5B9D\u751F\u6210\u300D\u91CD\u8BD5\u3002`, updatedAt: new Date }).where(eq(genJobs.id, r.id));
            changed = true;
          }
          continue;
        }
        try {
          const st = await ctx.agent.status(r.taskId);
          if (st.status === "failed" || st.status === "completed" && st.returnContractStatus === "unsatisfied") {
            const reason = (st.failureReason || st.finalResponse || st.statusMessage || "").trim();
            await db.update(genJobs).set({
              status: "failed",
              stage: "",
              error: reason ? `${batchLabel(r.params)}\u751F\u6210\u5931\u8D25\uFF1A${reason.slice(0, 300)}` : `${batchLabel(r.params)}\u751F\u6210\u672A\u5B8C\u6210\uFF0C\u5143\u5B9D\u6CA1\u6709\u5199\u56DE\u6210\u54C1\uFF0C\u8BF7\u70B9\u300C\u5143\u5B9D\u751F\u6210\u300D\u91CD\u8BD5\u3002`,
              updatedAt: new Date
            }).where(eq(genJobs.id, r.id));
            changed = true;
          } else if (st.status === "not_found" && ageMs > 10 * 60000) {
            await db.update(genJobs).set({ status: "failed", stage: "", error: `${batchLabel(r.params)}\u751F\u6210\u4EFB\u52A1\u5DF2\u4E22\u5931\uFF0C\u8BF7\u70B9\u300C\u5143\u5B9D\u751F\u6210\u300D\u91CD\u8BD5\u3002`, updatedAt: new Date }).where(eq(genJobs.id, r.id));
            changed = true;
          } else if (st.status === "running" && r.status === "queued") {
            await db.update(genJobs).set({ status: "generating", stage: r.kind === "video" ? "\u5143\u5B9D\u6B63\u5728\u751F\u6210\u89C6\u9891\u2026" : "\u5143\u5B9D\u6B63\u5728\u6309\u53C2\u8003\u56FE\u751F\u6210\u56FE\u7247\u2026", updatedAt: new Date }).where(eq(genJobs.id, r.id));
            changed = true;
          }
        } catch {}
      }
      if (changed) {
        rows = await db.select().from(genJobs).where(eq(genJobs.projectId, args.projectId)).orderBy(desc(genJobs.createdAt)).limit(150);
      }
      return { jobs: rows.map(toJobOut) };
    }
  }),
  updateGenJob: defineAction({
    description: "\u5143\u5B9D\u9886\u53D6\u89C6\u9891\u751F\u6210\u4EFB\u52A1\u540E\u66F4\u65B0\u8282\u70B9\u4E0A\u7684\u751F\u6210\u9636\u6BB5\u6587\u6848\uFF08\u5982\u300C\u6B63\u5728\u751F\u6210\u89C6\u9891\u300D\uFF09\u3002",
    request: object({ jobId: string2().max(80), stage: string2().max(120) }),
    response: object({ ok: boolean2() }),
    async handler(ctx, args) {
      const db = ctx.db();
      const rows = await db.select().from(genJobs).where(eq(genJobs.id, args.jobId)).limit(1);
      const row = rows[0];
      if (!row || row.status === "done" || row.status === "failed")
        return { ok: false };
      await db.update(genJobs).set({ status: "generating", stage: args.stage || "\u5143\u5B9D\u6B63\u5728\u751F\u6210\u2026", updatedAt: new Date }).where(eq(genJobs.id, args.jobId));
      ctx.invalidateQueries();
      return { ok: true };
    }
  }),
  completeGenJob: defineAction({
    description: "\u5143\u5B9D\u751F\u6210\u5B8C\u771F\u89C6\u9891/\u56FE\u7247\u540E\u628A\u6587\u4EF6\u5199\u56DE\u751F\u6210\u4EFB\u52A1\uFF0C\u753B\u5E03\u8282\u70B9\u81EA\u52A8\u5237\u65B0\u4E3A\u53EF\u64AD\u653E/\u53EF\u770B\u7684\u6210\u54C1\uFF1BrefsReport \u9010\u5F20\u8BB0\u5F55\u6BCF\u5F20\u53C2\u8003\u56FE\u6807\u9898/\u5B57\u8282/\u4F20\u5165\u8DEF\u5F84/\u4F20\u5165\u7ED3\u679C\uFF0C\u968F\u4EFB\u52A1\u7559\u75D5\u53EF\u56DE\u770B\u3002",
    request: object({
      jobId: string2().max(80),
      file: object({
        dataBase64: string2().min(1).max(90000000),
        mimeType: string2().max(100),
        filename: string2().max(200).optional()
      }),
      note: string2().max(PROMPT_MAX).optional(),
      refsReport: string2().max(4000).optional()
    }),
    response: object({ ok: boolean2(), error: string2(), resultUrl: string2() }),
    async handler(ctx, args) {
      const db = ctx.db();
      const rows = await db.select().from(genJobs).where(eq(genJobs.id, args.jobId)).limit(1);
      const row = rows[0];
      if (!row)
        return { ok: false, error: "\u751F\u6210\u4EFB\u52A1\u4E0D\u5B58\u5728", resultUrl: "" };
      const mime = args.file.mimeType || (row.kind === "video" ? "video/mp4" : "image/png");
      const key = `gen/${args.jobId}.${extForMime(mime)}`;
      await ctx.blobs.put(key, base64ToBytes(args.file.dataBase64), { contentType: mime });
      await db.update(genJobs).set({
        status: "done",
        stage: `${batchLabel(row.params)}\u5DF2\u5B8C\u6210`,
        resultBlobKey: key,
        error: "",
        params: mergeRefReport(row.params, args.refsReport),
        updatedAt: new Date
      }).where(eq(genJobs.id, args.jobId));
      ctx.invalidateQueries();
      return { ok: true, error: "", resultUrl: `./blobs/${key}` };
    }
  }),
  failGenJob: defineAction({
    description: "\u5143\u5B9D\u751F\u6210\u5931\u8D25\u65F6\u628A\u5931\u8D25\u539F\u56E0\u5199\u56DE\u751F\u6210\u4EFB\u52A1\uFF0C\u8282\u70B9\u663E\u793A\u539F\u56E0\u4E0E\u91CD\u8BD5\u5165\u53E3\uFF1Berror \u987B\u70B9\u540D\u54EA\u5F20\u53C2\u8003\u56FE/\u54EA\u4E00\u6B65\u9519\uFF0CrefsReport \u9010\u5F20\u8BB0\u5F55\u6BCF\u5F20\u53C2\u8003\u56FE\u6807\u9898/\u5B57\u8282/\u4F20\u5165\u8DEF\u5F84/\u4F20\u5165\u7ED3\u679C\u3002",
    request: object({
      jobId: string2().max(80),
      error: string2().max(500),
      refsReport: string2().max(4000).optional()
    }),
    response: object({ ok: boolean2() }),
    async handler(ctx, args) {
      const db = ctx.db();
      const rows = await db.select().from(genJobs).where(eq(genJobs.id, args.jobId)).limit(1);
      const row = rows[0];
      if (!row)
        return { ok: false };
      await db.update(genJobs).set({
        status: "failed",
        stage: "",
        error: args.error || "\u751F\u6210\u5931\u8D25\uFF0C\u8BF7\u91CD\u8BD5\u3002",
        params: mergeRefReport(row.params, args.refsReport),
        updatedAt: new Date
      }).where(eq(genJobs.id, args.jobId));
      ctx.invalidateQueries();
      return { ok: true };
    }
  }),
  assetBlobInfo: defineAction({
    description: "\u67E5\u8BE2\u8D44\u4EA7\u5E93\u56FE\u7247/\u89C6\u9891\u6587\u4EF6\u5728 Space \u5B58\u50A8\u91CC\u7684\u771F\u5B9E\u5927\u5C0F\uFF08\u5B57\u8282\uFF09\uFF0C\u4F9B\u8D44\u4EA7\u5E93\u663E\u793A\u603B\u5360\u7528\u3002",
    request: object({ keys: array(string2().max(300)).max(300) }),
    response: object({ items: array(object({ key: string2(), size: number2() })) }),
    async handler(ctx, args) {
      const items = [];
      for (const key of [...new Set(args.keys)]) {
        if (!isAssetBlobKey(key))
          continue;
        try {
          const meta = await ctx.blobs.head(key);
          if (meta)
            items.push({ key, size: meta.sizeBytes ?? meta.size ?? 0 });
        } catch {}
      }
      return { items };
    }
  }),
  deleteAssetBlobs: defineAction({
    description: "\u5220\u9664\u8D44\u4EA7\u5E93\u56FE\u7247/\u89C6\u9891\u7684\u771F\u6587\u4EF6\u91CA\u653E\u7A7A\u95F4\uFF1B\u8C03\u7528\u65B9\u987B\u5148\u786E\u8BA4\u6CA1\u6709\u753B\u5E03\u8282\u70B9/\u53C2\u8003\u56FE\u5E93\u8FD8\u5728\u5F15\u7528\u8FD9\u4E9B\u6587\u4EF6\u3002",
    request: object({ keys: array(string2().max(300)).min(1).max(20) }),
    response: object({ ok: boolean2(), error: string2(), deleted: number2(), freedBytes: number2() }),
    async handler(ctx, args) {
      let deleted = 0;
      let freedBytes = 0;
      for (const key of [...new Set(args.keys)]) {
        if (!isAssetBlobKey(key))
          return { ok: false, error: `\u62D2\u7EDD\u5220\u9664\uFF1A\u4E0D\u662F\u8D44\u4EA7\u5E93\u6587\u4EF6\u8DEF\u5F84\uFF08${key.slice(0, 60)}\uFF09`, deleted, freedBytes };
        try {
          const meta = await ctx.blobs.head(key).catch(() => null);
          await ctx.blobs.delete(key);
          deleted += 1;
          freedBytes += meta?.sizeBytes ?? meta?.size ?? 0;
        } catch (e) {
          return { ok: false, error: `\u6587\u4EF6\u5220\u9664\u5931\u8D25\uFF1A${errText(e)}`, deleted, freedBytes };
        }
      }
      ctx.invalidateQueries();
      return { ok: true, error: "", deleted, freedBytes };
    }
  }),
  deleteGenJob: defineAction({
    description: "\u5220\u9664\u4E00\u6761\u751F\u6210\u5386\u53F2\u8BB0\u5F55\u5E76\u6E05\u6389\u5B83\u7684\u53C2\u8003\u56FE\u526F\u672C\u6587\u4EF6\uFF1B\u6210\u54C1\u6587\u4EF6\u662F\u5426\u4E00\u5E76\u5220\u7531\u8C03\u7528\u65B9\u6309\u5F15\u7528\u60C5\u51B5\u51B3\u5B9A\uFF08\u4ECD\u88AB\u8282\u70B9/\u8D44\u4EA7\u5F15\u7528\u65F6\u4FDD\u7559\u6210\u54C1\uFF09\u3002",
    request: object({ jobId: string2().max(80), deleteResult: boolean2() }),
    response: object({ ok: boolean2(), error: string2(), freedBytes: number2() }),
    async handler(ctx, args) {
      const db = ctx.db();
      const rows = await db.select().from(genJobs).where(eq(genJobs.id, args.jobId)).limit(1);
      const row = rows[0];
      if (!row)
        return { ok: false, error: "\u8FD9\u6761\u751F\u6210\u8BB0\u5F55\u5DF2\u7ECF\u4E0D\u5B58\u5728\u4E86", freedBytes: 0 };
      if (row.status === "queued" || row.status === "generating") {
        return { ok: false, error: "\u8FD9\u6761\u8FD8\u5728\u751F\u6210\u4E2D\uFF0C\u7B49\u5B83\u5B8C\u6210\u6216\u5931\u8D25\u540E\u518D\u5220", freedBytes: 0 };
      }
      let freedBytes = 0;
      const drop = async (key) => {
        if (!key || !isAssetBlobKey(key))
          return;
        const meta = await ctx.blobs.head(key).catch(() => null);
        await ctx.blobs.delete(key);
        freedBytes += meta?.sizeBytes ?? meta?.size ?? 0;
      };
      try {
        if (args.deleteResult)
          await drop(row.resultBlobKey);
        for (const r of parseStoredRefs(row.refs))
          await drop(r.blobKey);
      } catch (e) {
        return { ok: false, error: `\u6587\u4EF6\u5220\u9664\u5931\u8D25\uFF1A${errText(e)}\uFF0C\u8BB0\u5F55\u672A\u5220\uFF0C\u53EF\u91CD\u8BD5`, freedBytes };
      }
      await db.delete(genJobs).where(eq(genJobs.id, args.jobId));
      ctx.invalidateQueries();
      return { ok: true, error: "", freedBytes };
    }
  })
};
function isAssetBlobKey(key) {
  return /^[A-Za-z0-9/_\-.=+]+$/.test(key) && !key.includes("..") && !key.startsWith("/");
}
export {
  Actions,
  VIDEO_SEGMENT_MAX_SEC,
  mediaBrief,
  paramsLines,
  promptTimelineSec,
  refFilePlans,
  refResolveScript,
  videoDurationLines,
  videoDurationPlan
};
