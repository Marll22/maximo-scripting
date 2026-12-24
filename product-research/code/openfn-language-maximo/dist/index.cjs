var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/index.js
var src_exports = {};
__export(src_exports, {
  alterState: () => import_language_common2.alterState,
  combine: () => import_language_common2.combine,
  create: () => create,
  dataPath: () => import_language_common2.dataPath,
  dataValue: () => import_language_common2.dataValue,
  default: () => src_default,
  each: () => import_language_common2.each,
  execute: () => execute,
  fetch: () => fetch,
  field: () => import_language_common2.field,
  fields: () => import_language_common2.fields,
  fn: () => import_language_common2.fn,
  fnIf: () => import_language_common2.fnIf,
  lastReferenceValue: () => import_language_common2.lastReferenceValue,
  log: () => import_language_common2.log,
  merge: () => import_language_common2.merge,
  sourceValue: () => import_language_common2.sourceValue,
  update: () => update,
  update75: () => update75
});
module.exports = __toCommonJS(src_exports);

// src/Adaptor.js
var Adaptor_exports = {};
__export(Adaptor_exports, {
  alterState: () => import_language_common2.alterState,
  combine: () => import_language_common2.combine,
  create: () => create,
  dataPath: () => import_language_common2.dataPath,
  dataValue: () => import_language_common2.dataValue,
  each: () => import_language_common2.each,
  execute: () => execute,
  fetch: () => fetch,
  field: () => import_language_common2.field,
  fields: () => import_language_common2.fields,
  fn: () => import_language_common2.fn,
  fnIf: () => import_language_common2.fnIf,
  lastReferenceValue: () => import_language_common2.lastReferenceValue,
  log: () => import_language_common2.log,
  merge: () => import_language_common2.merge,
  sourceValue: () => import_language_common2.sourceValue,
  update: () => update,
  update75: () => update75
});
var import_language_common = require("@openfn/language-common");
var import_util = require("@openfn/language-common/util");
var import_request = __toESM(require("request"), 1);
var import_url = require("url");
var import_base_64 = __toESM(require("base-64"), 1);
var import_utf8 = __toESM(require("utf8"), 1);
var import_language_common2 = require("@openfn/language-common");
function execute(...operations) {
  const initialState = {
    references: [],
    data: null
  };
  return (state) => {
    return (0, import_language_common.execute)(...operations)({ ...initialState, ...state });
  };
}
function fetch(params) {
  return (state) => {
    function assembleError({ response, error }) {
      if (response && [200, 201, 202].indexOf(response.statusCode) > -1)
        return false;
      if (error)
        return error;
      return new Error(`Server responded with ${response.statusCode}`);
    }
    const [resolvedParam] = (0, import_util.expandReferences)(state, params);
    const { endpoint, query, postUrl } = resolvedParam;
    const { username, password, baseUrl } = state.configuration;
    const authy = username + ":" + password;
    const bytes = import_utf8.default.encode(authy);
    const encoded = import_base_64.default.encode(bytes);
    const url = (0, import_url.resolve)(baseUrl + "/", endpoint);
    console.log("Fetching data from URL: " + url);
    console.log("Applying query: " + JSON.stringify(query));
    return new Promise((resolve, reject) => {
      (0, import_request.default)(
        {
          url,
          qs: query,
          headers: {
            maxauth: encoded
          }
        },
        function(err, response, getResponseBody) {
          const error = assembleError({ error: err, response });
          if (error) {
            console.error("GET failed.");
            console.log(response);
            reject(error);
          } else {
            console.log("GET succeeded.");
            console.log("Response body: " + getResponseBody);
            import_request.default.post(
              {
                url: postUrl,
                json: JSON.parse(getResponseBody)
              },
              function(err2, response2, postResponseBody) {
                const error2 = assembleError({ error: err2, response: response2 });
                if (error2) {
                  console.error("POST failed.");
                  reject(error2);
                } else {
                  console.log("POST succeeded.");
                  resolve(getResponseBody);
                }
              }
            );
          }
        }
      );
    }).then((response) => {
      console.log("Success:", response);
      let result = typeof response === "object" ? response : JSON.parse(response);
      return { ...state, references: [result, ...state.references] };
    }).then((data) => {
      const nextState = { ...state, response: { body: data } };
      return nextState;
    });
  };
}
function create(params) {
  return (state) => {
    function assembleError({ response, error }) {
      if (response && [200, 201, 202].indexOf(response.statusCode) > -1)
        return false;
      if (error)
        return error;
      return new Error(`Server responded with ${response.statusCode}`);
    }
    const [resolvedParams] = (0, import_util.expandReferences)(state, params);
    const { endpoint, body } = resolvedParams;
    const { username, password, baseUrl } = state.configuration;
    const authy = username + ":" + password;
    const bytes = import_utf8.default.encode(authy);
    const encoded = import_base_64.default.encode(bytes);
    const url = (0, import_url.resolve)(baseUrl + "/", endpoint);
    console.log("Creating data at URL: " + url);
    console.log("Post body:");
    console.log(JSON.stringify(body, null, 4) + "\n");
    return new Promise((resolve, reject) => {
      import_request.default.post(
        {
          url,
          json: body,
          headers: {
            maxauth: encoded
          }
        },
        function(err, response, body2) {
          const error = assembleError({ error: err, response });
          if (error) {
            reject(error);
            console.log(body2);
          } else {
            console.log(response);
            console.log("Printing response body...\n");
            console.log(JSON.stringify(body2, null, 4) + "\n");
            console.log("POST succeeded.");
            resolve(body2);
          }
        }
      );
    }).then((data) => {
      const nextState = { ...state, response: { body: data } };
      return nextState;
    });
  };
}
function update(params) {
  return (state) => {
    function assembleError({ response, error }) {
      if (response && [200, 201, 202].indexOf(response.statusCode) > -1)
        return false;
      if (error)
        return error;
      return new Error(`Server responded with ${response.statusCode}`);
    }
    const [resolvedParams] = (0, import_util.expandReferences)(state, params);
    const { endpoint, body } = resolvedParams;
    const { username, password, baseUrl } = state.configuration;
    const authy = username + ":" + password;
    const bytes = import_utf8.default.encode(authy);
    const encoded = import_base_64.default.encode(bytes);
    const url = (0, import_url.resolve)(baseUrl + "/", endpoint);
    console.log("Performing update at URL: " + url);
    console.log("Update data:");
    console.log(JSON.stringify(body, null, 4) + "\n");
    return new Promise((resolve, reject) => {
      import_request.default.post(
        {
          url,
          json: body,
          headers: {
            maxauth: encoded,
            "x-methodoverride": "PATCH",
            patchtype: "MERGE"
          }
        },
        function(err, response, body2) {
          const error = assembleError({ error: err, response });
          if (error) {
            reject(error);
            console.log(body2);
          } else {
            console.log("Printing response body...\n");
            console.log(JSON.stringify(body2, null, 4) + "\n");
            console.log("Update succeeded.");
            resolve(body2);
          }
        }
      );
    }).then((data) => {
      const nextState = { ...state, response: { body: data } };
      return nextState;
    });
  };
}
function update75(params) {
  return (state) => {
    function assembleError({ response, error }) {
      if (response && [200, 201, 202].indexOf(response.statusCode) > -1)
        return false;
      if (error)
        return error;
      return new Error(`Server responded with ${response.statusCode}`);
    }
    const [resolvedParams] = (0, import_util.expandReferences)(state, params);
    const { endpoint, body } = resolvedParams;
    const { username, password, baseUrl } = state.configuration;
    const authy = username + ":" + password;
    const bytes = import_utf8.default.encode(authy);
    const encoded = import_base_64.default.encode(bytes);
    const url = (0, import_url.resolve)(baseUrl + "/", endpoint);
    console.log("Performing update at URL: " + url);
    console.log("Update data:");
    console.log(JSON.stringify(body, null, 4) + "\n");
    return new Promise((resolve, reject) => {
      import_request.default.post(
        {
          url,
          form: body,
          headers: {
            maxauth: encoded,
            "x-methodoverride": "PATCH",
            patchtype: "MERGE"
          }
        },
        function(err, response, body2) {
          const error = assembleError({ error: err, response });
          if (error) {
            reject(error);
            console.log(body2);
          } else {
            console.log("Printing update response body...\n");
            console.log(JSON.stringify(body2, null, 4) + "\n");
            console.log("Update succeeded.");
            resolve(body2);
          }
        }
      );
    }).then((data) => {
      const nextState = { ...state, response: { body: data } };
      return nextState;
    });
  };
}

// src/index.js
var src_default = Adaptor_exports;
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  alterState,
  combine,
  create,
  dataPath,
  dataValue,
  each,
  execute,
  fetch,
  field,
  fields,
  fn,
  fnIf,
  lastReferenceValue,
  log,
  merge,
  sourceValue,
  update,
  update75
});
