# Contributing to sse-shatter

English and Portuguese reports are welcome. Relatos e contribuições em português são bem-vindos.

## Reproduce a defect

Use Node.js 20 or newer. A checkout contains everything required. Start with the passing reader, then try the broken reader. The last command should return exit code 1.

```sh
npm test
node examples/ci.mjs
node bin/cli.js check examples/broken.mjs --isolate
```

For a report, share the Node version, package version or commit, synthetic fixture, exact command, expected events and the diagnostic object. If file bytes matter, represent CR, LF and non-ASCII bytes explicitly in a small JavaScript test. If an upgrade changed a seed, include the expected chunk sizes.

Never attach real model traffic, authorization headers, keys, customer content or internal file paths. `emit` exports recoverable bytes. Recreate a failing example with invented values first. Check examples and third-party adapters for their own logging. Run adapters only from a trusted source.

## Useful contributions

* **Two-boundary failures.** Construct a reader that fails only when two specific cuts occur together. Propose a bounded pair search with exact replay syntax. Demonstrate its cost and keep the single-cut output compatible.
* **Abrupt disconnects after a fragmented prefix.** The existing prefix plan sends a single chunk. Design composable syntax for splitting a prefix and test a cut inside an emoji before disconnect. A partial final event must stay undispatched.
* **Another language.** Show how a Go or Rust test can consume the JSON produced by `emit` and replay the bytes without concatenating the chunks. Include exact input and expected events. Avoid new runtime dependencies in the Node package.
* **Field behavior.** Add a minimal regression for a behavior that differs across readers. Cite the [HTML event interpretation rules](https://html.spec.whatwg.org/multipage/server-sent-events.html#event-stream-interpretation) and explain the difference between framing and JSON validity.

## Review checklist

1. Keep a change focused. Add a failing test that describes the defect before the fix.
2. Preserve dispatch order, repeated seed results, arbitrary bytes and the no-payload diagnostic boundary.
3. For option changes, cover the library, TypeScript declarations, CLI, examples and both README files.
4. Run `npm test`, `node examples/ci.mjs` and `npm pack --dry-run --offline --ignore-scripts`. Check the file list for unexpected artifacts.
5. Document any changes to replay compatibility, supported Node versions or execution cost.

Keep the harness usable offline. No upstream account, API key or live provider response is required to contribute.
