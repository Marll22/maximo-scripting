var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// src/Adaptor.js
var Adaptor_exports = {};
__export(Adaptor_exports, {
  alterState: () => alterState,
  combine: () => combine,
  create: () => create,
  dataPath: () => dataPath,
  dataValue: () => dataValue,
  each: () => each,
  execute: () => execute,
  fetch: () => fetch,
  field: () => field,
  fields: () => fields,
  fn: () => fn,
  fnIf: () => fnIf,
  lastReferenceValue: () => lastReferenceValue,
  log: () => log,
  merge: () => merge,
  sourceValue: () => sourceValue,
  update: () => update,
  update75: () => update75
});
import { execute as commonExecute } from "@openfn/language-common";
import { expandReferences } from "@openfn/language-common/util";
import request from "request";
import { resolve as resolveUrl } from "url";
import base64 from "base-64";
import utf8 from "utf8";
import {
  alterState,
  combine,
  dataPath,
  dataValue,
  each,
  field,
  fields,
  fn,
  fnIf,
  lastReferenceValue,
  log,
  merge,
  sourceValue
} from "@openfn/language-common";
function execute(...operations) {
  const initialState = {
    references: [],
    data: null
  };
  return (state) => {
    return commonExecute(...operations)({ ...initialState, ...state });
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
    const [resolvedParam] = expandReferences(state, params);
    const { endpoint, query, postUrl } = resolvedParam;
    const { username, password, baseUrl } = state.configuration;
    const authy = username + ":" + password;
    const bytes = utf8.encode(authy);
    const encoded = base64.encode(bytes);
    const url = resolveUrl(baseUrl + "/", endpoint);
    console.log("Fetching data from URL: " + url);
    console.log("Applying query: " + JSON.stringify(query));
    return new Promise((resolve, reject) => {
      request(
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
            request.post(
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
    const [resolvedParams] = expandReferences(state, params);
    const { endpoint, body } = resolvedParams;
    const { username, password, baseUrl } = state.configuration;
    const authy = username + ":" + password;
    const bytes = utf8.encode(authy);
    const encoded = base64.encode(bytes);
    const url = resolveUrl(baseUrl + "/", endpoint);
    console.log("Creating data at URL: " + url);
    console.log("Post body:");
    console.log(JSON.stringify(body, null, 4) + "\n");
    return new Promise((resolve, reject) => {
      request.post(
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
    const [resolvedParams] = expandReferences(state, params);
    const { endpoint, body } = resolvedParams;
    const { username, password, baseUrl } = state.configuration;
    const authy = username + ":" + password;
    const bytes = utf8.encode(authy);
    const encoded = base64.encode(bytes);
    const url = resolveUrl(baseUrl + "/", endpoint);
    console.log("Performing update at URL: " + url);
    console.log("Update data:");
    console.log(JSON.stringify(body, null, 4) + "\n");
    return new Promise((resolve, reject) => {
      request.post(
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
    const [resolvedParams] = expandReferences(state, params);
    const { endpoint, body } = resolvedParams;
    const { username, password, baseUrl } = state.configuration;
    const authy = username + ":" + password;
    const bytes = utf8.encode(authy);
    const encoded = base64.encode(bytes);
    const url = resolveUrl(baseUrl + "/", endpoint);
    console.log("Performing update at URL: " + url);
    console.log("Update data:");
    console.log(JSON.stringify(body, null, 4) + "\n");
    return new Promise((resolve, reject) => {
      request.post(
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
export {
  alterState,
  combine,
  create,
  dataPath,
  dataValue,
  src_default as default,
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
};
