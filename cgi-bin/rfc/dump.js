// Copyright (c) 2024-2026 lfortin
//
// Permission is hereby granted, free of charge, to any person obtaining
// a copy of this software and associated documentation files (the
// "Software"), to deal in the Software without restriction, including
// without limitation the rights to use, copy, modify, merge, publish,
// distribute, sublicense, and/or sell copies of the Software, and to
// permit persons to whom the Software is furnished to do so, subject to
// the following conditions:
//
// The above copyright notice and this permission notice shall be
// included in all copies or substantial portions of the Software.
//
// THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
// EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
// MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
// NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE
// LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION
// OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION
// WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

const CGI_VARS = [
  "AUTH_TYPE",
  "CONTENT_LENGTH",
  "CONTENT_TYPE",
  "GATEWAY_INTERFACE",
  "HTTPS",
  "PATH_INFO",
  "QUERY_STRING",
  "REMOTE_ADDR",
  "REMOTE_HOST",
  "REMOTE_IDENT",
  "REMOTE_PORT",
  "REMOTE_USER",
  "REQUEST_METHOD",
  "REQUEST_URI",
  "SCRIPT_FILENAME",
  "SCRIPT_NAME",
  "SERVER_NAME",
  "SERVER_PORT",
  "SERVER_PROTOCOL",
  "SERVER_SOFTWARE",
];

function envValue(name) {
  return Object.prototype.hasOwnProperty.call(process.env, name)
    ? process.env[name]
    : null;
}

function readStdin() {
  const limit = process.env.CONTENT_LENGTH
    ? parseInt(process.env.CONTENT_LENGTH, 10)
    : 0;

  if (!limit) {
    return Promise.resolve(Buffer.alloc(0));
  }

  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;

    process.stdin.on("data", (chunk) => {
      chunks.push(chunk);
      size += chunk.length;
      if (size >= limit) {
        process.stdin.pause();
        resolve(Buffer.concat(chunks).subarray(0, limit));
      }
    });
    process.stdin.on("end", () => {
      resolve(Buffer.concat(chunks).subarray(0, limit));
    });
    process.stdin.on("error", reject);
  });
}

async function main() {
  const stdin = await readStdin();
  const env = {};
  const httpHeaders = {};

  for (const name of CGI_VARS) {
    env[name] = envValue(name);
  }

  for (const name of Object.keys(process.env).sort()) {
    if (name.startsWith("HTTP_")) {
      httpHeaders[name] = process.env[name];
    }
  }

  const payload = {
    env,
    httpHeaders,
    stdinUtf8: stdin.toString("utf8"),
    stdinBase64: stdin.toString("base64"),
    stdinByteLength: stdin.length,
    argv: process.argv,
    cwd: process.cwd(),
  };
  const json = JSON.stringify(payload);

  process.stdout.write("Content-Type: application/json\n");
  process.stdout.write(`Content-Length: ${Buffer.byteLength(json)}\n`);
  process.stdout.write("\n");
  process.stdout.write(json);
}

main().catch((err) => {
  process.stderr.write(`${err.message}\n`);
  process.exit(1);
});
